import { describe, expect, it, vi } from 'vitest';
import { SendQueue } from './send-queue.js';

describe('SendQueue', () => {
  it('applies jitter and respects circuit open', async () => {
    let open = false;
    const sleep = vi.fn(async () => undefined);
    const q = new SendQueue({
      minJitterMs: 1500,
      maxJitterMs: 1500,
      maxPerMinute: 10,
      isCircuitOpen: () => open,
      sleep,
      now: () => 0,
    });
    const id = await q.enqueue(async () => 'ok-1');
    expect(id).toBe('ok-1');
    expect(sleep).toHaveBeenCalled();
    open = true;
    await expect(q.enqueue(async () => 'x')).rejects.toThrow('ZALO_SEND_CIRCUIT_OPEN');
  });
});
