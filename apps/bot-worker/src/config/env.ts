import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  TZ: z.string().default('Asia/Ho_Chi_Minh'),
  GEMINI_API_KEY: z.string().min(1).default('test-key'),
  GEMINI_MODEL_FAST: z.string().min(1).default('gemini-3.5-flash-lite'),
  GEMINI_MODEL_VISION: z.string().min(1).default('gemini-3.8-flash'),
  GEMINI_MODEL_FALLBACK: z.string().min(1).default('gemini-4-hydrogen'),
  GEMINI_RPM_LIMIT: z.coerce.number().int().positive().default(4),
  GEMINI_MAX_RETRIES: z.coerce.number().int().nonnegative().default(3),
  MAX_ATTACHMENT_MB: z.coerce.number().positive().default(20),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_ALERT_CHAT_ID: z.string().optional(),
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
