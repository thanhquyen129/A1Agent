import { z } from 'zod/v3';
import { ParseIntentEnum, ParserSourceEnum } from './enums.js';
import { ShipmentRecordSchema } from './shipment.js';

export const ParseResultSchema = z.object({
  intent: ParseIntentEnum,
  shipments: z.array(ShipmentRecordSchema),
  parserSource: ParserSourceEnum,
  rawText: z.string(),
  confidence: z.number().min(0).max(1).optional(),
  warnings: z.array(z.string()).default([]),
});
export type ParseResult = z.infer<typeof ParseResultSchema>;
