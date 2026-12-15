import { describe, expect, it, vi } from 'vitest';
import { installGracefulShutdown } from './graceful-shutdown.js';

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
});
