import { describe, expect, it, vi } from 'vitest';
import { createFirestoreCatalogStore, ZaloCatalogSyncService } from './catalog-sync.js';
import { MockMessagingGateway } from './mock-gateway.js';
import type { ZaloContactsCatalog, ZaloGroupsCatalog } from '@a1agent/shared';

describe('ZaloCatalogSyncService (CR-03)', () => {
  it('syncs groups and contacts into single documents and handles errors safely', async () => {
    const gw = new MockMessagingGateway();
    gw.listJoinedGroups = async () => [
      {
        groupId: 'g1',
        name: 'Netpost HN',
        avatarUrl: null,
        memberCount: 5,
        updatedAt: '2026-12-24T06:00:00Z',
      },
    ];
    gw.listSelectableContacts = async (ids) => {
      expect(ids).toEqual(['g1']);
      return [
        {
          uid: 'u1',
          displayName: 'Nguyễn An',
          avatarUrl: null,
          source: 'GROUP_MEMBER',
          groupIds: ['g1'],
        },
      ];
    };

    const groupWrites: ZaloGroupsCatalog[] = [];
    const contactWrites: ZaloContactsCatalog[] = [];

    const svc = new ZaloCatalogSyncService({
      gateway: gw,
      workerVersion: '1.0.0-rc.3',
      now: () => new Date('2026-12-24T06:00:00Z'),
      store: {
        writeGroups: async (d) => {
          groupWrites.push(d);
        },
        writeContacts: async (d) => {
          contactWrites.push(d);
        },
      },
    });

    const gRes = await svc.syncGroups();
    expect(gRes.syncStatus).toBe('IDLE');
    expect(gRes.totalCount).toBe(1);
    expect(groupWrites.map((x) => x.syncStatus)).toEqual(['SYNCING', 'IDLE']);

    const cRes = await svc.syncContacts(['g1']);
    expect(cRes.syncStatus).toBe('IDLE');
    expect(cRes.totalCount).toBe(1);
    expect(contactWrites.map((x) => x.syncStatus)).toEqual(['SYNCING', 'IDLE']);

    // Failure path writes ERROR status cleanly without throwing
    gw.listJoinedGroups = async () => {
      throw new Error('zalo timeout');
    };
    const gErr = await svc.syncGroups();
    expect(gErr.syncStatus).toBe('ERROR');
    expect(gErr.lastError).toContain('zalo timeout');

    gw.listSelectableContacts = async () => {
      throw new Error('contact fail');
    };
    const cErr = await svc.syncContacts(['g1']);
    expect(cErr.syncStatus).toBe('ERROR');
    expect(cErr.lastError).toContain('contact fail');
  });

  it('createFirestoreCatalogStore writes to system_status/zalo_groups and zalo_contacts', async () => {
    const sets: Array<{ path: string; data: Record<string, unknown> }> = [];
    const store = createFirestoreCatalogStore({
      collection: (col) => ({
        doc: (id) => ({
          set: async (data) => {
            sets.push({ path: `${col}/${id}`, data });
          },
        }),
      }),
    });
    await store.writeGroups({
      groups: [],
      totalCount: 0,
      syncStatus: 'IDLE',
      lastSyncedAt: null,
      workerVersion: '1.0.0-rc.3',
    });
    await store.writeContacts({
      contacts: [],
      totalCount: 0,
      syncStatus: 'IDLE',
      lastSyncedAt: null,
      workerVersion: '1.0.0-rc.3',
    });
    expect(sets.map((s) => s.path)).toEqual([
      'system_status/zalo_groups',
      'system_status/zalo_contacts',
    ]);
  });

  it('gracefully handles gateways without optional catalog methods', async () => {
    const gw = new MockMessagingGateway();
    const writeGroups = vi.fn(async () => undefined);
    const writeContacts = vi.fn(async () => undefined);
    const svc = new ZaloCatalogSyncService({
      gateway: gw,
      workerVersion: '1.0.0-rc.3',
      store: { writeGroups, writeContacts },
    });
    const g = await svc.syncGroups();
    const c = await svc.syncContacts([]);
    expect(g.totalCount).toBe(0);
    expect(c.totalCount).toBe(0);
  });

  it('prevents concurrent overlapping syncGroups and syncContacts calls', async () => {
    let releaseGroups!: () => void;
    let releaseContacts!: () => void;
    const gw = new MockMessagingGateway();
    gw.listJoinedGroups = () =>
      new Promise((resolve) => {
        releaseGroups = () => resolve([]);
      });
    gw.listSelectableContacts = () =>
      new Promise((resolve) => {
        releaseContacts = () => resolve([]);
      });
    const svc = new ZaloCatalogSyncService({
      gateway: gw,
      workerVersion: '1.0.0-rc.3',
      store: {
        writeGroups: async () => undefined,
        writeContacts: async () => undefined,
      },
    });
    const p1 = svc.syncGroups();
    const p2 = svc.syncGroups();
    await new Promise((r) => setTimeout(r, 5));
    releaseGroups();
    await Promise.all([p1, p2]);

    const c1 = svc.syncContacts(['g1']);
    const c2 = svc.syncContacts(['g1']);
    await new Promise((r) => setTimeout(r, 5));
    releaseContacts();
    await Promise.all([c1, c2]);
  });
});
