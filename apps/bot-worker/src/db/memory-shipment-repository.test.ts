import { describe, expect, it } from 'vitest';
import { type ShipmentRecord } from '@a1agent/shared';
import {
  applyDomainCancel,
  applyDomainUpdate,
  MemoryShipmentRepository,
} from './memory-shipment-repository.js';

function sample(partial: Partial<ShipmentRecord> = {}): ShipmentRecord {
  return {
    groupId: 'g1',
    flightDate: '2026-12-11',
    billName: 'Netpost',
    route: 'HAN-DAD',
    flightNumber: '9G905',
    flightTime: '05:45',
    awbNumber: '809-20125081',
    cargoType: 'HTT',
    pieces: 10,
    weightKg: 150,
    securityFeeVnd: 0,
    status: 'OK',
    checkReasons: [],
    parserSource: 'regex',
    rawText: 'x',
    sourceMessageId: 'm1',
    revisionHistory: [],
    ...partial,
  };
}

describe('MemoryShipmentRepository', () => {
  it('idempotent create + NEEDS_CHECK doc ids', async () => {
    const repo = new MemoryShipmentRepository();
    const a = await repo.createOrUpdateShipment({
      shipment: sample(),
      groupName: 'G',
      senderId: 's',
      senderName: 'n',
      rawMessage: 'x',
      implicitOverwrite: true,
    });
    expect(a.created).toBe(true);

    const overwrite = await repo.createOrUpdateShipment({
      shipment: sample({ sourceMessageId: 'm2', pieces: 12, weightKg: 170 }),
      groupName: 'G',
      senderId: 's',
      senderName: 'n',
      rawMessage: 'again',
      implicitOverwrite: true,
    });
    expect(overwrite.created).toBe(false);
    expect(overwrite.doc.status).toBe('UPDATED');

    const dup = await repo.createOrUpdateShipment({
      shipment: sample(),
      groupName: 'G',
      senderId: 's',
      senderName: 'n',
      rawMessage: 'x',
    });
    expect(dup.skippedDuplicateMessage).toBe(true);

    const updated = applyDomainUpdate(overwrite.doc, { pieces: 13, weightKg: 180 }, 'm3', 'sua');
    await repo.updateShipment({
      docId: overwrite.doc.docId,
      next: updated,
      modifiedBy: 's',
      action: 'UPDATE',
      rawMessage: 'sua 13',
      checkReason: 'MANUAL',
    });
    const cancelled = applyDomainCancel(updated, 'm4', 'huy');
    const cancelDoc = await repo.updateShipment({
      docId: overwrite.doc.docId,
      next: cancelled,
      modifiedBy: 's',
      action: 'CANCEL',
      rawMessage: 'huy',
    });
    expect(cancelDoc.status).toBe('CANCELLED');

    const nc = await repo.saveNeedsCheck({
      shipment: sample({
        awbNumber: 'NEEDS_CHECK-m9',
        sourceMessageId: 'm9',
        status: 'NEEDS_CHECK',
      }),
      groupName: 'G',
      senderId: 's',
      senderName: 'n',
      rawMessage: 'bad',
      reasons: ['X'],
    });
    expect(nc.docId).toBe('g1_m9');
    expect(repo.asFindByAwbSuffix()({ groupId: 'g1', suffix: '5081' })?.awbNumber).toBe(
      '809-20125081',
    );
  });

  it('updateShipment throws when missing', async () => {
    const repo = new MemoryShipmentRepository();
    await expect(
      repo.updateShipment({
        docId: 'missing',
        next: sample(),
        modifiedBy: 's',
        action: 'UPDATE',
        rawMessage: 'x',
      }),
    ).rejects.toThrow(/not found/i);
  });

  it('covers finder edge branches and non-implicit overwrite', async () => {
    const repo = new MemoryShipmentRepository();
    await repo.createOrUpdateShipment({
      shipment: sample({ sourceMessageId: 'edge1' }),
      groupName: 'G',
      senderId: 's',
      senderName: 'n',
      rawMessage: 'x',
    });
    await repo.createOrUpdateShipment({
      shipment: sample({ sourceMessageId: 'edge2', pieces: 11 }),
      groupName: 'G',
      senderId: 's',
      senderName: 'n',
      rawMessage: 'no-implicit',
      implicitOverwrite: false,
    });

    // processed id without bySourceMessage map entry → scan fallback / empty stub
    repo.processed.add('ghost');
    const ghost = await repo.createOrUpdateShipment({
      shipment: sample({ sourceMessageId: 'ghost', awbNumber: '809-99999999' }),
      groupName: 'G',
      senderId: 's',
      senderName: 'n',
      rawMessage: 'ghost',
    });
    expect(ghost.skippedDuplicateMessage).toBe(true);

    expect(
      repo.asFindByAwb()({
        groupId: 'g1',
        flightDate: '2026-12-11',
        awbNumber: 'NEEDS_CHECK-x',
      }),
    ).toBeUndefined();

    expect(await repo.findBySourceMessageId('missing')).toBeNull();
    expect(await repo.findByAwbSuffix({ groupId: 'other', suffix: '5081' })).toHaveLength(0);
    expect(repo.asFindByMessageId()('nope')).toBeUndefined();
    expect(repo.asFindByAwbSuffix()({ groupId: 'g1', suffix: '5081' })).toBeDefined();
    expect(repo.asFindByAwbSuffix()({ groupId: 'g1', suffix: '1111' })).toBeUndefined();

    await repo.markProcessed('marked');
    expect(await repo.hasProcessed('marked')).toBe(true);
  });

  it('listByFlightDateRange filters by date and group', async () => {
    const repo = new MemoryShipmentRepository();
    await repo.createOrUpdateShipment({
      shipment: sample({
        flightDate: '2026-12-10',
        sourceMessageId: 'd1',
        awbNumber: '809-20125001',
      }),
      groupName: 'G',
      senderId: 's',
      senderName: 'n',
      rawMessage: 'a',
    });
    await repo.createOrUpdateShipment({
      shipment: sample({
        flightDate: '2026-12-12',
        sourceMessageId: 'd2',
        awbNumber: '809-20125002',
        groupId: 'g2',
      }),
      groupName: 'G2',
      senderId: 's',
      senderName: 'n',
      rawMessage: 'b',
    });
    const all = await repo.listByFlightDateRange({ fromIso: '2026-12-10', toIso: '2026-12-12' });
    expect(all.length).toBeGreaterThanOrEqual(2);
    const g1 = await repo.listByFlightDateRange({
      fromIso: '2026-12-10',
      toIso: '2026-12-12',
      groupId: 'g1',
    });
    expect(g1.every((d) => d.groupId === 'g1')).toBe(true);
    const limited = await repo.listByFlightDateRange({
      fromIso: '2026-12-10',
      toIso: '2026-12-12',
      limit: 1,
    });
    expect(limited).toHaveLength(1);
  });
});
