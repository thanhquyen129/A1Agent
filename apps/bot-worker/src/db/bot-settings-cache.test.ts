import { describe, expect, it, vi } from 'vitest';
import {
  BotSettingsCache,
  createFirestoreBotSettingsSource,
  cronExprsToHhmmList,
} from './bot-settings-cache.js';

describe('BotSettingsCache (CR-03)', () => {
  it('converts cron expressions to HH:mm with safe fallback', () => {
    expect(cronExprsToHhmmList(['0 18 * * *', '30 21 * * *'])).toEqual(['18:00', '21:30']);
    expect(cronExprsToHhmmList(['bad', '99 99 * * *'])).toEqual(['18:00', '22:00']);
    expect(cronExprsToHhmmList([])).toEqual(['18:00', '22:00']);
  });

  it('uses .env fallbacks, syncs valid snapshots, ignores invalid docs, and calls onChange', () => {
    let listener: ((raw: Record<string, unknown> | null) => void) | undefined;
    let errCb: ((err: Error) => void) | undefined;
    const unsub = vi.fn();
    const onChange = vi.fn();

    const cache = new BotSettingsCache({
      fallbackDefaultReportGroupId: 'env-g1',
      fallbackCronSchedules: ['0 18 * * *'],
      onChange,
      source: {
        onSnapshot: (onNext, onError) => {
          listener = onNext;
          errCb = onError;
          return unsub;
        },
      },
    });

    expect(cache.getDefaultReportGroupId()).toBe('env-g1');
    expect(cache.getDailySendLimit()).toBe(150);
    expect(cache.getCronExpressions()).toEqual(['0 18 * * *']);

    cache.start();
    listener?.(null);
    expect(onChange).not.toHaveBeenCalled();

    listener?.({ reportSchedules: ['bad-time'] });
    expect(onChange).not.toHaveBeenCalled();

    listener?.({
      defaultReportGroupId: 'fs-g2',
      defaultReportGroupName: 'LSS Điều phối',
      autoReportEnabled: false,
      reportSchedules: ['17:30', '21:00'],
      dailySendLimit: 120,
      defaultDormantHours: 36,
      quickReplyTemplates: [{ id: 't1', label: 'Xác nhận', body: 'OK {awb}' }],
      updatedBy: 'admin@lss.vn',
    });

    expect(cache.getDefaultReportGroupId()).toBe('fs-g2');
    expect(cache.getDailySendLimit()).toBe(120);
    expect(cache.get().autoReportEnabled).toBe(false);
    expect(cache.get().quickReplyTemplates).toHaveLength(1);
    expect(cache.getCronExpressions()).toEqual(['30 17 * * *', '0 21 * * *']);
    expect(onChange).toHaveBeenCalledTimes(1);

    errCb?.(new Error('snapshot err'));
    cache.stop();
    expect(unsub).toHaveBeenCalledTimes(1);
  });

  it('createFirestoreBotSettingsSource handles both live and stubbed doc refs', () => {
    const received: Array<Record<string, unknown> | null> = [];
    const src = createFirestoreBotSettingsSource({
      collection: () => ({
        doc: () => ({
          onSnapshot: (onNext) => {
            onNext({ exists: true, data: () => ({ autoReportEnabled: true }) });
            onNext({ exists: false, data: () => undefined });
            return () => undefined;
          },
        }),
      }),
    });
    const stop = src.onSnapshot((d) => received.push(d));
    stop();
    expect(received).toEqual([{ autoReportEnabled: true }, null]);

    const stubSrc = createFirestoreBotSettingsSource({
      collection: () => ({ doc: () => ({}) }),
    });
    expect(typeof stubSrc.onSnapshot(() => undefined)).toBe('function');
  });
});
