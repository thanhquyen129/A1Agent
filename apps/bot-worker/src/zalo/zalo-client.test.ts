import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import { createSystemStatusWriter } from '../db/system-status-writer.js';
import { setAlertSinkForTests } from '../ops/telegram-alert.js';
import { mapZcaMessage } from './map-message.js';
import { type ZcaLoginResult } from './types.js';
import { ZaloMessagingGateway } from './zalo-client.js';

type MockApi = ZcaLoginResult & {
  emit: (event: string, payload: unknown) => void;
};

function mockApi(overrides?: Partial<ZcaLoginResult>): MockApi {
  const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
  const api: MockApi = {
    listener: {
      on: (event, cb) => {
        const arr = listeners.get(event) ?? [];
        arr.push(cb);
        listeners.set(event, arr);
      },
      start: () => undefined,
      stop: () => undefined,
    },
    sendMessage: async () => undefined,
    getContext: () => ({ cookie: 'x' }),
    emit: (event, payload) => {
      for (const cb of listeners.get(event) ?? []) cb(payload);
    },
    ...overrides,
  };
  return api;
}

describe('mapZcaMessage', () => {
  it('maps group text message with quote', () => {
    const mapped = mapZcaMessage({
      threadId: 'g1',
      isSelf: false,
      data: {
        msgId: 'm1',
        content: 'hello',
        uidFrom: 'u1',
        dName: 'Ann',
        ts: 1_700_000_000_000,
        quote: { msgId: 'q1' },
      },
    });
    expect(mapped?.sourceMessageId).toBe('m1');
    expect(mapped?.quoteMessageId).toBe('q1');
    expect(mapped?.text).toBe('hello');
  });

  it('returns null for invalid payload', () => {
    expect(mapZcaMessage(null)).toBeNull();
    expect(mapZcaMessage({})).toBeNull();
  });
});

describe('ZaloMessagingGateway orchestrator', () => {
  const dirs: string[] = [];

  beforeEach(() => {
    resetEnvCacheForTests();
    const dir = mkdtempSync(join(tmpdir(), 'a1-zalo-'));
    dirs.push(dir);
    loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      SESSION_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      ZALO_SESSION_FILE: join(dir, 'session.enc'),
      ZALO_SEND_MIN_JITTER_MS: '1',
      ZALO_SEND_MAX_JITTER_MS: '2',
      ZALO_SEND_MAX_PER_MIN: '60',
    });
    setAlertSinkForTests(async () => undefined);
  });

  afterEach(() => {
    for (const d of dirs.splice(0)) {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it('initializes via QR factory and sends message', async () => {
    const api = mockApi();
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async (hooks) => {
          await hooks?.onQRCode?.('data:image/png;base64,xx');
          return api;
        },
        loginWithSession: async () => api,
      },
      isGroupMonitored: (id) => id === 'g1',
    });
    gw.onMessage(async () => undefined);
    await gw.initialize();
    expect(gw.getStatus()).toBe('ONLINE');
    await gw.sendMessage('g1', 'ping');
    await gw.disconnect();
    expect(gw.getStatus()).toBe('OFFLINE');
  });

  it('blocks send when circuit open', async () => {
    const api = mockApi();
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => api,
        loginWithSession: async () => api,
      },
      isGroupMonitored: () => false,
    });
    await gw.initialize();
    const cb = gw.getCircuitBreaker();
    cb.recordFailure('e1');
    cb.recordFailure('e2');
    cb.recordFailure('e3');
    expect(gw.getStatus()).toBe('CIRCUIT_OPEN');
    await expect(gw.sendMessage('g1', 'x')).rejects.toThrow(/CIRCUIT_OPEN/);
    await gw.disconnect();
  });

  it('routes monitored messages and ignores self/unmonitored/invalid', async () => {
    const api = mockApi();
    const handled: string[] = [];
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => api,
        loginWithSession: async () => api,
      },
      isGroupMonitored: (id) => id === 'g1',
    });
    gw.onMessage(async (m) => {
      handled.push(m.sourceMessageId);
      if (m.sourceMessageId === 'boom') throw new Error('handler fail');
    });
    await gw.initialize();
    api.emit('message', {
      threadId: 'g1',
      isSelf: false,
      data: { msgId: 'ok1', content: 'hi', uidFrom: 'u1', ts: Date.now() },
    });
    api.emit('message', {
      threadId: 'g1',
      isSelf: true,
      data: { msgId: 'self', content: 'me', uidFrom: 'u1', ts: Date.now() },
    });
    api.emit('message', {
      threadId: 'other',
      isSelf: false,
      data: { msgId: 'skip', content: 'x', uidFrom: 'u1', ts: Date.now() },
    });
    api.emit('message', { not: 'valid' });
    api.emit('message', {
      threadId: 'g1',
      isSelf: false,
      data: { msgId: 'boom', content: 'x', uidFrom: 'u1', ts: Date.now() },
    });
    api.emit('error', new Error('listener'));
    await new Promise((r) => setTimeout(r, 30));
    expect(handled).toContain('ok1');
    expect(handled).toContain('boom');
    expect(handled).not.toContain('self');
    await gw.sendMessage('g1', 'with-quote', 'q1');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 404,
    } as Response);
    await expect(gw.downloadAttachment('https://x', join(dirs[0]!, 'f.bin'))).rejects.toThrow(
      /404/,
    );
    fetchMock.mockRestore();
    await gw.disconnect();
  });

  it('records circuit failure when sendMessage throws and stop() errors', async () => {
    const api = mockApi({
      sendMessage: async () => {
        throw new Error('zalo send fail');
      },
      listener: {
        on: (event, cb) => {
          void event;
          void cb;
        },
        start: () => undefined,
        stop: () => {
          throw new Error('stop fail');
        },
      },
    });
    // re-bind emit after override wiped it
    const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
    api.listener.on = (event, cb) => {
      const arr = listeners.get(event) ?? [];
      arr.push(cb);
      listeners.set(event, arr);
    };
    api.emit = (event, payload) => {
      for (const cb of listeners.get(event) ?? []) cb(payload);
    };
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => api,
        loginWithSession: async () => api,
      },
    });
    await gw.initialize();
    await expect(gw.sendMessage('g1', 'x')).rejects.toThrow(/zalo send fail/);
    await gw.disconnect();
  });

  it('initialize failure alerts and rethrows', async () => {
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => {
          throw new Error('qr fail');
        },
      },
    });
    await expect(gw.initialize()).rejects.toThrow(/qr fail/);
    expect(gw.getStatus()).toBe('OFFLINE');
  });

  it('loginWithSession path when encrypted session exists', async () => {
    const { saveEncryptedSession } = await import('../security/session-store.js');
    const { getEnv } = await import('../config/env.js');
    saveEncryptedSession('{"imei":"restored"}', getEnv().ZALO_SESSION_FILE);
    const api = mockApi({ getContext: undefined });
    let usedSession = false;
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => {
          throw new Error('should not QR');
        },
        loginWithSession: async (json) => {
          usedSession = json.includes('restored');
          return api;
        },
      },
    });
    await gw.initialize();
    expect(usedSession).toBe(true);
    expect(gw.getStatus()).toBe('ONLINE');
    await gw.disconnect();
  });

  it('downloadAttachment writes buffer', async () => {
    const api = mockApi();
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => api,
        loginWithSession: async () => api,
      },
    });
    await gw.initialize();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
    } as Response);
    const dir = mkdtempSync(join(tmpdir(), 'a1-dl-'));
    const dest = join(dir, 'a.bin');
    const buf = await gw.downloadAttachment('https://cdn.example/a.bin', dest);
    expect(buf.equals(Buffer.from([1, 2, 3]))).toBe(true);
    expect(readFileSync(dest)).toEqual(Buffer.from([1, 2, 3]));
    fetchMock.mockRestore();
    rmSync(dir, { recursive: true, force: true });
    await gw.disconnect();
  });
});
