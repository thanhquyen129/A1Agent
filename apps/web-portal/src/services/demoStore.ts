import {
  DEFAULT_LSS_TEMPLATES,
  DEFAULT_QUICK_REPLY_TEMPLATES,
  type AllowedCommandSender,
  type AllowedUser,
  type AuditLog,
  type BotCommandRequest,
  type BotRuntimeSettings,
  type BroadcastJob,
  type MessageTemplate,
  type MonitoredGroup,
  type QuickReplyRequest,
  type ShipmentRecord,
  type SystemStatus,
  type ZaloContactsCatalog,
  type ZaloGroupsCatalog,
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
      sourceMessageSentAt: `${flightDate}T10:42:00.000Z`,
      createdAt: `${flightDate}T10:42:02.000Z`,
      updatedAt: `${flightDate}T10:42:02.000Z`,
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
      sourceMessageSentAt: `${flightDate}T08:15:00.000Z`,
      createdAt: `${flightDate}T08:15:02.000Z`,
      updatedAt: `${flightDate}T08:15:02.000Z`,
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
    tags: ['Ưu tiên', 'Đại lý lớn'],
    operationalNote: 'Nhóm báo hàng chính đầu Hà Nội — ưu tiên xác nhận trước 17:30.',
    assignedStaffEmails: [],
    lastMessageAt: new Date(Date.now() - 15 * 60_000).toISOString(),
    dormantThresholdHours: 48,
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
    tags: ['Nội bộ'],
    operationalNote: 'Nhóm điều phối kho Nội Bài.',
    assignedStaffEmails: ['staff@lsslogistics.vn'],
    lastMessageAt: new Date(Date.now() - 72 * 3_600_000).toISOString(),
    dormantThresholdHours: 48,
  },
];

export const demoAllowedUsers: AllowedUser[] = [
  { email: 'demo@lsslogistics.vn', role: 'admin', displayName: 'Điều phối Demo', active: true },
  { email: 'staff@lsslogistics.vn', role: 'staff', displayName: 'Kế toán Demo', active: true },
];

export const demoShipments: ShipmentRecord[] = buildDemoShipments(todayIsoInHcm());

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
  lastBackupAt: new Date(Date.now() - 3_600_000).toISOString(),
  lastBackupFileName: 'backup_shipments_demo.json.gz',
  lastBackupFolderUrl: 'https://drive.google.com/drive/folders/demo',
  health: {
    state: 'HEALTHY',
    dailySentCount: 18,
    dailySendLimit: 150,
    quotaDateKey: todayIsoInHcm(),
    sendSuccessToday: 18,
    sendFailedToday: 0,
    disconnectsToday: 0,
    lastInboundAt: new Date(Date.now() - 15 * 60_000).toISOString(),
    lastOutboundAt: new Date(Date.now() - 30 * 60_000).toISOString(),
  },
};

export const demoZaloGroupsCatalog: ZaloGroupsCatalog = {
  groups: [
    {
      groupId: DEMO_GROUP_A,
      name: 'LSS Hà Nội — Báo hàng',
      avatarUrl: null,
      memberCount: 14,
      updatedAt: new Date().toISOString(),
    },
    {
      groupId: DEMO_GROUP_B,
      name: 'Kho Nội Bài — Điều phối',
      avatarUrl: null,
      memberCount: 9,
      updatedAt: new Date().toISOString(),
    },
    {
      groupId: 'demo-group-new-netpost',
      name: 'Khách hàng Netpost — Báo bay',
      avatarUrl: null,
      memberCount: 6,
      updatedAt: new Date().toISOString(),
    },
  ],
  totalCount: 3,
  syncStatus: 'IDLE',
  lastSyncedAt: new Date().toISOString(),
  lastError: null,
  workerVersion: 'demo-0.1.0',
};

export const demoZaloContactsCatalog: ZaloContactsCatalog = {
  contacts: [
    {
      uid: 'demo-uid-1',
      displayName: 'Nguyễn Minh Tuấn',
      avatarUrl: null,
      source: 'GROUP_MEMBER',
      groupIds: [DEMO_GROUP_A],
    },
    {
      uid: 'demo-uid-2',
      displayName: 'Trần Thu Hà',
      avatarUrl: null,
      source: 'GROUP_MEMBER',
      groupIds: [DEMO_GROUP_A, DEMO_GROUP_B],
    },
    {
      uid: 'demo-uid-3',
      displayName: 'Lê Hoàng Nam',
      avatarUrl: null,
      source: 'FRIEND',
      groupIds: [],
    },
  ],
  totalCount: 3,
  syncStatus: 'IDLE',
  lastSyncedAt: new Date().toISOString(),
  lastError: null,
  workerVersion: 'demo-0.1.0',
};

export const demoBotSettings: BotRuntimeSettings = {
  defaultReportGroupId: DEMO_GROUP_B,
  defaultReportGroupName: 'Kho Nội Bài — Điều phối',
  autoReportEnabled: true,
  reportSchedules: ['18:00', '22:00'],
  dailySendLimit: 150,
  defaultDormantHours: 48,
  quickReplyTemplates: DEFAULT_QUICK_REPLY_TEMPLATES.map((t) => ({ ...t })),
  updatedAt: new Date().toISOString(),
  updatedBy: 'demo@lsslogistics.vn',
};

export const demoBroadcastJobs: BroadcastJob[] = [
  {
    id: 'demo-broadcast-1',
    title: 'Thông báo đổi giờ cut-off chuyến tối',
    message: 'Kính gửi quý đối tác, hôm nay chuyến tối chốt hàng sớm hơn 30 phút (trước 17:30).',
    targetGroupIds: [DEMO_GROUP_A],
    isTestSend: false,
    status: 'COMPLETED',
    totalTargets: 1,
    sentCount: 1,
    failedCount: 0,
    results: [
      {
        groupId: DEMO_GROUP_A,
        groupName: 'LSS Hà Nội — Báo hàng',
        ok: true,
        sentAt: new Date(Date.now() - 45 * 60_000).toISOString(),
      },
    ],
    createdBy: 'demo@lsslogistics.vn',
    createdAt: new Date(Date.now() - 50 * 60_000).toISOString(),
    startedAt: new Date(Date.now() - 49 * 60_000).toISOString(),
    finishedAt: new Date(Date.now() - 45 * 60_000).toISOString(),
  },
];

export const demoQuickReplies = new Map<string, QuickReplyRequest>();

export const demoBotCommands: BotCommandRequest = {};

export const demoCommandSenders: AllowedCommandSender[] = [
  {
    senderId: 'demo-uid-1',
    displayName: 'Nguyễn Minh Tuấn',
    avatarUrl: null,
    updatedAt: new Date().toISOString(),
    updatedBy: 'demo@lsslogistics.vn',
  },
];

export const demoAuditLogs: AuditLog[] = [
  {
    id: 'demo-audit-1',
    actorEmail: 'demo@lsslogistics.vn',
    action: 'shipment.confirm_ok',
    entityType: 'shipment',
    entityId: 'demo-shipment-2',
    at: new Date().toISOString(),
    before: { status: 'NEEDS_CHECK' },
    after: { status: 'OK' },
    note: 'Xác nhận OK nhanh',
  },
];

export function demoGroupName(groupId: string): string {
  return demoGroups.find((g) => g.groupId === groupId)?.groupName ?? groupId;
}
