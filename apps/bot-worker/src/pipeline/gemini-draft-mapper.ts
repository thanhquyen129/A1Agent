import {
  normalizeAwb,
  normalizeRoute,
  parseDateVN,
  toFlightDateInVn,
  toIsoTimestamp,
  type ParserSource,
  type ShipmentRecord,
} from '@a1agent/shared';
import { type GeminiShipmentDraft } from '../ai/gemini-types.js';
import { parseCargoType } from '../parsers/cargo-type.js';
import { setOptional } from './optional.js';

interface DraftsToShipmentsParams {
  drafts: GeminiShipmentDraft[];
  groupId: string;
  sourceMessageId: string;
  rawText: string;
  parserSource: ParserSource;
  messageTimestamp?: Date | string | undefined;
  attachmentUrl?: string | undefined;
}

export function draftsToShipments(params: DraftsToShipmentsParams): ShipmentRecord[] {
  const fallbackDate = params.messageTimestamp
    ? toFlightDateInVn(params.messageTimestamp)
    : (parseDateVN(params.rawText) ?? '1970-01-01');

  return params.drafts.map((draft) => {
    const awbNumber = normalizeAwb(draft.awbNumber);
    const checkReasons: string[] = [];
    let status: ShipmentRecord['status'] = 'OK';
    if (!draft.weightKg) {
      checkReasons.push('Thiếu trọng lượng — cần đối chiếu thủ công');
      status = 'NEEDS_CHECK';
    }
    if (!draft.pieces) {
      checkReasons.push('Thiếu số kiện');
      status = 'NEEDS_CHECK';
    }
    if (!awbNumber) {
      checkReasons.push('AWB không hợp lệ');
      status = 'NEEDS_CHECK';
    }

    const sentAt = toIsoTimestamp(params.messageTimestamp);
    const record: ShipmentRecord = {
      groupId: params.groupId,
      flightDate: draft.flightDate ?? fallbackDate,
      billName: draft.billName,
      route: normalizeRoute(draft.route),
      flightNumber: draft.flightNumber,
      flightTime: draft.flightTime,
      awbNumber: awbNumber || draft.awbNumber,
      cargoType:
        draft.cargoType === 'UNKNOWN' ? parseCargoType(draft.notes ?? null) : draft.cargoType,
      pieces: draft.pieces,
      weightKg: draft.weightKg,
      securityFeeVnd: draft.securityFeeVnd,
      status,
      checkReasons,
      parserSource: params.parserSource,
      rawText: params.rawText,
      sourceMessageId: params.sourceMessageId,
      ...(sentAt ? { sourceMessageSentAt: sentAt } : {}),
      revisionHistory: [],
    };
    setOptional(record, 'attachmentUrl', params.attachmentUrl);
    setOptional(record, 'notes', draft.notes);
    return record;
  });
}

export function buildDraftMapperParams(
  base: Omit<DraftsToShipmentsParams, 'messageTimestamp' | 'attachmentUrl'> & {
    messageTimestamp?: Date | string | undefined;
    attachmentUrl?: string | undefined;
  },
): DraftsToShipmentsParams {
  const params: DraftsToShipmentsParams = {
    drafts: base.drafts,
    groupId: base.groupId,
    sourceMessageId: base.sourceMessageId,
    rawText: base.rawText,
    parserSource: base.parserSource,
  };
  setOptional(params, 'messageTimestamp', base.messageTimestamp);
  setOptional(params, 'attachmentUrl', base.attachmentUrl);
  return params;
}
