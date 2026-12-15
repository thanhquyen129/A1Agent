import { getEnv } from '../config/env.js';
import { createLogger } from './logger.js';

const log = createLogger('telegram-alert');

export type AlertSink = (message: string) => Promise<void>;

const defaultSink: AlertSink = async (message: string) => {
  const env = getEnv();
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_ALERT_CHAT_ID) {
    log.warn({ message }, 'telegram_alert_skipped_missing_config');
    return;
  }
  // Network send is deferred to Sprint 2/4 ops wiring; log for Sprint 1 observability.
  log.error({ message }, 'telegram_alert_emitted');
};

let sink: AlertSink = defaultSink;

export function setAlertSinkForTests(next: AlertSink): void {
  sink = next;
}

export function resetAlertSinkForTests(): void {
  sink = defaultSink;
}

export async function emitTelegramAlert(message: string): Promise<void> {
  try {
    await sink(message);
  } catch (err) {
    log.error({ err, message }, 'telegram_alert_failed');
  }
}
