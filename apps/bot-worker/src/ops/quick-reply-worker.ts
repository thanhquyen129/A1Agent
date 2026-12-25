import {
  formatBotCommandErrorVi,
  QuickReplyRequestSchema,
  type QuickReplyRequest,
} from '@a1agent/shared';
import { type MonitoredGroupsCache } from '../db/monitored-groups-cache.js';
import { type SendQueue } from '../zalo/send-queue.js';
import { type IMessagingGateway } from '../zalo/types.js';
import { createLogger } from './logger.js';

const log = createLogger('quick-reply-worker');

const QUICK_REPLY_GROUP_COOLDOWN_MS = 15_000;
const QUICK_REPLY_MIN_JITTER_MS = 1_500;
const QUICK_REPLY_MAX_JITTER_MS = 4_000;

interface SnapshotUnsubscribe {
  (): void;
}

export interface QuickReplyChannel {
  onQueuedSnapshot(
    onNext: (requests: Array<Record<string, unknown>>) => void,
    onError?: (err: Error) => void,
  ): SnapshotUnsubscribe;
  updateRequest(reqId: string, patch: Partial<QuickReplyRequest>): Promise<void>;
  writeAuditLog(entry: {
    id: string;
    actorEmail: string;
    action: string;
    entityType: 'quick_reply';
    entityId: string;
    at: string;
    after: Record<string, unknown>;
    note: string;
  }): Promise<void>;
}

interface QuickReplyWorkerDeps {
  channel: QuickReplyChannel;
  groups: MonitoredGroupsCache;
  gateway: IMessagingGateway;
  sendQueue: SendQueue;
  getDefaultReportGroupId?: () => string | undefined;
  groupCooldownMs?: number;
  minJitterMs?: number;
  maxJitterMs?: number;
  now?: () => Date;
}

/**
 * CR-04: Quick Reply worker — processes staff replies from Dashboard into whitelisted Zalo groups
 * with per-group 15s anti-spam cooldown, 1.5–4s SendQueue jitter, Daily Quota guard, and audit logging.
 */
export class QuickReplyWorker {
  private unsub: SnapshotUnsubscribe | undefined;
  private readonly seenIds = new Set<string>();
  private readonly lastSentPerGroupMs = new Map<string, number>();

  constructor(private readonly deps: QuickReplyWorkerDeps) {}

  private now(): Date {
    return (this.deps.now ?? (() => new Date()))();
  }

  start(): void {
    this.stop();
    this.unsub = this.deps.channel.onQueuedSnapshot(
      (rawReqs) => {
        void this.handleSnapshot(rawReqs).catch((err: unknown) => {
          log.error({ err }, 'quick_reply_snapshot_failed');
        });
      },
      (err) => log.error({ err }, 'quick_reply_listener_error'),
    );
  }

  stop(): void {
    this.unsub?.();
    this.unsub = undefined;
  }

  async handleSnapshot(rawReqs: Array<Record<string, unknown>>): Promise<void> {
    for (const raw of rawReqs) {
      const parsed = QuickReplyRequestSchema.safeParse(raw);
      if (!parsed.success) {
        log.warn({ issues: parsed.error.issues }, 'quick_reply_invalid_skipped');
        continue;
      }
      const req = parsed.data;
      if (req.status !== 'QUEUED' || this.seenIds.has(req.id)) continue;
      this.seenIds.add(req.id);
      await this.executeRequest(req);
    }
  }

  async executeRequest(req: QuickReplyRequest): Promise<'SENT' | 'FAILED'> {
    const nowDate = this.now();
    const nowIso = nowDate.toISOString();
    const nowMs = nowDate.getTime();
    const defaultReportGroupId = this.deps.getDefaultReportGroupId?.();

    const allowed =
      this.deps.groups.isMonitored(req.groupId) ||
      (Boolean(defaultReportGroupId) && req.groupId === defaultReportGroupId);

    if (!allowed) {
      const err = 'Nhóm không thuộc danh sách đang theo dõi — đã chặn gửi để bảo vệ tài khoản.';
      log.warn({ reqId: req.id, groupId: req.groupId }, 'quick_reply_rejected_not_whitelisted');
      await this.deps.channel.updateRequest(req.id, {
        status: 'FAILED',
        error: err,
        handledAt: nowIso,
      });
      return 'FAILED';
    }

    const cooldownMs = this.deps.groupCooldownMs ?? QUICK_REPLY_GROUP_COOLDOWN_MS;
    const prevMs = this.lastSentPerGroupMs.get(req.groupId) ?? 0;
    if (prevMs > 0 && nowMs - prevMs < cooldownMs) {
      const waitSec = Math.max(1, Math.ceil((cooldownMs - (nowMs - prevMs)) / 1000));
      const err = `Nhóm này vừa được nhắn tin — vui lòng chờ thêm ${waitSec} giây.`;
      await this.deps.channel.updateRequest(req.id, {
        status: 'FAILED',
        error: err,
        handledAt: nowIso,
      });
      return 'FAILED';
    }

    try {
      await this.deps.sendQueue.enqueue(
        () => this.deps.gateway.sendMessage(req.groupId, req.message),
        {
          minJitterMs: this.deps.minJitterMs ?? QUICK_REPLY_MIN_JITTER_MS,
          maxJitterMs: this.deps.maxJitterMs ?? QUICK_REPLY_MAX_JITTER_MS,
          priority: 'normal',
        },
      );
      const handledAt = this.now().toISOString();
      this.lastSentPerGroupMs.set(req.groupId, this.now().getTime());
      await this.deps.channel.updateRequest(req.id, {
        status: 'SENT',
        error: null,
        handledAt,
      });
      await this.deps.channel.writeAuditLog({
        id: `qr_${req.id}`,
        actorEmail: req.requestedBy,
        action: 'quick_reply.send',
        entityType: 'quick_reply',
        entityId: req.shipmentId,
        at: handledAt,
        after: { groupId: req.groupId, awbNumber: req.awbNumber },
        note: req.message.slice(0, 300),
      });
      log.info({ reqId: req.id, groupId: req.groupId, awb: req.awbNumber }, 'quick_reply_sent_ok');
      return 'SENT';
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      log.error({ reqId: req.id, groupId: req.groupId, err }, 'quick_reply_send_failed');
      await this.deps.channel.updateRequest(req.id, {
        status: 'FAILED',
        error: formatBotCommandErrorVi(rawMsg),
        handledAt: this.now().toISOString(),
      });
      return 'FAILED';
    }
  }
}

export function createFirestoreQuickReplyChannel(db: {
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
}): QuickReplyChannel {
  const col = db.collection('quick_reply_requests');
  const auditCol = db.collection('audit_logs');
  return {
    onQueuedSnapshot(onNext, onError) {
      const q = col.where('status', '==', 'QUEUED').limit(20);
      if (typeof q.onSnapshot !== 'function') {
        return () => undefined;
      }
      return q.onSnapshot((snap) => {
        onNext(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, onError);
    },
    async updateRequest(reqId: string, patch: Partial<QuickReplyRequest>): Promise<void> {
      await col.doc(reqId).set({ ...patch }, { merge: true });
    },
    async writeAuditLog(entry): Promise<void> {
      await auditCol.doc(entry.id).set(entry, { merge: true });
    },
  };
}
