import { beforeEach, describe, expect, it } from 'vitest';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import { setAlertSinkForTests } from '../ops/telegram-alert.js';
import {
  DailyBudgetCircuitBreaker,
  DailyBudgetExceededError,
  resetDailyBudgetCircuitBreakerForTests,
} from './circuit-breaker.js';
import { createGeminiClient } from './gemini-client.js';
import { runParsePipeline } from '../pipeline/parse-pipeline.js';
import { createMockGeminiQueue, createMockSdkAdapter } from '../test-utils/mock-gemini.js';
import { SAMPLE_11 } from '../test-utils/fixtures.js';

beforeEach(() => {
  resetEnvCacheForTests();
  loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    GEMINI_API_KEY: 'k',
    GEMINI_BILLING_TIER: 'free',
    GEMINI_MAX_DAILY_CALLS: '2',
    GEMINI_MAX_DAILY_TOKENS: '50',
  });
  setAlertSinkForTests(async () => undefined);
});

describe('Daily Budget Circuit Breaker (CR-02)', () => {
  it('Test 2.6 — OPEN after GEMINI_MAX_DAILY_CALLS', () => {
    const cb = new DailyBudgetCircuitBreaker(2, 10_000);
    resetDailyBudgetCircuitBreakerForTests(cb);
    cb.recordSuccess({ totalTokenCount: 1 });
    cb.recordSuccess({ totalTokenCount: 1 });
    expect(cb.getState()).toBe('OPEN');
    expect(() => cb.assertCanCall()).toThrow(DailyBudgetExceededError);
  });

  it('Test 2.7 — OPEN after GEMINI_MAX_DAILY_TOKENS + NEEDS_CHECK reason', async () => {
    const cb = new DailyBudgetCircuitBreaker(100, 10);
    resetDailyBudgetCircuitBreakerForTests(cb);
    cb.recordSuccess({ totalTokenCount: 11 });
    expect(cb.getState()).toBe('OPEN');

    const client = createGeminiClient({
      sdk: createMockSdkAdapter(),
      budget: cb,
    });
    await expect(client.parseFreeText('x')).rejects.toBeInstanceOf(DailyBudgetExceededError);

    const queue = createMockGeminiQueue({
      parseFreeText: async () => {
        cb.assertCanCall();
        return { shipments: [] };
      },
    });
    // Force open path through pipeline via client wrapper is enough; also assert reason code:
    const result = await runParsePipeline(
      { groupId: 'g1', sourceMessageId: 'b1', rawText: SAMPLE_11 },
      {
        gemini: {
          ...queue,
          parseFreeText: async () => {
            throw new DailyBudgetExceededError('budget');
          },
        },
      },
    );
    expect(result.shipments[0]!.checkReasons).toContain('AI_DAILY_BUDGET_EXCEEDED');
  });

  it('Test 2.8 — billing tier adjusts concurrency & RPM defaults', () => {
    resetEnvCacheForTests();
    const free = loadEnv({
      NODE_ENV: 'test',
      GEMINI_API_KEY: 'k',
      GEMINI_BILLING_TIER: 'free',
    });
    expect(free.GEMINI_CONCURRENCY).toBe(1);
    expect(free.GEMINI_RPM_LIMIT).toBe(4);

    resetEnvCacheForTests();
    const paid = loadEnv({
      NODE_ENV: 'test',
      GEMINI_API_KEY: 'k',
      GEMINI_BILLING_TIER: 'paid_tier1',
    });
    expect(paid.GEMINI_CONCURRENCY).toBe(3);
    expect(paid.GEMINI_RPM_LIMIT).toBe(30);
  });

  it('rolls day key, sums prompt+candidates tokens, and exposes getUsage', () => {
    let day = '2026-12-11T00:00:00.000Z';
    const cb = new DailyBudgetCircuitBreaker(10, 1000, () => new Date(day));
    cb.recordSuccess({ promptTokenCount: 3, candidatesTokenCount: 4 });
    expect(cb.getUsage().tokens).toBe(7);
    expect(cb.getUsage().calls).toBe(1);
    day = '2026-12-12T00:00:00.000Z';
    expect(cb.getState()).toBe('CLOSED');
    expect(cb.getUsage().calls).toBe(0);
    cb.forceOpen();
    expect(cb.getState()).toBe('OPEN');
    cb.resetForTests();
    expect(cb.getState()).toBe('CLOSED');
  });

  it('zero maxCalls/maxTokens uses 0% ratios without divide-by-zero', () => {
    const cb = new DailyBudgetCircuitBreaker(0, 0);
    cb.recordSuccess({ totalTokenCount: 5 });
    expect(cb.getUsage().calls).toBe(1);
    expect(cb.getState()).toBe('OPEN');
  });

  it('CR-02 — Telegram alert at 80% daily budget threshold (once)', async () => {
    const alerts: string[] = [];
    setAlertSinkForTests(async (m) => {
      alerts.push(m);
    });
    const cb = new DailyBudgetCircuitBreaker(10, 1000);
    // 8/10 calls = 80%
    for (let i = 0; i < 8; i += 1) {
      cb.recordSuccess({ totalTokenCount: 1 });
    }
    await new Promise((r) => setTimeout(r, 20));
    expect(cb.getState()).toBe('CLOSED');
    expect(alerts.some((a) => /budget 80%/i.test(a))).toBe(true);
    const before = alerts.length;
    cb.recordSuccess({ totalTokenCount: 1 }); // 90% — no second 80% alert
    await new Promise((r) => setTimeout(r, 20));
    expect(alerts.filter((a) => /budget 80%/i.test(a)).length).toBe(1);
    expect(alerts.length).toBe(before);
  });
});
