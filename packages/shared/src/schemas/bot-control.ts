import { z } from 'zod/v3';

export const CatalogSyncStatusEnum = z.enum(['IDLE', 'SYNCING', 'ERROR']);
export type CatalogSyncStatus = z.infer<typeof CatalogSyncStatusEnum>;

export const ZaloGroupCatalogItemSchema = z.object({
  groupId: z.string().min(1),
  name: z.string().min(1),
  avatarUrl: z.string().nullable().default(null),
  memberCount: z.number().int().nonnegative().default(0),
  updatedAt: z.string().min(1),
});
export type ZaloGroupCatalogItem = z.infer<typeof ZaloGroupCatalogItemSchema>;

/** Document shape for `system_status/zalo_groups` (CR-03 — 1 doc for Spark quota). */
export const ZaloGroupsCatalogSchema = z.object({
  groups: z.array(ZaloGroupCatalogItemSchema).default([]),
  totalCount: z.number().int().nonnegative().default(0),
  syncStatus: CatalogSyncStatusEnum.default('IDLE'),
  lastSyncedAt: z.string().nullable().default(null),
  lastError: z.string().nullable().optional(),
  workerVersion: z.string().min(1),
});
export type ZaloGroupsCatalog = z.infer<typeof ZaloGroupsCatalogSchema>;

export const ZaloContactSourceEnum = z.enum(['GROUP_MEMBER', 'FRIEND']);
export type ZaloContactSource = z.infer<typeof ZaloContactSourceEnum>;

export const ZaloContactCatalogItemSchema = z.object({
  uid: z.string().min(1),
  displayName: z.string().min(1),
  avatarUrl: z.string().nullable().default(null),
  source: ZaloContactSourceEnum,
  groupIds: z.array(z.string()).default([]),
});
export type ZaloContactCatalogItem = z.infer<typeof ZaloContactCatalogItemSchema>;

/** Document shape for `system_status/zalo_contacts` (CR-03 — 1 doc for Spark quota). */
export const ZaloContactsCatalogSchema = z.object({
  contacts: z.array(ZaloContactCatalogItemSchema).default([]),
  totalCount: z.number().int().nonnegative().default(0),
  syncStatus: CatalogSyncStatusEnum.default('IDLE'),
  lastSyncedAt: z.string().nullable().default(null),
  lastError: z.string().nullable().optional(),
  workerVersion: z.string().min(1),
});
export type ZaloContactsCatalog = z.infer<typeof ZaloContactsCatalogSchema>;

export const HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const QuickReplyTemplateSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(500),
});
export type QuickReplyTemplate = z.infer<typeof QuickReplyTemplateSchema>;

export const DEFAULT_QUICK_REPLY_TEMPLATES: QuickReplyTemplate[] = [
  {
    id: 'qr-confirm-ok',
    label: 'Xác nhận đã nhận đơn',
    body: 'LSS đã tiếp nhận vận đơn {awb} ({pieces} kiện, chuyến {flightNumber}). Cảm ơn anh/chị!',
  },
  {
    id: 'qr-verify-info',
    label: 'Nhờ xác nhận lại kiện/cân',
    body: 'Nhờ anh/chị kiểm tra lại giúp LSS số kiện ({pieces} kiện) và trọng lượng của vận đơn {awb} chuyến {flightNumber} ạ.',
  },
  {
    id: 'qr-cutoff-reminder',
    label: 'Nhắc sát giờ bay / chốt hàng',
    body: 'Vận đơn {awb} chuyến {flightNumber} sắp đến giờ chốt hàng, nhờ anh/chị kiểm tra và phản hồi sớm giúp LSS nhé.',
  },
];

/** Fill `{awb}`, `{flightNumber}`, `{pieces}` placeholders in a Quick Reply template. */
export function renderQuickReplyTemplate(
  body: string,
  ctx: { awbNumber: string; flightNumber?: string | undefined; pieces?: number | undefined },
): string {
  const awb = /^NEEDS_CHECK-/i.test(ctx.awbNumber.trim()) ? '(chưa có AWB)' : ctx.awbNumber.trim();
  const flight = ctx.flightNumber?.trim() || '(chưa rõ chuyến)';
  const pieces =
    typeof ctx.pieces === 'number' && Number.isFinite(ctx.pieces) ? String(ctx.pieces) : '0';
  return body
    .replace(/\{awb\}/gi, awb)
    .replace(/\{flightNumber\}/gi, flight)
    .replace(/\{pieces\}/gi, pieces);
}

/** Document shape for `system_config/bot_settings` (CR-03 + CR-04 — dynamic runtime config). */
export const BotRuntimeSettingsSchema = z.object({
  defaultReportGroupId: z.string().nullable().default(null),
  defaultReportGroupName: z.string().nullable().default(null),
  autoReportEnabled: z.boolean().default(true),
  reportSchedules: z
    .array(z.string().regex(HHMM_REGEX, 'Khung giờ phải theo định dạng HH:mm'))
    .min(1)
    .max(3)
    .default(['18:00', '22:00']),
  // CR-04 — anti-ban daily quota, dormant threshold & quick reply templates
  dailySendLimit: z.number().int().min(20).max(300).optional(),
  defaultDormantHours: z.number().int().min(1).max(720).optional(),
  quickReplyTemplates: z.array(QuickReplyTemplateSchema).max(10).optional(),
  updatedAt: z.string().nullable().optional(),
  updatedBy: z.string().nullable().optional(),
});
export type BotRuntimeSettings = z.infer<typeof BotRuntimeSettingsSchema>;

export const BotCommandNameEnum = z.enum([
  'syncGroups',
  'syncContacts',
  'sendTestReport',
  'runBackupNow',
  'sendTestTelegram',
]);
export type BotCommandName = z.infer<typeof BotCommandNameEnum>;

export const BotCommandResultEnum = z.enum(['PENDING', 'OK', 'COOLDOWN', 'ERROR']);
export type BotCommandResult = z.infer<typeof BotCommandResultEnum>;

export const BotCommandSlotSchema = z.object({
  requestedAt: z.string().nullable().default(null),
  requestedBy: z.string().nullable().default(null),
  lastHandledAt: z.string().nullable().optional(),
  lastResult: BotCommandResultEnum.nullable().optional(),
  lastMessage: z.string().nullable().optional(),
  lastError: z.string().nullable().optional(),
});
export type BotCommandSlot = z.infer<typeof BotCommandSlotSchema>;

/** Document shape for `system_status/bot_commands` (CR-03 — 5 commands in 1 doc). */
export const BotCommandRequestSchema = z.object({
  syncGroups: BotCommandSlotSchema.optional(),
  syncContacts: BotCommandSlotSchema.optional(),
  sendTestReport: BotCommandSlotSchema.optional(),
  runBackupNow: BotCommandSlotSchema.optional(),
  sendTestTelegram: BotCommandSlotSchema.optional(),
  lastRequestedBy: z.string().nullable().optional(),
  lastRequestedAt: z.string().nullable().optional(),
});
export type BotCommandRequest = z.infer<typeof BotCommandRequestSchema>;

/** Document shape for `allowed_command_senders/{uid}` (CR-03). */
export const AllowedCommandSenderSchema = z.object({
  senderId: z.string().min(1),
  displayName: z.string().optional(),
  avatarUrl: z.string().nullable().optional(),
  updatedAt: z.string().optional(),
  updatedBy: z.string().optional(),
});
export type AllowedCommandSender = z.infer<typeof AllowedCommandSenderSchema>;

export const BroadcastJobStatusEnum = z.enum([
  'QUEUED',
  'RUNNING',
  'COMPLETED',
  'PARTIAL_FAILED',
  'FAILED',
  'CANCELLED',
]);
export type BroadcastJobStatus = z.infer<typeof BroadcastJobStatusEnum>;

export const BroadcastGroupResultSchema = z.object({
  groupId: z.string().min(1),
  groupName: z.string(),
  ok: z.boolean(),
  error: z.string().optional(),
  sentAt: z.string(),
});
export type BroadcastGroupResult = z.infer<typeof BroadcastGroupResultSchema>;

/** Document shape for `broadcast_jobs/{jobId}` (CR-04 — controlled Partner Broadcast). */
export const BroadcastJobSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().trim().min(1).max(160),
  message: z.string().trim().min(1).max(2000),
  targetGroupIds: z.array(z.string().min(1)).min(1).max(30),
  isTestSend: z.boolean().default(false),
  status: BroadcastJobStatusEnum.default('QUEUED'),
  totalTargets: z.number().int().nonnegative().default(0),
  sentCount: z.number().int().nonnegative().default(0),
  failedCount: z.number().int().nonnegative().default(0),
  results: z.array(BroadcastGroupResultSchema).default([]),
  createdBy: z.string().min(1).max(320),
  createdAt: z.string().min(1),
  startedAt: z.string().nullable().optional(),
  finishedAt: z.string().nullable().optional(),
});
export type BroadcastJob = z.infer<typeof BroadcastJobSchema>;

export const QuickReplyStatusEnum = z.enum(['QUEUED', 'SENT', 'FAILED']);
export type QuickReplyStatus = z.infer<typeof QuickReplyStatusEnum>;

/** Document shape for `quick_reply_requests/{id}` (CR-04 — 1-click reply to monitored group). */
export const QuickReplyRequestSchema = z.object({
  id: z.string().min(1).max(128),
  shipmentId: z.string().min(1).max(256),
  groupId: z.string().min(1).max(128),
  groupName: z.string().max(160).optional(),
  awbNumber: z.string().min(1).max(128),
  message: z.string().trim().min(1).max(500),
  requestedBy: z.string().min(1).max(320),
  requestedAt: z.string().min(1),
  status: QuickReplyStatusEnum.default('QUEUED'),
  error: z.string().nullable().optional(),
  handledAt: z.string().nullable().optional(),
});
export type QuickReplyRequest = z.infer<typeof QuickReplyRequestSchema>;

/** Convert `HH:mm` (e.g. `18:30`) to 5-field daily cron (`30 18 * * *`). */
export function hhmmToCronExpr(hhmm: string): string {
  const match = hhmm.trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match?.[1] || !match[2]) {
    throw new Error(`Invalid HH:mm schedule: ${hhmm}`);
  }
  const hour = Number.parseInt(match[1], 10);
  const minute = Number.parseInt(match[2], 10);
  return `${minute} ${hour} * * *`;
}
