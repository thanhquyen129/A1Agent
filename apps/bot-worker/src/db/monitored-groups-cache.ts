import { isGroupActive, MonitoredGroupSchema, type MonitoredGroup } from '@a1agent/shared';
import { createLogger } from '../ops/logger.js';

const log = createLogger('monitored-groups-cache');

interface SnapshotUnsubscribe {
  (): void;
}

export interface GroupsSnapshotSource {
  onSnapshot(
    onNext: (groups: MonitoredGroup[]) => void,
    onError?: (err: Error) => void,
  ): SnapshotUnsubscribe;
}

/**
 * RAM cache of monitored_groups with realtime sync.
 */
export class MonitoredGroupsCache {
  private groups = new Map<string, MonitoredGroup>();
  private unsub: SnapshotUnsubscribe | undefined;

  constructor(private readonly source?: GroupsSnapshotSource) {}

  start(): void {
    if (!this.source) return;
    this.unsub = this.source.onSnapshot(
      (groups) => {
        this.groups.clear();
        for (const g of groups) {
          const parsed = MonitoredGroupSchema.safeParse(g);
          if (parsed.success) {
            this.groups.set(parsed.data.groupId, parsed.data);
          } else {
            log.warn({ issues: parsed.error.issues }, 'monitored_group_invalid');
          }
        }
        log.info({ count: this.groups.size }, 'monitored_groups_cache_synced');
      },
      (err) => log.error({ err }, 'monitored_groups_snapshot_error'),
    );
  }

  stop(): void {
    this.unsub?.();
    this.unsub = undefined;
  }

  seed(groups: MonitoredGroup[]): void {
    this.groups.clear();
    for (const g of groups) {
      this.groups.set(g.groupId, MonitoredGroupSchema.parse(g));
    }
  }

  get(groupId: string): MonitoredGroup | undefined {
    return this.groups.get(groupId);
  }

  isMonitored(groupId: string): boolean {
    const g = this.groups.get(groupId);
    return g ? isGroupActive(g) : false;
  }

  listActive(): MonitoredGroup[] {
    return [...this.groups.values()].filter(isGroupActive);
  }

  size(): number {
    return this.groups.size;
  }
}

export function createFirestoreGroupsSource(db: {
  collection: (name: string) => {
    onSnapshot: (
      onNext: (snap: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => void,
      onError?: (err: Error) => void,
    ) => SnapshotUnsubscribe;
  };
}): GroupsSnapshotSource {
  return {
    onSnapshot(onNext, onError) {
      return db.collection('monitored_groups').onSnapshot((snap) => {
        const groups = snap.docs.map((d) => {
          const data = d.data();
          return {
            groupId: String(data['groupId'] ?? d.id),
            groupName: String(data['groupName'] ?? d.id),
            enabled: data['enabled'] !== false,
            active: data['active'] !== false,
            timezone: String(data['timezone'] ?? 'Asia/Ho_Chi_Minh'),
            dailyReportEnabled: data['dailyReportEnabled'] !== false,
            excelSheetName: String(data['excelSheetName'] ?? ''),
            cutoffTime: String(data['cutoffTime'] ?? '18:00'),
            reportRecipientGroupId: String(data['reportRecipientGroupId'] ?? ''),
            notes: typeof data['notes'] === 'string' ? data['notes'] : undefined,
            tags: Array.isArray(data['tags']) ? (data['tags'] as string[]) : undefined,
            operationalNote:
              typeof data['operationalNote'] === 'string' ? data['operationalNote'] : undefined,
            assignedStaffEmails: Array.isArray(data['assignedStaffEmails'])
              ? (data['assignedStaffEmails'] as string[])
              : undefined,
            lastMessageAt:
              typeof data['lastMessageAt'] === 'string' || data['lastMessageAt'] === null
                ? (data['lastMessageAt'] as string | null)
                : undefined,
            dormantThresholdHours:
              typeof data['dormantThresholdHours'] === 'number'
                ? data['dormantThresholdHours']
                : undefined,
          } satisfies MonitoredGroup;
        });
        onNext(groups);
      }, onError);
    },
  };
}
