import { describe, expect, it, vi } from 'vitest';
import type { BotCommandName, BotCommandSlot } from '@a1agent/shared';
import {
  BotCommandListener,
  COMMAND_COOLDOWNS_MS,
  createFirestoreCommandChannel,
} from './bot-command-listener.js';
import { resetAlertSinkForTests, setAlertSinkForTests } from './telegram-alert.js';

describe('BotCommandListener (CR-03)', () => {
  it('executes all 5 commands, enforces server-side cooldown, skips handled slots, and reports errors', async () => {
    let clockMs = Date.parse('2026-12-24T07:00:00Z');
    const results: Array<{ cmd: BotCommandName; slot: BotCommandSlot }> = [];
    let snapCb: ((raw: Record<string, unknown> | null) => void) | undefined;
    let errCb: ((err: Error) => void) | undefined;
    const unsub = vi.fn();

    const executors = {
      syncGroups: vi.fn(async () => 'Đã đồng bộ 5 nhóm'),
      syncContacts: vi.fn(async () => 'Đã tải 12 liên hệ'),
      sendTestReport: vi.fn(async () => {
        throw new Error('Chưa chọn nhóm nhận báo cáo');
      }),
      runBackupNow: vi.fn(async () => 'Đã sao lưu backup.json.gz'),
      sendTestTelegram: vi.fn(async () => 'Đã gửi Telegram'),
    };

    const listener = new BotCommandListener({
      now: () => new Date(clockMs),
      executors,
      channel: {
        onSnapshot: (onNext, onError) => {
          snapCb = onNext;
          errCb = onError;
          return unsub;
        },
        writeSlotResult: async (cmd, slot) => {
          results.push({ cmd, slot });
        },
      },
    });

    listener.start();
    // Null and invalid docs ignored cleanly
    snapCb?.(null);
    await listener.handleSnapshot({ syncGroups: { requestedAt: 12345 } });
    expect(results).toHaveLength(0);

    // Pre-handled slot skipped
    await listener.handleSnapshot({
      syncGroups: {
        requestedAt: '2026-12-24T06:55:00Z',
        requestedBy: 'admin@lss.vn',
        lastHandledAt: '2026-12-24T06:55:02Z',
        lastResult: 'OK',
      },
    });
    expect(executors.syncGroups).not.toHaveBeenCalled();

    // Fresh request executes OK
    await listener.handleSnapshot({
      syncGroups: {
        requestedAt: '2026-12-24T07:00:00Z',
        requestedBy: 'admin@lss.vn',
      },
      syncContacts: {
        requestedAt: '2026-12-24T07:00:00Z',
        requestedBy: 'admin@lss.vn',
      },
      sendTestReport: {
        requestedAt: '2026-12-24T07:00:00Z',
        requestedBy: 'admin@lss.vn',
      },
      runBackupNow: {
        requestedAt: '2026-12-24T07:00:00Z',
        requestedBy: 'admin@lss.vn',
      },
      sendTestTelegram: {
        requestedAt: '2026-12-24T07:00:00Z',
        requestedBy: 'admin@lss.vn',
      },
    });

    expect(results.find((r) => r.cmd === 'syncGroups')?.slot.lastResult).toBe('OK');
    expect(results.find((r) => r.cmd === 'syncContacts')?.slot.lastResult).toBe('OK');
    expect(results.find((r) => r.cmd === 'sendTestReport')?.slot.lastResult).toBe('ERROR');
    expect(results.find((r) => r.cmd === 'runBackupNow')?.slot.lastResult).toBe('OK');
    expect(results.find((r) => r.cmd === 'sendTestTelegram')?.slot.lastResult).toBe('OK');

    // Triggering syncGroups again after 10s hits 60s cooldown
    clockMs += 10_000;
    await listener.handleSnapshot({
      syncGroups: {
        requestedAt: '2026-12-24T07:00:10Z',
        requestedBy: 'admin@lss.vn',
      },
    });
    const cooldownEntry = results.at(-1);
    expect(cooldownEntry?.cmd).toBe('syncGroups');
    expect(cooldownEntry?.slot.lastResult).toBe('COOLDOWN');
    expect(executors.syncGroups).toHaveBeenCalledTimes(1);

    // After full cooldown passes, syncGroups executes again
    clockMs += COMMAND_COOLDOWNS_MS.syncGroups;
    await listener.handleSnapshot({
      syncGroups: {
        requestedAt: '2026-12-24T07:01:15Z',
        requestedBy: 'admin@lss.vn',
      },
    });
    expect(executors.syncGroups).toHaveBeenCalledTimes(2);

    errCb?.(new Error('channel err'));
    listener.stop();
    expect(unsub).toHaveBeenCalledTimes(1);
  });

  it('createFirestoreCommandChannel wires onSnapshot and writeSlotResult', async () => {
    const writes: Array<Record<string, unknown>> = [];
    const ch = createFirestoreCommandChannel({
      collection: () => ({
        doc: () => ({
          onSnapshot: (onNext) => {
            onNext({ exists: true, data: () => ({ lastRequestedBy: 'a@b.com' }) });
            onNext({ exists: false, data: () => undefined });
            return () => undefined;
          },
          set: async (data) => {
            writes.push(data);
          },
        }),
      }),
    });
    const seen: Array<Record<string, unknown> | null> = [];
    const unsub = ch.onSnapshot((d) => seen.push(d));
    unsub();
    expect(seen).toEqual([{ lastRequestedBy: 'a@b.com' }, null]);

    await ch.writeSlotResult('syncGroups', {
      requestedAt: '2026-12-24T07:00:00Z',
      requestedBy: 'a@b.com',
      lastHandledAt: '2026-12-24T07:00:01Z',
      lastResult: 'OK',
    });
    expect(writes).toHaveLength(1);
  });

  it('sanitizes raw Firestore FAILED_PRECONDITION error to clean Vietnamese and sends Telegram alert', async () => {
    const alerts: string[] = [];
    setAlertSinkForTests(async (m) => {
      alerts.push(m);
    });
    const results: Array<{ cmd: BotCommandName; slot: BotCommandSlot }> = [];
    const listener = new BotCommandListener({
      now: () => new Date('2026-12-24T11:00:00Z'),
      executors: {
        syncGroups: vi.fn(async () => 'ok'),
        syncContacts: vi.fn(async () => 'ok'),
        sendTestReport: vi.fn(async () => {
          throw new Error(
            '9 FAILED_PRECONDITION: The query requires an index. You can create it here: https://console.firebase.google.com/v1/r/project/lssagent/firestore/indexes?create_composite=xyz',
          );
        }),
        runBackupNow: vi.fn(async () => 'ok'),
        sendTestTelegram: vi.fn(async () => 'ok'),
      },
      channel: {
        onSnapshot: () => () => undefined,
        writeSlotResult: async (cmd, slot) => {
          results.push({ cmd, slot });
        },
      },
    });

    await listener.handleSnapshot({
      sendTestReport: {
        requestedAt: '2026-12-24T11:00:00Z',
        requestedBy: 'admin@lss.vn',
      },
    });

    const entry = results.find((r) => r.cmd === 'sendTestReport');
    expect(entry?.slot.lastResult).toBe('ERROR');
    expect(entry?.slot.lastError).toContain('chỉ mục');
    expect(entry?.slot.lastError).not.toContain('console.firebase.google.com');
    expect(entry?.slot.lastError).not.toContain('FAILED_PRECONDITION');
    expect(alerts.some((a) => a.includes('sendTestReport'))).toBe(true);
    resetAlertSinkForTests();
  });
});
