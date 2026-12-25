import { describe, expect, it, vi } from 'vitest';
import { type BroadcastJob } from '@a1agent/shared';
import { MonitoredGroupsCache } from '../db/monitored-groups-cache.js';
import { SendQueue } from '../zalo/send-queue.js';
import { type IMessagingGateway } from '../zalo/types.js';
import {
  BroadcastWorker,
  createFirestoreBroadcastChannel,
  type BroadcastJobChannel,
} from './broadcast-worker.js';

function makeGateway() {
  const sendMessage = vi.fn(async (gid: string) => `msg-${gid}`);
  const gateway = {
    initialize: vi.fn(),
    onMessage: vi.fn(),
    sendMessage,
    sendFile: vi.fn(),
    downloadAttachment: vi.fn(),
    disconnect: vi.fn(),
    getStatus: () => 'ONLINE' as const,
  } satisfies IMessagingGateway;
  return { gateway, sendMessage };
}

function makeGroups(ids: string[]): MonitoredGroupsCache {
  const cache = new MonitoredGroupsCache();
  cache.seed(
    ids.map((id) => ({
      groupId: id,
      groupName: `Group ${id}`,
      active: true,
      enabled: true,
      timezone: 'Asia/Ho_Chi_Minh',
      dailyReportEnabled: true,
      excelSheetName: id,
      cutoffTime: '18:00',
      reportRecipientGroupId: '',
    })),
  );
  return cache;
}

function makeJob(over: Partial<BroadcastJob> = {}): BroadcastJob {
  return {
    id: 'bc-1',
    title: 'Đổi giờ cut-off',
    message: 'Chốt hàng trước 17:30',
    targetGroupIds: ['g1', 'g2'],
    isTestSend: false,
    status: 'QUEUED',
    totalTargets: 2,
    sentCount: 0,
    failedCount: 0,
    results: [],
    createdBy: 'admin@lss.vn',
    createdAt: '2026-12-25T08:00:00.000Z',
    ...over,
  };
}

describe('BroadcastWorker (CR-04)', () => {
  it('routes isTestSend strictly to defaultReportGroupId and fails cleanly when unset', async () => {
    const updates: Array<{ id: string; patch: Partial<BroadcastJob> }> = [];
    const channel: BroadcastJobChannel = {
      onQueuedSnapshot: () => () => undefined,
      updateJob: async (id, patch) => {
        updates.push({ id, patch });
      },
    };
    const { gateway, sendMessage } = makeGateway();
    const sendQueue = new SendQueue({
      minJitterMs: 0,
      maxJitterMs: 0,
      maxPerMinute: 100,
      isCircuitOpen: () => false,
      sleep: async () => undefined,
    });

    const reportState: { groupId?: string } = {};
    const worker = new BroadcastWorker({
      channel,
      groups: makeGroups(['g1']),
      gateway,
      sendQueue,
      getDefaultReportGroupId: () => reportState.groupId,
      minJitterMs: 0,
      maxJitterMs: 0,
    });

    // Missing report group -> FAILED without calling sendMessage
    const failed = await worker.executeJob(
      makeJob({ id: 'bc-test-no-grp', isTestSend: true, targetGroupIds: ['stranger'] }),
    );
    expect(failed).toBe('FAILED');
    expect(sendMessage).not.toHaveBeenCalled();

    // With report group -> sends ONLY to defaultReportGroupId regardless of targetGroupIds
    reportState.groupId = 'ops-group';
    const ok = await worker.executeJob(
      makeJob({ id: 'bc-test-ok', isTestSend: true, targetGroupIds: ['stranger'] }),
    );
    expect(ok).toBe('COMPLETED');
    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith('ops-group', '[GỬI THỬ] Chốt hàng trước 17:30');
    expect(updates.at(-1)?.patch.sentCount).toBe(1);
  });

  it('rejects non-whitelisted groups, flushes progress every 2 targets, and enforces 120s cooldown', async () => {
    const updates: Array<{ id: string; patch: Partial<BroadcastJob> }> = [];
    let snapCb: ((jobs: Array<Record<string, unknown>>) => void) | undefined;
    const channel: BroadcastJobChannel = {
      onQueuedSnapshot: (cb) => {
        snapCb = cb;
        return () => undefined;
      },
      updateJob: async (id, patch) => {
        updates.push({ id, patch });
      },
    };
    const { gateway, sendMessage } = makeGateway();
    const sendQueue = new SendQueue({
      minJitterMs: 0,
      maxJitterMs: 0,
      maxPerMinute: 100,
      isCircuitOpen: () => false,
      sleep: async () => undefined,
    });

    let nowMs = new Date('2026-12-25T08:00:00.000Z').getTime();
    const worker = new BroadcastWorker({
      channel,
      groups: makeGroups(['g1', 'g2']),
      gateway,
      sendQueue,
      getDefaultReportGroupId: () => 'ops',
      cooldownMs: 120_000,
      minJitterMs: 0,
      maxJitterMs: 0,
      now: () => new Date(nowMs),
    });

    worker.start();
    expect(snapCb).toBeDefined();

    // Include 1 invalid doc + 1 valid job with 2 allowed & 1 unmonitored group
    await worker.enqueueSnapshot([
      { id: 'bad-doc' },
      makeJob({
        id: 'bc-mix',
        targetGroupIds: ['g1', 'unmonitored-stranger', 'g2'],
      }) as unknown as Record<string, unknown>,
    ]);

    expect(sendMessage).toHaveBeenCalledTimes(2);
    expect(sendMessage).toHaveBeenCalledWith('g1', 'Chốt hàng trước 17:30');
    expect(sendMessage).toHaveBeenCalledWith('g2', 'Chốt hàng trước 17:30');
    const finalPatch = updates.filter((u) => u.id === 'bc-mix').at(-1)?.patch;
    expect(finalPatch?.status).toBe('PARTIAL_FAILED');
    expect(finalPatch?.sentCount).toBe(2);
    expect(finalPatch?.failedCount).toBe(1);
    // Intermediate progress flush happened after 2nd target
    expect(
      updates.some(
        (u) => u.id === 'bc-mix' && u.patch.status === 'RUNNING' && u.patch.results?.length === 2,
      ),
    ).toBe(true);

    // Second real campaign within 120s -> blocked by cooldown
    nowMs += 30_000;
    const cooldownStatus = await worker.executeJob(
      makeJob({ id: 'bc-cool', targetGroupIds: ['g1'] }),
    );
    expect(cooldownStatus).toBe('FAILED');
    expect(sendMessage).toHaveBeenCalledTimes(2);

    // Duplicate ID and non-QUEUED status are skipped; all-unmonitored job -> FAILED
    nowMs += 130_000;
    await worker.enqueueSnapshot([
      makeJob({ id: 'bc-mix', status: 'QUEUED' }) as unknown as Record<string, unknown>,
      makeJob({ id: 'bc-done', status: 'COMPLETED' }) as unknown as Record<string, unknown>,
      makeJob({ id: 'bc-fail-all', targetGroupIds: ['nope-1'] }) as unknown as Record<
        string,
        unknown
      >,
    ]);
    expect(updates.filter((u) => u.id === 'bc-fail-all').at(-1)?.patch.status).toBe('FAILED');

    worker.stop();
  });

  it('stops safely mid-campaign on ZALO_DAILY_QUOTA_EXCEEDED with PARTIAL_FAILED', async () => {
    const updates: Array<Partial<BroadcastJob>> = [];
    const channel: BroadcastJobChannel = {
      onQueuedSnapshot: () => () => undefined,
      updateJob: async (_id, patch) => {
        updates.push(patch);
      },
    };
    const { gateway, sendMessage } = makeGateway();
    let count = 0;
    const sendQueue = new SendQueue({
      minJitterMs: 0,
      maxJitterMs: 0,
      maxPerMinute: 100,
      isCircuitOpen: () => false,
      quotaGuard: {
        canSend: () =>
          count < 1 ? { allowed: true } : { allowed: false, reason: 'ZALO_DAILY_QUOTA_EXCEEDED' },
        recordSuccess: async () => {
          count += 1;
        },
        recordFailure: async () => undefined,
      },
      sleep: async () => undefined,
    });

    const worker = new BroadcastWorker({
      channel,
      groups: makeGroups(['g1', 'g2', 'g3']),
      gateway,
      sendQueue,
      getDefaultReportGroupId: () => 'ops',
      minJitterMs: 0,
      maxJitterMs: 0,
    });

    const st = await worker.executeJob(
      makeJob({ id: 'bc-quota', targetGroupIds: ['g1', 'g2', 'g3'] }),
    );
    expect(st).toBe('PARTIAL_FAILED');
    expect(sendMessage).toHaveBeenCalledTimes(1);
    const last = updates.at(-1);
    expect(last?.sentCount).toBe(1);
    expect(last?.failedCount).toBe(2);
    expect(last?.results?.[2]?.error).toContain('hạn mức');
  });

  it('createFirestoreBroadcastChannel wires query snapshot and merge set', async () => {
    const setSpy = vi.fn(async () => undefined);
    const unsubSpy = vi.fn();
    const fakeDb = {
      collection: () => ({
        where: () => ({
          limit: () => ({
            onSnapshot: (
              onNext: (snap: {
                docs: Array<{ id: string; data: () => Record<string, unknown> }>;
              }) => void,
            ) => {
              onNext({ docs: [{ id: 'j1', data: () => ({ status: 'QUEUED' }) }] });
              return unsubSpy;
            },
          }),
        }),
        doc: () => ({ set: setSpy }),
      }),
    };
    const ch = createFirestoreBroadcastChannel(fakeDb);
    const seen: Array<Record<string, unknown>> = [];
    const unsub = ch.onQueuedSnapshot((docs) => seen.push(...docs));
    expect(seen).toHaveLength(1);
    unsub();
    expect(unsubSpy).toHaveBeenCalledTimes(1);
    await ch.updateJob('j1', { status: 'COMPLETED' });
    expect(setSpy).toHaveBeenCalledWith({ status: 'COMPLETED' }, { merge: true });

    // Stubbed db without onSnapshot
    const stubCh = createFirestoreBroadcastChannel({
      collection: () => ({
        where: () => ({ limit: () => ({}) }),
        doc: () => ({ set: setSpy }),
      }),
    });
    expect(typeof stubCh.onQueuedSnapshot(() => undefined)).toBe('function');
  });
});
