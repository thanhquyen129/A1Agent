import { describe, expect, it } from 'vitest';
import { MemoryFirestoreAdapter } from './firestore-adapter.js';
import { FirestoreShipmentRepository } from './shipmentRepository.js';

const baseShipment = {
  groupId: 'g1',
  flightDate: '2026-12-11',
  billName: 'Netpost',
  route: 'HAN-DAD',
  flightNumber: '9G905',
  flightTime: '05:45',
  awbNumber: '809-20125081',
  cargoType: 'HTT' as const,
  pieces: 10,
  weightKg: 150,
  securityFeeVnd: 0,
  status: 'OK' as const,
  checkReasons: [] as string[],
  parserSource: 'regex' as const,
  rawText: 'raw',
  sourceMessageId: 'msg1',
  revisionHistory: [] as [],
};

describe('FirestoreShipmentRepository (DI MemoryFirestoreAdapter)', () => {
  it('creates then idempotently skips duplicate sourceMessageId', async () => {
    const db = new MemoryFirestoreAdapter();
    const repo = new FirestoreShipmentRepository(db);
    const first = await repo.createOrUpdateShipment({
      shipment: baseShipment,
      groupName: 'LSS',
      senderId: 'u1',
      senderName: 'Ops',
      rawMessage: 'raw',
    });
    expect(first.created).toBe(true);
    expect(first.skippedDuplicateMessage).toBe(false);

    const second = await repo.createOrUpdateShipment({
      shipment: baseShipment,
      groupName: 'LSS',
      senderId: 'u1',
      senderName: 'Ops',
      rawMessage: 'raw',
    });
    expect(second.skippedDuplicateMessage).toBe(true);
    expect(await repo.hasProcessed('msg1')).toBe(true);
  });

  it('implicit overwrite on same AWB key marks UPDATED + deduplicated checkReasons (clean on first create)', async () => {
    const db = new MemoryFirestoreAdapter();
    const repo = new FirestoreShipmentRepository(db);
    const first = await repo.createOrUpdateShipment({
      shipment: baseShipment,
      groupName: 'LSS',
      senderId: 'u1',
      senderName: 'Ops',
      rawMessage: 'v1',
      implicitOverwrite: true,
    });
    expect(first.created).toBe(true);
    expect(first.doc.checkReasons).toEqual([]);

    const next = await repo.createOrUpdateShipment({
      shipment: {
        ...baseShipment,
        sourceMessageId: 'msg2',
        pieces: 12,
        weightKg: 170,
      },
      groupName: 'LSS',
      senderId: 'u1',
      senderName: 'Ops',
      rawMessage: 'v2',
      implicitOverwrite: true,
    });
    expect(next.created).toBe(false);
    expect(next.doc.status).toBe('UPDATED');
    expect(next.doc.checkReasons).toEqual(['IMPLICIT_OVERWRITE_NEW_MESSAGE']);
    expect(next.doc.firestoreRevisionHistory.length).toBeGreaterThanOrEqual(2);

    const third = await repo.createOrUpdateShipment({
      shipment: {
        ...baseShipment,
        sourceMessageId: 'msg3',
        pieces: 15,
        weightKg: 190,
      },
      groupName: 'LSS',
      senderId: 'u1',
      senderName: 'Ops',
      rawMessage: 'v3',
      implicitOverwrite: true,
    });
    expect(third.doc.checkReasons).toEqual(['IMPLICIT_OVERWRITE_NEW_MESSAGE']);
  });

  it('updateShipment CANCEL and saveNeedsCheck for NEEDS_CHECK docId', async () => {
    const db = new MemoryFirestoreAdapter();
    const repo = new FirestoreShipmentRepository(db);
    const created = await repo.createOrUpdateShipment({
      shipment: baseShipment,
      groupName: 'LSS',
      senderId: 'u1',
      senderName: 'Ops',
      rawMessage: 'v1',
    });
    const cancelled = await repo.updateShipment({
      docId: created.doc.docId,
      next: { ...created.doc, status: 'CANCELLED', sourceMessageId: 'msg-cancel' },
      modifiedBy: 'u1',
      action: 'CANCEL',
      rawMessage: 'hủy',
      checkReason: 'USER_CANCEL',
    });
    expect(cancelled.status).toBe('CANCELLED');
    expect(cancelled.checkReasons).toContain('USER_CANCEL');

    const nc = await repo.saveNeedsCheck({
      shipment: {
        ...baseShipment,
        awbNumber: 'NEEDS_CHECK-blurry',
        sourceMessageId: 'msg-nc',
        status: 'NEEDS_CHECK',
      },
      groupName: 'LSS',
      senderId: 'u1',
      senderName: 'Ops',
      rawMessage: 'blur',
      reasons: ['OCR_BLURRY'],
    });
    expect(nc.docId).toBe('g1_msg-nc');
    expect(nc.checkReasons).toContain('OCR_BLURRY');
  });

  it('findByAwbSuffix filters within 7 days and markProcessed', async () => {
    const db = new MemoryFirestoreAdapter();
    const repo = new FirestoreShipmentRepository(db);
    const todayIso = new Date().toISOString().slice(0, 10);
    await repo.createOrUpdateShipment({
      shipment: { ...baseShipment, flightDate: todayIso },
      groupName: 'LSS',
      senderId: 'u1',
      senderName: 'Ops',
      rawMessage: 'v1',
    });
    const hits = await repo.findByAwbSuffix({ groupId: 'g1', suffix: '5081', withinDays: 7 });
    expect(hits).toHaveLength(1);
    expect(await repo.findBySourceMessageId('msg1')).not.toBeNull();
    await repo.markProcessed('extra');
    expect(await repo.hasProcessed('extra')).toBe(true);
  });

  it('updateShipment throws when missing', async () => {
    const db = new MemoryFirestoreAdapter();
    const repo = new FirestoreShipmentRepository(db);
    await expect(
      repo.updateShipment({
        docId: 'missing',
        next: baseShipment,
        modifiedBy: 'u1',
        action: 'UPDATE',
        rawMessage: 'x',
      }),
    ).rejects.toThrow(/not found/i);
  });

  it('duplicate processed without shipment doc still skips', async () => {
    const db = new MemoryFirestoreAdapter();
    const repo = new FirestoreShipmentRepository(db);
    await repo.markProcessed('orphan-msg');
    const out = await repo.createOrUpdateShipment({
      shipment: { ...baseShipment, sourceMessageId: 'orphan-msg' },
      groupName: 'LSS',
      senderId: 'u1',
      senderName: 'Ops',
      rawMessage: 'x',
    });
    expect(out.skippedDuplicateMessage).toBe(true);
    expect(out.created).toBe(false);
  });

  it('findByDocKey returns null for missing', async () => {
    const db = new MemoryFirestoreAdapter();
    const repo = new FirestoreShipmentRepository(db);
    expect(
      await repo.findByDocKey({
        groupId: 'g1',
        awbNumber: '809-20125081',
        flightDate: '2026-12-11',
        sourceMessageId: 'x',
      }),
    ).toBeNull();
    expect(await repo.findBySourceMessageId('none')).toBeNull();
  });

  it('create without implicitOverwrite and update without checkReason', async () => {
    const db = new MemoryFirestoreAdapter();
    const repo = new FirestoreShipmentRepository(db);
    const created = await repo.createOrUpdateShipment({
      shipment: baseShipment,
      groupName: 'LSS',
      senderId: 'u1',
      senderName: 'Ops',
      rawMessage: 'v1',
      implicitOverwrite: false,
      attachmentUrls: ['https://drive/x'],
    });
    expect(created.doc.attachmentUrls).toContain('https://drive/x');
    const updated = await repo.updateShipment({
      docId: created.doc.docId,
      next: { ...created.doc, pieces: 99, sourceMessageId: 'msg-upd' },
      modifiedBy: 'u1',
      action: 'UPDATE',
      rawMessage: 'upd',
    });
    expect(updated.pieces).toBe(99);
    expect(updated.firestoreRevisionHistory.length).toBeGreaterThanOrEqual(1);

    const emptySuffix = await repo.findByAwbSuffix({ groupId: 'g1', suffix: '0000' });
    expect(emptySuffix).toHaveLength(0);
  });
});
