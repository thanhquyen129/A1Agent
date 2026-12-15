import { z } from 'zod/v3';

export const MessageTemplateFieldAliasesSchema = z.object({
  flightDate: z.array(z.string()).min(1),
  billName: z.array(z.string()).min(1),
  route: z.array(z.string()).min(1),
  flightNumber: z.array(z.string()).min(1),
  flightTime: z.array(z.string()).min(1),
  awbNumber: z.array(z.string()).min(1),
  cargoType: z.array(z.string()).min(1),
  piecesAndWeight: z.array(z.string()).default([]),
  piecesOnly: z.array(z.string()).default([]),
  weightOnly: z.array(z.string()).default([]),
  securityFeeKeywords: z.array(z.string()).default([]),
  note: z.array(z.string()).default([]),
});

export const MessageTemplateDefaultsSchema = z
  .object({
    billName: z.string().optional(),
    route: z.string().optional(),
    cargoType: z.string().optional(),
  })
  .default({});

export const MessageTemplateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().optional(),
  groupIds: z.array(z.string()).default([]),
  priority: z.number().int().default(100),
  enabled: z.boolean().default(true),
  sampleMessage: z.string().min(1),
  fieldAliases: MessageTemplateFieldAliasesSchema,
  defaults: MessageTemplateDefaultsSchema,
  aiHint: z.string().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  updatedBy: z.string(),
});

export type MessageTemplate = z.infer<typeof MessageTemplateSchema>;
export type MessageTemplateFieldAliases = z.infer<typeof MessageTemplateFieldAliasesSchema>;

const SYSTEM_TS = '2026-12-01T00:00:00.000Z';

/** Built-in LSS templates (zero-regex config for ops staff). */
export const DEFAULT_LSS_TEMPLATES: MessageTemplate[] = [
  MessageTemplateSchema.parse({
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Mẫu chuẩn Netpost',
    description: 'Báo hàng chuẩn LSS — kiện & cân gộp một dòng',
    groupIds: [],
    priority: 10,
    enabled: true,
    sampleMessage: `Báo hàng ngày 11/12/2026
Bill : Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-2012 5081
Loại hàng: HTT
Số kiện bay: 09 kiện= 106kg
(200k an ninh)`,
    fieldAliases: {
      flightDate: ['Báo hàng ngày', 'Ngày bay'],
      billName: ['Bill', 'Tên khách'],
      route: ['Chặng', 'Tuyến'],
      flightNumber: ['Chuyến bay'],
      flightTime: ['Giờ bay'],
      awbNumber: ['Số vận đơn', 'AWB'],
      cargoType: ['Loại hàng'],
      piecesAndWeight: ['Số kiện bay'],
      piecesOnly: [],
      weightOnly: [],
      securityFeeKeywords: ['an ninh', 'xử lý pin'],
      note: ['Ghi chú'],
    },
    defaults: { billName: 'Netpost', cargoType: 'HTT' },
    aiHint: 'Mẫu Netpost chuẩn: kiện=kg trên một dòng; phí an ninh trong ngoặc.',
    createdAt: SYSTEM_TS,
    updatedAt: SYSTEM_TS,
    updatedBy: 'system',
  }),
  MessageTemplateSchema.parse({
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Mẫu rút gọn Kho Nội Bài',
    description: 'Tách riêng Số kiện và Trọng lượng',
    groupIds: [],
    priority: 20,
    enabled: true,
    sampleMessage: `Báo hàng ngày 11/12/2026
Bill: Kho Noi Bai
Chặng: HAN-SGN
Chuyến bay: VN215
Giờ bay: 14:30
Số vận đơn: 738-4455 1122
Loại hàng: HTT
Số kiện: 15
Trọng lượng: 230.5 kg`,
    fieldAliases: {
      flightDate: ['Báo hàng ngày', 'Ngày'],
      billName: ['Bill', 'Khách'],
      route: ['Chặng'],
      flightNumber: ['Chuyến bay'],
      flightTime: ['Giờ bay'],
      awbNumber: ['Số vận đơn', 'AWB'],
      cargoType: ['Loại hàng'],
      piecesAndWeight: [],
      piecesOnly: ['Số kiện', 'Kiện'],
      weightOnly: ['Trọng lượng', 'Cân nặng', 'Kg'],
      securityFeeKeywords: ['an ninh'],
      note: ['Ghi chú'],
    },
    defaults: {},
    aiHint: 'Mẫu Kho Nội Bài: Số kiện và Trọng lượng tách dòng riêng.',
    createdAt: SYSTEM_TS,
    updatedAt: SYSTEM_TS,
    updatedBy: 'system',
  }),
];
