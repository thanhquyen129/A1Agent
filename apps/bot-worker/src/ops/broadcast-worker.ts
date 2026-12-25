import {
  BroadcastJobSchema,
  formatBotCommandErrorVi,
  type BroadcastGroupResult,
  type BroadcastJob,
  type BroadcastJobStatus,
} from '@a1agent/shared';
import { type MonitoredGroupsCache } from '../db/monitored-groups-cache.js';
import { type SendQueue } from '../zalo/send-queue.js';
import { type IMessagingGateway } from '../zalo/types.js';
import { createLogger } from './logger.js';

const log = createLogger('broadcast-worker');

const MAX_BROADCAST_TARGETS = 30;
const REAL_BROADCAST_COOLDOWN_MS = 120_000;
const BROADCAST_MIN_JITTER_MS = 3_000;
const BROADCAST_MAX_JITTER_MS = 6_000;
const PROGRESS_FLUSH_EVERY = 2;

interface SnapshotUnsubscribe {
  (): void;
}

export interface BroadcastJobChannel {
  onQueuedSnapshot(
    onNext: (jobs: Array<Record<string, unknown>>) => void,
    onError?: (err: Error) => void,
  ): SnapshotUnsubscribe;
  updateJob(jobId: string, patch: Partial<BroadcastJob>): Promise<void>;
}

interface BroadcastWorkerDeps {
  channel: BroadcastJobChannel;
  groups: MonitoredGroupsCache;
  gateway: IMessagingGateway;
  sendQueue: SendQueue;
  getDefaultReportGroupId: () => string | undefined;
  cooldownMs?: number;
  minJitterMs?: number;
  maxJitterMs?: number;
  now?: () => Date;
}

/**
 * CR-04: Controlled Partner Broadcast worker.
 * Strictly sends ONLY to active monitored groups (or defaultReportGroupId for test sends),
 * sequentially through SendQueue (3–6s jitter), max 30 targets, 120s real campaign cooldown,
 * stops safely on OVER_LIMIT with PARTIAL_FAILED.
 */
export class BroadcastWorker {
  private unsub: SnapshotUnsubscribe | undefined;
  private busy = false;
  private readonly pendingQueue: BroadcastJob[] = [];
  private readonly seenIds = new Set<string>();
  private lastRealCampaignAtMs = 0;

  constructor(private readonly deps: BroadcastWorkerDeps) {}

  private now(): Date {
    return (this.deps.now ?? (() => new Date()))();
  }

  start(): void {
    this.stop();
    this.unsub = this.deps.channel.onQueuedSnapshot(
      (rawJobs) => {
        void this.enqueueSnapshot(rawJobs).catch((err: unknown) => {
          log.error({ err }, 'broadcast_snapshot_error');
        });
      },
      (err) => log.error({ err }, 'broadcast_listener_error'),
    );
  }

  stop(): void {
    this.unsub?.();
    this.unsub = undefined;
  }

  async enqueueSnapshot(rawJobs: Array<Record<string, unknown>>): Promise<void> {
    const valid: BroadcastJob[] = [];
    for (const raw of rawJobs) {
      const parsed = BroadcastJobSchema.safeParse(raw);
      if (!parsed.success) {
        log.warn({ issues: parsed.error.issues }, 'broadcast_job_invalid_skipped');
        continue;
      }
      if (parsed.data.status !== 'QUEUED') continue;
      if (this.seenIds.has(parsed.data.id)) continue;
      this.seenIds.add(parsed.data.id);
      valid.push(parsed.data);
    }
    valid.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    this.pendingQueue.push(...valid);
    await this.drainQueue();
  }

  private async drainQueue(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      while (this.pendingQueue.length > 0) {
        const job = this.pendingQueue.shift();
        if (!job) break;
        await this.executeJob(job);
      }
    } finally {
      this.busy = false;
    }
  }

  async executeJob(job: BroadcastJob): Promise<BroadcastJobStatus> {
    const startedAt = this.now().toISOString();
    const defaultReportGroupId = this.deps.getDefaultReportGroupId();
    const cooldownMs = this.deps.cooldownMs ?? REAL_BROADCAST_COOLDOWN_MS;
    const minJitterMs = this.deps.minJitterMs ?? BROADCAST_MIN_JITTER_MS;
    const maxJitterMs = this.deps.maxJitterMs ?? BROADCAST_MAX_JITTER_MS;

    // Test send: strictly send ONLY to defaultReportGroupId
    if (job.isTestSend) {
      if (!defaultReportGroupId) {
        const err = 'Chưa chọn nhóm điều hành nhận tin thử nghiệm trong mục Cài đặt.';
        await this.deps.channel.updateJob(job.id, {
          status: 'FAILED',
          startedAt,
          finishedAt: this.now().toISOString(),
          totalTargets: 1,
          sentCount: 0,
          failedCount: 1,
          results: [
            {
              groupId: job.targetGroupIds[0] ?? 'unknown',
              groupName: 'Nhóm điều hành',
              ok: false,
              error: err,
              sentAt: this.now().toISOString(),
            },
          ],
        });
        return 'FAILED';
      }
      const targetIds = [defaultReportGroupId];
      return this.runTargets(job, targetIds, startedAt, minJitterMs, maxJitterMs, true);
    }

    // Real campaign cooldown (120s)
    const nowMs = this.now().getTime();
    if (this.lastRealCampaignAtMs > 0 && nowMs - this.lastRealCampaignAtMs < cooldownMs) {
      const waitSec = Math.max(
        1,
        Math.ceil((cooldownMs - (nowMs - this.lastRealCampaignAtMs)) / 1000),
      );
      const err = `Vui lòng chờ thêm ${waitSec} giây giữa hai đợt gửi thông báo.`;
      await this.deps.channel.updateJob(job.id, {
        status: 'FAILED',
        startedAt,
        finishedAt: this.now().toISOString(),
        totalTargets: job.targetGroupIds.length,
        sentCount: 0,
        failedCount: job.targetGroupIds.length,
        results: [
          {
            groupId: job.targetGroupIds[0] ?? 'cooldown',
            groupName: 'Hệ thống chống spam',
            ok: false,
            error: err,
            sentAt: this.now().toISOString(),
          },
        ],
      });
      return 'FAILED';
    }

    const uniqueTargets = [...new Set(job.targetGroupIds)].slice(0, MAX_BROADCAST_TARGETS);
    const status = await this.runTargets(
      job,
      uniqueTargets,
      startedAt,
      minJitterMs,
      maxJitterMs,
      false,
    );
    this.lastRealCampaignAtMs = this.now().getTime();
    return status;
  }

  private async runTargets(
    job: BroadcastJob,
    targetIds: string[],
    startedAt: string,
    minJitterMs: number,
    maxJitterMs: number,
    isTestSend: boolean,
  ): Promise<BroadcastJobStatus> {
    await this.deps.channel.updateJob(job.id, {
      status: 'RUNNING',
      startedAt,
      totalTargets: targetIds.length,
      sentCount: 0,
      failedCount: 0,
      results: [],
    });

    const results: BroadcastGroupResult[] = [];
    let sentCount = 0;
    let failedCount = 0;
    let quotaStopped = false;

    const textPayload = isTestSend ? `[GỬI THỬ] ${job.message}` : job.message;

    for (let i = 0; i < targetIds.length; i += 1) {
      const groupId = targetIds[i]!;
      const group = this.deps.groups.get(groupId);
      const groupName = group?.groupName ?? (isTestSend ? 'Nhóm điều hành' : groupId);

      if (quotaStopped) {
        failedCount += 1;
        results.push({
          groupId,
          groupName,
          ok: false,
          error: 'Đã chạm hạn mức gửi tin an toàn trong ngày.',
          sentAt: this.now().toISOString(),
        });
      } else if (!isTestSend && !this.deps.groups.isMonitored(groupId)) {
        // Strict anti-ban whitelist: non-test MUST be in active monitored_groups
        failedCount += 1;
        log.warn({ jobId: job.id, groupId }, 'broadcast_target_rejected_not_whitelisted');
        results.push({
          groupId,
          groupName,
          ok: false,
          error: 'Nhóm không nằm trong danh sách đang theo dõi.',
          sentAt: this.now().toISOString(),
        });
      } else {
        try {
          await this.deps.sendQueue.enqueue(
            () => this.deps.gateway.sendMessage(groupId, textPayload),
            { minJitterMs, maxJitterMs, priority: 'normal' },
          );
          sentCount += 1;
          results.push({
            groupId,
            groupName,
            ok: true,
            sentAt: this.now().toISOString(),
          });
        } catch (err) {
          const rawMsg = err instanceof Error ? err.message : String(err);
          log.warn({ jobId: job.id, groupId, err }, 'broadcast_send_target_failed');
          failedCount += 1;
          if (/ZALO_DAILY_QUOTA_EXCEEDED/i.test(rawMsg)) {
            quotaStopped = true;
          }
          results.push({
            groupId,
            groupName,
            ok: false,
            error: formatBotCommandErrorVi(rawMsg),
            sentAt: this.now().toISOString(),
          });
        }
      }

      if ((i + 1) % PROGRESS_FLUSH_EVERY === 0 && i + 1 < targetIds.length) {
        await this.deps.channel.updateJob(job.id, {
          status: 'RUNNING',
          sentCount,
          failedCount,
          results: [...results],
        });
      }
    }

    let finalStatus: BroadcastJobStatus = 'COMPLETED';
    if (failedCount > 0 && sentCount > 0) {
      finalStatus = 'PARTIAL_FAILED';
    } else if (failedCount > 0 && sentCount === 0) {
      finalStatus = 'FAILED';
    }

    await this.deps.channel.updateJob(job.id, {
      status: finalStatus,
      sentCount,
      failedCount,
      results,
      finishedAt: this.now().toISOString(),
    });
    log.info(
      { jobId: job.id, isTestSend, status: finalStatus, sentCount, failedCount },
      'broadcast_job_finished',
    );
    return finalStatus;
  }
}

export function createFirestoreBroadcastChannel(db: {
  collection: (name: string) => {
    where: (
      field: string,
      op: string,
      value: unknown,
    ) => {
      limit: (n: number) => {
        onSnapshot?: (
          onNext: (snap: {
            docs: Array<{ id: string; data: () => Record<string, unknown> }>;
          }) => void,
          onError?: (err: Error) => void,
        ) => SnapshotUnsubscribe;
      };
    };
    doc: (id: string) => {
      set: (data: Record<string, unknown>, opts?: { merge?: boolean }) => Promise<unknown>;
    };
  };
}): BroadcastJobChannel {
  const col = db.collection('broadcast_jobs');
  return {
    onQueuedSnapshot(onNext, onError) {
      const q = col.where('status', '==', 'QUEUED').limit(10);
      if (typeof q.onSnapshot !== 'function') {
        return () => undefined;
      }
      return q.onSnapshot((snap) => {
        onNext(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, onError);
    },
    async updateJob(jobId: string, patch: Partial<BroadcastJob>): Promise<void> {
      await col.doc(jobId).set({ ...patch }, { merge: true });
    },
  };
}
