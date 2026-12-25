import { type BotHealth } from '@a1agent/shared';
import { getEnv } from '../config/env.js';
import { createLogger } from '../ops/logger.js';
import { getDailyBudgetCircuitBreaker } from '../ai/circuit-breaker.js';

const log = createLogger('system-status');

interface SystemStatusSnapshot {
  status: string;
  zaloConnected: boolean;
  qrBase64?: string | null;
  qrUpdatedAt?: string | null;
  sessionRestoredAt?: string | null;
  lastHeartbeatAt: string | null;
  lastQrRequiredAt: string | null;
  lastError?: string | null;
  consecutiveGemini429: number;
  outboundCircuitOpen: boolean;
  workerVersion: string;
  notes: string[];
  geminiBillingTier: 'free' | 'paid_tier1';
  geminiCallsToday: number;
  geminiTokensToday: number;
  geminiDailyCallLimit: number;
  geminiDailyTokenLimit: number;
  budgetCircuitOpen: boolean;
  lastBackupAt?: string | null;
  lastBackupFileName?: string | null;
  lastBackupFolderUrl?: string | null;
  health?: BotHealth;
}

export interface SystemStatusWriter {
  setAwaitingQr(qrBase64: string): Promise<void>;
  setOnline(): Promise<void>;
  setOffline(error?: string): Promise<void>;
  setOutboundCircuitOpen(open: boolean): Promise<void>;
  heartbeat(): Promise<void>;
  syncGeminiQuota(): Promise<void>;
  syncHealth(health: BotHealth): Promise<void>;
  recordBackupResult(info: {
    at: string;
    fileName: string;
    folderUrl?: string | null;
  }): Promise<void>;
  getSnapshot(): SystemStatusSnapshot;
  writeShutdownAudit(note: string): Promise<void>;
}

type PatchFn = (patch: Record<string, unknown>) => Promise<void>;

export function createSystemStatusWriter(opts?: {
  persist?: PatchFn;
  now?: () => Date;
}): SystemStatusWriter {
  const env = getEnv();
  const now = opts?.now ?? (() => new Date());
  let snap: SystemStatusSnapshot = {
    status: 'OFFLINE',
    zaloConnected: false,
    qrBase64: null,
    qrUpdatedAt: null,
    sessionRestoredAt: null,
    lastHeartbeatAt: null,
    lastQrRequiredAt: null,
    lastError: null,
    consecutiveGemini429: 0,
    outboundCircuitOpen: false,
    workerVersion: env.WORKER_VERSION,
    notes: [],
    geminiBillingTier: env.GEMINI_BILLING_TIER,
    geminiCallsToday: 0,
    geminiTokensToday: 0,
    geminiDailyCallLimit: env.GEMINI_MAX_DAILY_CALLS,
    geminiDailyTokenLimit: env.GEMINI_MAX_DAILY_TOKENS,
    budgetCircuitOpen: false,
  };

  const persist: PatchFn =
    opts?.persist ??
    (async (patch) => {
      log.debug({ patchKeys: Object.keys(patch) }, 'system_status_patch_local_only');
    });

  async function apply(
    patch: Partial<SystemStatusSnapshot> & Record<string, unknown>,
  ): Promise<void> {
    const withVersion: Partial<SystemStatusSnapshot> & Record<string, unknown> = {
      workerVersion: snap.workerVersion,
      ...patch,
    };
    snap = { ...snap, ...withVersion } as SystemStatusSnapshot;
    await persist(withVersion);
  }

  return {
    async setAwaitingQr(qrBase64: string): Promise<void> {
      const ts = now().toISOString();
      await apply({
        status: 'AWAITING_QR',
        zaloConnected: false,
        qrBase64,
        qrUpdatedAt: ts,
        lastQrRequiredAt: ts,
        lastError: null,
      });
    },

    async setOnline(): Promise<void> {
      const ts = now().toISOString();
      await apply({
        status: 'ONLINE',
        zaloConnected: true,
        qrBase64: null,
        sessionRestoredAt: ts,
        lastHeartbeatAt: ts,
        lastError: null,
      });
    },

    async setOffline(error?: string): Promise<void> {
      await apply({
        status: 'OFFLINE',
        zaloConnected: false,
        lastError: error ?? null,
      });
    },

    async setOutboundCircuitOpen(open: boolean): Promise<void> {
      await apply({
        outboundCircuitOpen: open,
        status: open ? 'CIRCUIT_OPEN' : snap.zaloConnected ? 'ONLINE' : 'OFFLINE',
      });
    },

    async heartbeat(): Promise<void> {
      await apply({ lastHeartbeatAt: now().toISOString() });
    },

    async syncGeminiQuota(): Promise<void> {
      const usage = getDailyBudgetCircuitBreaker().getUsage();
      await apply({
        geminiBillingTier: env.GEMINI_BILLING_TIER,
        geminiCallsToday: usage.calls,
        geminiTokensToday: usage.tokens,
        geminiDailyCallLimit: env.GEMINI_MAX_DAILY_CALLS,
        geminiDailyTokenLimit: env.GEMINI_MAX_DAILY_TOKENS,
        budgetCircuitOpen: usage.state === 'OPEN',
      });
    },

    async syncHealth(health: BotHealth): Promise<void> {
      await apply({ health });
    },

    async recordBackupResult(info: {
      at: string;
      fileName: string;
      folderUrl?: string | null;
    }): Promise<void> {
      await apply({
        lastBackupAt: info.at,
        lastBackupFileName: info.fileName,
        lastBackupFolderUrl: info.folderUrl ?? null,
      });
    },

    getSnapshot(): SystemStatusSnapshot {
      return { ...snap };
    },

    async writeShutdownAudit(note: string): Promise<void> {
      await apply({
        status: 'OFFLINE',
        zaloConnected: false,
        notes: [...snap.notes, note].slice(-20),
      });
    },
  };
}

/** Firestore-backed writer for `system_status/zalo_bot`. */
export function createFirestoreSystemStatusWriter(db: {
  collection: (name: string) => {
    doc: (id: string) => {
      set: (data: Record<string, unknown>, opts?: { merge?: boolean }) => Promise<unknown>;
    };
  };
}): SystemStatusWriter {
  const FieldValueDelete = Symbol('delete');
  return createSystemStatusWriter({
    persist: async (patch) => {
      const payload: Record<string, unknown> = { ...patch };
      if (patch['qrBase64'] === null) {
        // Prefer explicit null clear when FieldValue unavailable in abstract type.
        payload['qrBase64'] = null;
      }
      void FieldValueDelete;
      await db.collection('system_status').doc('zalo_bot').set(payload, { merge: true });
    },
  });
}
