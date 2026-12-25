import {
  BroadcastJobSchema,
  QuickReplyRequestSchema,
  type BroadcastJob,
  type QuickReplyRequest,
} from '@a1agent/shared';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';

import { writeAuditLog } from './auditService.js';
import {
  demoBroadcastJobs,
  demoGroupName,
  demoQuickReplies,
  demoSystemStatus,
} from './demoStore.js';
import { getFirestoreDb, isDemoModeActive } from './firebase.js';

const demoBroadcastListeners = new Set<() => void>();

function notifyDemoBroadcasts(): void {
  for (const fn of demoBroadcastListeners) fn();
}

export function subscribeBroadcastJobs(
  onData: (jobs: BroadcastJob[]) => void,
  onError: (msg: string) => void,
): Unsubscribe {
  if (isDemoModeActive()) {
    const emit = () => onData([...demoBroadcastJobs].slice(0, 20));
    emit();
    demoBroadcastListeners.add(emit);
    return () => {
      demoBroadcastListeners.delete(emit);
    };
  }
  const db = getFirestoreDb();
  const q = query(collection(db, 'broadcast_jobs'), orderBy('createdAt', 'desc'), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const jobs: BroadcastJob[] = [];
      snap.forEach((d) => {
        const parsed = BroadcastJobSchema.safeParse({ id: d.id, ...d.data() });
        if (parsed.success) jobs.push(parsed.data);
      });
      onData(jobs);
    },
    (err) => {
      console.error('[broadcast_jobs]', err);
      onError('Không tải được lịch sử gửi thông báo.');
    },
  );
}

export async function createBroadcastJob(
  input: {
    title: string;
    message: string;
    targetGroupIds: string[];
    isTestSend: boolean;
  },
  actorEmail: string,
): Promise<BroadcastJob> {
  const now = new Date().toISOString();
  const id = `bc_${crypto.randomUUID()}`;
  const cleanTargets = [
    ...new Set(input.targetGroupIds.map((g) => g.trim()).filter(Boolean)),
  ].slice(0, 30);
  const job = BroadcastJobSchema.parse({
    id,
    title: input.title.trim(),
    message: input.message.trim(),
    targetGroupIds: cleanTargets,
    isTestSend: input.isTestSend,
    status: 'QUEUED',
    totalTargets: cleanTargets.length,
    sentCount: 0,
    failedCount: 0,
    results: [],
    createdBy: actorEmail,
    createdAt: now,
  });

  if (isDemoModeActive()) {
    const completed: BroadcastJob = {
      ...job,
      status: 'COMPLETED',
      sentCount: cleanTargets.length,
      startedAt: now,
      finishedAt: now,
      results: cleanTargets.map((gid) => ({
        groupId: gid,
        groupName: input.isTestSend ? 'Nhóm điều hành (Gửi thử)' : demoGroupName(gid),
        ok: true,
        sentAt: now,
      })),
    };
    demoBroadcastJobs.unshift(completed);
    if (demoSystemStatus.health) {
      demoSystemStatus.health.dailySentCount += cleanTargets.length;
      demoSystemStatus.health.sendSuccessToday += cleanTargets.length;
    }
    notifyDemoBroadcasts();
    return completed;
  }

  const db = getFirestoreDb();
  await setDoc(doc(db, 'broadcast_jobs', id), {
    id: job.id,
    title: job.title,
    message: job.message,
    targetGroupIds: job.targetGroupIds,
    isTestSend: job.isTestSend,
    status: 'QUEUED',
    totalTargets: job.totalTargets,
    sentCount: 0,
    failedCount: 0,
    results: [],
    createdBy: job.createdBy,
    createdAt: job.createdAt,
  });

  await writeAuditLog({
    actorEmail,
    action: input.isTestSend ? 'broadcast_job.test_send' : 'broadcast_job.create',
    entityType: 'broadcast_job',
    entityId: id,
    after: {
      title: job.title,
      targetCount: job.targetGroupIds.length,
      isTestSend: job.isTestSend,
    },
    note: input.isTestSend ? 'Gửi thử thông báo vào nhóm điều hành' : 'Gửi thông báo tới đối tác',
  });

  return job;
}

export async function createQuickReplyRequest(
  input: {
    shipmentId: string;
    groupId: string;
    groupName?: string;
    awbNumber: string;
    message: string;
  },
  actorEmail: string,
): Promise<QuickReplyRequest> {
  const now = new Date().toISOString();
  const id = `qr_${crypto.randomUUID()}`;
  const req = QuickReplyRequestSchema.parse({
    id,
    shipmentId: input.shipmentId,
    groupId: input.groupId,
    ...(input.groupName ? { groupName: input.groupName } : {}),
    awbNumber: input.awbNumber,
    message: input.message.trim(),
    requestedBy: actorEmail,
    requestedAt: now,
    status: 'QUEUED',
  });

  if (isDemoModeActive()) {
    const sent: QuickReplyRequest = {
      ...req,
      status: 'SENT',
      error: null,
      handledAt: now,
    };
    demoQuickReplies.set(id, sent);
    if (demoSystemStatus.health) {
      demoSystemStatus.health.dailySentCount += 1;
      demoSystemStatus.health.sendSuccessToday += 1;
    }
    return sent;
  }

  const db = getFirestoreDb();
  const payload: Record<string, unknown> = {
    id: req.id,
    shipmentId: req.shipmentId,
    groupId: req.groupId,
    awbNumber: req.awbNumber,
    message: req.message,
    requestedBy: req.requestedBy,
    requestedAt: req.requestedAt,
    status: 'QUEUED',
  };
  if (req.groupName) payload['groupName'] = req.groupName;
  await setDoc(doc(db, 'quick_reply_requests', id), payload);
  return req;
}

export function subscribeQuickReplyRequest(
  reqId: string,
  onData: (req: QuickReplyRequest) => void,
  onError: (msg: string) => void,
): Unsubscribe {
  if (isDemoModeActive()) {
    const found = demoQuickReplies.get(reqId);
    if (found) onData(found);
    return () => undefined;
  }
  const db = getFirestoreDb();
  return onSnapshot(
    doc(db, 'quick_reply_requests', reqId),
    (snap) => {
      if (!snap.exists()) return;
      const parsed = QuickReplyRequestSchema.safeParse({ id: snap.id, ...snap.data() });
      if (parsed.success) onData(parsed.data);
    },
    (err) => {
      console.error('[quick_reply_request]', err);
      onError('Không theo dõi được trạng thái gửi tin nhắn.');
    },
  );
}
