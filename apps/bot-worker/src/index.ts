import { loadEnv } from './config/env.js';
import { createLogger } from './ops/logger.js';

/**
 * Sprint 1 entrypoint — domain/parser foundation only.
 * Zalo listener + Firestore wiring arrive in Sprint 2.
 */
export function bootstrapBotWorker(): void {
  const env = loadEnv();
  const log = createLogger('bot-worker');
  log.info(
    {
      nodeEnv: env.NODE_ENV,
      geminiModels: {
        fast: env.GEMINI_MODEL_FAST,
        vision: env.GEMINI_MODEL_VISION,
        fallback: env.GEMINI_MODEL_FALLBACK,
      },
      rpm: env.GEMINI_RPM_LIMIT,
    },
    'a1agent_sprint1_parser_foundation_ready',
  );
}

if (process.env['VITEST'] !== 'true' && process.argv[1]?.includes('index')) {
  bootstrapBotWorker();
}
