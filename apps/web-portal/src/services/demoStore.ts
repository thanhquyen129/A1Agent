import {
  DEFAULT_LSS_TEMPLATES,
  type AllowedUser,
  type MessageTemplate,
  type MonitoredGroup,
  type ShipmentRecord,
  type SystemStatus,
} from '@a1agent/shared';

import { todayIsoInHcm } from '../lib/dates.js';

const DEMO_GROUP_A = 'demo-group-lss-han';
const DEMO_GROUP_B = 'demo-group-kho-nb';

function buildDemoShipments(flightDate: string): ShipmentRecord[] {
  const base = {
    flightDate,
    groupId: DEMO_GROUP_A,
    billName: 'Netpost',
    route: 'HAN-DAD',
    flightNumber: '9G905',
    flightTime: '05:45',
    cargoType: 'HTT' as const,
    parserSource: 'regex' as const,
    checkReasons: [] as string[],
    revisionHistory: [],
    sourceMessageId: 'demo-msg-1',
    rawText: `Báo hàng ngày ${flightDate.split('-').reverse().join('/')}
Bill : Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-2012 5081
Loại hàng: HTT
Số kiện bay: 09 kiện= 106kg
(200k an ninh)`,
    attachmentUrl: 'https://drive.google.com/file/d/demo-attachment/view',
  };

  return [
    {
      ...base,
      id: 'demo-shipment-1',
      awbNumber: '809-20125081',
      pieces: 9,
      weightKg: 106,
      securityFeeVnd: 200_000,
      status: 'NEEDS_CHECK',
      checkReasons: ['Đọc từ ảnh — cần đối chiếu'],
      notes: '',
    },
    {
      ...base,
      id: 'demo-shipment-2',
      groupId: DEMO_GROUP_A,
      awbNumber: '738-44551122',
      billName: 'Kho Noi Bai',
      route: 'HAN-SGN',
      flightNumber: 'VN215',
      flightTime: '14:30',
      pieces: 15,
      weightKg: 230.5,
      securityFeeVnd: 0,
      status: 'OK',
      sourceMessageId: 'demo-msg-2',
      rawText: 'Báo hàng mẫu kho Nội Bài — đã kiểm tra.',
    },
    {
      ...base,
      id: 'demo-shipment-3',
      groupId: DEMO_GROUP_B,
      awbNumber: '999-00001234',
      pieces: 4,
      weightKg: 48,
      securityFeeVnd: 0,
      status: 'UPDATED',
      checkReasons: ['Tin nhắn đã sửa'],
      revisionHistory: [
        {
          at: new Date().toISOString(),
          sourceMessageId: 'demo-msg-3',
          reason: 'Đổi số kiện theo tin trả lời',
          previous: { pieces: 3, weightKg: 40 },
        },
      ],
      sourceMessageId: 'demo-msg-3',
    },
    {
      ...base,
      id: 'demo-shipment-4',
      groupId: DEMO_GROUP_B,
      awbNumber: '111-22223333',
      pieces: 2,
      weightKg: 20,
      securityFeeVnd: 0,
      status: 'CANCELLED',
      checkReasons: ['Hủy theo yêu cầu khách'],
      sourceMessageId: 'demo-msg-4',
    },
  ];
}

export const demoGroups: MonitoredGroup[] = [
  {
    groupId: DEMO_GROUP_A,
    groupName: 'LSS Hà Nội — Báo hàng',
    active: true,
    enabled: true,
    timezone: 'Asia/Ho_Chi_Minh',
    dailyReportEnabled: true,
    excelSheetName: 'LSS_HAN',
    cutoffTime: '18:00',
    reportRecipientGroupId: '',
  },
  {
    groupId: DEMO_GROUP_B,
    groupName: 'Kho Nội Bài — Điều phối',
    active: true,
    enabled: true,
    timezone: 'Asia/Ho_Chi_Minh',
    dailyReportEnabled: true,
    excelSheetName: 'KHO_NB',
    cutoffTime: '18:00',
    reportRecipientGroupId: '',
  },
];

export const demoAllowedUsers: AllowedUser[] = [
  { email: 'demo@lsslogistics.vn', role: 'admin', displayName: 'Điều phối Demo', active: true },
  { email: 'staff@lsslogistics.vn', role: 'staff', displayName: 'Kế toán Demo', active: true },
];

export let demoShipments: ShipmentRecord[] = buildDemoShipments(todayIsoInHcm());

export const demoTemplates: MessageTemplate[] = DEFAULT_LSS_TEMPLATES.map((t) => ({ ...t }));

export const demoSystemStatus: SystemStatus = {
  status: 'AWAITING_QR',
  zaloConnected: false,
  qrBase64: null,
  qrUpdatedAt: new Date().toISOString(),
  sessionRestoredAt: null,
  lastHeartbeatAt: new Date(Date.now() - 120_000).toISOString(),
  lastQrRequiredAt: new Date().toISOString(),
  lastError: null,
  consecutiveGemini429: 0,
  outboundCircuitOpen: false,
  workerVersion: 'demo-0.1.0',
  notes: ['Chế độ demo — không kết nối bot thật.'],
  geminiBillingTier: 'free',
  geminiCallsToday: 12,
  geminiTokensToday: 48_000,
  geminiDailyCallLimit: 500,
  geminiDailyTokenLimit: 1_500_000,
  budgetCircuitOpen: false,
};

export function resetDemoShipmentsForDate(iso: string): void {
  demoShipments = buildDemoShipments(iso);
}

export function demoGroupName(groupId: string): string {
  return demoGroups.find((g) => g.groupId === groupId)?.groupName ?? groupId;
}
