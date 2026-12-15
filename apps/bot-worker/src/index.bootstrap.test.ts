import { afterEach, describe, expect, it, vi } from 'vitest';
import { assertLiveEnv, loadEnv, resetEnvCacheForTests, resolveBotMode } from './config/env.js';
import { bootstrapBotWorker, bootstrapLive } from './index.js';
import { MockMessagingGateway } from './zalo/mock-gateway.js';
import { MockDriveVault } from './storage/driveVault.js';
import type { SystemStatusWriter } from './db/system-status-writer.js';
import type { SendQueue } from './zalo/send-queue.js';
import type { OutboundCircuitBreaker } from './zalo/outbound-circuit-breaker.js';
import type { Firestore } from 'firebase-admin/firestore';

const VALID_KEY = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';

function liveEnvSource(): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'test',
    BOT_MODE: 'live',
    LOG_LEVEL: 'silent',
    GEMINI_API_KEY: 'real-gemini-key',
    SESSION_ENCRYPTION_KEY: VALID_KEY,
    FIREBASE_PROJECT_ID: 'a1-test',
    FIREBASE_SERVICE_ACCOUNT_BASE64: Buffer.from(
      JSON.stringify({
        type: 'service_account',
        project_id: 'a1-test',
        private_key: 'x',
        client_email: 'x@test.iam.gserviceaccount.com',
      }),
    ).toString('base64'),
    GOOGLE_DRIVE_CLIENT_ID: 'cid',
    GOOGLE_DRIVE_CLIENT_SECRET: 'csec',
    GOOGLE_DRIVE_REFRESH_TOKEN: 'rt',
    GOOGLE_DRIVE_ROOT_FOLDER_ID: 'root',
    ZALO_SESSION_PATH: './data/test-session.enc',
    ZALO_SEND_MIN_JITTER_MS: '1',
    ZALO_SEND_MAX_JITTER_MS: '2',
  };
}

function fakeFirestore(): Firestore {
  const emptySnap = {
    empty: true,
    docs: [] as Array<{ id: string; data: () => Record<string, unknown> }>,
  };
  const col = {
    onSnapshot: (
      onNext: (snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => void,
    ) => {
      onNext({ docs: [] });
      return () => undefined;
    },
    get: async () => emptySnap,
    doc: (_id: string) => ({
      set: async () => undefined,
      get: async () => ({ exists: false, id: _id, data: () => undefined }),
    }),
    where: () => col,
    limit: () => col,
  };
  return {
    collection: (_name: string) => col,
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) =>
      fn({
        get: async () => ({ exists: false, id: 'x', data: () => undefined }),
        set: () => undefined,
      }),
  } as unknown as Firestore;
}

describe('bootstrap mode + live fail-fast', () => {
  afterEach(() => {
    resetEnvCacheForTests();
    vi.restoreAllMocks();
  });

  it('resolveBotMode: production always live', () => {
    expect(resolveBotMode({ NODE_ENV: 'production', BOT_MODE: 'mock' })).toBe('live');
    expect(resolveBotMode({ NODE_ENV: 'development', BOT_MODE: 'live' })).toBe('live');
    expect(resolveBotMode({ NODE_ENV: 'development', BOT_MODE: 'mock' })).toBe('mock');
    expect(resolveBotMode({ NODE_ENV: 'development' })).toBe('mock');
  });

  it('(a) production/live missing env fail-fast — no silent Mock', () => {
    resetEnvCacheForTests();
    const env = loadEnv({
      NODE_ENV: 'production',
      GEMINI_API_KEY: 'test-key',
      SESSION_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    });
    expect(() => assertLiveEnv(env)).toThrow(/Refusing silent Mock fallback/);
  });

  it('(a2) bootstrapBotWorker live with incomplete env throws', async () => {
    resetEnvCacheForTests();
    loadEnv({
      NODE_ENV: 'test',
      BOT_MODE: 'live',
      LOG_LEVEL: 'silent',
      GEMINI_API_KEY: 'test-key',
    });
    await expect(
      bootstrapBotWorker({ mode: 'live', skipDotEnv: true, startHealth: false, startCron: false }),
    ).rejects.toThrow(/Refusing silent Mock fallback/);
  });

  it('(b) live wiring invokes real dependency factories (DI spies)', async () => {
    resetEnvCacheForTests();
    const env = loadEnv(liveEnvSource());

    const initFirebase = vi.fn(() => ({
      app: {} as never,
      db: fakeFirestore(),
    }));
    const createDriveVault = vi.fn(() => new MockDriveVault());
    const createGateway = vi.fn(
      (_deps: {
        statusWriter: SystemStatusWriter;
        sendQueue: SendQueue;
        circuitBreaker: OutboundCircuitBreaker;
        isGroupMonitored: (groupId: string) => boolean;
      }) => new MockMessagingGateway(),
    );
    const backupFn = vi.fn(async () => undefined);
    const createBackupRunner = vi.fn(() => backupFn);

    const result = await bootstrapLive(env, {
      skipDotEnv: true,
      startHealth: false,
      startCron: false,
      liveFactories: {
        initFirebase,
        createDriveVault,
        createGateway,
        createBackupRunner,
      },
    });

    expect(initFirebase).toHaveBeenCalledTimes(1);
    expect(createDriveVault).toHaveBeenCalledTimes(1);
    expect(createGateway).toHaveBeenCalledTimes(1);
    expect(createBackupRunner).toHaveBeenCalledTimes(1);
    expect(result.mode).toBe('live');
    expect(result.repo.constructor.name).toBe('FirestoreShipmentRepository');
    await result.stop();
  });

  it('ZALO_SESSION_PATH aliases to ZALO_SESSION_FILE', () => {
    resetEnvCacheForTests();
    const env = loadEnv({
      NODE_ENV: 'test',
      ZALO_SESSION_PATH: './data/custom-session.enc',
      SESSION_ENCRYPTION_KEY: VALID_KEY,
      GEMINI_API_KEY: 'k',
    });
    expect(env.ZALO_SESSION_FILE).toBe('./data/custom-session.enc');
    expect(env.ZALO_SESSION_PATH).toBe('./data/custom-session.enc');
  });
});
