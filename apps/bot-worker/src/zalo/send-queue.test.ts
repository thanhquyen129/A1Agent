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

  it('rejects queued jobs when circuit opens mid-pump and drains', async () => {
    let open = false;
    let t = 0;
    const sleep = vi.fn(async () => {
      t += 50;
    });
    const q = new SendQueue({
      minJitterMs: 1,
      maxJitterMs: 1,
      maxPerMinute: 100,
      isCircuitOpen: () => open,
      sleep,
      now: () => t,
    });
    const p1 = q.enqueue(async () => {
      open = true;
      return 'a';
    });
    const p2 = q.enqueue(async () => 'b');
    await expect(p1).resolves.toBe('a');
    await expect(p2).rejects.toThrow('ZALO_SEND_CIRCUIT_OPEN');
    expect(q.depth()).toBe(0);
    await q.drain(100);
  });

  it('rejects job errors and enforces rate limit window', async () => {
    let t = 1_000;
    const sleep = vi.fn(async (ms: number) => {
      t += ms;
    });
    const q = new SendQueue({
      minJitterMs: 1,
      maxJitterMs: 1,
      maxPerMinute: 1,
      isCircuitOpen: () => false,
      sleep,
      now: () => t,
    });
    await q.enqueue(async () => 'first');
    const second = q.enqueue(async () => 'second');
    await expect(second).resolves.toBe('second');
    expect(sleep.mock.calls.some((c) => (c[0] as number) >= 10)).toBe(true);

    await expect(
      q.enqueue(async () => {
        throw new Error('send boom');
      }),
    ).rejects.toThrow('send boom');
  });
});
