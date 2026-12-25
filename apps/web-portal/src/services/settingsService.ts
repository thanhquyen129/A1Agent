import {
  AllowedCommandSenderSchema,
  AllowedUserSchema,
  AuditLogSchema,
  BotCommandRequestSchema,
  BotRuntimeSettingsSchema,
  ZaloContactsCatalogSchema,
  ZaloGroupsCatalogSchema,
  type AllowedCommandSender,
  type AllowedUser,
  type AuditLog,
  type BotCommandName,
  type BotCommandRequest,
  type BotRuntimeSettings,
  type QuickReplyTemplate,
  type UserRole,
  type ZaloContactsCatalog,
  type ZaloGroupsCatalog,
} from '@a1agent/shared';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';

import { writeAuditLog } from './auditService.js';
import {
  demoAllowedUsers,
  demoAuditLogs,
  demoBotCommands,
  demoBotSettings,
  demoCommandSenders,
  demoZaloContactsCatalog,
  demoZaloGroupsCatalog,
} from './demoStore.js';
import { getFirestoreDb, isDemoModeActive } from './firebase.js';

export const PORTAL_COMMAND_COOLDOWN_SEC: Record<BotCommandName, number> = {
  syncGroups: 60,
  syncContacts: 60,
  sendTestReport: 120,
  runBackupNow: 300,
  sendTestTelegram: 60,
};

export function subscribeZaloGroupsCatalog(
  onData: (catalog: ZaloGroupsCatalog) => void,
  onError: (msg: string) => void,
): Unsubscribe {
  if (isDemoModeActive()) {
    onData(demoZaloGroupsCatalog);
    return () => undefined;
  }
  const db = getFirestoreDb();
  return onSnapshot(
    doc(db, 'system_status', 'zalo_groups'),
    (snap) => {
      if (!snap.exists()) {
        onData(ZaloGroupsCatalogSchema.parse({ workerVersion: 'unknown' }));
        return;
      }
      const parsed = ZaloGroupsCatalogSchema.safeParse(snap.data());
      if (!parsed.success) {
        console.error('[zalo_groups] schema mismatch', parsed.error);
        onError('Không đọc được danh sách nhóm Zalo.');
        return;
      }
      onData(parsed.data);
    },
    (err) => {
      console.error('[zalo_groups]', err);
      onError('Không tải được danh sách nhóm Zalo.');
    },
  );
}

export function subscribeZaloContactsCatalog(
  onData: (catalog: ZaloContactsCatalog) => void,
  onError: (msg: string) => void,
): Unsubscribe {
  if (isDemoModeActive()) {
    onData(demoZaloContactsCatalog);
    return () => undefined;
  }
  const db = getFirestoreDb();
  return onSnapshot(
    doc(db, 'system_status', 'zalo_contacts'),
    (snap) => {
      if (!snap.exists()) {
        onData(ZaloContactsCatalogSchema.parse({ workerVersion: 'unknown' }));
        return;
      }
      const parsed = ZaloContactsCatalogSchema.safeParse(snap.data());
      if (!parsed.success) {
        console.error('[zalo_contacts] schema mismatch', parsed.error);
        onError('Không đọc được danh sách thành viên Zalo.');
        return;
      }
      onData(parsed.data);
    },
    (err) => {
      console.error('[zalo_contacts]', err);
      onError('Không tải được danh sách thành viên Zalo.');
    },
  );
}

export function subscribeBotRuntimeSettings(
  onData: (settings: BotRuntimeSettings) => void,
  onError: (msg: string) => void,
): Unsubscribe {
  if (isDemoModeActive()) {
    onData(demoBotSettings);
    return () => undefined;
  }
  const db = getFirestoreDb();
  return onSnapshot(
    doc(db, 'system_config', 'bot_settings'),
    (snap) => {
      if (!snap.exists()) {
        onData(BotRuntimeSettingsSchema.parse({}));
        return;
      }
      const parsed = BotRuntimeSettingsSchema.safeParse(snap.data());
      if (!parsed.success) {
        console.error('[bot_settings] schema mismatch', parsed.error);
        onError('Dữ liệu lịch báo cáo không hợp lệ.');
        return;
      }
      onData(parsed.data);
    },
    (err) => {
      console.error('[bot_settings]', err);
      onError('Không tải được cấu hình lịch báo cáo.');
    },
  );
}

export async function saveBotRuntimeSettings(
  input: {
    defaultReportGroupId: string | null;
    defaultReportGroupName: string | null;
    autoReportEnabled: boolean;
    reportSchedules: string[];
    dailySendLimit?: number | undefined;
    defaultDormantHours?: number | undefined;
    quickReplyTemplates?: QuickReplyTemplate[] | undefined;
  },
  actorEmail: string,
): Promise<BotRuntimeSettings> {
  const now = new Date().toISOString();
  const rawPayload: Record<string, unknown> = {
    defaultReportGroupId: input.defaultReportGroupId || null,
    defaultReportGroupName: input.defaultReportGroupName || null,
    autoReportEnabled: input.autoReportEnabled,
    reportSchedules: input.reportSchedules,
    updatedAt: now,
    updatedBy: actorEmail,
  };
  if (input.dailySendLimit !== undefined) rawPayload['dailySendLimit'] = input.dailySendLimit;
  if (input.defaultDormantHours !== undefined) {
    rawPayload['defaultDormantHours'] = input.defaultDormantHours;
  }
  if (input.quickReplyTemplates !== undefined) {
    rawPayload['quickReplyTemplates'] = input.quickReplyTemplates;
  }
  const payload = BotRuntimeSettingsSchema.parse(rawPayload);
  const firestorePayload: Record<string, unknown> = {
    defaultReportGroupId: payload.defaultReportGroupId,
    defaultReportGroupName: payload.defaultReportGroupName,
    autoReportEnabled: payload.autoReportEnabled,
    reportSchedules: payload.reportSchedules,
    updatedAt: now,
    updatedBy: actorEmail,
  };
  if (payload.dailySendLimit !== undefined) {
    firestorePayload['dailySendLimit'] = payload.dailySendLimit;
  }
  if (payload.defaultDormantHours !== undefined) {
    firestorePayload['defaultDormantHours'] = payload.defaultDormantHours;
  }
  if (payload.quickReplyTemplates !== undefined) {
    firestorePayload['quickReplyTemplates'] = payload.quickReplyTemplates;
  }

  if (isDemoModeActive()) {
    Object.assign(demoBotSettings, payload);
  } else {
    const db = getFirestoreDb();
    await setDoc(doc(db, 'system_config', 'bot_settings'), firestorePayload);
  }

  await writeAuditLog({
    actorEmail,
    action: 'bot_settings.update',
    entityType: 'bot_settings',
    entityId: 'bot_settings',
    after: {
      defaultReportGroupName: payload.defaultReportGroupName,
      autoReportEnabled: payload.autoReportEnabled,
      reportSchedules: payload.reportSchedules,
      ...(payload.dailySendLimit !== undefined ? { dailySendLimit: payload.dailySendLimit } : {}),
      ...(payload.defaultDormantHours !== undefined
        ? { defaultDormantHours: payload.defaultDormantHours }
        : {}),
    },
    note: 'Cập nhật cấu hình vận hành bot',
  });

  return payload;
}

export function subscribeBotCommands(
  onData: (commands: BotCommandRequest) => void,
  onError: (msg: string) => void,
): Unsubscribe {
  if (isDemoModeActive()) {
    onData({ ...demoBotCommands });
    return () => undefined;
  }
  const db = getFirestoreDb();
  return onSnapshot(
    doc(db, 'system_status', 'bot_commands'),
    (snap) => {
      if (!snap.exists()) {
        onData({});
        return;
      }
      const parsed = BotCommandRequestSchema.safeParse(snap.data());
      if (!parsed.success) {
        console.error('[bot_commands] schema mismatch', parsed.error);
        onError('Không đọc được trạng thái lệnh điều khiển.');
        return;
      }
      onData(parsed.data);
    },
    (err) => {
      console.error('[bot_commands]', err);
      onError('Không kết nối được kênh điều khiển bot.');
    },
  );
}

export async function triggerBotCommand(
  command: BotCommandName,
  actorEmail: string,
): Promise<void> {
  const now = new Date().toISOString();
  const slot = {
    requestedAt: now,
    requestedBy: actorEmail,
    lastResult: 'PENDING' as const,
    lastMessage: null,
    lastError: null,
  };
  if (isDemoModeActive()) {
    demoBotCommands[command] = {
      ...slot,
      lastHandledAt: now,
      lastResult: 'OK',
      lastMessage: 'Đã thực hiện thành công (chế độ Demo).',
    };
    demoBotCommands.lastRequestedBy = actorEmail;
    demoBotCommands.lastRequestedAt = now;
    return;
  }
  const db = getFirestoreDb();
  await setDoc(
    doc(db, 'system_status', 'bot_commands'),
    {
      [command]: slot,
      lastRequestedBy: actorEmail,
      lastRequestedAt: now,
    },
    { merge: true },
  );
}

export async function listAllowedUsers(): Promise<AllowedUser[]> {
  if (isDemoModeActive()) {
    return [...demoAllowedUsers];
  }
  const db = getFirestoreDb();
  const snap = await getDocs(collection(db, 'allowed_users'));
  const out: AllowedUser[] = [];
  snap.forEach((d) => {
    const parsed = AllowedUserSchema.safeParse({ email: d.id, ...d.data() });
    if (parsed.success) out.push(parsed.data);
  });
  return out.sort((a, b) => a.email.localeCompare(b.email));
}

export async function saveAllowedUser(
  input: { email: string; role: UserRole; displayName?: string },
  actorEmail: string,
): Promise<AllowedUser> {
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.displayName?.trim() ?? '';
  const now = new Date().toISOString();
  const docPayload: Record<string, unknown> = {
    email: cleanEmail,
    role: input.role,
    displayName: cleanName,
    updatedAt: now,
    updatedBy: actorEmail,
  };
  const parsed = AllowedUserSchema.parse({ ...docPayload, active: true });

  if (isDemoModeActive()) {
    const idx = demoAllowedUsers.findIndex((u) => u.email === cleanEmail);
    if (idx >= 0) demoAllowedUsers[idx] = parsed;
    else demoAllowedUsers.push(parsed);
  } else {
    const db = getFirestoreDb();
    await setDoc(doc(db, 'allowed_users', cleanEmail), docPayload);
  }

  await writeAuditLog({
    actorEmail,
    action: 'allowed_user.save',
    entityType: 'allowed_user',
    entityId: cleanEmail,
    after: { role: input.role, displayName: cleanName },
  });
  return parsed;
}

export async function removeAllowedUser(email: string, actorEmail: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail === actorEmail.trim().toLowerCase()) {
    throw new Error('Không thể tự xóa tài khoản đang đăng nhập.');
  }
  if (isDemoModeActive()) {
    const idx = demoAllowedUsers.findIndex((u) => u.email === cleanEmail);
    if (idx >= 0) demoAllowedUsers.splice(idx, 1);
  } else {
    const db = getFirestoreDb();
    await deleteDoc(doc(db, 'allowed_users', cleanEmail));
  }
  await writeAuditLog({
    actorEmail,
    action: 'allowed_user.delete',
    entityType: 'allowed_user',
    entityId: cleanEmail,
    note: 'Thu hồi quyền truy cập cổng web',
  });
}

export async function listAllowedCommandSenders(): Promise<AllowedCommandSender[]> {
  if (isDemoModeActive()) {
    return [...demoCommandSenders];
  }
  const db = getFirestoreDb();
  const snap = await getDocs(collection(db, 'allowed_command_senders'));
  const out: AllowedCommandSender[] = [];
  snap.forEach((d) => {
    const parsed = AllowedCommandSenderSchema.safeParse({ senderId: d.id, ...d.data() });
    if (parsed.success) out.push(parsed.data);
  });
  return out;
}

export async function saveAllowedCommandSender(
  input: { senderId: string; displayName?: string; avatarUrl?: string | null },
  actorEmail: string,
): Promise<AllowedCommandSender> {
  const cleanId = input.senderId.trim();
  const now = new Date().toISOString();
  const payload = AllowedCommandSenderSchema.parse({
    senderId: cleanId,
    displayName: input.displayName?.trim() || cleanId,
    avatarUrl: input.avatarUrl ?? null,
    updatedAt: now,
    updatedBy: actorEmail,
  });

  if (isDemoModeActive()) {
    const idx = demoCommandSenders.findIndex((s) => s.senderId === cleanId);
    if (idx >= 0) demoCommandSenders[idx] = payload;
    else demoCommandSenders.push(payload);
  } else {
    const db = getFirestoreDb();
    await setDoc(doc(db, 'allowed_command_senders', cleanId), {
      senderId: payload.senderId,
      displayName: payload.displayName ?? cleanId,
      avatarUrl: payload.avatarUrl ?? null,
      updatedAt: now,
      updatedBy: actorEmail,
    });
  }

  await writeAuditLog({
    actorEmail,
    action: 'command_sender.enable',
    entityType: 'command_sender',
    entityId: cleanId,
    after: { displayName: payload.displayName },
  });
  return payload;
}

export async function removeAllowedCommandSender(
  senderId: string,
  actorEmail: string,
): Promise<void> {
  const cleanId = senderId.trim();
  if (isDemoModeActive()) {
    const idx = demoCommandSenders.findIndex((s) => s.senderId === cleanId);
    if (idx >= 0) demoCommandSenders.splice(idx, 1);
  } else {
    const db = getFirestoreDb();
    await deleteDoc(doc(db, 'allowed_command_senders', cleanId));
  }
  await writeAuditLog({
    actorEmail,
    action: 'command_sender.disable',
    entityType: 'command_sender',
    entityId: cleanId,
  });
}

/** CR-03: Date-bounded + limit(100) query on `audit_logs` (Spark quota safe). */
export async function listAuditLogsByDate(dateIso: string): Promise<AuditLog[]> {
  const startIso = `${dateIso}T00:00:00.000Z`;
  const endIso = `${dateIso}T23:59:59.999Z`;
  if (isDemoModeActive()) {
    return demoAuditLogs.filter((l) => l.at.slice(0, 10) === dateIso).slice(0, 100);
  }
  const db = getFirestoreDb();
  const q = query(
    collection(db, 'audit_logs'),
    where('at', '>=', startIso),
    where('at', '<=', endIso),
    orderBy('at', 'desc'),
    limit(100),
  );
  const snap = await getDocs(q);
  const out: AuditLog[] = [];
  snap.forEach((d) => {
    const parsed = AuditLogSchema.safeParse({ id: d.id, ...d.data() });
    if (parsed.success) out.push(parsed.data);
  });
  return out;
}
