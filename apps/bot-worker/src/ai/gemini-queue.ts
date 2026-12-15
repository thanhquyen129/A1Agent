import PQueue from 'p-queue';
import { getEnv } from '../config/env.js';
import { createLogger } from '../ops/logger.js';
import { emitTelegramAlert } from '../ops/telegram-alert.js';
import { DailyBudgetExceededError } from './circuit-breaker.js';
import { type GeminiClient } from './gemini-client.js';
import {
  GeminiQuotaExceededError,
  GeminiTransientError,
  type GeminiColumnMap,
  type GeminiParseResponse,
  type GeminiSuggestedTemplate,
} from './gemini-types.js';

const log = createLogger('gemini-queue');

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function jitterBackoff(attempt: number): number {
  const base = Math.min(30_000, 500 * 2 ** attempt);
  const jitter = Math.floor(Math.random() * 250);
  return base + jitter;
}

export interface GeminiQueue {
  parseFreeText(prompt: string): Promise<GeminiParseResponse>;
  mapExcelColumns(headerAndSamples: string): Promise<GeminiColumnMap>;
  parseVision(params: {
    prompt: string;
    mimeType: string;
    data: Buffer;
  }): Promise<GeminiParseResponse>;
  suggestTemplateFromSample(sampleMessage: string): Promise<Partial<GeminiSuggestedTemplate>>;
  readonly consecutive429: number;
}

export function createGeminiQueue(client: GeminiClient): GeminiQueue {
  const env = getEnv();
  const queue = new PQueue({
    concurrency: env.GEMINI_CONCURRENCY,
    interval: 60_000,
    intervalCap: env.GEMINI_RPM_LIMIT,
  });

  let consecutive429 = 0;

  async function withRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= env.GEMINI_MAX_RETRIES; attempt += 1) {
      try {
        const result = await queue.add(fn);
        if (result === undefined) {
          throw new Error(`${label}: queue returned undefined`);
        }
        consecutive429 = 0;
        return result;
      } catch (err) {
        lastError = err;
        if (err instanceof DailyBudgetExceededError) {
          throw err;
        }
        if (err instanceof GeminiTransientError) {
          consecutive429 += 1;
          log.warn(
            { err, attempt, consecutive429, label, statusCode: err.statusCode },
            'gemini_transient_retry',
          );
          if (consecutive429 >= 5) {
            await emitTelegramAlert(
              `A1Agent: Gemini 429/503 storm (consecutive=${consecutive429}) — ${label}`,
            );
          }
          if (attempt < env.GEMINI_MAX_RETRIES) {
            await sleep(jitterBackoff(attempt));
            continue;
          }
          throw new GeminiQuotaExceededError(
            `Gemini retries exhausted for ${label} after HTTP ${err.statusCode}`,
          );
        }
        throw err;
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  return {
    get consecutive429() {
      return consecutive429;
    },
    parseFreeText(prompt: string) {
      return withRetry('parseFreeText', () => client.parseFreeText(prompt));
    },
    mapExcelColumns(headerAndSamples: string) {
      return withRetry('mapExcelColumns', () => client.mapExcelColumns(headerAndSamples));
    },
    parseVision(params) {
      return withRetry('parseVision', () => client.parseVision(params));
    },
    suggestTemplateFromSample(sampleMessage: string) {
      return withRetry('suggestTemplateFromSample', () =>
        client.suggestTemplateFromSample(sampleMessage),
      );
    },
  };
}
