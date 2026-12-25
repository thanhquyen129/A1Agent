import { describe, expect, it, vi } from 'vitest';
import { type QuickReplyRequest } from '@a1agent/shared';
import { MonitoredGroupsCache } from '../db/monitored-groups-cache.js';
import { SendQueue } from '../zalo/send-queue.js';
import { type IMessagingGateway } from '../zalo/types.js';
import {
  createFirestoreQuickReplyChannel,
  QuickReplyWorker,
  type QuickReplyChannel,
} from './quick-reply-worker.js';

function makeRequest(over: Partial<QuickReplyRequest> = {}): QuickReplyRequest {
  return {
    id: 'qr-1',
    shipmentId: 'ship-1',
    groupId: 'g1',
    awbNumber: '809-11112222',
    message: 'LSS đã tiếp nhận vận đơn 809-11112222.',
    requestedBy: 'staff@lss.vn',
    requestedAt: '2026-12-25T08:00:00.000Z',
    status: 'QUEUED',
    ...over,
  };
}

describe('QuickReplyWorker (CR-04)', () => {
  it('blocks non-whitelisted groups, sends to monitored group + writes audit log, and enforces 15s cooldown', async () => {
    const updates: Array<{ id: string; patch: Partial<QuickReplyRequest> }> = [];
    const audits: Array<Record<string, unknown>> = [];
    const channel: QuickReplyChannel = {
      onQueuedSnapshot: () => () => undefined,
      updateRequest: async (id, patch) => {
        updates.push({ id, patch });
      },
      writeAuditLog: async (entry) => {
        audits.push(entry);
      },
    };
    const sendMessage = vi.fn(async () => 'ok-msg');
    const gateway = {
      initialize: vi.fn(),
      onMessage: vi.fn(),
      sendMessage,
      sendFile: vi.fn(),
      downloadAttachment: vi.fn(),
      disconnect: vi.fn(),
      getStatus: () => 'ONLINE' as const,
    } satisfies IMessagingGateway;
    const groups = new MonitoredGroupsCache();
    groups.seed([
      {
        groupId: 'g1',
        groupName: 'Group 1',
        active: true,
        enabled: true,
        timezone: 'Asia/Ho_Chi_Minh',
        dailyReportEnabled: true,
        excelSheetName: 'G1',
        cutoffTime: '18:00',
        reportRecipientGroupId: '',
      },
    ]);
    const sendQueue = new SendQueue({
      minJitterMs: 0,
      maxJitterMs: 0,
      maxPerMinute: 100,
      isCircuitOpen: () => false,
      sleep: async () => undefined,
    });

    let nowMs = new Date('2026-12-25T08:00:00.000Z').getTime();
    const worker = new QuickReplyWorker({
      channel,
      groups,
      gateway,
      sendQueue,
      getDefaultReportGroupId: () => 'ops-group',
      groupCooldownMs: 15_000,
      minJitterMs: 0,
      maxJitterMs: 0,
      now: () => new Date(nowMs),
    });

    worker.start();
    // Invalid doc skipped + non-QUEUED skipped + unmonitored rejected
    await worker.handleSnapshot([
      { id: 'bad' },
      makeRequest({ id: 'qr-sent', status: 'SENT' }) as unknown as Record<string, unknown>,
      makeRequest({ id: 'qr-bad', groupId: 'unknown-group' }) as unknown as Record<string, unknown>,
      makeRequest({ id: 'qr-bad', groupId: 'unknown-group' }) as unknown as Record<string, unknown>,
    ]);
    expect(sendMessage).not.toHaveBeenCalled();
    expect(updates[0]?.patch.status).toBe('FAILED');

    // Monitored group succeeds + writes audit
    const st1 = await worker.executeRequest(makeRequest({ id: 'qr-ok-1', groupId: 'g1' }));
    expect(st1).toBe('SENT');
    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(audits).toHaveLength(1);
    expect(audits[0]?.['action']).toBe('quick_reply.send');

    // Immediate second message to same group blocked by 15s cooldown
    nowMs += 5_000;
    const stCool = await worker.executeRequest(makeRequest({ id: 'qr-cool', groupId: 'g1' }));
    expect(stCool).toBe('FAILED');
    expect(updates.at(-1)?.patch.error).toContain('chờ thêm');

    // Default report group allowed
    const stOps = await worker.executeRequest(makeRequest({ id: 'qr-ops', groupId: 'ops-group' }));
    expect(stOps).toBe('SENT');
    worker.stop();
  });

  it('handles quota rejection cleanly and wires Firestore channel', async () => {
    const updates: Array<Partial<QuickReplyRequest>> = [];
    const channel: QuickReplyChannel = {
      onQueuedSnapshot: () => () => undefined,
      updateRequest: async (_id, patch) => {
        updates.push(patch);
      },
      writeAuditLog: async () => undefined,
    };
    const groups = new MonitoredGroupsCache();
    groups.seed([
      {
        groupId: 'g1',
        groupName: 'G1',
        active: true,
        enabled: true,
        timezone: 'Asia/Ho_Chi_Minh',
        dailyReportEnabled: true,
        excelSheetName: 'G1',
        cutoffTime: '18:00',
        reportRecipientGroupId: '',
      },
    ]);
    const sendQueue = new SendQueue({
      minJitterMs: 0,
      maxJitterMs: 0,
      maxPerMinute: 100,
      isCircuitOpen: () => false,
      quotaGuard: {
        canSend: () => ({ allowed: false, reason: 'ZALO_DAILY_QUOTA_EXCEEDED' }),
        recordSuccess: async () => undefined,
        recordFailure: async () => undefined,
      },
      sleep: async () => undefined,
    });
    const gateway = {
      initialize: vi.fn(),
      onMessage: vi.fn(),
      sendMessage: vi.fn(),
      sendFile: vi.fn(),
      downloadAttachment: vi.fn(),
      disconnect: vi.fn(),
      getStatus: () => 'ONLINE' as const,
    } satisfies IMessagingGateway;

    const worker = new QuickReplyWorker({
      channel,
      groups,
      gateway,
      sendQueue,
      minJitterMs: 0,
      maxJitterMs: 0,
    });
    const st = await worker.executeRequest(makeRequest({ id: 'qr-q' }));
    expect(st).toBe('FAILED');
    expect(updates[0]?.error).toContain('hạn mức');

    const setSpy = vi.fn(async () => undefined);
    const ch = createFirestoreQuickReplyChannel({
      collection: () => ({
        where: () => ({
          limit: () => ({
            onSnapshot: (onNext) => {
              onNext({ docs: [{ id: 'r1', data: () => ({ status: 'QUEUED' }) }] });
              return () => undefined;
            },
          }),
        }),
        doc: () => ({ set: setSpy }),
      }),
    });
    const seen: Array<Record<string, unknown>> = [];
    ch.onQueuedSnapshot((items) => seen.push(...items))();
    expect(seen).toHaveLength(1);
    await ch.updateRequest('r1', { status: 'SENT' });
    await ch.writeAuditLog({
      id: 'a1',
      actorEmail: 's@lss.vn',
      action: 'quick_reply.send',
      entityType: 'quick_reply',
      entityId: 'ship-1',
      at: '2026-12-25T08:00:00.000Z',
      after: {},
      note: 'ok',
    });
    expect(setSpy).toHaveBeenCalledTimes(2);

    const stubCh = createFirestoreQuickReplyChannel({
      collection: () => ({
        where: () => ({ limit: () => ({}) }),
        doc: () => ({ set: setSpy }),
      }),
    });
    expect(typeof stubCh.onQueuedSnapshot(() => undefined)).toBe('function');
  });
});
