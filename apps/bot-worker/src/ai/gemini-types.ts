import { z } from 'zod/v3';
import { CargoTypeEnum } from '@a1agent/shared';

export const GEMINI_SHIPMENT_JSON_SCHEMA_HINT =
  'Return JSON strictly matching {"shipments":[{"billName":"string","route":"HAN-DAD","flightNumber":"VN215","flightTime":"08:30","flightDate":"YYYY-MM-DD or null","awbNumber":"809-20125081","cargoType":"HTT|PER|VUL|GEN|OTHER|UNKNOWN","pieces":0,"weightKg":0,"securityFeeVnd":0,"notes":""}]}.';

const nullToString = z.preprocess((v) => (v == null ? '' : String(v)), z.string());

const nullToNonNegInt = z.preprocess((v) => {
  if (v == null || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}, z.number().int().nonnegative());

const nullToNonNegNum = z.preprocess((v) => {
  if (v == null || v === '') return 0;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}, z.number().nonnegative());

const tolerantFlightDate = z.preprocess(
  (v) => {
    if (typeof v !== 'string') return null;
    const trimmed = v.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const dm = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dm?.[1] && dm[2] && dm[3]) {
      return `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
    }
    return null;
  },
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
);

const tolerantCargoType = z.preprocess((v) => {
  if (typeof v !== 'string') return 'UNKNOWN';
  const upper = v.trim().toUpperCase();
  if ((CargoTypeEnum.options as readonly string[]).includes(upper)) return upper;
  return 'UNKNOWN';
}, CargoTypeEnum);

const tolerantOptionalString = z.preprocess(
  (v) => (v == null || v === '' ? undefined : String(v)),
  z.string().optional(),
);

const GeminiShipmentDraftSchema = z.object({
  billName: nullToString.default(''),
  route: nullToString.default(''),
  flightNumber: nullToString.default(''),
  flightTime: nullToString.default(''),
  flightDate: tolerantFlightDate.default(null),
  awbNumber: z.string().min(1),
  cargoType: tolerantCargoType.default('UNKNOWN'),
  pieces: nullToNonNegInt.default(0),
  weightKg: nullToNonNegNum.default(0),
  securityFeeVnd: nullToNonNegInt.default(0),
  notes: tolerantOptionalString,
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
