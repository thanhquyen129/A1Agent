import { type MessageTemplate, type ParseResult } from '@a1agent/shared';
import { INLINE_DATA_MAX_BYTES, ABSOLUTE_MAX_BYTES } from '../ai/gemini-types.js';
import { type GeminiQueue } from '../ai/gemini-queue.js';
import { type MemoryShipmentRepository } from '../db/memory-shipment-repository.js';
import { buildShipmentDocId } from '../db/doc-id.js';
import { type IShipmentRepository } from '../db/types.js';
import { createLogger } from '../ops/logger.js';
import { type DriveUploadResult, type DriveVault } from '../storage/driveVault.js';
import { type InboundMessage } from '../zalo/types.js';
import { SlidingContextWindow } from './context-window.js';
import { getWorkerMetrics } from './metrics.js';
import { runParsePipeline, type PipelineDeps } from './parse-pipeline.js';

const log = createLogger('message-processor');

interface MessageProcessorDeps {
  gemini: GeminiQueue;
  repo: IShipmentRepository;
  drive: DriveVault;
  getTemplates: () => MessageTemplate[];
  contextWindow?: SlidingContextWindow;
  memoryRepo?: MemoryShipmentRepository;
  /**
   * Wait window (ms) for a follow-up caption after an attachment-only message
   * before automatically running Drive upload + Vision/Document parse.
   * Defaults to 4000ms (4s).
   */
  captionWaitMs?: number;
  /** Optional hook invoked after a deferred captionless attachment finishes processing. */
  onDeferredProcessed?: (summary: {
    sourceMessageId: string;
    shipmentDocs: number;
  }) => Promise<void> | void;
}

const DEFAULT_CAPTION_WAIT_MS = 4_000;

function guessAttachmentKind(mime?: string): 'none' | 'excel' | 'word' | 'image' | 'pdf' {
  if (!mime) return 'none';
  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf') return 'pdf';
  if (mime.includes('spreadsheet') || mime.includes('excel') || mime === 'text/csv') return 'excel';
  if (mime.includes('wordprocessing') || mime.includes('msword')) return 'word';
  return 'none';
}

/** Extend inbound message with downloaded buffers (gateway helper). */
type InboundMessageWithBuffers = InboundMessage & {
  _buffers?: Buffer[];
};

export function attachBuffers(msg: InboundMessage, buffers: Buffer[]): InboundMessageWithBuffers {
  return { ...msg, _buffers: buffers };
}

function isLargeAttachment(byteLength: number): boolean {
  return byteLength > INLINE_DATA_MAX_BYTES && byteLength <= ABSOLUTE_MAX_BYTES;
}

/**
 * Orchestrates ingest: dedupe → context window → Drive upload → parse → Firestore upsert.
 */
export class MessageProcessor {
  private readonly window: SlidingContextWindow;
  private readonly captionWaitMs: number;
  private readonly pendingCaptionless = new Map<
    string,
    { timer: ReturnType<typeof setTimeout>; messages: InboundMessageWithBuffers[] }
  >();
  private readonly pendingIds = new Set<string>();

  constructor(private readonly deps: MessageProcessorDeps) {
    this.window = deps.contextWindow ?? new SlidingContextWindow();
    this.captionWaitMs = deps.captionWaitMs ?? DEFAULT_CAPTION_WAIT_MS;
  }

  /** Clear any scheduled caption-wait timers cleanly (shutdown / tests). */
  dispose(): void {
    for (const entry of this.pendingCaptionless.values()) {
      clearTimeout(entry.timer);
    }
    this.pendingCaptionless.clear();
    this.pendingIds.clear();
  }

  private scheduleCaptionlessFlush(senderKey: string, msg: InboundMessageWithBuffers): void {
    const existing = this.pendingCaptionless.get(senderKey);
    if (existing) {
      clearTimeout(existing.timer);
    }
    const messages = [...(existing?.messages ?? []), msg];
    const timer = setTimeout(() => {
      void this.flushPendingCaptionless(senderKey);
    }, this.captionWaitMs);
    timer.unref?.();
    this.pendingCaptionless.set(senderKey, { timer, messages });
  }

  private async flushPendingCaptionless(senderKey: string): Promise<void> {
    const entry = this.pendingCaptionless.get(senderKey);
    if (!entry) return;
    this.pendingCaptionless.delete(senderKey);
    for (const pendingMsg of entry.messages) {
      this.pendingIds.delete(pendingMsg.sourceMessageId);
      try {
        log.info(
          {
            sourceMessageId: pendingMsg.sourceMessageId,
            groupId: pendingMsg.groupId,
            attachments: pendingMsg.attachments.length,
          },
          'attachment_caption_timeout_auto_processing',
        );
        const res = await this.process(pendingMsg, { flushCaptionless: true });
        await this.deps.onDeferredProcessed?.({
          sourceMessageId: pendingMsg.sourceMessageId,
          shipmentDocs: res.shipmentDocs,
        });
      } catch (err) {
        log.error(
          { err, sourceMessageId: pendingMsg.sourceMessageId, groupId: pendingMsg.groupId },
          'attachment_deferred_processing_failed',
        );
      }
    }
  }

  async process(
    msg: InboundMessageWithBuffers,
    options?: { flushCaptionless?: boolean },
  ): Promise<{
    skipped: boolean;
    result?: ParseResult;
    shipmentDocs: number;
  }> {
    const isDeferredFlush = Boolean(options?.flushCaptionless);
    const metrics = getWorkerMetrics();
    if (!isDeferredFlush) {
      metrics.inc('messages_received_total');
    }

    if (
      !isDeferredFlush &&
      (this.pendingIds.has(msg.sourceMessageId) ||
        (await this.deps.repo.hasProcessed(msg.sourceMessageId)))
    ) {
      metrics.inc('messages_ignored_total');
      log.info({ sourceMessageId: msg.sourceMessageId }, 'message_deduped');
      return { skipped: true, shipmentDocs: 0 };
    }

    const buffers = msg._buffers ?? [];
    const attachmentBuffers = msg.attachments
      .map((att, i) => {
        const buf = att.buffer ?? buffers[i] ?? Buffer.alloc(0);
        const entry: {
          buffer: Buffer;
          mimeType: string;
          fileName?: string;
        } = {
          buffer: buf,
          mimeType: att.mimeType,
        };
        if (att.fileName !== undefined) entry.fileName = att.fileName;
        return entry;
      })
      .filter((a) => a.buffer.byteLength > 0);

    const senderKey = `${msg.groupId}::${msg.senderId}`;

    if (!isDeferredFlush) {
      this.window.push({
        sourceMessageId: msg.sourceMessageId,
        groupId: msg.groupId,
        senderId: msg.senderId,
        text: msg.text,
        timestampMs: msg.timestamp.getTime(),
        attachmentUrls: msg.attachments.map((a) => a.mediaUrl),
        attachmentBuffers,
      });
    }

    // If a follow-up text message arrives within captionWaitMs, cancel deferred attachment flush
    // so the buffered photo(s) merge cleanly with this caption.
    if (msg.text.trim()) {
      const pending = this.pendingCaptionless.get(senderKey);
      if (pending) {
        clearTimeout(pending.timer);
        this.pendingCaptionless.delete(senderKey);
        for (const p of pending.messages) {
          this.pendingIds.delete(p.sourceMessageId);
          await this.deps.repo.markProcessed(p.sourceMessageId);
        }
      }
    }

    const ctx = this.window.buildAdjacentContext(msg.groupId, msg.senderId);
    const combinedText = [msg.text, ...ctx.textParts.filter((t) => t !== msg.text)]
      .filter(Boolean)
      .join('\n')
      .trim();

    // Attachment-only (no caption yet): buffer briefly (default 4s) for a follow-up caption,
    // then automatically process via Drive + Gemini Vision so captionless photos never hang.
    if (!isDeferredFlush && !msg.text.trim() && attachmentBuffers.length > 0) {
      this.pendingIds.add(msg.sourceMessageId);
      this.scheduleCaptionlessFlush(senderKey, msg);
      log.info(
        {
          sourceMessageId: msg.sourceMessageId,
          attachments: attachmentBuffers.length,
          autoProcessDelayMs: this.captionWaitMs,
        },
        'attachment_buffered_awaiting_caption',
      );
      return { skipped: false, shipmentDocs: 0 };
    }

    const primaryAtt = msg.attachments[0];
    const injectedBuffer = buffers[0] ?? attachmentBuffers[0]?.buffer;
    const mime = primaryAtt?.mimeType ?? attachmentBuffers[0]?.mimeType;
    const kind = guessAttachmentKind(mime);

    const pipelineDeps: PipelineDeps = {
      gemini: this.deps.gemini,
      templates: this.deps.getTemplates(),
    };

    if (this.deps.memoryRepo) {
      pipelineDeps.findByAwb = this.deps.memoryRepo.asFindByAwb();
      pipelineDeps.findByMessageId = this.deps.memoryRepo.asFindByMessageId();
      pipelineDeps.findByAwbSuffix = this.deps.memoryRepo.asFindByAwbSuffix();
    }

    const incoming = {
      groupId: msg.groupId,
      sourceMessageId: msg.sourceMessageId,
      rawText: combinedText || msg.text,
      messageTimestamp: msg.timestamp,
      quoteMessageId: msg.quoteMessageId,
      attachmentKind: kind,
      attachmentBuffer: injectedBuffer,
      attachmentMimeType: mime,
      attachmentUrl: primaryAtt?.mediaUrl,
      adjacentContext: ctx.textParts.join('\n'),
    };

    const largeSources = attachmentBuffers.filter((a) => isLargeAttachment(a.buffer.byteLength));
    const provisionalDate = msg.timestamp.toISOString().slice(0, 10);

    // 4MB–20MB: Drive Vault upload runs in parallel with Gemini Files API parse.
    let parallelDriveResults: DriveUploadResult[] = [];
    let result: ParseResult;
    if (largeSources.length > 0) {
      log.info(
        { count: largeSources.length, bytes: largeSources.map((a) => a.buffer.byteLength) },
        'parallel_drive_and_gemini_files_api',
      );
      const drivePromise = Promise.all(
        largeSources.map((a) =>
          this.deps.drive.uploadAttachment({
            buffer: a.buffer,
            mimeType: a.mimeType,
            flightDate: provisionalDate,
            awbNumber: 'PENDING',
            groupName: msg.groupName ?? msg.groupId,
            originalFileName: a.fileName,
          }),
        ),
      );
      const [uploads, parsed] = await Promise.all([
        drivePromise,
        runParsePipeline(incoming, pipelineDeps),
      ]);
      parallelDriveResults = uploads;
      result = parsed;
    } else {
      result = await runParsePipeline(incoming, pipelineDeps);
    }

    if (result.parserSource === 'regex' || result.parserSource === 'template') {
      metrics.inc('regex_parse_hit_total');
    }
    if (result.parserSource === 'gemini_fast' || result.parserSource === 'gemini_vision') {
      metrics.inc('gemini_api_hit_total');
    }

    let written = 0;

    for (const shipment of result.shipments) {
      const attachmentUrls: string[] = [];

      for (const upload of parallelDriveResults) {
        if (upload.ok && upload.webViewLink) {
          attachmentUrls.push(upload.webViewLink);
          shipment.attachmentUrl = upload.webViewLink;
        } else if (!upload.ok) {
          metrics.inc('drive_upload_fail_total');
          shipment.status = 'NEEDS_CHECK';
          shipment.checkReasons = [...new Set([...shipment.checkReasons, ...upload.errorCodes])];
        }
      }

      // Re-read sliding window so caption messages pick up prior image buffers.
      // For deferred captionless flushes, upload only this message's own attachment buffers.
      const linked = isDeferredFlush
        ? { attachments: [] as typeof attachmentBuffers }
        : this.window.buildAdjacentContext(msg.groupId, msg.senderId);
      const uploadSources = [...attachmentBuffers, ...linked.attachments].filter(
        (a, idx, arr) =>
          !isLargeAttachment(a.buffer.byteLength) &&
          arr.findIndex((b) => b.buffer.equals(a.buffer)) === idx,
      );

      for (const a of uploadSources) {
        const upload = await this.deps.drive.uploadAttachment({
          buffer: a.buffer,
          mimeType: a.mimeType,
          flightDate: shipment.flightDate,
          awbNumber: shipment.awbNumber,
          groupName: msg.groupName ?? msg.groupId,
          originalFileName: a.fileName,
        });
        if (upload.ok && upload.webViewLink) {
          attachmentUrls.push(upload.webViewLink);
          shipment.attachmentUrl = upload.webViewLink;
        } else if (uploadSources.length > 0) {
          metrics.inc('drive_upload_fail_total');
          shipment.status = 'NEEDS_CHECK';
          shipment.checkReasons = [...new Set([...shipment.checkReasons, ...upload.errorCodes])];
        }
      }

      if (result.intent === 'UPDATE_SHIPMENT' || result.intent === 'CANCEL_SHIPMENT') {
        const existing =
          (await this.deps.repo.findByDocKey({
            groupId: shipment.groupId,
            awbNumber: shipment.awbNumber,
            flightDate: shipment.flightDate,
            sourceMessageId: shipment.sourceMessageId,
          })) ??
          (msg.quoteMessageId
            ? await this.deps.repo.findBySourceMessageId(msg.quoteMessageId)
            : null);

        let resolved = existing;
        if (!resolved && !msg.quoteMessageId) {
          const digits = shipment.awbNumber.replace(/\D/g, '');
          const suffix = digits.length >= 4 ? digits.slice(-4) : digits;
          if (suffix) {
            const matches = await this.deps.repo.findByAwbSuffix({
              groupId: shipment.groupId,
              suffix,
              withinDays: 7,
            });
            if (matches.length === 1) {
              resolved = matches[0] ?? null;
            } else {
              await this.deps.repo.saveNeedsCheck({
                shipment,
                groupName: msg.groupName ?? msg.groupId,
                senderId: msg.senderId,
                senderName: msg.senderName,
                rawMessage: msg.text,
                attachmentUrls,
                reasons: ['UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND'],
              });
              written += 1;
              metrics.inc('shipments_written_total');
              continue;
            }
          }
        }

        if (!resolved && shipment.status === 'NEEDS_CHECK') {
          await this.deps.repo.saveNeedsCheck({
            shipment,
            groupName: msg.groupName ?? msg.groupId,
            senderId: msg.senderId,
            senderName: msg.senderName,
            rawMessage: msg.text,
            attachmentUrls,
            reasons: shipment.checkReasons.length
              ? shipment.checkReasons
              : ['UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND'],
          });
          written += 1;
          metrics.inc('shipments_written_total');
          continue;
        }

        if (resolved) {
          await this.deps.repo.updateShipment({
            docId: resolved.docId,
            next: shipment,
            modifiedBy: msg.senderId,
            action: result.intent === 'CANCEL_SHIPMENT' ? 'CANCEL' : 'UPDATE',
            rawMessage: msg.text,
          });
          written += 1;
          metrics.inc('shipments_written_total');
          continue;
        }

        const docId = buildShipmentDocId({
          groupId: shipment.groupId,
          awbNumber: shipment.awbNumber,
          flightDate: shipment.flightDate,
          sourceMessageId: shipment.sourceMessageId,
        });
        log.warn({ docId, intent: result.intent }, 'update_target_missing_upsert_fallback');
      }

      if (shipment.status === 'NEEDS_CHECK') {
        await this.deps.repo.saveNeedsCheck({
          shipment,
          groupName: msg.groupName ?? msg.groupId,
          senderId: msg.senderId,
          senderName: msg.senderName,
          rawMessage: msg.text,
          attachmentUrls,
          reasons: shipment.checkReasons,
        });
        written += 1;
        metrics.inc('shipments_written_total');
        continue;
      }

      const upserted = await this.deps.repo.createOrUpdateShipment({
        shipment,
        groupName: msg.groupName ?? msg.groupId,
        senderId: msg.senderId,
        senderName: msg.senderName,
        rawMessage: msg.text,
        attachmentUrls,
        implicitOverwrite: true,
      });
      if (!upserted.skippedDuplicateMessage) {
        written += 1;
        metrics.inc('shipments_written_total');
      }
    }

    if (result.shipments.length === 0) {
      await this.deps.repo.markProcessed(msg.sourceMessageId);
      if (result.intent === 'NOISE') {
        metrics.inc('messages_ignored_total');
      }
    }

    return { skipped: false, result, shipmentDocs: written };
  }
}
