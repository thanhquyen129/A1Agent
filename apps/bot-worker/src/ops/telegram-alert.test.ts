import { afterEach, describe, expect, it } from 'vitest';
import {
  emitTelegramAlert,
  resetAlertSinkForTests,
  setAlertSinkForTests,
} from './telegram-alert.js';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';

afterEach(() => {
  resetAlertSinkForTests();
});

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
    resetAlertSinkForTests();
    await emitTelegramAlert('noop');
  });

  it('default sink emits log when telegram env present', async () => {
    resetEnvCacheForTests();
    loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      GEMINI_API_KEY: 'k',
      TELEGRAM_BOT_TOKEN: 'tok',
      TELEGRAM_ALERT_CHAT_ID: '1',
    });
    resetAlertSinkForTests();
    await emitTelegramAlert('configured');
  });
});
