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

/** Document shape for `system_config/bot_settings` (CR-03 — dynamic runtime config). */
export const BotRuntimeSettingsSchema = z.object({
  defaultReportGroupId: z.string().nullable().default(null),
  defaultReportGroupName: z.string().nullable().default(null),
  autoReportEnabled: z.boolean().default(true),
  reportSchedules: z
    .array(z.string().regex(HHMM_REGEX, 'Khung giờ phải theo định dạng HH:mm'))
    .min(1)
    .max(3)
    .default(['18:00', '22:00']),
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
