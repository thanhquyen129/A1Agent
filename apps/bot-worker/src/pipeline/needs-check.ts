import {
  toFlightDateInVn,
  toIsoTimestamp,
  type ParseResult,
  type ShipmentRecord,
  ShipmentRecordSchema,
} from '@a1agent/shared';
import { setOptional } from './optional.js';

export function needsCheckFallback(params: {
  groupId: string;
  sourceMessageId: string;
  rawText: string;
  reason: string;
  attachmentUrl?: string | undefined;
  messageTimestamp?: Date | string | undefined;
}): ParseResult {
  const flightDate = params.messageTimestamp
    ? toFlightDateInVn(params.messageTimestamp)
    : '1970-01-01';
  const sentAt = toIsoTimestamp(params.messageTimestamp);
  const record: ShipmentRecord = {
    groupId: params.groupId,
    flightDate,
    billName: '',
    route: '',
    flightNumber: '',
    flightTime: '',
    awbNumber: `NEEDS_CHECK-${params.sourceMessageId}`,
    cargoType: 'UNKNOWN',
    pieces: 0,
    weightKg: 0,
    securityFeeVnd: 0,
    status: 'NEEDS_CHECK',
    checkReasons: [params.reason],
    parserSource: 'manual',
    rawText: params.rawText,
    sourceMessageId: params.sourceMessageId,
    ...(sentAt ? { sourceMessageSentAt: sentAt } : {}),
    revisionHistory: [],
  };
  setOptional(record, 'attachmentUrl', params.attachmentUrl);
  return {
    intent: 'NEEDS_CHECK',
    shipments: [ShipmentRecordSchema.parse(record)],
    parserSource: 'manual',
    rawText: params.rawText,
    warnings: [params.reason],
  };
}

export function buildNeedsCheckParams(base: {
  groupId: string;
  sourceMessageId: string;
  rawText: string;
  reason: string;
  attachmentUrl?: string | undefined;
  messageTimestamp?: Date | string | undefined;
}): Parameters<typeof needsCheckFallback>[0] {
  const params: Parameters<typeof needsCheckFallback>[0] = {
    groupId: base.groupId,
    sourceMessageId: base.sourceMessageId,
    rawText: base.rawText,
    reason: base.reason,
  };
  setOptional(params, 'attachmentUrl', base.attachmentUrl);
  setOptional(params, 'messageTimestamp', base.messageTimestamp);
  return params;
}
