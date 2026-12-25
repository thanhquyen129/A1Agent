import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetAlertSinkForTests, setAlertSinkForTests } from '../ops/telegram-alert.js';
import { AccountHealthTracker } from './account-health-tracker.js';

describe('AccountHealthTracker & DailyQuotaGuard', () => {
  afterEach(() => {
    resetAlertSinkForTests();
  });

  it('enforces daily send limit, fires NEAR_LIMIT and OVER_LIMIT Telegram alerts once/day, and allows scheduled_report priority', async () => {
    const alerts: string[] = [];
    setAlertSinkForTests(async (msg) => {
      alerts.push(msg);
    });
    const synced: string[] = [];
    let currentTime = new Date('2026-12-25T03:00:00.000Z'); // 10:00 ICT

    const tracker = new AccountHealthTracker({
      getDailySendLimit: () => 20, // min clamp 20 -> 80% = 16
      onHealthChange: (h) => {
        synced.push(`${h.state}:${h.dailySentCount}`);
      },
      now: () => currentTime,
    });

    expect(tracker.getHealth().state).toBe('DISCONNECTED');
    await tracker.setConnected(true);
    expect(tracker.getHealth().state).toBe('HEALTHY');

    for (let i = 0; i < 16; i += 1) {
      expect(tracker.canSend().allowed).toBe(true);
      await tracker.recordSuccess();
    }
    expect(tracker.getHealth().state).toBe('NEAR_LIMIT');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toContain('sắp chạm giới hạn');

    for (let i = 16; i < 20; i += 1) {
      await tracker.recordSuccess();
    }
    expect(tracker.getHealth().state).toBe('OVER_LIMIT');
    expect(alerts).toHaveLength(2);
    expect(alerts[1]).toContain('đã chạm giới hạn');

    // Normal blocked; scheduled_report allowed by default
    expect(tracker.canSend()).toEqual({ allowed: false, reason: 'ZALO_DAILY_QUOTA_EXCEEDED' });
    expect(tracker.canSend({ priority: 'scheduled_report' })).toEqual({ allowed: true });

    // Rollover after midnight Asia/Ho_Chi_Minh (2026-12-26 00:05 ICT == 2026-12-25T17:05:00Z)
    currentTime = new Date('2026-12-25T17:05:00.000Z');
    expect(tracker.canSend()).toEqual({ allowed: true });
    expect(tracker.getHealth().dailySentCount).toBe(0);
    expect(tracker.getHealth().state).toBe('HEALTHY');
    expect(synced.length).toBeGreaterThan(0);
  });

  it('hydrates same-day initialHealth, ignores stale-day initialHealth, tracks failures & disconnects, and throttles lastMessageAt writes', async () => {
    let t = new Date('2026-12-25T04:00:00.000Z');
    const groupWrites = vi.fn(async () => undefined);

    const hydrated = new AccountHealthTracker({
      getDailySendLimit: () => 50,
      allowScheduledReportOverLimit: () => false,
      onUpdateGroupLastMessageAt: groupWrites,
      lastMessageThrottleMs: 300_000,
      now: () => t,
      initialHealth: {
        quotaDateKey: '2026-12-25',
        dailySentCount: 50,
        sendSuccessToday: 50,
        sendFailedToday: 1,
        disconnectsToday: 2,
      },
    });
    await hydrated.setConnected(true);
    expect(hydrated.getHealth().dailySentCount).toBe(50);
    expect(hydrated.canSend({ priority: 'scheduled_report' }).allowed).toBe(false);

    // Failures and disconnects
    await hydrated.recordFailure();
    expect(hydrated.getHealth().sendFailedToday).toBe(2);
    await hydrated.setConnected(false);
    expect(hydrated.getHealth().disconnectsToday).toBe(3);
    await hydrated.recordDisconnect();
    expect(hydrated.getHealth().disconnectsToday).toBe(4);
    await hydrated.syncNow();

    // Throttle inbound writes per group (5 min)
    await hydrated.recordInbound('g-1', '2026-12-25T04:00:00.000Z');
    await hydrated.recordInbound('g-1', '2026-12-25T04:02:00.000Z'); // throttled
    await hydrated.recordInbound('g-2', '2026-12-25T04:02:00.000Z'); // different group writes
    expect(groupWrites).toHaveBeenCalledTimes(2);

    t = new Date('2026-12-25T04:06:00.000Z');
    await hydrated.recordInbound('g-1'); // >5 min passed -> writes again
    expect(groupWrites).toHaveBeenCalledTimes(3);

    // Stale initialHealth ignored
    const stale = new AccountHealthTracker({
      now: () => t,
      initialHealth: { quotaDateKey: '2026-12-24', dailySentCount: 99 },
      onUpdateGroupLastMessageAt: async () => {
        throw new Error('firestore transient');
      },
      onHealthChange: async () => {
        throw new Error('sync transient');
      },
    });
    expect(stale.getHealth().dailySentCount).toBe(0);
    await expect(stale.recordInbound('g-err')).resolves.toBeUndefined();
  });
});
