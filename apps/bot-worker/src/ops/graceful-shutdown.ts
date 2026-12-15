import { createLogger } from './logger.js';

const log = createLogger('graceful-shutdown');

export interface ShutdownHooks {
  stopAccepting?: () => Promise<void> | void;
  drainQueues?: (timeoutMs: number) => Promise<void>;
  writeAudit?: () => Promise<void>;
  closeHealth?: () => Promise<void>;
  disconnectGateway?: () => Promise<void>;
}

/**
 * SIGINT/SIGTERM: stop listen → drain ≤15s → audit → close health → exit.
 */
export function installGracefulShutdown(
  hooks: ShutdownHooks,
  opts?: { timeoutMs?: number; exitFn?: (code: number) => void },
): () => void {
  const timeoutMs = opts?.timeoutMs ?? 15_000;
  const exitFn = opts?.exitFn ?? ((code) => process.exit(code));
  let shuttingDown = false;

  const handler = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log.warn({ signal }, 'graceful_shutdown_begin');
    void (async () => {
      try {
        await hooks.stopAccepting?.();
        await hooks.drainQueues?.(timeoutMs);
        await hooks.writeAudit?.();
        await hooks.disconnectGateway?.();
        await hooks.closeHealth?.();
        log.info('graceful_shutdown_complete');
        exitFn(0);
      } catch (err) {
        log.error({ err }, 'graceful_shutdown_failed');
        exitFn(1);
      }
    })();
  };

  process.on('SIGINT', () => handler('SIGINT'));
  process.on('SIGTERM', () => handler('SIGTERM'));

  return () => {
    process.removeListener('SIGINT', handler);
    process.removeListener('SIGTERM', handler);
  };
}

export function installProcessFaultAlerts(alert: (reason: string) => Promise<void>): void {
  process.on('unhandledRejection', (reason) => {
    const msg = reason instanceof Error ? reason.message : String(reason);
    log.error({ err: reason }, 'unhandled_rejection');
    void alert(`unhandledRejection: ${msg}`);
  });
  process.on('uncaughtException', (err) => {
    log.error({ err }, 'uncaught_exception');
    void alert(`uncaughtException: ${err.message}`);
  });
}
