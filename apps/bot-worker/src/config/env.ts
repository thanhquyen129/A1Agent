import { z } from 'zod';

const hex64 = z
  .string()
  .regex(/^[0-9a-fA-F]{64}$/, 'SESSION_ENCRYPTION_KEY must be 64 hex chars (32 bytes)');

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    TZ: z.string().default('Asia/Ho_Chi_Minh'),
    WORKER_VERSION: z.string().default('0.2.0'),

    GEMINI_API_KEY: z.string().min(1).default('test-key'),
    GEMINI_BILLING_TIER: z.enum(['free', 'paid_tier1']).default('free'),
    GEMINI_CONCURRENCY: z.coerce.number().int().positive().optional(),
    GEMINI_MODEL_FAST: z.string().min(1).default('gemini-2.5-flash'),
    GEMINI_MODEL_VISION: z.string().min(1).default('gemini-2.5-flash'),
    GEMINI_MODEL_FALLBACK: z.string().min(1).default('gemini-2.5-pro'),
    GEMINI_RPM_LIMIT: z.coerce.number().int().positive().optional(),
    GEMINI_MAX_RETRIES: z.coerce.number().int().nonnegative().default(3),
    GEMINI_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
    GEMINI_DOCUMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
    GEMINI_MAX_DAILY_CALLS: z.coerce.number().int().positive().default(500),
    GEMINI_MAX_DAILY_TOKENS: z.coerce.number().int().positive().default(1_500_000),
    MAX_ATTACHMENT_MB: z.coerce.number().positive().default(20),

    SESSION_ENCRYPTION_KEY: hex64.default(
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    ),
    ZALO_SESSION_FILE: z.string().min(1).default('./data/zalo-session.enc'),
    ZALO_SEND_MIN_JITTER_MS: z.coerce.number().int().positive().default(1500),
    ZALO_SEND_MAX_JITTER_MS: z.coerce.number().int().positive().default(4000),
    ZALO_SEND_MAX_PER_MIN: z.coerce.number().int().positive().default(10),

    FIREBASE_PROJECT_ID: z.string().optional(),
    FIREBASE_SERVICE_ACCOUNT_BASE64: z.string().optional(),
    GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),

    GOOGLE_DRIVE_CLIENT_ID: z.string().optional(),
    GOOGLE_DRIVE_CLIENT_SECRET: z.string().optional(),
    GOOGLE_DRIVE_REFRESH_TOKEN: z.string().optional(),
    GOOGLE_DRIVE_ROOT_FOLDER_ID: z.string().optional(),
    // Aliases matching .env.example
    GDRIVE_CLIENT_ID: z.string().optional(),
    GDRIVE_CLIENT_SECRET: z.string().optional(),
    GDRIVE_REFRESH_TOKEN: z.string().optional(),
    GDRIVE_VAULT_ROOT_FOLDER_ID: z.string().optional(),

    HEALTH_BIND_HOST: z.string().default('127.0.0.1'),
    HEALTH_BIND_PORT: z.coerce.number().int().positive().default(3099),

    CRON_DAILY_REPORT_SCHEDULES: z.string().default('0 18 * * *,0 22 * * *'),
    DEFAULT_REPORT_GROUP_ID: z.string().optional(),

    TELEGRAM_BOT_TOKEN: z.string().optional(),
    TELEGRAM_ALERT_CHAT_ID: z.string().optional(),
  })
  .superRefine((raw, ctx) => {
    if (raw.ZALO_SEND_MIN_JITTER_MS > raw.ZALO_SEND_MAX_JITTER_MS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'ZALO_SEND_MIN_JITTER_MS must be <= ZALO_SEND_MAX_JITTER_MS',
      });
    }
  })
  .transform((raw) => {
    const tier = raw.GEMINI_BILLING_TIER;
    const concurrency = raw.GEMINI_CONCURRENCY ?? (tier === 'paid_tier1' ? 3 : 1);
    const rpm = raw.GEMINI_RPM_LIMIT ?? (tier === 'paid_tier1' ? 30 : 4);
    return {
      ...raw,
      GEMINI_CONCURRENCY: concurrency,
      GEMINI_RPM_LIMIT: rpm,
      GOOGLE_DRIVE_CLIENT_ID: raw.GOOGLE_DRIVE_CLIENT_ID ?? raw.GDRIVE_CLIENT_ID,
      GOOGLE_DRIVE_CLIENT_SECRET: raw.GOOGLE_DRIVE_CLIENT_SECRET ?? raw.GDRIVE_CLIENT_SECRET,
      GOOGLE_DRIVE_REFRESH_TOKEN: raw.GOOGLE_DRIVE_REFRESH_TOKEN ?? raw.GDRIVE_REFRESH_TOKEN,
      GOOGLE_DRIVE_ROOT_FOLDER_ID:
        raw.GOOGLE_DRIVE_ROOT_FOLDER_ID ?? raw.GDRIVE_VAULT_ROOT_FOLDER_ID,
    };
  });

export type BotEnv = z.infer<typeof EnvSchema>;

let cached: BotEnv | undefined;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): BotEnv {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.message}`);
  }
  cached = parsed.data;
  return parsed.data;
}

export function getEnv(): BotEnv {
  if (!cached) {
    return loadEnv();
  }
  return cached;
}

export function resetEnvCacheForTests(): void {
  cached = undefined;
}
