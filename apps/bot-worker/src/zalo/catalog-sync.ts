import {
  ZaloContactsCatalogSchema,
  ZaloGroupsCatalogSchema,
  type ZaloContactsCatalog,
  type ZaloGroupsCatalog,
} from '@a1agent/shared';
import { createLogger } from '../ops/logger.js';
import type { IMessagingGateway } from './types.js';

const log = createLogger('zalo-catalog-sync');

export interface CatalogStore {
  writeGroups(doc: ZaloGroupsCatalog): Promise<void>;
  writeContacts(doc: ZaloContactsCatalog): Promise<void>;
}

export interface CatalogSyncDeps {
  gateway: IMessagingGateway;
  store: CatalogStore;
  workerVersion: string;
  now?: () => Date;
}

/**
 * CR-03: Syncs Zalo joined groups and selectable contacts into 2 single Firestore documents
 * (`system_status/zalo_groups` and `system_status/zalo_contacts`) to stay within Spark quota.
 */
export class ZaloCatalogSyncService {
  private groupsInFlight = false;
  private contactsInFlight = false;
  private lastGroups: ZaloGroupsCatalog;
  private lastContacts: ZaloContactsCatalog;

  constructor(private readonly deps: CatalogSyncDeps) {
    this.lastGroups = ZaloGroupsCatalogSchema.parse({ workerVersion: deps.workerVersion });
    this.lastContacts = ZaloContactsCatalogSchema.parse({ workerVersion: deps.workerVersion });
  }

  private nowIso(): string {
    return (this.deps.now ?? (() => new Date()))().toISOString();
  }

  async syncGroups(): Promise<ZaloGroupsCatalog> {
    if (this.groupsInFlight) {
      return this.lastGroups;
    }
    this.groupsInFlight = true;
    try {
      await this.deps.store.writeGroups({
        ...this.lastGroups,
        syncStatus: 'SYNCING',
        lastError: null,
      });

      const groups = this.deps.gateway.listJoinedGroups
        ? await this.deps.gateway.listJoinedGroups()
        : [];
      const done = ZaloGroupsCatalogSchema.parse({
        groups,
        totalCount: groups.length,
        syncStatus: 'IDLE',
        lastSyncedAt: this.nowIso(),
        lastError: null,
        workerVersion: this.deps.workerVersion,
      });
      await this.deps.store.writeGroups(done);
      this.lastGroups = done;
      log.info({ totalCount: done.totalCount }, 'zalo_groups_catalog_synced');
      return done;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      log.error({ err }, 'zalo_groups_catalog_sync_failed');
      const failed: ZaloGroupsCatalog = {
        ...this.lastGroups,
        syncStatus: 'ERROR',
        lastError: message.slice(0, 500),
      };
      await this.deps.store.writeGroups(failed);
      this.lastGroups = failed;
      return failed;
    } finally {
      this.groupsInFlight = false;
    }
  }

  async syncContacts(targetGroupIds: string[]): Promise<ZaloContactsCatalog> {
    if (this.contactsInFlight) {
      return this.lastContacts;
    }
    this.contactsInFlight = true;
    try {
      await this.deps.store.writeContacts({
        ...this.lastContacts,
        syncStatus: 'SYNCING',
        lastError: null,
      });

      const contacts = this.deps.gateway.listSelectableContacts
        ? await this.deps.gateway.listSelectableContacts(targetGroupIds)
        : [];
      const done = ZaloContactsCatalogSchema.parse({
        contacts,
        totalCount: contacts.length,
        syncStatus: 'IDLE',
        lastSyncedAt: this.nowIso(),
        lastError: null,
        workerVersion: this.deps.workerVersion,
      });
      await this.deps.store.writeContacts(done);
      this.lastContacts = done;
      log.info(
        { totalCount: done.totalCount, targetGroups: targetGroupIds.length },
        'zalo_contacts_catalog_synced',
      );
      return done;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      log.error({ err }, 'zalo_contacts_catalog_sync_failed');
      const failed: ZaloContactsCatalog = {
        ...this.lastContacts,
        syncStatus: 'ERROR',
        lastError: message.slice(0, 500),
      };
      await this.deps.store.writeContacts(failed);
      this.lastContacts = failed;
      return failed;
    } finally {
      this.contactsInFlight = false;
    }
  }
}

export function createFirestoreCatalogStore(db: {
  collection: (name: string) => {
    doc: (id: string) => {
      set: (data: Record<string, unknown>, opts?: { merge?: boolean }) => Promise<unknown>;
    };
  };
}): CatalogStore {
  return {
    async writeGroups(docData: ZaloGroupsCatalog): Promise<void> {
      await db
        .collection('system_status')
        .doc('zalo_groups')
        .set(docData as unknown as Record<string, unknown>);
    },
    async writeContacts(docData: ZaloContactsCatalog): Promise<void> {
      await db
        .collection('system_status')
        .doc('zalo_contacts')
        .set(docData as unknown as Record<string, unknown>);
    },
  };
}
