import { describe, expect, it, vi } from 'vitest';
import { installGracefulShutdown, installProcessFaultAlerts } from './graceful-shutdown.js';

describe('graceful-shutdown', () => {
  it('runs shutdown hooks on SIGTERM', async () => {
    const calls: string[] = [];
    const exitFn = vi.fn();
    const remove = installGracefulShutdown(
      {
        stopAccepting: async () => {
          calls.push('stop');
        },
        drainQueues: async () => {
          calls.push('drain');
        },
        writeAudit: async () => {
          calls.push('audit');
        },
        closeHealth: async () => {
          calls.push('health');
        },
        disconnectGateway: async () => {
          calls.push('gw');
        },
      },
      { timeoutMs: 100, exitFn },
    );
    process.emit('SIGTERM');
    await new Promise((r) => setTimeout(r, 50));
    expect(calls).toEqual(expect.arrayContaining(['stop', 'drain', 'audit', 'gw', 'health']));
    expect(exitFn).toHaveBeenCalledWith(0);
    remove();
  });

  it('ignores duplicate SIGINT while shutting down and exits 1 on hook failure', async () => {
    const exitFn = vi.fn();
    const remove = installGracefulShutdown(
      {
        stopAccepting: async () => {
          throw new Error('stop failed');
        },
      },
      { timeoutMs: 50, exitFn },
    );
    process.emit('SIGINT');
    process.emit('SIGINT');
    await new Promise((r) => setTimeout(r, 40));
    expect(exitFn).toHaveBeenCalledWith(1);
    remove();
  });

  it('installProcessFaultAlerts forwards rejection and exception', async () => {
    const alert = vi.fn(async () => undefined);
    installProcessFaultAlerts(alert);
    process.emit('unhandledRejection', 'string-reason', Promise.resolve());
    process.emit('uncaughtException', new Error('fatal'));
    await new Promise((r) => setTimeout(r, 20));
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('unhandledRejection'));
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('uncaughtException'));
  });
});
