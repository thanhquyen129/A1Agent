import { z } from 'zod';

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    TZ: z.string().default('Asia/Ho_Chi_Minh'),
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
    TELEGRAM_BOT_TOKEN: z.string().optional(),
    TELEGRAM_ALERT_CHAT_ID: z.string().optional(),
  })
  .transform((raw) => {
    const tier = raw.GEMINI_BILLING_TIER;
    const concurrency = raw.GEMINI_CONCURRENCY ?? (tier === 'paid_tier1' ? 3 : 1);
    const rpm = raw.GEMINI_RPM_LIMIT ?? (tier === 'paid_tier1' ? 30 : 4);
    return {
      ...raw,
      GEMINI_CONCURRENCY: concurrency,
      GEMINI_RPM_LIMIT: rpm,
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
