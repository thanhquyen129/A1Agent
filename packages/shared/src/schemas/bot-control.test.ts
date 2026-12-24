import { describe, expect, it } from 'vitest';
import {
  AllowedCommandSenderSchema,
  BotCommandNameEnum,
  BotCommandRequestSchema,
  BotCommandResultEnum,
  BotCommandSlotSchema,
  BotRuntimeSettingsSchema,
  CatalogSyncStatusEnum,
  hhmmToCronExpr,
  ZaloContactCatalogItemSchema,
  ZaloContactsCatalogSchema,
  ZaloContactSourceEnum,
  ZaloGroupCatalogItemSchema,
  ZaloGroupsCatalogSchema,
} from './bot-control.js';
import { SystemStatusSchema } from './system-status.js';

describe('CR-03 bot-control schemas & helpers', () => {
  it('parses ZaloGroupsCatalogSchema with defaults and items', () => {
    const empty = ZaloGroupsCatalogSchema.parse({ workerVersion: '1.0.0-rc.3' });
    expect(empty.groups).toEqual([]);
    expect(empty.syncStatus).toBe(CatalogSyncStatusEnum.enum.IDLE);
    expect(empty.lastSyncedAt).toBeNull();

    const item = ZaloGroupCatalogItemSchema.parse({
      groupId: 'g1',
      name: 'LSS Netpost',
      updatedAt: '2026-12-24T06:00:00Z',
    });
    expect(item.avatarUrl).toBeNull();
    expect(item.memberCount).toBe(0);
  });

  it('parses ZaloContactsCatalogSchema and AllowedCommandSenderSchema', () => {
    const contact = ZaloContactCatalogItemSchema.parse({
      uid: 'u1',
      displayName: 'Nguyễn An',
      source: ZaloContactSourceEnum.enum.GROUP_MEMBER,
    });
    expect(contact.groupIds).toEqual([]);

    const catalog = ZaloContactsCatalogSchema.parse({
      contacts: [contact],
      totalCount: 1,
      syncStatus: 'IDLE',
      lastSyncedAt: '2026-12-24T06:00:00Z',
      workerVersion: '1.0.0-rc.3',
    });
    expect(catalog.totalCount).toBe(1);

    const sender = AllowedCommandSenderSchema.parse({
      senderId: 'u1',
      displayName: 'Nguyễn An',
    });
    expect(sender.senderId).toBe('u1');
  });

  it('validates BotRuntimeSettingsSchema schedules and hhmmToCronExpr', () => {
    const defaults = BotRuntimeSettingsSchema.parse({});
    expect(defaults.autoReportEnabled).toBe(true);
    expect(defaults.reportSchedules).toEqual(['18:00', '22:00']);
    expect(defaults.defaultReportGroupId).toBeNull();

    expect(() => BotRuntimeSettingsSchema.parse({ reportSchedules: ['25:00'] })).toThrow();
    expect(() =>
      BotRuntimeSettingsSchema.parse({ reportSchedules: ['08:00', '12:00', '18:00', '22:00'] }),
    ).toThrow();

    expect(hhmmToCronExpr('18:00')).toBe('0 18 * * *');
    expect(hhmmToCronExpr('08:30')).toBe('30 8 * * *');
    expect(() => hhmmToCronExpr('9:00')).toThrow(/Invalid HH:mm/);
  });

  it('validates BotCommandRequestSchema and SystemStatusSchema backup fields', () => {
    const slot = BotCommandSlotSchema.parse({
      requestedAt: '2026-12-24T07:00:00Z',
      requestedBy: 'admin@lss.vn',
      lastResult: BotCommandResultEnum.enum.OK,
    });
    const req = BotCommandRequestSchema.parse({
      [BotCommandNameEnum.enum.syncGroups]: slot,
      lastRequestedBy: 'admin@lss.vn',
      lastRequestedAt: '2026-12-24T07:00:00Z',
    });
    expect(req.syncGroups?.lastResult).toBe('OK');

    const status = SystemStatusSchema.parse({
      workerVersion: '1.0.0-rc.3',
      lastBackupAt: '2026-12-24T02:00:00Z',
      lastBackupFileName: 'backup_shipments_20261224_020000.json.gz',
      lastBackupFolderUrl: 'https://drive.google.com/drive/folders/abc',
    });
    expect(status.lastBackupFileName).toContain('.json.gz');
  });
});
