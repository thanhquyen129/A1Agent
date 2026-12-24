import { describe, expect, it, vi } from 'vitest';
import { type ShipmentRecord } from '@a1agent/shared';
import { AllowedCommandSendersCache } from '../db/allowed-command-senders-cache.js';
import { MemoryShipmentRepository } from '../db/memory-shipment-repository.js';
import { MonitoredGroupsCache } from '../db/monitored-groups-cache.js';
import { MockMessagingGateway } from '../zalo/mock-gateway.js';
import { SendQueue } from '../zalo/send-queue.js';
import { CommandHandler } from './commandHandler.js';

function baseShipment(over: Partial<ShipmentRecord> = {}): ShipmentRecord {
  return {
    groupId: 'g1',
    flightDate: '2026-12-15',
    billName: 'Netpost',
    route: 'HAN-DAD',
    flightNumber: '9G905',
    flightTime: '05:45',
    awbNumber: '809-20125081',
    cargoType: 'HTT',
    pieces: 9,
    weightKg: 106,
    securityFeeVnd: 200000,
    status: 'OK',
    checkReasons: [],
    parserSource: 'regex',
    rawText: 'sample',
    sourceMessageId: 'm1',
    revisionHistory: [],
    ...over,
  };
}

function makeHandler(opts?: { seedGroups?: boolean; noSendFile?: boolean }) {
  const repo = new MemoryShipmentRepository();
  const groups = new MonitoredGroupsCache();
  if (opts?.seedGroups !== false) {
    groups.seed([
      {
        groupId: 'g1',
        groupName: 'Netpost',
        enabled: true,
        active: true,
        timezone: 'Asia/Ho_Chi_Minh',
        dailyReportEnabled: true,
        excelSheetName: 'Netpost',
        cutoffTime: '18:00',
        reportRecipientGroupId: 'report',
      },
      {
        groupId: 'g2',
        groupName: 'Kho Noi Bai',
        enabled: true,
        active: true,
        timezone: 'Asia/Ho_Chi_Minh',
        dailyReportEnabled: true,
        excelSheetName: '',
        cutoffTime: '18:00',
        reportRecipientGroupId: '',
      },
    ]);
  }
  const senders = new AllowedCommandSendersCache();
  senders.seed(['boss']);
  const gateway = new MockMessagingGateway();
  if (opts?.noSendFile) {
    Object.defineProperty(gateway, 'sendFile', {
      value: undefined,
      configurable: true,
      writable: true,
    });
  }
  const sendQueue = new SendQueue({
    minJitterMs: 1,
    maxJitterMs: 1,
    maxPerMinute: 100,
    isCircuitOpen: () => false,
    sleep: async () => undefined,
  });
  const handler = new CommandHandler({
    repo,
    groups,
    senders,
    gateway,
    sendQueue,
    getStatus: () => ({
      uptimeSec: 10,
      messagesProcessed: 3,
      gatewayStatus: 'ONLINE',
      geminiCallsToday: 1,
    }),
    defaultReportGroupId: 'report',
  });
  return { repo, gateway, sendQueue, handler };
}

describe('CommandHandler', () => {
  it('rejects non-whitelisted sender; exports for allowed', async () => {
    const { repo, gateway, sendQueue, handler } = makeHandler();
    await gateway.initialize();
    await repo.createOrUpdateShipment({
      shipment: baseShipment(),
      groupName: 'Netpost',
      senderId: 's1',
      senderName: 'Staff',
      rawMessage: 'x',
    });

    await handler.handleInbound({
      senderId: 'stranger',
      text: 'xuất hôm nay',
      replyGroupId: 'g1',
      now: new Date('2026-12-15T10:00:00+07:00'),
    });
    await sendQueue.drain(2000);
    expect(gateway.sent.some((s) => s.text.includes('chưa được cấp quyền'))).toBe(true);

    await handler.handleInbound({
      senderId: 'boss',
      text: 'xuất hôm nay',
      replyGroupId: 'g1',
      now: new Date('2026-12-15T10:00:00+07:00'),
    });
    await sendQueue.drain(5000);
    expect(gateway.files.length).toBeGreaterThan(0);
    expect(gateway.files[0]?.filename).toMatch(/LSS_Netpost/);

    await handler.handleInbound({
      senderId: 'boss',
      text: 'trạng thái bot',
      replyGroupId: 'g1',
    });
    await sendQueue.drain(2000);
    expect(gateway.sent.some((s) => s.text.includes('Trạng thái bot'))).toBe(true);
  });

  it('handles unknown command, empty groups, empty day, range + cron', async () => {
    const empty = makeHandler({ seedGroups: false });
    await empty.gateway.initialize();
    expect(
      await empty.handler.handleInbound({
        senderId: 'boss',
        text: 'xin chào',
        replyGroupId: 'g1',
      }),
    ).toBe(false);

    await empty.handler.handleInbound({
      senderId: 'boss',
      text: 'xuất xyzabc',
      replyGroupId: 'g1',
      now: new Date('2026-12-15T10:00:00+07:00'),
    });
    await empty.sendQueue.drain(2000);
    expect(empty.gateway.sent.some((s) => s.text.includes('Không nhận diện'))).toBe(true);

    await empty.handler.handleInbound({
      senderId: 'boss',
      text: 'xuất hôm nay',
      replyGroupId: 'g1',
      now: new Date('2026-12-15T10:00:00+07:00'),
    });
    await empty.sendQueue.drain(2000);
    expect(empty.gateway.sent.some((s) => s.text.includes('Không có nhóm'))).toBe(true);

    const { repo, gateway, sendQueue, handler } = makeHandler();
    await gateway.initialize();
    await handler.handleInbound({
      senderId: 'boss',
      text: 'xuất hôm nay',
      replyGroupId: 'g1',
      now: new Date('2026-12-15T10:00:00+07:00'),
    });
    await sendQueue.drain(3000);
    expect(gateway.sent.some((s) => s.text.includes('Không có vận đơn'))).toBe(true);

    await repo.createOrUpdateShipment({
      shipment: baseShipment({ status: 'NEEDS_CHECK', sourceMessageId: 'm-nc' }),
      groupName: 'Netpost',
      senderId: 's1',
      senderName: 'Staff',
      rawMessage: 'x',
    });
    await repo.createOrUpdateShipment({
      shipment: baseShipment({
        groupId: 'g2',
        awbNumber: '809-20125999',
        sourceMessageId: 'm-g2',
        status: 'CANCELLED',
      }),
      groupName: 'Kho',
      senderId: 's1',
      senderName: 'Staff',
      rawMessage: 'y',
    });

    await handler.handleInbound({
      senderId: 'boss',
      text: 'bảng kê tuần này',
      replyGroupId: 'g1',
      now: new Date('2026-12-15T10:00:00+07:00'),
    });
    await sendQueue.drain(8000);
    expect(gateway.files.length).toBeGreaterThan(0);

    await handler.handleInbound({
      senderId: 'boss',
      text: 'xuất Netpost hôm nay',
      replyGroupId: 'g1',
      now: new Date('2026-12-15T10:00:00+07:00'),
    });
    await sendQueue.drain(5000);

    await handler.runDailyCron(new Date('2026-12-15T18:00:00+07:00'));
    await sendQueue.drain(8000);
    expect(gateway.sent.some((s) => s.text.includes('Tổng kết'))).toBe(true);
  });

  it('falls back to text when sendFile missing', async () => {
    const { repo, gateway, sendQueue, handler } = makeHandler({ noSendFile: true });
    await gateway.initialize();
    await repo.createOrUpdateShipment({
      shipment: baseShipment(),
      groupName: 'Netpost',
      senderId: 's1',
      senderName: 'Staff',
      rawMessage: 'x',
    });
    await handler.handleInbound({
      senderId: 'boss',
      text: 'xuất hôm nay',
      replyGroupId: 'g1',
      now: new Date('2026-12-15T10:00:00+07:00'),
    });
    await sendQueue.drain(5000);
    expect(gateway.sent.some((s) => s.text.includes('File Excel sẵn sàng'))).toBe(true);
  });

  it('routes sendFile through SendQueue with anti-ban jitter 1500–4000ms and LSS_ filename', async () => {
    const sleeps: number[] = [];
    const repo = new MemoryShipmentRepository();
    const groups = new MonitoredGroupsCache();
    groups.seed([
      {
        groupId: 'g1',
        groupName: 'Netpost',
        enabled: true,
        active: true,
        timezone: 'Asia/Ho_Chi_Minh',
        dailyReportEnabled: true,
        excelSheetName: 'Netpost',
        cutoffTime: '18:00',
        reportRecipientGroupId: 'report',
      },
      {
        groupId: 'g-empty',
        groupName: 'Empty Group',
        enabled: true,
        active: true,
        timezone: 'Asia/Ho_Chi_Minh',
        dailyReportEnabled: true,
        excelSheetName: '',
        cutoffTime: '18:00',
        reportRecipientGroupId: 'report',
      },
    ]);
    const senders = new AllowedCommandSendersCache();
    senders.seed(['boss']);
    const gateway = new MockMessagingGateway();
    await gateway.initialize();
    const sendQueue = new SendQueue({
      minJitterMs: 1500,
      maxJitterMs: 4000,
      maxPerMinute: 100,
      isCircuitOpen: () => false,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    const handler = new CommandHandler({
      repo,
      groups,
      senders,
      gateway,
      sendQueue,
      getStatus: () => ({
        uptimeSec: 1,
        messagesProcessed: 0,
        gatewayStatus: 'ONLINE',
        geminiCallsToday: 0,
      }),
      defaultReportGroupId: 'report',
    });

    await repo.createOrUpdateShipment({
      shipment: baseShipment(),
      groupName: 'Netpost',
      senderId: 's1',
      senderName: 'Staff',
      rawMessage: 'x',
    });

    const enqueueSpy = vi.spyOn(sendQueue, 'enqueue');
    await handler.handleInbound({
      senderId: 'boss',
      text: 'xuất hôm nay',
      replyGroupId: 'g1',
      now: new Date('2026-12-15T10:00:00+07:00'),
    });
    await sendQueue.drain(30_000);

    expect(enqueueSpy.mock.calls.length).toBeGreaterThan(0);
    expect(
      gateway.files.some((f) => /^LSS_Netpost_\d{2}-\d{2}-\d{4}\.xlsx$/.test(f.filename)),
    ).toBe(true);
    const jitters = sleeps.filter((ms) => ms >= 1500 && ms <= 4000);
    expect(jitters.length).toBeGreaterThan(0);

    // Cron skips empty groups (no file for Empty Group) but still overviews
    const beforeFiles = gateway.files.length;
    await handler.runDailyCron(new Date('2026-12-15T18:00:00+07:00'));
    await sendQueue.drain(30_000);
    expect(gateway.files.length).toBeGreaterThan(beforeFiles);
    expect(gateway.files.every((f) => !f.filename.includes('Empty'))).toBe(true);
    expect(gateway.sent.some((s) => s.text.includes('không phát sinh'))).toBe(true);
  });

  it('handles Sprint 4 # aliases: tongket, kiemtra, danhsachnhom, trangthai, xuatbanle', async () => {
    const { repo, gateway, sendQueue, handler } = makeHandler();
    await gateway.initialize();
    await repo.createOrUpdateShipment({
      shipment: baseShipment({ awbNumber: '809-20125081', status: 'UPDATED' }),
      groupName: 'Netpost',
      senderId: 's1',
      senderName: 'Staff',
      rawMessage: 'x',
    });

    const now = new Date('2026-12-15T10:00:00+07:00');
    await handler.handleInbound({
      senderId: 'boss',
      text: '#trangthai',
      replyGroupId: 'g1',
      now,
    });
    await handler.handleInbound({
      senderId: 'boss',
      text: '#danhsachnhom',
      replyGroupId: 'g1',
      now,
    });
    await handler.handleInbound({
      senderId: 'boss',
      text: '#tongket',
      replyGroupId: 'g1',
      now,
    });
    await handler.handleInbound({
      senderId: 'boss',
      text: '#kiemtra 809-2012 5081',
      replyGroupId: 'g1',
      now,
    });
    await handler.handleInbound({
      senderId: 'boss',
      text: '#kiemtra 000-99999999',
      replyGroupId: 'g1',
      now,
    });
    await handler.handleInbound({
      senderId: 'boss',
      text: '#xuatbanle Netpost',
      replyGroupId: 'g1',
      now,
    });
    await sendQueue.drain(15_000);

    expect(gateway.sent.some((s) => s.text.includes('Trạng thái bot'))).toBe(true);
    expect(gateway.sent.some((s) => s.text.includes('Nhóm đang theo dõi'))).toBe(true);
    expect(gateway.sent.some((s) => s.text.includes('#tongket'))).toBe(true);
    expect(gateway.sent.some((s) => s.text.includes('#kiemtra'))).toBe(true);
    expect(gateway.sent.some((s) => s.text.includes('Không tìm thấy vận đơn'))).toBe(true);
    expect(gateway.files.length).toBeGreaterThan(0);

    const empty = makeHandler({ seedGroups: false });
    await empty.gateway.initialize();
    await empty.handler.handleInbound({
      senderId: 'boss',
      text: '#danhsachnhom',
      replyGroupId: 'g1',
      now,
    });
    await empty.handler.handleInbound({
      senderId: 'boss',
      text: '#tongket',
      replyGroupId: 'g1',
      now,
    });
    await empty.sendQueue.drain(3000);
    expect(empty.gateway.sent.some((s) => s.text.includes('chưa có nhóm'))).toBe(true);
  });

  it('CR-03 sendTestReport dispatches today report to target group via SendQueue', async () => {
    const { gateway, sendQueue, handler } = makeHandler();
    await gateway.initialize();
    await handler.sendTestReport('target-rpt', new Date('2026-12-15T10:00:00+07:00'));
    await sendQueue.drain(3000);
    expect(gateway.sent.some((s) => s.groupId === 'target-rpt')).toBe(true);
  });
});
