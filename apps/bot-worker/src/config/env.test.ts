import { describe, expect, it } from 'vitest';
import { getEnv, loadEnv, resetEnvCacheForTests } from './env.js';

describe('env config', () => {
  it('loads defaults for sprint1 test env', () => {
    resetEnvCacheForTests();
    const env = loadEnv({
      NODE_ENV: 'test',
      GEMINI_API_KEY: 'k',
      GEMINI_MODEL_FAST: 'fast-model',
      GEMINI_MODEL_VISION: 'vision-model',
      GEMINI_MODEL_FALLBACK: 'fallback-model',
      GEMINI_BILLING_TIER: 'free',
    });
    expect(env.GEMINI_MODEL_FAST).toBe('fast-model');
    expect(env.GEMINI_RPM_LIMIT).toBe(4);
    expect(env.GEMINI_CONCURRENCY).toBe(1);
    expect(env.GEMINI_MAX_RETRIES).toBe(3);
    expect(env.GEMINI_MAX_DAILY_CALLS).toBe(500);
    expect(getEnv().GEMINI_MODEL_FAST).toBe('fast-model');
  });

  it('uses verified Gemini 3.x models by default', () => {
    resetEnvCacheForTests();
    const env = loadEnv({
      NODE_ENV: 'test',
      GEMINI_API_KEY: 'k',
    });
    expect(env.GEMINI_MODEL_FAST).toBe('gemini-3.5-flash-lite');
    expect(env.GEMINI_MODEL_VISION).toBe('gemini-3.5-flash-lite');
    expect(env.GEMINI_MODEL_FALLBACK).toBe('gemini-3-flash-preview');
  });

  it('fails fast on invalid enum', () => {
    resetEnvCacheForTests();
    expect(() =>
      loadEnv({
        NODE_ENV: 'nope',
        GEMINI_API_KEY: 'k',
      } as NodeJS.ProcessEnv),
    ).toThrow(/Invalid environment/);
  });
});
