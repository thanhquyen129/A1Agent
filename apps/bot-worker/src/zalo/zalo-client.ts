import { writeFileSync } from 'node:fs';
import { getEnv } from '../config/env.js';
import { createLogger } from '../ops/logger.js';
import { emitTelegramAlert } from '../ops/telegram-alert.js';
import { loadEncryptedSession, saveEncryptedSession } from '../security/session-store.js';
import { type SystemStatusWriter } from '../db/system-status-writer.js';
import { OutboundCircuitBreaker } from './outbound-circuit-breaker.js';
import { SendQueue } from './send-queue.js';
import { mapZcaMessage } from './map-message.js';
import { type GatewayStatus, type IMessagingGateway, type MessageHandler } from './types.js';

export { mapZcaMessage } from './map-message.js';

const log = createLogger('zalo-client');

/** Narrow runtime surface we use from zca-js (avoid tight coupling). */
export interface ZcaLoginResult {
  listener: {
    on: (event: string, cb: (...args: unknown[]) => void) => void;
    start: () => void;
    stop?: () => void;
  };
  sendMessage: (
    payload: { msg: string; quote?: unknown },
    threadId: string,
    type: number,
  ) => Promise<unknown>;
  getContext?: () => unknown;
}

export interface ZcaFactory {
  loginWithSession?: (sessionJson: string) => Promise<ZcaLoginResult>;
  loginQR: (hooks?: {
    onQRCode?: (qrBase64DataUrl: string) => void | Promise<void>;
  }) => Promise<ZcaLoginResult>;
}

export interface ZaloClientDeps {
  statusWriter: SystemStatusWriter;
  circuitBreaker?: OutboundCircuitBreaker;
  sendQueue?: SendQueue;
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
        this.api = await factory.loginQR({
          onQRCode: async (qrBase64DataUrl) => {
            this.status = 'AWAITING_QR';
            await this.deps.statusWriter.setAwaitingQr(qrBase64DataUrl);
            await emitTelegramAlert('A1Agent: Zalo yêu cầu quét QR đăng nhập lại (AWAITING_QR).');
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

  async sendMessage(groupId: string, text: string, quoteMsgId?: string): Promise<string> {
    if (this.circuit.isOpen()) {
      throw new Error('ZALO_SEND_CIRCUIT_OPEN');
    }
    if (!this.api) {
      throw new Error('Zalo API not initialized');
    }
    const api = this.api;
    return this.queue.enqueue(async () => {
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
  const mod = (await import('zca-js')) as {
    Zalo?: new (opts?: unknown) => {
      loginQR: (opts?: unknown) => Promise<ZcaLoginResult>;
      login?: (session: unknown) => Promise<ZcaLoginResult>;
    };
  };
  if (!mod.Zalo) {
    throw new Error('zca-js Zalo export missing');
  }
  const zalo = new mod.Zalo({
    selfListen: false,
  });
  return {
    loginQR: async (hooks) => {
      // zca-js QR API varies by version — wrap best-effort.
      const api = await zalo.loginQR({
        qrPath: undefined,
        onQRCode: hooks?.onQRCode
          ? async (qr: unknown) => {
              const dataUrl =
                typeof qr === 'string'
                  ? qr.startsWith('data:')
                    ? qr
                    : `data:image/png;base64,${qr}`
                  : '';
              if (dataUrl) await hooks.onQRCode?.(dataUrl);
            }
          : undefined,
      } as never);
      return api;
    },
    loginWithSession: async (sessionJson: string) => {
      if (!zalo.login) {
        throw new Error('zca-js login(session) not available');
      }
      return zalo.login(JSON.parse(sessionJson) as never);
    },
  };
}
