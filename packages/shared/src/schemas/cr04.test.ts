import { describe, expect, it } from 'vitest';

import {
  BotHealthSchema,
  BotRuntimeSettingsSchema,
  BroadcastJobSchema,
  DEFAULT_QUICK_REPLY_TEMPLATES,
  formatBotCommandErrorVi,
  formatRelativeTimeVi,
  isGroupDormant,
  isGroupVisibleToUser,
  isUpcomingUnconfirmedFlight,
  MonitoredGroupSchema,
  QuickReplyRequestSchema,
  renderQuickReplyTemplate,
  SystemStatusSchema,
  type MonitoredGroup,
  type ShipmentRecord,
} from '../index.js';

const baseGroup: MonitoredGroup = MonitoredGroupSchema.parse({
  groupId: 'g-1',
  groupName: 'LSS HAN',
  tags: ['Ưu tiên', 'Đại lý lớn'],
  operationalNote: 'Chốt trước 17h30',
  assignedStaffEmails: ['staff1@lss.vn'],
  lastMessageAt: '2026-12-25T02:00:00.000Z',
  dormantThresholdHours: 48,
});

describe('CR-04 shared schemas and helpers', () => {
  it('validates MonitoredGroup CR-04 fields and enforces limits', () => {
    expect(baseGroup.tags).toEqual(['Ưu tiên', 'Đại lý lớn']);
    expect(baseGroup.assignedStaffEmails).toEqual(['staff1@lss.vn']);
    expect(() =>
      MonitoredGroupSchema.parse({
        groupId: 'g-2',
        groupName: 'Too many tags',
        tags: ['1', '2', '3', '4', '5', '6'],
      }),
    ).toThrow();
    expect(() =>
      MonitoredGroupSchema.parse({
        groupId: 'g-3',
        groupName: 'Long note',
        operationalNote: 'x'.repeat(301),
      }),
    ).toThrow();
  });

  it('checks group visibility by role scope', () => {
    expect(isGroupVisibleToUser(baseGroup, { email: 'admin@lss.vn', role: 'admin' })).toBe(true);
    expect(isGroupVisibleToUser(baseGroup, { email: 'STAFF1@LSS.VN', role: 'staff' })).toBe(true);
    expect(isGroupVisibleToUser(baseGroup, { email: 'other@lss.vn', role: 'staff' })).toBe(false);

    const openGroup = MonitoredGroupSchema.parse({
      groupId: 'g-open',
      groupName: 'Open',
      assignedStaffEmails: [],
    });
    expect(isGroupVisibleToUser(openGroup, { email: 'anyone@lss.vn', role: 'staff' })).toBe(true);
  });

  it('detects dormant groups accurately', () => {
    const nowRecent = new Date('2026-12-26T10:00:00.000Z'); // 32h later
    const nowStale = new Date('2026-12-28T03:00:00.000Z'); // 73h later
    expect(isGroupDormant(baseGroup, 48, nowRecent)).toBe(false);
    expect(isGroupDormant(baseGroup, 48, nowStale)).toBe(true);
    expect(isGroupDormant({ ...baseGroup, lastMessageAt: null }, 48, nowStale)).toBe(false);
    expect(isGroupDormant({ ...baseGroup, lastMessageAt: 'not-a-date' }, 48, nowStale)).toBe(false);
  });

  it('parses BotHealth inside SystemStatusSchema and BotRuntimeSettings CR-04 fields', () => {
    const health = BotHealthSchema.parse({
      state: 'NEAR_LIMIT',
      dailySentCount: 120,
      dailySendLimit: 150,
      quotaDateKey: '2026-12-25',
      sendSuccessToday: 120,
      sendFailedToday: 2,
      disconnectsToday: 1,
      lastInboundAt: '2026-12-25T08:00:00.000Z',
      lastOutboundAt: '2026-12-25T08:10:00.000Z',
    });
    const sys = SystemStatusSchema.parse({ workerVersion: '1.0.0-rc.8', health });
    expect(sys.health?.state).toBe('NEAR_LIMIT');

    const settings = BotRuntimeSettingsSchema.parse({
      dailySendLimit: 180,
      defaultDormantHours: 36,
      quickReplyTemplates: DEFAULT_QUICK_REPLY_TEMPLATES,
    });
    expect(settings.dailySendLimit).toBe(180);
    expect(settings.quickReplyTemplates).toHaveLength(3);

    expect(() => BotRuntimeSettingsSchema.parse({ dailySendLimit: 10 })).toThrow();
    expect(() => BotRuntimeSettingsSchema.parse({ dailySendLimit: 500 })).toThrow();
  });

  it('renders Quick Reply templates cleanly including NEEDS_CHECK placeholder', () => {
    const filled = renderQuickReplyTemplate(DEFAULT_QUICK_REPLY_TEMPLATES[0]!.body, {
      awbNumber: '809-20125081',
      flightNumber: 'VN215',
      pieces: 12,
    });
    expect(filled).toContain('809-20125081');
    expect(filled).toContain('12 kiện');
    expect(filled).toContain('VN215');

    const tempFilled = renderQuickReplyTemplate('{awb} - {flightNumber} - {pieces}', {
      awbNumber: 'NEEDS_CHECK-1234',
    });
    expect(tempFilled).toBe('(chưa có AWB) - (chưa rõ chuyến) - 0');
  });

  it('validates BroadcastJobSchema and QuickReplyRequestSchema bounds', () => {
    const job = BroadcastJobSchema.parse({
      id: 'bc-1',
      title: 'Đổi giờ cut-off',
      message: 'Nội dung thông báo',
      targetGroupIds: ['g-1', 'g-2'],
      isTestSend: false,
      createdBy: 'admin@lss.vn',
      createdAt: '2026-12-25T08:00:00.000Z',
    });
    expect(job.status).toBe('QUEUED');

    expect(() =>
      BroadcastJobSchema.parse({
        id: 'bc-over',
        title: 'Too many',
        message: 'Hi',
        targetGroupIds: Array.from({ length: 31 }, (_, i) => `g-${i}`),
        createdBy: 'admin@lss.vn',
        createdAt: '2026-12-25T08:00:00.000Z',
      }),
    ).toThrow();

    const qr = QuickReplyRequestSchema.parse({
      id: 'qr-1',
      shipmentId: 'ship-1',
      groupId: 'g-1',
      awbNumber: '809-11112222',
      message: 'Đã tiếp nhận đơn',
      requestedBy: 'staff@lss.vn',
      requestedAt: '2026-12-25T08:00:00.000Z',
    });
    expect(qr.status).toBe('QUEUED');
    expect(() =>
      QuickReplyRequestSchema.parse({
        ...qr,
        message: 'a'.repeat(501),
      }),
    ).toThrow();
  });

  it('evaluates upcoming unconfirmed flights within 3h and formats Vietnamese relative time', () => {
    // 2026-12-25 10:00 ICT == 2026-12-25T03:00:00.000Z
    const now = new Date('2026-12-25T03:00:00.000Z');
    const makeRow = (
      over: Partial<Pick<ShipmentRecord, 'flightDate' | 'flightTime' | 'status'>>,
    ) => ({
      flightDate: '2026-12-25',
      flightTime: '12:00',
      status: 'NEEDS_CHECK' as const,
      ...over,
    });

    expect(isUpcomingUnconfirmedFlight(makeRow({}), now)).toBe(true);
    expect(isUpcomingUnconfirmedFlight(makeRow({ status: 'UPDATED' }), now)).toBe(true);
    expect(isUpcomingUnconfirmedFlight(makeRow({ status: 'OK' }), now)).toBe(false);
    expect(isUpcomingUnconfirmedFlight(makeRow({ status: 'CANCELLED' }), now)).toBe(false);
    expect(isUpcomingUnconfirmedFlight(makeRow({ flightTime: '15:30' }), now)).toBe(false);
    expect(isUpcomingUnconfirmedFlight(makeRow({ flightTime: '09:00' }), now)).toBe(false);
    expect(isUpcomingUnconfirmedFlight(makeRow({ flightTime: 'invalid' }), now)).toBe(false);

    expect(formatRelativeTimeVi(null, now)).toBe('Chưa có tin');
    expect(formatRelativeTimeVi('bad-iso', now)).toBe('Chưa có tin');
    expect(formatRelativeTimeVi('2026-12-25T02:59:40.000Z', now)).toBe('Vừa xong');
    expect(formatRelativeTimeVi('2026-12-25T02:45:00.000Z', now)).toBe('15 phút trước');
    expect(formatRelativeTimeVi('2026-12-25T00:00:00.000Z', now)).toBe('3 giờ trước');
    expect(formatRelativeTimeVi('2026-12-22T03:00:00.000Z', now)).toBe('3 ngày trước');
  });

  it('translates ZALO_DAILY_QUOTA_EXCEEDED into non-tech Vietnamese', () => {
    expect(formatBotCommandErrorVi('ZALO_DAILY_QUOTA_EXCEEDED')).toContain('hạn mức gửi tin');
  });
});
