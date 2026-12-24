import { describe, expect, it, vi } from 'vitest';
import { CronScheduler, parseCronSchedulesEnv } from './cronScheduler.js';

describe('cronScheduler', () => {
  it('parseCronSchedulesEnv defaults and splits', () => {
    expect(parseCronSchedulesEnv(undefined)).toEqual(['0 18 * * *', '0 22 * * *']);
    expect(parseCronSchedulesEnv('0 9 * * *,0 21 * * *')).toEqual(['0 9 * * *', '0 21 * * *']);
  });

  it('rejects invalid expression; fireNow invokes handler', async () => {
    expect(() =>
      new CronScheduler({ schedules: ['not-a-cron'], onTick: async () => undefined }).start(),
    ).toThrow(/Invalid cron/);
    const onTick = vi.fn(async () => undefined);
    const sched = new CronScheduler({
      schedules: ['0 18 * * *'],
      timezone: 'Asia/Ho_Chi_Minh',
      onTick,
    });
    sched.start();
    expect(sched.getActiveCount()).toBe(1);
    await sched.fireNow(new Date('2026-12-15T18:00:00+07:00'));
    expect(onTick).toHaveBeenCalledTimes(1);
    sched.reschedule(['0 17 * * *', '30 21 * * *'], true);
    expect(sched.getActiveCount()).toBe(2);
    sched.reschedule(['0 17 * * *'], false);
    expect(sched.getActiveCount()).toBe(0);
    sched.stop();
  });
});
