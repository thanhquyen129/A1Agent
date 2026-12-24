import { z } from 'zod/v3';
import { CargoTypeEnum, ParserSourceEnum, ShipmentStatusEnum } from './enums.js';

export const RevisionSnapshotSchema = z.object({
  at: z.string().min(1),
  sourceMessageId: z.string().min(1),
  reason: z.string().min(1),
  previous: z.record(z.unknown()),
});
export type RevisionSnapshot = z.infer<typeof RevisionSnapshotSchema>;

export const ShipmentRecordSchema = z.object({
  id: z.string().optional(),
  groupId: z.string().min(1),
  flightDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  billName: z.string(),
  route: z.string(),
  flightNumber: z.string(),
  flightTime: z.string(),
  awbNumber: z.string().min(1),
  cargoType: CargoTypeEnum,
  pieces: z.number().int().nonnegative(),
  weightKg: z.number().nonnegative(),
  securityFeeVnd: z.number().int().nonnegative(),
  notes: z.string().optional(),
  status: ShipmentStatusEnum,
  checkReasons: z.array(z.string()),
  parserSource: ParserSourceEnum,
  rawText: z.string(),
  attachmentUrl: z.string().optional(),
  sourceMessageId: z.string().min(1),
  sourceMessageSentAt: z.string().optional(),
  revisionHistory: z.array(RevisionSnapshotSchema),
  matchedTemplateId: z.string().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type ShipmentRecord = z.infer<typeof ShipmentRecordSchema>;
