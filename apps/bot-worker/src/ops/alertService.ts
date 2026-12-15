import { getEnv } from '../config/env.js';
import { createLogger } from './logger.js';
import {
  emitTelegramAlert,
  setAlertSinkForTests,
  resetAlertSinkForTests,
} from './telegram-alert.js';

const log = createLogger('alert-service');

export { emitTelegramAlert, setAlertSinkForTests, resetAlertSinkForTests };

/**
 * Wire real Telegram Bot API as the alert sink (0đ).
 */
export function installTelegramAlertTransport(): void {
  setAlertSinkForTests(async (message: string) => {
    const env = getEnv();
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_ALERT_CHAT_ID) {
      log.warn({ message }, 'telegram_alert_skipped_missing_config');
      return;
    }
    const url = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_ALERT_CHAT_ID,
        text: message.slice(0, 3500),
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Telegram HTTP ${res.status}: ${body}`);
    }
  });
}

export async function alertZaloQrRequired(): Promise<void> {
  await emitTelegramAlert('A1Agent: Zalo session yêu cầu quét QR (AWAITING_QR).');
}

export async function alertRateLimitStorm(kind: 'gemini' | 'zalo', count: number): Promise<void> {
  await emitTelegramAlert(
    `A1Agent: ${kind.toUpperCase()} rate-limit storm — ${count} consecutive errors in 5 minutes.`,
  );
}

export async function alertProcessCrash(reason: string): Promise<void> {
  await emitTelegramAlert(`A1Agent: process fault — ${reason}`);
}

export async function alertBudgetThreshold(
  pct: number,
  calls: number,
  tokens: number,
): Promise<void> {
  await emitTelegramAlert(`A1Agent: Gemini budget ${pct}% — calls=${calls} tokens=${tokens}`);
}
