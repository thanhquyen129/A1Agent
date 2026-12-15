import { z } from 'zod/v3';

export const CargoTypeEnum = z.enum(['HTT', 'VUL', 'PER', 'GEN', 'OTHER', 'UNKNOWN']);
export type CargoType = z.infer<typeof CargoTypeEnum>;

export const ShipmentStatusEnum = z.enum(['OK', 'UPDATED', 'CANCELLED', 'NEEDS_CHECK']);
export type ShipmentStatus = z.infer<typeof ShipmentStatusEnum>;

export const ParserSourceEnum = z.enum([
  'regex',
  'template',
  'gemini_fast',
  'gemini_vision',
  'excel',
  'word',
  'manual',
  'noise',
]);
export type ParserSource = z.infer<typeof ParserSourceEnum>;

export const ParseIntentEnum = z.enum([
  'CREATE_SHIPMENT',
  'UPDATE_SHIPMENT',
  'CANCEL_SHIPMENT',
  'NOISE',
  'NEEDS_CHECK',
]);
export type ParseIntent = z.infer<typeof ParseIntentEnum>;
