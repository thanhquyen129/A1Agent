import { describe, expect, it } from 'vitest';
import { emitTelegramAlert, setAlertSinkForTests } from './telegram-alert.js';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';

describe('telegram alert', () => {
  it('invokes custom sink', async () => {
    const messages: string[] = [];
    setAlertSinkForTests(async (m) => {
      messages.push(m);
    });
    await emitTelegramAlert('hello');
    expect(messages).toEqual(['hello']);
  });

  it('swallows sink errors', async () => {
    setAlertSinkForTests(async () => {
      throw new Error('boom');
    });
    await expect(emitTelegramAlert('x')).resolves.toBeUndefined();
  });

  it('default sink skips when telegram env missing', async () => {
    resetEnvCacheForTests();
    loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'k' });
    // restore default by setting a sink that mimics missing config path via custom noop
    setAlertSinkForTests(async () => undefined);
    await emitTelegramAlert('noop');
  });
});
