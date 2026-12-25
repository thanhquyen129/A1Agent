import { describe, expect, it, vi } from 'vitest';
import {
  createFirestoreGroupsSource,
  MonitoredGroupsCache,
  type GroupsSnapshotSource,
} from './monitored-groups-cache.js';

describe('MonitoredGroupsCache', () => {
  it('syncs active groups from snapshot', () => {
    const source: GroupsSnapshotSource = {
      onSnapshot: (onNext) => {
        onNext([
          {
            groupId: 'g1',
            groupName: 'LSS',
            enabled: true,
            active: true,
            timezone: 'Asia/Ho_Chi_Minh',
            dailyReportEnabled: true,
            excelSheetName: 'A',
            cutoffTime: '18:00',
            reportRecipientGroupId: '',
          },
          {
            groupId: 'g2',
            groupName: 'Off',
            enabled: true,
            active: false,
            timezone: 'Asia/Ho_Chi_Minh',
            dailyReportEnabled: true,
            excelSheetName: '',
            cutoffTime: '18:00',
            reportRecipientGroupId: '',
          },
        ]);
        return () => undefined;
      },
    };
    const cache = new MonitoredGroupsCache(source);
    cache.start();
    expect(cache.isMonitored('g1')).toBe(true);
    expect(cache.isMonitored('g2')).toBe(false);
    expect(cache.listActive()).toHaveLength(1);
    expect(cache.get('g1')?.groupName).toBe('LSS');
    expect(cache.size()).toBe(2);
    cache.stop();
  });

  it('start without source is no-op; seed + invalid snapshot paths', () => {
    const cache = new MonitoredGroupsCache();
    cache.start();
    cache.seed([
      {
        groupId: 'g3',
        groupName: 'Seed',
        enabled: true,
        active: true,
        timezone: 'Asia/Ho_Chi_Minh',
        dailyReportEnabled: true,
        excelSheetName: '',
        cutoffTime: '18:00',
        reportRecipientGroupId: '',
      },
    ]);
    expect(cache.isMonitored('g3')).toBe(true);

    let errCb: ((e: Error) => void) | undefined;
    const source: GroupsSnapshotSource = {
      onSnapshot: (onNext, onError) => {
        errCb = onError;
        onNext([{ groupId: '' } as never]);
        return () => undefined;
      },
    };
    const c2 = new MonitoredGroupsCache(source);
    c2.start();
    errCb?.(new Error('snap fail'));
    c2.stop();
  });

  it('createFirestoreGroupsSource maps docs', () => {
    const unsub = vi.fn();
    const db = {
      collection: () => ({
        onSnapshot: (
          onNext: (snap: {
            docs: Array<{ id: string; data: () => Record<string, unknown> }>;
          }) => void,
        ) => {
          onNext({
            docs: [
              {
                id: 'g9',
                data: () => ({
                  groupName: 'FromFs',
                  enabled: true,
                  active: true,
                  tags: ['Ưu tiên'],
                  operationalNote: 'Chốt sớm',
                  assignedStaffEmails: ['staff@lss.vn'],
                  lastMessageAt: '2026-12-25T08:00:00.000Z',
                  dormantThresholdHours: 24,
                }),
              },
              {
                id: 'g10',
                data: () => ({
                  groupName: 'Plain',
                  enabled: true,
                  active: true,
                }),
              },
            ],
          });
          return unsub;
        },
      }),
    };
    const source = createFirestoreGroupsSource(db);
    const received: unknown[] = [];
    const stop = source.onSnapshot((g) => received.push(g));
    expect(received[0]).toEqual(
      expect.arrayContaining([expect.objectContaining({ groupId: 'g9', groupName: 'FromFs' })]),
    );
    stop();
  });
});
