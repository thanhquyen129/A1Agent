import { z } from 'zod';
import { CargoTypeEnum } from '@a1agent/shared';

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

export const GeminiSuggestedTemplateSchema = z.object({
  name: z.string().min(1),
  fieldAliases: z.object({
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
  }),
  defaults: z
    .object({
      billName: z.string().optional(),
      route: z.string().optional(),
      cargoType: z.string().optional(),
    })
    .default({}),
  aiHint: z.string().optional(),
});
export type GeminiSuggestedTemplate = z.infer<typeof GeminiSuggestedTemplateSchema>;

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

export class GeminiTimeoutError extends Error {
  constructor(message = 'Gemini request timed out') {
    super(message);
    this.name = 'GeminiTimeoutError';
  }
}

export const INLINE_DATA_MAX_BYTES = 4 * 1024 * 1024;
export const ABSOLUTE_MAX_BYTES = 20 * 1024 * 1024;
