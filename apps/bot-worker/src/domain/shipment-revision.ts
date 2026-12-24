import { dedupeCheckReasons, type ShipmentRecord } from '@a1agent/shared';
import { type IntentDetection } from '../parsers/intent-detector.js';

function snapshotOf(record: ShipmentRecord): Record<string, unknown> {
  return {
    pieces: record.pieces,
    weightKg: record.weightKg,
    securityFeeVnd: record.securityFeeVnd,
    status: record.status,
    billName: record.billName,
    route: record.route,
    flightNumber: record.flightNumber,
    flightTime: record.flightTime,
    cargoType: record.cargoType,
  };
}

interface ApplyUpdateInput {
  existing: ShipmentRecord;
  detection: IntentDetection;
  sourceMessageId: string;
  reasonVi: string;
  at?: string;
  patch?: Partial<
    Pick<
      ShipmentRecord,
      | 'pieces'
      | 'weightKg'
      | 'securityFeeVnd'
      | 'billName'
      | 'route'
      | 'flightNumber'
      | 'flightTime'
    >
  >;
}

/**
 * Pure domain update: never duplicates; appends revisionHistory; status UPDATED.
 */
export function applyShipmentUpdate(input: ApplyUpdateInput): ShipmentRecord {
  const at = input.at ?? new Date().toISOString();
  const next: ShipmentRecord = {
    ...input.existing,
    revisionHistory: [
      ...input.existing.revisionHistory,
      {
        at,
        sourceMessageId: input.sourceMessageId,
        reason: input.reasonVi,
        previous: snapshotOf(input.existing),
      },
    ],
    status: 'UPDATED',
    checkReasons: dedupeCheckReasons([...input.existing.checkReasons, input.reasonVi]),
    updatedAt: at,
    sourceMessageId: input.sourceMessageId,
  };

  if (input.detection.piecesHint !== null) {
    next.pieces = input.detection.piecesHint;
  }
  if (input.detection.weightHint !== null) {
    next.weightKg = input.detection.weightHint;
  }
  if (input.detection.securityFeeHint !== null) {
    next.securityFeeVnd = input.detection.securityFeeHint;
  }
  if (input.patch) {
    Object.assign(next, input.patch);
  }
  return next;
}

/**
 * Soft-cancel: never hard-delete; status CANCELLED; history preserved.
 */
export function applyShipmentCancel(params: {
  existing: ShipmentRecord;
  sourceMessageId: string;
  reasonVi: string;
  at?: string;
}): ShipmentRecord {
  const at = params.at ?? new Date().toISOString();
  return {
    ...params.existing,
    status: 'CANCELLED',
    checkReasons: dedupeCheckReasons([...params.existing.checkReasons, params.reasonVi]),
    revisionHistory: [
      ...params.existing.revisionHistory,
      {
        at,
        sourceMessageId: params.sourceMessageId,
        reason: params.reasonVi,
        previous: snapshotOf(params.existing),
      },
    ],
    updatedAt: at,
    sourceMessageId: params.sourceMessageId,
  };
}

/**
 * Upsert by (groupId, flightDate, awbNumber) — returns updated existing or the incoming create.
 */
export function upsertByAwb(params: {
  existing: ShipmentRecord | undefined;
  incoming: ShipmentRecord;
  reasonVi?: string;
}): { record: ShipmentRecord; created: boolean } {
  if (!params.existing) {
    return { record: params.incoming, created: true };
  }
  const detection = {
    intent: 'UPDATE_SHIPMENT' as const,
    awbHint: params.incoming.awbNumber,
    piecesHint: params.incoming.pieces,
    weightHint: params.incoming.weightKg,
    securityFeeHint: params.incoming.securityFeeVnd,
    reason: params.reasonVi ?? 'Gửi lại cùng AWB — cập nhật bản ghi cũ',
  };
  return {
    record: applyShipmentUpdate({
      existing: params.existing,
      detection,
      sourceMessageId: params.incoming.sourceMessageId,
      reasonVi: detection.reason,
      patch: {
        billName: params.incoming.billName,
        route: params.incoming.route,
        flightNumber: params.incoming.flightNumber,
        flightTime: params.incoming.flightTime,
        pieces: params.incoming.pieces,
        weightKg: params.incoming.weightKg,
        securityFeeVnd: params.incoming.securityFeeVnd,
      },
    }),
    created: false,
  };
}
