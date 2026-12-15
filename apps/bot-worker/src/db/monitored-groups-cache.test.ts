import { describe, expect, it } from 'vitest';
import { MonitoredGroupsCache, type GroupsSnapshotSource } from './monitored-groups-cache.js';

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
    cache.stop();
  });
});
