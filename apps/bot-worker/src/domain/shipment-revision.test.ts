import { describe, expect, it } from 'vitest';
import { type ShipmentRecord } from '@a1agent/shared';
import { applyShipmentCancel, applyShipmentUpdate, upsertByAwb } from './shipment-revision.js';

function base(): ShipmentRecord {
  return {
    groupId: 'g1',
    flightDate: '2026-12-11',
    billName: 'Netpost',
    route: 'HAN-DAD',
    flightNumber: '9G905',
    flightTime: '05:45',
    awbNumber: '809-20125081',
    cargoType: 'HTT',
    pieces: 9,
    weightKg: 106,
    securityFeeVnd: 200000,
    status: 'OK',
    checkReasons: [],
    parserSource: 'regex',
    rawText: 'raw',
    sourceMessageId: 'msg_100',
    revisionHistory: [],
  };
}

describe('shipment revision domain', () => {
  it('updates with revision history', () => {
    const updated = applyShipmentUpdate({
      existing: base(),
      detection: {
        intent: 'UPDATE_SHIPMENT',
        awbHint: '5081',
        piecesHint: 10,
        weightHint: 118,
        securityFeeHint: 200000,
        reason: 'edit',
      },
      sourceMessageId: 'msg_101',
      reasonVi: 'Tin nhắn đã sửa',
      at: '2026-12-11T12:00:00.000Z',
    });
    expect(updated.pieces).toBe(10);
    expect(updated.weightKg).toBe(118);
    expect(updated.status).toBe('UPDATED');
    expect(updated.revisionHistory).toHaveLength(1);
  });

  it('cancels without deleting history fields', () => {
    const cancelled = applyShipmentCancel({
      existing: base(),
      sourceMessageId: 'msg_15',
      reasonVi: 'Hủy',
    });
    expect(cancelled.status).toBe('CANCELLED');
    expect(cancelled.awbNumber).toBe('809-20125081');
  });

  it('upserts same AWB and deduplicates repeated checkReasons', () => {
    const incoming = { ...base(), securityFeeVnd: 300000, sourceMessageId: 'msg_140' };
    const { record, created } = upsertByAwb({
      existing: base(),
      incoming,
      reasonVi: 'IMPLICIT_OVERWRITE_NEW_MESSAGE',
    });
    expect(created).toBe(false);
    expect(record.securityFeeVnd).toBe(300000);
    expect(record.status).toBe('UPDATED');
    expect(record.checkReasons).toEqual(['IMPLICIT_OVERWRITE_NEW_MESSAGE']);

    const again = upsertByAwb({
      existing: record,
      incoming: { ...incoming, sourceMessageId: 'msg_141', pieces: 11 },
      reasonVi: 'IMPLICIT_OVERWRITE_NEW_MESSAGE',
    });
    expect(again.record.checkReasons).toEqual(['IMPLICIT_OVERWRITE_NEW_MESSAGE']);
  });
});
