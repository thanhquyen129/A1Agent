import { dedupeCheckReasons, ShipmentRecordSchema, type ShipmentRecord } from '@a1agent/shared';
import { upsertByAwb } from '../domain/shipment-revision.js';
import { createLogger } from '../ops/logger.js';
import { buildShipmentDocId } from './doc-id.js';
import { type IFirestoreAdapter } from './firestore-adapter.js';
import { type IShipmentRepository, type ShipmentDoc, type UpsertShipmentInput } from './types.js';

const log = createLogger('shipment-repository');

function ttlSevenDaysFrom(now = new Date()): string {
  return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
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
 * Idempotent shipment repository — DI via IFirestoreAdapter (Admin or Memory).
 */
export class FirestoreShipmentRepository implements IShipmentRepository {
  constructor(private readonly db: IFirestoreAdapter) {}

  async hasProcessed(sourceMessageId: string): Promise<boolean> {
    const snap = await this.db.getDoc('processed_messages', sourceMessageId);
    return snap.exists;
  }

  async markProcessed(sourceMessageId: string): Promise<void> {
    const now = new Date();
    await this.db.setDoc('processed_messages', sourceMessageId, {
      sourceMessageId,
      processedAt: now.toISOString(),
      ttl: ttlSevenDaysFrom(now),
    });
  }

  async findByDocKey(key: {
    groupId: string;
    awbNumber: string;
    flightDate: string;
    sourceMessageId: string;
  }): Promise<ShipmentDoc | null> {
    const id = buildShipmentDocId(key);
    const snap = await this.db.getDoc('shipments', id);
    if (!snap.exists) return null;
    return toShipmentDoc((snap.data() ?? {}) as Record<string, unknown>, snap.id);
  }

  async findBySourceMessageId(sourceMessageId: string): Promise<ShipmentDoc | null> {
    const snaps = await this.db.query(
      'shipments',
      [{ field: 'sourceMessageId', op: '==', value: sourceMessageId }],
      1,
    );
    const doc = snaps[0];
    if (!doc) return null;
    return toShipmentDoc((doc.data() ?? {}) as Record<string, unknown>, doc.id);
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
    const snaps = await this.db.query(
      'shipments',
      [
        { field: 'groupId', op: '==', value: key.groupId },
        { field: 'flightDate', op: '>=', value: fromStr },
      ],
      500,
    );
    const suffix = key.suffix.replace(/\D/g, '');
    return snaps
      .map((d) => toShipmentDoc((d.data() ?? {}) as Record<string, unknown>, d.id))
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
      const processedSnap = await tx.get('processed_messages', sourceMessageId);
      if (processedSnap.exists) {
        const existingSnap = await tx.get('shipments', docId);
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

      const existingSnap = await tx.get('shipments', docId);
      const existing = existingSnap.exists
        ? toShipmentDoc((existingSnap.data() ?? {}) as Record<string, unknown>, docId)
        : undefined;

      const incoming: ShipmentRecord = {
        ...input.shipment,
        checkReasons: dedupeCheckReasons(input.shipment.checkReasons),
      };

      const { record, created } = upsertByAwb({
        existing,
        incoming,
        reasonVi: input.implicitOverwrite
          ? 'IMPLICIT_OVERWRITE_NEW_MESSAGE'
          : 'Gửi lại cùng AWB — cập nhật bản ghi cũ',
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
        sourceMessageSentAt:
          existing?.sourceMessageSentAt ?? record.sourceMessageSentAt ?? now.toISOString(),
        updatedAt: now.toISOString(),
        createdAt: existing?.createdAt ?? now.toISOString(),
      };

      tx.set('shipments', docId, { ...doc });
      tx.set('processed_messages', sourceMessageId, {
        sourceMessageId,
        processedAt: now.toISOString(),
        ttl: ttlSevenDaysFrom(now),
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
      const snap = await tx.get('shipments', params.docId);
      if (!snap.exists) {
        throw new Error(`Shipment not found: ${params.docId}`);
      }
      const existing = toShipmentDoc((snap.data() ?? {}) as Record<string, unknown>, params.docId);
      const now = new Date();
      const checkReasons = params.checkReason
        ? dedupeCheckReasons([...params.next.checkReasons, params.checkReason])
        : dedupeCheckReasons(params.next.checkReasons);
      const doc: ShipmentDoc = {
        ...existing,
        ...params.next,
        docId: params.docId,
        id: params.docId,
        checkReasons,
        sourceMessageSentAt:
          existing.sourceMessageSentAt ??
          params.next.sourceMessageSentAt ??
          existing.createdAt ??
          now.toISOString(),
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
      tx.set('shipments', params.docId, { ...doc });
      tx.set('processed_messages', params.next.sourceMessageId, {
        sourceMessageId: params.next.sourceMessageId,
        processedAt: now.toISOString(),
        ttl: ttlSevenDaysFrom(now),
      });
      return doc;
    });
  }

  async saveNeedsCheck(input: UpsertShipmentInput & { reasons: string[] }): Promise<ShipmentDoc> {
    const shipment: ShipmentRecord = {
      ...input.shipment,
      status: 'NEEDS_CHECK',
      checkReasons: dedupeCheckReasons([...input.shipment.checkReasons, ...input.reasons]),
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
      sourceMessageSentAt: shipment.sourceMessageSentAt ?? now.toISOString(),
    };
    await this.db.runTransaction(async (tx) => {
      tx.set('shipments', docId, { ...doc });
      tx.set('processed_messages', shipment.sourceMessageId, {
        sourceMessageId: shipment.sourceMessageId,
        processedAt: now.toISOString(),
        ttl: ttlSevenDaysFrom(now),
      });
    });
    log.warn({ docId, reasons: input.reasons }, 'shipment_saved_needs_check');
    return doc;
  }

  async listByFlightDateRange(params: {
    fromIso: string;
    toIso: string;
    groupId?: string | undefined;
    limit?: number | undefined;
  }): Promise<ShipmentDoc[]> {
    const limit = params.limit ?? 500;
    const filters: Array<{ field: string; op: '==' | '>=' | '<='; value: string }> = [
      { field: 'flightDate', op: '>=', value: params.fromIso },
      { field: 'flightDate', op: '<=', value: params.toIso },
    ];
    if (params.groupId) {
      filters.unshift({ field: 'groupId', op: '==', value: params.groupId });
    }
    const snaps = await this.db.query('shipments', filters, limit);
    return snaps.map((s) => toShipmentDoc((s.data() ?? {}) as Record<string, unknown>, s.id));
  }
}
