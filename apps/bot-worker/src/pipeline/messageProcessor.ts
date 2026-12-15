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

export interface MessageProcessorDeps {
  gemini: GeminiQueue;
  repo: IShipmentRepository;
  drive: DriveVault;
  getTemplates: () => MessageTemplate[];
  contextWindow?: SlidingContextWindow;
  memoryRepo?: MemoryShipmentRepository;
}

function guessAttachmentKind(mime?: string): 'none' | 'excel' | 'word' | 'image' | 'pdf' {
  if (!mime) return 'none';
  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf') return 'pdf';
  if (mime.includes('spreadsheet') || mime.includes('excel') || mime === 'text/csv') return 'excel';
  if (mime.includes('wordprocessing') || mime.includes('msword')) return 'word';
  return 'none';
}

/** Extend inbound message with downloaded buffers (gateway helper). */
export type InboundMessageWithBuffers = InboundMessage & {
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

  constructor(private readonly deps: MessageProcessorDeps) {
    this.window = deps.contextWindow ?? new SlidingContextWindow();
  }

  async process(msg: InboundMessageWithBuffers): Promise<{
    skipped: boolean;
    result?: ParseResult;
    shipmentDocs: number;
  }> {
    const metrics = getWorkerMetrics();
    metrics.inc('messages_received_total');

    if (await this.deps.repo.hasProcessed(msg.sourceMessageId)) {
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

    this.window.push({
      sourceMessageId: msg.sourceMessageId,
      groupId: msg.groupId,
      senderId: msg.senderId,
      text: msg.text,
      timestampMs: msg.timestamp.getTime(),
      attachmentUrls: msg.attachments.map((a) => a.mediaUrl),
      attachmentBuffers,
    });

    const ctx = this.window.buildAdjacentContext(msg.groupId, msg.senderId);
    const combinedText = [msg.text, ...ctx.textParts.filter((t) => t !== msg.text)]
      .filter(Boolean)
      .join('\n')
      .trim();

    // Attachment-only (no caption yet): keep in sliding window and wait for follow-up text.
    if (!msg.text.trim() && attachmentBuffers.length > 0) {
      await this.deps.repo.markProcessed(msg.sourceMessageId);
      log.info(
        { sourceMessageId: msg.sourceMessageId, attachments: attachmentBuffers.length },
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
      const linked = this.window.buildAdjacentContext(msg.groupId, msg.senderId);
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
