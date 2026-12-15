import { z } from 'zod';
import { CargoTypeEnum } from '@a1agent/shared';

/** Structured JSON schema expected from Gemini Fast / Vision for free-form cargo text. */
export const GeminiShipmentDraftSchema = z.object({
  billName: z.string().default(''),
  route: z.string().default(''),
  flightNumber: z.string().default(''),
  flightTime: z.string().default(''),
  flightDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .default(null),
  awbNumber: z.string().min(1),
  cargoType: CargoTypeEnum.default('UNKNOWN'),
  pieces: z.number().int().nonnegative().default(0),
  weightKg: z.number().nonnegative().default(0),
  securityFeeVnd: z.number().int().nonnegative().default(0),
  notes: z.string().optional(),
});
export type GeminiShipmentDraft = z.infer<typeof GeminiShipmentDraftSchema>;

export const GeminiParseResponseSchema = z.object({
  shipments: z.array(GeminiShipmentDraftSchema),
});
export type GeminiParseResponse = z.infer<typeof GeminiParseResponseSchema>;

export const GeminiColumnMapSchema = z.object({
  billName: z.string().nullable(),
  route: z.string().nullable(),
  flightNumber: z.string().nullable(),
  flightTime: z.string().nullable(),
  flightDate: z.string().nullable(),
  awbNumber: z.string(),
  cargoType: z.string().nullable(),
  pieces: z.string().nullable(),
  weightKg: z.string().nullable(),
  securityFeeVnd: z.string().nullable(),
  notes: z.string().nullable(),
});
export type GeminiColumnMap = z.infer<typeof GeminiColumnMapSchema>;

export class GeminiQuotaExceededError extends Error {
  readonly code = 'AI_QUOTA_EXCEEDED_MANUAL_REVIEW' as const;

  constructor(message = 'Gemini quota exhausted after retries') {
    super(message);
    this.name = 'GeminiQuotaExceededError';
  }
}

export class GeminiTransientError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = 'GeminiTransientError';
  }
}
