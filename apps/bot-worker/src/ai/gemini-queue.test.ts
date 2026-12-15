import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import { setAlertSinkForTests } from '../ops/telegram-alert.js';
import { createGeminiQueue } from './gemini-queue.js';
import { GeminiQuotaExceededError, GeminiTransientError } from './gemini-types.js';
import { createAlways429Client, createMockGeminiClient } from '../test-utils/mock-gemini.js';

beforeAll(() => {
  resetEnvCacheForTests();
  loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    GEMINI_API_KEY: 'test',
    GEMINI_MAX_RETRIES: '2',
    GEMINI_RPM_LIMIT: '4',
  });
});

describe('gemini queue', () => {
  it('retries transient 429 then succeeds', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    let calls = 0;
    const client = createMockGeminiClient({
      parseFreeText: async () => {
        calls += 1;
        if (calls < 2) {
          throw new GeminiTransientError('Gemini HTTP 429', 429);
        }
        return {
          shipments: [
            {
              billName: 'X',
              route: 'HAN-DAD',
              flightNumber: '9G905',
              flightTime: '05:45',
              flightDate: '2026-12-11',
              awbNumber: '809-20120001',
              cargoType: 'HTT',
              pieces: 1,
              weightKg: 1,
              securityFeeVnd: 0,
            },
          ],
        };
      },
    });
    const queue = createGeminiQueue(client);
    const result = await queue.parseFreeText('hi');
    expect(result.shipments).toHaveLength(1);
    expect(calls).toBe(2);
    vi.restoreAllMocks();
  });

  it('throws GeminiQuotaExceededError after max retries', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const alerts: string[] = [];
    setAlertSinkForTests(async (m) => {
      alerts.push(m);
    });
    const queue = createGeminiQueue(createAlways429Client());
    await expect(queue.parseFreeText('x')).rejects.toBeInstanceOf(GeminiQuotaExceededError);
    vi.restoreAllMocks();
  });

  it('rethrows DailyBudgetExceededError without retry', async () => {
    const { DailyBudgetExceededError } = await import('./circuit-breaker.js');
    const budgetQ = createGeminiQueue(
      createMockGeminiClient({
        parseFreeText: async () => {
          throw new DailyBudgetExceededError('budget');
        },
      }),
    );
    await expect(budgetQ.parseFreeText('b')).rejects.toBeInstanceOf(DailyBudgetExceededError);
  });

  it('delegates mapExcelColumns / parseVision / suggestTemplateFromSample', async () => {
    const queue = createGeminiQueue(createMockGeminiClient({}));

    const cols = await queue.mapExcelColumns('{}');
    expect(cols.awbNumber).toBe('AWB');
    const vision = await queue.parseVision({
      prompt: 'p',
      mimeType: 'image/jpeg',
      data: Buffer.from('x'),
    });
    expect(vision.shipments).toEqual([]);
    const suggested = await queue.suggestTemplateFromSample('Bill: X');
    expect(suggested.name).toBe('Suggested');
    expect(queue.consecutive429).toBe(0);
  });
});
