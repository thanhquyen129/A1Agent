import { z } from 'zod/v3';

export const ZaloBotRuntimeStatusEnum = z.enum([
  'OFFLINE',
  'AWAITING_QR',
  'ONLINE',
  'CIRCUIT_OPEN',
  'DEGRADED',
]);
export type ZaloBotRuntimeStatus = z.infer<typeof ZaloBotRuntimeStatusEnum>;

export const GeminiBillingTierEnum = z.enum(['free', 'paid_tier1']);
export type GeminiBillingTier = z.infer<typeof GeminiBillingTierEnum>;

export const BotHealthStateEnum = z.enum(['HEALTHY', 'NEAR_LIMIT', 'OVER_LIMIT', 'DISCONNECTED']);
export type BotHealthState = z.infer<typeof BotHealthStateEnum>;

/** CR-04 — account health & daily outbound quota summary embedded in `system_status/zalo_bot`. */
export const BotHealthSchema = z.object({
  state: BotHealthStateEnum.default('DISCONNECTED'),
  dailySentCount: z.number().int().nonnegative().default(0),
  dailySendLimit: z.number().int().positive().default(150),
  quotaDateKey: z.string().default(''),
  sendSuccessToday: z.number().int().nonnegative().default(0),
  sendFailedToday: z.number().int().nonnegative().default(0),
  disconnectsToday: z.number().int().nonnegative().default(0),
  lastInboundAt: z.string().nullable().default(null),
  lastOutboundAt: z.string().nullable().default(null),
});
export type BotHealth = z.infer<typeof BotHealthSchema>;

/** Document shape for `system_status/zalo_bot` (Sprint 2 + CR-02 + CR-03 + CR-04). */
export const SystemStatusSchema = z.object({
  status: ZaloBotRuntimeStatusEnum.default('OFFLINE'),
  zaloConnected: z.boolean().default(false),
  qrBase64: z.string().nullable().optional(),
  qrUpdatedAt: z.string().nullable().optional(),
  sessionRestoredAt: z.string().nullable().optional(),
  lastHeartbeatAt: z.string().nullable().default(null),
  lastQrRequiredAt: z.string().nullable().default(null),
  lastError: z.string().nullable().optional(),
  consecutiveGemini429: z.number().int().nonnegative().default(0),
  outboundCircuitOpen: z.boolean().default(false),
  workerVersion: z.string().min(1),
  notes: z.array(z.string()).default([]),
  // CR-02 — Gemini quota / billing telemetry
  geminiBillingTier: GeminiBillingTierEnum.default('free'),
  geminiCallsToday: z.number().int().nonnegative().default(0),
  geminiTokensToday: z.number().int().nonnegative().default(0),
  geminiDailyCallLimit: z.number().int().positive().default(500),
  geminiDailyTokenLimit: z.number().int().positive().default(1_500_000),
  budgetCircuitOpen: z.boolean().default(false),
  // CR-03 — latest Drive backup metadata shown in System tab
  lastBackupAt: z.string().nullable().optional(),
  lastBackupFileName: z.string().nullable().optional(),
  lastBackupFolderUrl: z.string().nullable().optional(),
  // CR-04 — account health & daily outbound quota
  health: BotHealthSchema.optional(),
});
export type SystemStatus = z.infer<typeof SystemStatusSchema>;
