import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import { installProcessFaultAlerts } from './graceful-shutdown.js';
import {
  alertBudgetThreshold,
  alertProcessCrash,
  alertRateLimitStorm,
  alertZaloQrRequired,
  emitTelegramAlert,
  installTelegramAlertTransport,
  resetAlertSinkForTests,
  setAlertSinkForTests,
} from './alertService.js';

describe('alertService (P1.2)', () => {
  const alerts: string[] = [];

  beforeEach(() => {
    alerts.length = 0;
    resetEnvCacheForTests();
    loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
    setAlertSinkForTests(async (message) => {
      alerts.push(message);
    });
  });

  afterEach(() => {
    resetAlertSinkForTests();
    vi.restoreAllMocks();
  });

  it('alerts Zalo QR required', async () => {
    await alertZaloQrRequired();
    expect(alerts.some((a) => /QR|AWAITING_QR/i.test(a))).toBe(true);
  });

  it('alerts rate-limit storm (429 / quota ×5 in 5 minutes)', async () => {
    await alertRateLimitStorm('gemini', 5);
    expect(alerts.some((a) => /rate-limit storm/i.test(a) && /5/.test(a))).toBe(true);
  });

  it('alerts process crash and budget threshold', async () => {
    await alertProcessCrash('boom');
    await alertBudgetThreshold(80, 80, 800);
    expect(alerts.some((a) => /process fault/i.test(a))).toBe(true);
    expect(alerts.some((a) => /budget 80%/i.test(a))).toBe(true);
  });

  it('alerts on unhandledRejection and uncaughtException', async () => {
    installProcessFaultAlerts(alertProcessCrash);
    process.emit('unhandledRejection', new Error('boom-rej'), Promise.resolve());
    process.emit('uncaughtException', new Error('boom-exc'));
    await new Promise((r) => setTimeout(r, 20));
    expect(alerts.some((a) => /unhandledRejection/i.test(a))).toBe(true);
    expect(alerts.some((a) => /uncaughtException/i.test(a))).toBe(true);
  });

  it('installTelegramAlertTransport skips without credentials', async () => {
    installTelegramAlertTransport();
    await expect(emitTelegramAlert('probe')).resolves.toBeUndefined();
  });

  it('installTelegramAlertTransport posts when configured', async () => {
    resetEnvCacheForTests();
    loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      TELEGRAM_BOT_TOKEN: 'tok',
      TELEGRAM_ALERT_CHAT_ID: 'chat-1',
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => 'ok',
    } as Response);
    installTelegramAlertTransport();
    await emitTelegramAlert('hello-telegram');
    expect(fetchMock).toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => 'fail',
    } as Response);
    // error is swallowed by emitTelegramAlert
    await expect(emitTelegramAlert('fail-me')).resolves.toBeUndefined();
  });
});
