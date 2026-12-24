import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getEnv } from '../config/env.js';
import { createLogger } from '../ops/logger.js';
import { emitTelegramAlert } from '../ops/telegram-alert.js';
import { loadEncryptedSession, saveEncryptedSession } from '../security/session-store.js';
import { type SystemStatusWriter } from '../db/system-status-writer.js';
import { OutboundCircuitBreaker } from './outbound-circuit-breaker.js';
import { SendQueue } from './send-queue.js';
import { mapZcaMessage } from './map-message.js';
import {
  type GatewayStatus,
  type IMessagingGateway,
  type MessageHandler,
  type ZcaFactory,
  type ZcaLoginResult,
} from './types.js';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Ensure zca-js AttachmentSource filename ends with an extension. */
export function toZcaAttachmentFilename(filename: string): `${string}.${string}` {
  const base = filename.replace(/[^\w.-]+/g, '_').replace(/^\.+/, '') || 'file.xlsx';
  if (/\.[A-Za-z0-9]{1,8}$/.test(base)) {
    return base as `${string}.${string}`;
  }
  return `${base}.xlsx`;
}

const log = createLogger('zalo-client');

interface ZaloClientDeps {
  statusWriter: SystemStatusWriter;
  circuitBreaker?: OutboundCircuitBreaker;
  sendQueue?: SendQueue;
  /**
   * When true, sendMessage/sendFile skip the internal queue (caller owns rate-limit).
   * Required for live bootstrap so CommandHandler + gateway share one SendQueue without deadlock.
   */
  deferOutboundQueue?: boolean;
  zcaFactory?: ZcaFactory;
  isGroupMonitored?: (groupId: string) => boolean;
}

/**
 * Production Zalo adapter behind IMessagingGateway.
 * zca-js is loaded lazily so unit tests can inject a factory without native deps.
 */
export class ZaloMessagingGateway implements IMessagingGateway {
  private status: GatewayStatus = 'OFFLINE';
  private handler: MessageHandler | undefined;
  private api: ZcaLoginResult | undefined;
  private readonly circuit: OutboundCircuitBreaker;
  private readonly queue: SendQueue;
  private readonly isGroupMonitored: (groupId: string) => boolean;

  constructor(private readonly deps: ZaloClientDeps) {
    this.circuit = deps.circuitBreaker ?? new OutboundCircuitBreaker();
    const env = getEnv();
    this.queue =
      deps.sendQueue ??
      new SendQueue({
        minJitterMs: env.ZALO_SEND_MIN_JITTER_MS,
        maxJitterMs: env.ZALO_SEND_MAX_JITTER_MS,
        maxPerMinute: env.ZALO_SEND_MAX_PER_MIN,
        isCircuitOpen: () => this.circuit.isOpen(),
      });
    this.isGroupMonitored = deps.isGroupMonitored ?? (() => true);
  }

  getSendQueue(): SendQueue {
    return this.queue;
  }

  getCircuitBreaker(): OutboundCircuitBreaker {
    return this.circuit;
  }

  async initialize(): Promise<void> {
    const factory = this.deps.zcaFactory ?? (await createDefaultZcaFactory());
    const existing = loadEncryptedSession();
    try {
      if (existing) {
        if (!factory.loginWithSession) {
          throw new Error('Session present but loginWithSession unavailable');
        }
        this.api = await factory.loginWithSession(existing);
        this.status = 'ONLINE';
        await this.deps.statusWriter.setOnline();
      } else {
        this.status = 'AWAITING_QR';
        let lastQrAlertAt = 0;
        const QR_ALERT_COOLDOWN_MS = 15 * 60 * 1000;
        this.api = await factory.loginQR({
          onQRCode: async (qrBase64DataUrl) => {
            this.status = 'AWAITING_QR';
            await this.deps.statusWriter.setAwaitingQr(qrBase64DataUrl);
            const nowMs = Date.now();
            if (nowMs - lastQrAlertAt >= QR_ALERT_COOLDOWN_MS) {
              lastQrAlertAt = nowMs;
              await emitTelegramAlert('A1Agent: Zalo yêu cầu quét QR đăng nhập lại (AWAITING_QR).');
            }
          },
        });
        this.status = 'ONLINE';
        await this.persistSessionFromApi();
        await this.deps.statusWriter.setOnline();
      }
      this.wireListener();
    } catch (err) {
      this.status = 'OFFLINE';
      log.error({ err }, 'zalo_initialize_failed');
      await emitTelegramAlert(
        `A1Agent: Zalo initialize failed — ${err instanceof Error ? err.message : String(err)}`,
      );
      throw err;
    }
  }

  onMessage(handler: MessageHandler): void {
    this.handler = handler;
  }

  private runOutbound(job: () => Promise<string>): Promise<string> {
    if (this.deps.deferOutboundQueue) {
      return job();
    }
    return this.queue.enqueue(job);
  }

  async sendMessage(groupId: string, text: string, quoteMsgId?: string): Promise<string> {
    if (this.circuit.isOpen()) {
      throw new Error('ZALO_SEND_CIRCUIT_OPEN');
    }
    if (!this.api) {
      throw new Error('Zalo API not initialized');
    }
    const api = this.api;
    return this.runOutbound(async () => {
      try {
        const payload: { msg: string; quote?: unknown } = { msg: text };
        if (quoteMsgId) {
          payload.quote = { msgId: quoteMsgId };
        }
        // ThreadType.Group === 1 in zca-js
        await api.sendMessage(payload, groupId, 1);
        this.circuit.recordSuccess();
        return `zalo-${Date.now()}`;
      } catch (err) {
        this.circuit.recordFailure(err instanceof Error ? err.message : String(err));
        throw err;
      }
    });
  }

  /**
   * Sprint 4 P2: send real .xlsx via zca-js `sendMessage` attachments.
   * Safe fallback: on attachment failure, send a plain-text notice (no crash).
   */
  async sendFile(groupId: string, filename: string, data: Buffer): Promise<string> {
    if (this.circuit.isOpen()) {
      throw new Error('ZALO_SEND_CIRCUIT_OPEN');
    }
    if (!this.api) {
      throw new Error('Zalo API not initialized');
    }
    if (data.byteLength === 0) {
      throw new Error('ZALO_SEND_FILE_EMPTY');
    }
    const api = this.api;
    const safeName = toZcaAttachmentFilename(filename);
    const caption = `File Excel LSS Logistics: ${safeName}`;

    return this.runOutbound(async () => {
      try {
        await api.sendMessage(
          {
            msg: caption,
            attachments: {
              data,
              filename: safeName,
              metadata: { totalSize: data.byteLength },
            },
          },
          groupId,
          1,
        );
        this.circuit.recordSuccess();
        log.info(
          { groupId, filename: safeName, bytes: data.byteLength, mime: XLSX_MIME },
          'zalo_sendFile_ok',
        );
        return `zalo-file-${Date.now()}`;
      } catch (attachErr) {
        log.warn(
          { err: attachErr, groupId, filename: safeName },
          'zalo_sendFile_attachment_failed_text_fallback',
        );
        try {
          // Fallback: write temp path attachment (some zca builds prefer path string)
          const dir = mkdtempSync(join(tmpdir(), 'a1-zalo-xlsx-'));
          const path = join(dir, safeName);
          writeFileSync(path, data);
          try {
            await api.sendMessage({ msg: caption, attachments: path }, groupId, 1);
            this.circuit.recordSuccess();
            return `zalo-file-path-${Date.now()}`;
          } finally {
            try {
              rmSync(dir, { recursive: true, force: true });
            } catch (cleanupErr) {
              log.warn({ err: cleanupErr, dir }, 'zalo_sendFile_temp_cleanup_failed');
            }
          }
        } catch (pathErr) {
          log.warn(
            { err: pathErr, groupId, filename: safeName },
            'zalo_sendFile_path_failed_text_fallback',
          );
          try {
            await api.sendMessage(
              {
                msg: `${caption} (${data.byteLength} bytes). Gửi tệp thất bại — vui lòng tải từ Web Portal.`,
              },
              groupId,
              1,
            );
            this.circuit.recordSuccess();
            return `zalo-file-fallback-${Date.now()}`;
          } catch (textErr) {
            this.circuit.recordFailure(
              textErr instanceof Error ? textErr.message : String(textErr),
            );
            throw textErr;
          }
        }
      }
    });
  }

  async downloadAttachment(mediaUrl: string, destinationPath: string): Promise<Buffer> {
    const res = await fetch(mediaUrl);
    if (!res.ok) {
      throw new Error(`Attachment download failed HTTP ${res.status}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    writeFileSync(destinationPath, buf);
    return buf;
  }

  async disconnect(): Promise<void> {
    this.status = 'DISCONNECTING';
    try {
      this.api?.listener.stop?.();
    } catch (err) {
      log.warn({ err }, 'zalo_listener_stop_failed');
    }
    await this.queue.drain(15_000);
    this.status = 'OFFLINE';
    this.api = undefined;
  }

  getStatus(): GatewayStatus {
    if (this.circuit.isOpen() && this.status === 'ONLINE') {
      return 'CIRCUIT_OPEN';
    }
    return this.status;
  }

  private wireListener(): void {
    if (!this.api) return;
    this.api.listener.on('message', (...args: unknown[]) => {
      void this.handleRawMessage(args[0]);
    });
    this.api.listener.on('error', (...args: unknown[]) => {
      log.error({ err: args[0] }, 'zalo_listener_error');
    });
    this.api.listener.start();
  }

  private async handleRawMessage(raw: unknown): Promise<void> {
    if (!this.handler) return;
    try {
      const mapped = mapZcaMessage(raw);
      if (!mapped || mapped.isSelf) return;
      if (!this.isGroupMonitored(mapped.groupId)) {
        log.debug({ groupId: mapped.groupId }, 'zalo_message_ignored_unmonitored');
        return;
      }
      await this.handler(mapped);
    } catch (err) {
      log.error({ err }, 'zalo_message_handler_failed');
    }
  }

  private async persistSessionFromApi(): Promise<void> {
    const ctx = this.api?.getContext?.();
    if (ctx === undefined || ctx === null) return;
    const json = typeof ctx === 'string' ? ctx : JSON.stringify(ctx);
    saveEncryptedSession(json);
  }
}

async function createDefaultZcaFactory(): Promise<ZcaFactory> {
  const { createDefaultZcaFactory: factory } = await import('./zca-sdk-adapter.js');
  return factory();
}
