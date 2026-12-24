import { SystemStatusSchema } from '@a1agent/shared';
import { describe, expect, it } from 'vitest';
import { resetDailyBudgetCircuitBreakerForTests } from '../ai/circuit-breaker.js';
import {
  createFirestoreSystemStatusWriter,
  createSystemStatusWriter,
} from './system-status-writer.js';

describe('SystemStatusWriter (CR-02)', () => {
  it('tracks QR → ONLINE and gemini quota fields', async () => {
    resetDailyBudgetCircuitBreakerForTests();
    const patches: Record<string, unknown>[] = [];
    const w = createSystemStatusWriter({
      persist: async (p) => {
        patches.push(p);
      },
    });
    await w.setAwaitingQr('data:image/png;base64,xxx');
    expect(w.getSnapshot().status).toBe('AWAITING_QR');
    expect(w.getSnapshot().qrBase64).toContain('base64');
    await w.setOnline();
    expect(w.getSnapshot().status).toBe('ONLINE');
    expect(w.getSnapshot().qrBase64).toBeNull();
    await w.setOffline('boom');
    expect(w.getSnapshot().status).toBe('OFFLINE');
    await w.setOutboundCircuitOpen(true);
    expect(w.getSnapshot().outboundCircuitOpen).toBe(true);
    await w.setOutboundCircuitOpen(false);
    await w.heartbeat();
    await w.syncGeminiQuota();
    await w.writeShutdownAudit('bye');
    const snap = w.getSnapshot();
    expect(snap.geminiBillingTier).toBe('free');
    expect(snap.geminiDailyCallLimit).toBeGreaterThan(0);
    expect(snap.notes.at(-1)).toBe('bye');
    expect(patches.length).toBeGreaterThan(0);
  });

  it('persists via firestore-shaped writer', async () => {
    const sets: Array<{ id: string; data: Record<string, unknown> }> = [];
    const w = createFirestoreSystemStatusWriter({
      collection: (name) => ({
        doc: (id) => ({
          set: async (data) => {
            sets.push({ id: `${name}/${id}`, data });
          },
        }),
      }),
    });
    await w.setOnline();
    expect(sets.some((s) => s.id === 'system_status/zalo_bot')).toBe(true);
    const firstDoc = sets[0]?.data;
    expect(SystemStatusSchema.safeParse(firstDoc).success).toBe(true);

    // Partial syncGeminiQuota patch on a fresh doc must also pass Portal schema validation.
    sets.length = 0;
    await w.syncGeminiQuota();
    expect(SystemStatusSchema.safeParse(sets[0]?.data).success).toBe(true);

    // Backup result metadata also keeps workerVersion and passes Portal schema.
    sets.length = 0;
    await w.recordBackupResult({
      at: '2026-12-24T02:00:00Z',
      fileName: 'backup_shipments_20261224_020000.json.gz',
      folderUrl: 'https://drive.google.com/drive/folders/root',
    });
    expect(SystemStatusSchema.safeParse(sets[0]?.data).success).toBe(true);
    expect(w.getSnapshot().lastBackupFileName).toContain('.json.gz');
  });
});
