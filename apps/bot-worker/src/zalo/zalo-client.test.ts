import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import { createSystemStatusWriter } from '../db/system-status-writer.js';
import { setAlertSinkForTests } from '../ops/telegram-alert.js';
import { mapZcaMessage } from './map-message.js';
import { type ZcaLoginResult } from './types.js';
import { toZcaAttachmentFilename, ZaloMessagingGateway } from './zalo-client.js';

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
    const alerts: string[] = [];
    setAlertSinkForTests(async (msg) => {
      alerts.push(msg);
    });
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async (hooks) => {
          await hooks?.onQRCode?.('data:image/png;base64,qr1');
          await hooks?.onQRCode?.('data:image/png;base64,qr2');
          return api;
        },
        loginWithSession: async () => api,
      },
      isGroupMonitored: (id) => id === 'g1',
    });
    gw.onMessage(async () => undefined);
    await gw.initialize();
    expect(alerts.filter((a) => a.includes('AWAITING_QR'))).toHaveLength(1);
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

  it('toZcaAttachmentFilename appends .xlsx when missing extension', () => {
    expect(toZcaAttachmentFilename('LSS_Netpost_11-12-2026.xlsx')).toBe(
      'LSS_Netpost_11-12-2026.xlsx',
    );
    expect(toZcaAttachmentFilename('report')).toBe('report.xlsx');
  });

  it('sendFile sends xlsx buffer attachment via zca-js sendMessage', async () => {
    const calls: unknown[] = [];
    const api = mockApi({
      sendMessage: async (payload, threadId, type) => {
        calls.push({ payload, threadId, type });
        return undefined;
      },
    });
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => api,
        loginWithSession: async () => api,
      },
    });
    await gw.initialize();
    const xlsx = Buffer.from('PK\x03\x04fake-xlsx');
    const id = await gw.sendFile('g1', 'LSS_Netpost_11-12-2026.xlsx', xlsx);
    expect(id).toMatch(/^zalo-file-/);
    expect(calls).toHaveLength(1);
    const first = calls[0] as {
      payload: { msg: string; attachments: { data: Buffer; filename: string } };
      threadId: string;
      type: number;
    };
    expect(first.threadId).toBe('g1');
    expect(first.type).toBe(1);
    expect(first.payload.attachments.filename).toBe('LSS_Netpost_11-12-2026.xlsx');
    expect(first.payload.attachments.data.equals(xlsx)).toBe(true);
    await gw.disconnect();
  });

  it('sendFile falls back to text when attachment and path send both fail', async () => {
    let attempts = 0;
    const api = mockApi({
      sendMessage: async (payload) => {
        attempts += 1;
        if (attempts <= 2) {
          throw new Error('attach fail');
        }
        if (!('attachments' in payload) || payload.attachments === undefined) {
          return undefined;
        }
        throw new Error('unexpected attach on fallback');
      },
    });
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => api,
        loginWithSession: async () => api,
      },
    });
    await gw.initialize();
    const id = await gw.sendFile('g1', 'LSS_X.xlsx', Buffer.from('xlsx-bytes'));
    expect(id).toMatch(/^zalo-file-fallback-/);
    expect(attempts).toBe(3);
    await gw.disconnect();
  });

  it('sendFile rejects empty buffer', async () => {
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
    await expect(gw.sendFile('g1', 'empty.xlsx', Buffer.alloc(0))).rejects.toThrow(
      /ZALO_SEND_FILE_EMPTY/,
    );
    await gw.disconnect();
  });

  it('sendFile blocks when circuit open and when API missing', async () => {
    const api = mockApi();
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => api,
        loginWithSession: async () => api,
      },
    });
    await expect(gw.sendFile('g1', 'a.xlsx', Buffer.from('x'))).rejects.toThrow(
      /Zalo API not initialized/,
    );
    await gw.initialize();
    const cb = gw.getCircuitBreaker();
    cb.recordFailure('e1');
    cb.recordFailure('e2');
    cb.recordFailure('e3');
    await expect(gw.sendFile('g1', 'a.xlsx', Buffer.from('x'))).rejects.toThrow(/CIRCUIT_OPEN/);
    await gw.disconnect();
  });

  it('sendFile succeeds via path attachment when buffer attach fails', async () => {
    let n = 0;
    const api = mockApi({
      sendMessage: async (payload) => {
        n += 1;
        if (n === 1) throw new Error('buffer attach fail');
        if (typeof payload.attachments === 'string') return undefined;
        throw new Error('unexpected');
      },
    });
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => api,
        loginWithSession: async () => api,
      },
    });
    await gw.initialize();
    const id = await gw.sendFile('g1', 'LSS_path.xlsx', Buffer.from('xlsx'));
    expect(id).toMatch(/^zalo-file-path-/);
    await gw.disconnect();
  });

  it('sendFile throws when buffer, path, and text fallbacks all fail', async () => {
    const api = mockApi({
      sendMessage: async () => {
        throw new Error('all fail');
      },
    });
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      zcaFactory: {
        loginQR: async () => api,
        loginWithSession: async () => api,
      },
    });
    await gw.initialize();
    await expect(gw.sendFile('g1', 'LSS_fail.xlsx', Buffer.from('xlsx'))).rejects.toThrow(
      /all fail/,
    );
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

  it('CR-03 listJoinedGroups batches getGroupInfo with jitter and tolerates batch errors', async () => {
    const sleeps: number[] = [];
    const groupIds = Array.from({ length: 20 }, (_, i) => `g${i + 1}`);
    const gridVerMap = Object.fromEntries(groupIds.map((id) => [id, '1']));
    let batchCall = 0;
    const api = mockApi({
      getAllGroups: async () => ({ version: '1', gridVerMap }),
      getGroupInfo: async (ids) => {
        batchCall += 1;
        if (batchCall === 2) {
          throw new Error('rate limited batch 2');
        }
        const arr = Array.isArray(ids) ? ids : [ids];
        return {
          gridInfoMap: Object.fromEntries(
            arr.map((id, idx) => [
              id,
              {
                groupId: idx === 1 ? undefined : id,
                name: idx === 1 ? '' : `Nhóm ${id}`,
                avt: idx === 0 ? 'https://img/a.png' : '',
                fullAvt: idx === 1 ? 'https://img/full.png' : '',
                totalMember: idx === 1 ? undefined : 10 + idx,
              },
            ]),
          ),
        };
      },
    });
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      sleepFn: async (ms) => {
        sleeps.push(ms);
      },
      zcaFactory: { loginQR: async () => api },
    });

    await expect(gw.listJoinedGroups()).rejects.toThrow(/not initialized/);
    await gw.initialize();
    const groups = await gw.listJoinedGroups();
    expect(groups).toHaveLength(18);
    expect(sleeps).toHaveLength(1);
    expect(sleeps[0]!).toBeGreaterThanOrEqual(300);
    expect(sleeps[0]!).toBeLessThanOrEqual(800);
    await gw.disconnect();
  });

  it('CR-03 listSelectableContacts scans only target groups + friends and merges profiles', async () => {
    const api = mockApi({
      getGroupInfo: async () => ({
        gridInfoMap: {
          g1: {
            groupId: 'g1',
            name: 'Netpost',
            currentMems: [{ id: 'u1', dName: 'Nguyễn An', avatar: 'https://img/u1.png' }],
            memberIds: ['u1', 'u2'],
            memVerList: ['u3_0'],
          },
        },
      }),
      getUserInfo: async () => ({
        changed_profiles: {
          u2: { userId: 'u2', displayName: 'Trần Bình', avatar: '' },
          u3_0: { userId: 'u3', zaloName: 'Lê Cường', avatar: 'https://img/u3.png' },
        },
      }),
      getAllFriends: async () => [
        { userId: 'u2', displayName: 'Trần Bình Friend', avatar: 'https://img/u2.png' },
        { userId: 'u4', displayName: 'Phạm Dung', avatar: 'https://img/u4.png' },
      ],
    });
    const writer = createSystemStatusWriter();
    const gw = new ZaloMessagingGateway({
      statusWriter: writer,
      sleepFn: async () => undefined,
      zcaFactory: { loginQR: async () => api },
    });
    await gw.initialize();
    const contacts = await gw.listSelectableContacts(['g1', 'g1']);
    expect(contacts.map((c) => c.uid)).toEqual(expect.arrayContaining(['u1', 'u2', 'u3', 'u4']));
    const u2 = contacts.find((c) => c.uid === 'u2');
    expect(u2?.source).toBe('GROUP_MEMBER');
    expect(u2?.avatarUrl).toBe('https://img/u2.png');
    const u4 = contacts.find((c) => c.uid === 'u4');
    expect(u4?.source).toBe('FRIEND');
    await gw.disconnect();
  });

  it('CR-03 catalog helpers handle missing APIs, empty groups, and failing sub-calls gracefully', async () => {
    const apiNoCatalog = mockApi();
    const gw1 = new ZaloMessagingGateway({
      statusWriter: createSystemStatusWriter(),
      sleepFn: async () => undefined,
      zcaFactory: { loginQR: async () => apiNoCatalog },
    });
    await expect(gw1.listSelectableContacts(['g1'])).rejects.toThrow(/not initialized/);
    await gw1.initialize();
    expect(await gw1.listJoinedGroups()).toEqual([]);
    expect(await gw1.listSelectableContacts([])).toEqual([]);
    await gw1.disconnect();

    const apiFailing = mockApi({
      getAllGroups: async () => ({ gridVerMap: {} }),
      getGroupInfo: async () => {
        throw new Error('group batch fail');
      },
      getUserInfo: async () => {
        throw new Error('user batch fail');
      },
      getAllFriends: async () => {
        throw new Error('friends fail');
      },
    });
    const gw2 = new ZaloMessagingGateway({
      statusWriter: createSystemStatusWriter(),
      sleepFn: async () => undefined,
      zcaFactory: {
        loginQR: async () => apiFailing,
        loginWithSession: async () => apiFailing,
      },
    });
    await gw2.initialize();
    expect(await gw2.listJoinedGroups()).toEqual([]);
    expect(await gw2.listSelectableContacts(['g1', 'g2'])).toEqual([]);
    await gw2.disconnect();

    // Multi-group member deduplication + getUserInfo batch failure resilience
    const apiUserFail = mockApi({
      getGroupInfo: async () => ({
        gridInfoMap: {
          g1: {
            groupId: 'g1',
            currentMems: [{ id: 'u1', dName: 'An' }],
            memberIds: ['u2'],
          },
          g2: {
            groupId: 'g2',
            currentMems: [{ id: 'u1', dName: 'An' }],
            memberIds: ['u2'],
          },
        },
      }),
      getUserInfo: async () => {
        throw new Error('userInfo fail');
      },
      getAllFriends: async () => [
        { userId: '', displayName: 'Invalid' },
        { userId: 'u5', displayName: 'Zoe' },
      ],
    });
    const gw3 = new ZaloMessagingGateway({
      statusWriter: createSystemStatusWriter(),
      sleepFn: async () => undefined,
      zcaFactory: {
        loginQR: async () => apiUserFail,
        loginWithSession: async () => apiUserFail,
      },
    });
    await gw3.initialize();
    const res3 = await gw3.listSelectableContacts(['g1', 'g2']);
    expect(res3.find((c) => c.uid === 'u1')?.groupIds).toEqual(['g1', 'g2']);
    expect(res3.find((c) => c.uid === 'u5')?.source).toBe('FRIEND');

    // Multi-batch user info (>18 missing UIDs triggers second user batch jitter)
    const manyIds = Array.from({ length: 20 }, (_, i) => `m${i + 1}`);
    const apiManyUsers = mockApi({
      getGroupInfo: async () => ({
        gridInfoMap: { g1: { groupId: 'g1', memberIds: manyIds } },
      }),
      getUserInfo: async (ids) => {
        const arr = Array.isArray(ids) ? ids : [ids];
        return {
          changed_profiles: Object.fromEntries(
            arr.map((u) => [u, { userId: u, displayName: `User ${u}` }]),
          ),
        };
      },
    });
    const gw4 = new ZaloMessagingGateway({
      statusWriter: createSystemStatusWriter(),
      sleepFn: async () => undefined,
      zcaFactory: {
        loginQR: async () => apiManyUsers,
        loginWithSession: async () => apiManyUsers,
      },
    });
    await gw4.initialize();
    const res4 = await gw4.listSelectableContacts(['g1']);
    expect(res4).toHaveLength(20);
    await gw4.disconnect();
    await gw3.disconnect();
  });
});
