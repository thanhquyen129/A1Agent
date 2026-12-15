import { type Firestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { ShipmentRecordSchema, type ShipmentRecord } from '@a1agent/shared';
import { upsertByAwb } from '../domain/shipment-revision.js';
import { createLogger } from '../ops/logger.js';
import { buildShipmentDocId } from './doc-id.js';
import { type IShipmentRepository, type ShipmentDoc, type UpsertShipmentInput } from './types.js';

const log = createLogger('shipment-repository');

function ttlSevenDaysFrom(now = new Date()): Date {
  return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
}

function toShipmentDoc(data: Record<string, unknown>, docId: string): ShipmentDoc {
  const record = ShipmentRecordSchema.parse({
    ...data,
    id: docId,
    checkReasons: data['checkReasons'] ?? [],
    revisionHistory: data['revisionHistory'] ?? [],
  });
  return {
    ...record,
    docId,
    groupName: String(data['groupName'] ?? ''),
    senderId: String(data['senderId'] ?? ''),
    senderName: String(data['senderName'] ?? ''),
    attachmentUrls: Array.isArray(data['attachmentUrls'])
      ? (data['attachmentUrls'] as string[])
      : [],
    firestoreRevisionHistory: Array.isArray(data['firestoreRevisionHistory'])
      ? (data['firestoreRevisionHistory'] as ShipmentDoc['firestoreRevisionHistory'])
      : [],
  };
}

/**
 * Firestore-backed idempotent shipment repository (Admin SDK).
 */
export class FirestoreShipmentRepository implements IShipmentRepository {
  constructor(private readonly db: Firestore) {}

  async hasProcessed(sourceMessageId: string): Promise<boolean> {
    const snap = await this.db.collection('processed_messages').doc(sourceMessageId).get();
    return snap.exists;
  }

  async markProcessed(sourceMessageId: string): Promise<void> {
    const now = new Date();
    await this.db
      .collection('processed_messages')
      .doc(sourceMessageId)
      .set({
        sourceMessageId,
        processedAt: Timestamp.fromDate(now),
        ttl: Timestamp.fromDate(ttlSevenDaysFrom(now)),
      });
  }

  async findByDocKey(key: {
    groupId: string;
    awbNumber: string;
    flightDate: string;
    sourceMessageId: string;
  }): Promise<ShipmentDoc | null> {
    const id = buildShipmentDocId(key);
    const snap = await this.db.collection('shipments').doc(id).get();
    if (!snap.exists) return null;
    return toShipmentDoc((snap.data() ?? {}) as Record<string, unknown>, snap.id);
  }

  async findBySourceMessageId(sourceMessageId: string): Promise<ShipmentDoc | null> {
    const snap = await this.db
      .collection('shipments')
      .where('sourceMessageId', '==', sourceMessageId)
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return toShipmentDoc(doc.data() as Record<string, unknown>, doc.id);
  }

  async findByAwbSuffix(key: {
    groupId: string;
    suffix: string;
    withinDays?: number;
  }): Promise<ShipmentDoc[]> {
    const days = key.withinDays ?? 7;
    const from = new Date();
    from.setUTCDate(from.getUTCDate() - days);
    const fromStr = from.toISOString().slice(0, 10);
    const snap = await this.db
      .collection('shipments')
      .where('groupId', '==', key.groupId)
      .where('flightDate', '>=', fromStr)
      .limit(500)
      .get();
    const suffix = key.suffix.replace(/\D/g, '');
    return snap.docs
      .map((d) => toShipmentDoc(d.data(), d.id))
      .filter((d) => d.awbNumber.replace(/\D/g, '').endsWith(suffix));
  }

  async createOrUpdateShipment(input: UpsertShipmentInput): Promise<{
    doc: ShipmentDoc;
    created: boolean;
    skippedDuplicateMessage: boolean;
  }> {
    const sourceMessageId = input.shipment.sourceMessageId;
    const docId = buildShipmentDocId({
      groupId: input.shipment.groupId,
      awbNumber: input.shipment.awbNumber,
      flightDate: input.shipment.flightDate,
      sourceMessageId,
    });

    return this.db.runTransaction(async (tx) => {
      const processedRef = this.db.collection('processed_messages').doc(sourceMessageId);
      const processedSnap = await tx.get(processedRef);
      if (processedSnap.exists) {
        const existingRef = this.db.collection('shipments').doc(docId);
        const existingSnap = await tx.get(existingRef);
        if (existingSnap.exists) {
          return {
            doc: toShipmentDoc((existingSnap.data() ?? {}) as Record<string, unknown>, docId),
            created: false,
            skippedDuplicateMessage: true,
          };
        }
        return {
          doc: {
            ...input.shipment,
            id: docId,
            docId,
            groupName: input.groupName,
            senderId: input.senderId,
            senderName: input.senderName,
            attachmentUrls: input.attachmentUrls ?? [],
            firestoreRevisionHistory: [],
          },
          created: false,
          skippedDuplicateMessage: true,
        };
      }

      const shipmentRef = this.db.collection('shipments').doc(docId);
      const existingSnap = await tx.get(shipmentRef);
      const existing = existingSnap.exists
        ? toShipmentDoc((existingSnap.data() ?? {}) as Record<string, unknown>, docId)
        : undefined;

      const incoming: ShipmentRecord = {
        ...input.shipment,
        checkReasons: input.implicitOverwrite
          ? [...new Set([...input.shipment.checkReasons, 'IMPLICIT_OVERWRITE_NEW_MESSAGE'])]
          : input.shipment.checkReasons,
      };

      const { record, created } = upsertByAwb({
        existing,
        incoming,
        reasonVi: 'IMPLICIT_OVERWRITE_NEW_MESSAGE',
      });

      const now = new Date();
      const firestoreRevisionHistory = [
        ...(existing?.firestoreRevisionHistory ?? []),
        {
          modifiedAt: now.toISOString(),
          modifiedBy: input.senderId,
          action: created ? ('CREATE' as const) : ('UPDATE' as const),
          previousData: existing ? { ...existing } : {},
          rawMessage: input.rawMessage,
        },
      ];

      const doc: ShipmentDoc = {
        ...record,
        id: docId,
        docId,
        groupName: input.groupName,
        senderId: input.senderId,
        senderName: input.senderName,
        attachmentUrls: input.attachmentUrls ?? existing?.attachmentUrls ?? [],
        firestoreRevisionHistory,
        status: created ? record.status : 'UPDATED',
        updatedAt: now.toISOString(),
        createdAt: existing?.createdAt ?? now.toISOString(),
      };

      tx.set(shipmentRef, {
        ...doc,
        createdAt: existing?.createdAt
          ? Timestamp.fromDate(new Date(existing.createdAt))
          : FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(processedRef, {
        sourceMessageId,
        processedAt: FieldValue.serverTimestamp(),
        ttl: Timestamp.fromDate(ttlSevenDaysFrom(now)),
      });

      return { doc, created, skippedDuplicateMessage: false };
    });
  }

  async updateShipment(params: {
    docId: string;
    next: ShipmentRecord;
    modifiedBy: string;
    action: 'UPDATE' | 'CANCEL';
    rawMessage: string;
    checkReason?: string;
  }): Promise<ShipmentDoc> {
    return this.db.runTransaction(async (tx) => {
      const ref = this.db.collection('shipments').doc(params.docId);
      const snap = await tx.get(ref);
      if (!snap.exists) {
        throw new Error(`Shipment not found: ${params.docId}`);
      }
      const existing = toShipmentDoc((snap.data() ?? {}) as Record<string, unknown>, params.docId);
      const now = new Date();
      const checkReasons = params.checkReason
        ? [...new Set([...params.next.checkReasons, params.checkReason])]
        : params.next.checkReasons;
      const doc: ShipmentDoc = {
        ...existing,
        ...params.next,
        docId: params.docId,
        id: params.docId,
        checkReasons,
        firestoreRevisionHistory: [
          ...existing.firestoreRevisionHistory,
          {
            modifiedAt: now.toISOString(),
            modifiedBy: params.modifiedBy,
            action: params.action,
            previousData: existing,
            rawMessage: params.rawMessage,
          },
        ],
        updatedAt: now.toISOString(),
      };
      tx.set(ref, {
        ...doc,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(this.db.collection('processed_messages').doc(params.next.sourceMessageId), {
        sourceMessageId: params.next.sourceMessageId,
        processedAt: FieldValue.serverTimestamp(),
        ttl: Timestamp.fromDate(ttlSevenDaysFrom(now)),
      });
      return doc;
    });
  }

  async saveNeedsCheck(input: UpsertShipmentInput & { reasons: string[] }): Promise<ShipmentDoc> {
    const shipment: ShipmentRecord = {
      ...input.shipment,
      status: 'NEEDS_CHECK',
      checkReasons: [...new Set([...input.shipment.checkReasons, ...input.reasons])],
    };
    const docId = buildShipmentDocId({
      groupId: shipment.groupId,
      awbNumber: shipment.awbNumber,
      flightDate: shipment.flightDate,
      sourceMessageId: shipment.sourceMessageId,
    });
    const now = new Date();
    const doc: ShipmentDoc = {
      ...shipment,
      id: docId,
      docId,
      groupName: input.groupName,
      senderId: input.senderId,
      senderName: input.senderName,
      attachmentUrls: input.attachmentUrls ?? [],
      firestoreRevisionHistory: [
        {
          modifiedAt: now.toISOString(),
          modifiedBy: input.senderId,
          action: 'CREATE',
          previousData: {},
          rawMessage: input.rawMessage,
        },
      ],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    await this.db.runTransaction(async (tx) => {
      tx.set(this.db.collection('shipments').doc(docId), {
        ...doc,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(this.db.collection('processed_messages').doc(shipment.sourceMessageId), {
        sourceMessageId: shipment.sourceMessageId,
        processedAt: FieldValue.serverTimestamp(),
        ttl: Timestamp.fromDate(ttlSevenDaysFrom(now)),
      });
    });
    log.warn({ docId, reasons: input.reasons }, 'shipment_saved_needs_check');
    return doc;
  }
}
