import { AuditLogSchema, type AuditLog } from '@a1agent/shared';
import { collection, doc, setDoc } from 'firebase/firestore';

import { getFirestoreDb, isDemoModeActive, isFirebaseConfigured } from './firebase.js';

export interface WriteAuditInput {
  actorEmail: string;
  action: string;
  entityType: AuditLog['entityType'];
  entityId: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  note?: string;
}

export async function writeAuditLog(input: WriteAuditInput): Promise<void> {
  const at = new Date().toISOString();
  const id = crypto.randomUUID();
  const payload: AuditLog = AuditLogSchema.parse({
    id,
    actorEmail: input.actorEmail,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    at,
    ...(input.before ? { before: input.before } : {}),
    ...(input.after ? { after: input.after } : {}),
    ...(input.note ? { note: input.note } : {}),
  });

  if (isDemoModeActive()) {
    // Demo mode: audit payload validated locally; no remote write.
    void payload;
    return;
  }
  if (!isFirebaseConfigured()) {
    throw new Error('Thiếu cấu hình Firebase — không ghi được nhật ký kiểm toán.');
  }

  const db = getFirestoreDb();
  await setDoc(doc(collection(db, 'audit_logs'), id), payload);
}
