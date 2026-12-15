import { type ShipmentRecord } from '@a1agent/shared';
import {
  applyShipmentCancel,
  applyShipmentUpdate,
  upsertByAwb,
} from '../domain/shipment-revision.js';
import { buildShipmentDocId } from './doc-id.js';
import { type IShipmentRepository, type ShipmentDoc, type UpsertShipmentInput } from './types.js';

function toDoc(
  shipment: ShipmentRecord,
  meta: {
    groupName: string;
    senderId: string;
    senderName: string;
    attachmentUrls: string[];
  },
): ShipmentDoc {
  const docId = buildShipmentDocId({
    groupId: shipment.groupId,
    awbNumber: shipment.awbNumber,
    flightDate: shipment.flightDate,
    sourceMessageId: shipment.sourceMessageId,
  });
  return {
    ...shipment,
    id: docId,
    docId,
    groupName: meta.groupName,
    senderId: meta.senderId,
    senderName: meta.senderName,
    attachmentUrls: meta.attachmentUrls,
    firestoreRevisionHistory: [],
  };
}

/**
 * In-memory Firestore stand-in for integration tests (idempotency + edit/cancel).
 */
export class MemoryShipmentRepository implements IShipmentRepository {
  readonly shipments = new Map<string, ShipmentDoc>();
  readonly processed = new Set<string>();
  private readonly bySourceMessage = new Map<string, string>();

  async hasProcessed(sourceMessageId: string): Promise<boolean> {
    return this.processed.has(sourceMessageId);
  }

  async markProcessed(sourceMessageId: string): Promise<void> {
    this.processed.add(sourceMessageId);
  }

  async findByDocKey(key: {
    groupId: string;
    awbNumber: string;
    flightDate: string;
    sourceMessageId: string;
  }): Promise<ShipmentDoc | null> {
    const id = buildShipmentDocId(key);
    return this.shipments.get(id) ?? null;
  }

  async findBySourceMessageId(sourceMessageId: string): Promise<ShipmentDoc | null> {
    const docId = this.bySourceMessage.get(sourceMessageId);
    if (!docId) {
      for (const doc of this.shipments.values()) {
        if (doc.sourceMessageId === sourceMessageId) return doc;
      }
      return null;
    }
    return this.shipments.get(docId) ?? null;
  }

  async findByAwbSuffix(key: {
    groupId: string;
    suffix: string;
    withinDays?: number;
  }): Promise<ShipmentDoc[]> {
    const suffix = key.suffix.replace(/\D/g, '');
    const days = key.withinDays ?? 7;
    const from = new Date();
    from.setUTCDate(from.getUTCDate() - days);
    const fromStr = from.toISOString().slice(0, 10);
    const out: ShipmentDoc[] = [];
    for (const doc of this.shipments.values()) {
      if (doc.groupId !== key.groupId) continue;
      if (doc.flightDate < fromStr) continue;
      if (doc.awbNumber.replace(/\D/g, '').endsWith(suffix)) {
        out.push(doc);
      }
    }
    return out;
  }

  async createOrUpdateShipment(input: UpsertShipmentInput): Promise<{
    doc: ShipmentDoc;
    created: boolean;
    skippedDuplicateMessage: boolean;
  }> {
    if (this.processed.has(input.shipment.sourceMessageId)) {
      const existing = await this.findBySourceMessageId(input.shipment.sourceMessageId);
      if (existing) {
        return { doc: existing, created: false, skippedDuplicateMessage: true };
      }
      return {
        doc: toDoc(input.shipment, {
          groupName: input.groupName,
          senderId: input.senderId,
          senderName: input.senderName,
          attachmentUrls: input.attachmentUrls ?? [],
        }),
        created: false,
        skippedDuplicateMessage: true,
      };
    }

    const docId = buildShipmentDocId({
      groupId: input.shipment.groupId,
      awbNumber: input.shipment.awbNumber,
      flightDate: input.shipment.flightDate,
      sourceMessageId: input.shipment.sourceMessageId,
    });
    const existing = this.shipments.get(docId);
    const { record, created } = upsertByAwb({
      existing,
      incoming: {
        ...input.shipment,
        checkReasons: input.implicitOverwrite
          ? [...input.shipment.checkReasons, 'IMPLICIT_OVERWRITE_NEW_MESSAGE']
          : input.shipment.checkReasons,
      },
      reasonVi: input.implicitOverwrite
        ? 'IMPLICIT_OVERWRITE_NEW_MESSAGE'
        : 'Gửi lại cùng AWB — cập nhật bản ghi cũ',
    });

    const doc = toDoc(record, {
      groupName: input.groupName,
      senderId: input.senderId,
      senderName: input.senderName,
      attachmentUrls: input.attachmentUrls ?? existing?.attachmentUrls ?? [],
    });
    if (!created && existing) {
      doc.firestoreRevisionHistory = [
        ...existing.firestoreRevisionHistory,
        {
          modifiedAt: new Date().toISOString(),
          modifiedBy: input.senderId,
          action: 'UPDATE',
          previousData: existing,
          rawMessage: input.rawMessage,
        },
      ];
      doc.status = 'UPDATED';
      if (!doc.checkReasons.includes('IMPLICIT_OVERWRITE_NEW_MESSAGE') && input.implicitOverwrite) {
        doc.checkReasons = [...doc.checkReasons, 'IMPLICIT_OVERWRITE_NEW_MESSAGE'];
      }
    } else {
      doc.firestoreRevisionHistory = [
        {
          modifiedAt: new Date().toISOString(),
          modifiedBy: input.senderId,
          action: 'CREATE',
          previousData: {},
          rawMessage: input.rawMessage,
        },
      ];
    }

    this.shipments.set(doc.docId, doc);
    this.bySourceMessage.set(input.shipment.sourceMessageId, doc.docId);
    this.processed.add(input.shipment.sourceMessageId);
    return { doc, created, skippedDuplicateMessage: false };
  }

  async updateShipment(params: {
    docId: string;
    next: ShipmentRecord;
    modifiedBy: string;
    action: 'UPDATE' | 'CANCEL';
    rawMessage: string;
    checkReason?: string;
  }): Promise<ShipmentDoc> {
    const existing = this.shipments.get(params.docId);
    if (!existing) {
      throw new Error(`Shipment not found: ${params.docId}`);
    }
    const merged: ShipmentDoc = {
      ...existing,
      ...params.next,
      docId: existing.docId,
      id: existing.docId,
      groupName: existing.groupName,
      senderId: existing.senderId,
      senderName: existing.senderName,
      attachmentUrls: existing.attachmentUrls,
      firestoreRevisionHistory: [
        ...existing.firestoreRevisionHistory,
        {
          modifiedAt: new Date().toISOString(),
          modifiedBy: params.modifiedBy,
          action: params.action,
          previousData: existing,
          rawMessage: params.rawMessage,
        },
      ],
    };
    if (params.checkReason && !merged.checkReasons.includes(params.checkReason)) {
      merged.checkReasons = [...merged.checkReasons, params.checkReason];
    }
    this.shipments.set(params.docId, merged);
    this.bySourceMessage.set(params.next.sourceMessageId, params.docId);
    this.processed.add(params.next.sourceMessageId);
    return merged;
  }

  async saveNeedsCheck(input: UpsertShipmentInput & { reasons: string[] }): Promise<ShipmentDoc> {
    const shipment: ShipmentRecord = {
      ...input.shipment,
      status: 'NEEDS_CHECK',
      checkReasons: [...new Set([...input.shipment.checkReasons, ...input.reasons])],
    };
    const doc = toDoc(shipment, {
      groupName: input.groupName,
      senderId: input.senderId,
      senderName: input.senderName,
      attachmentUrls: input.attachmentUrls ?? [],
    });
    this.shipments.set(doc.docId, doc);
    this.bySourceMessage.set(shipment.sourceMessageId, doc.docId);
    this.processed.add(shipment.sourceMessageId);
    return doc;
  }

  /** Helpers for pipeline finders */
  asFindByAwb(): (key: {
    groupId: string;
    flightDate: string;
    awbNumber: string;
  }) => ShipmentRecord | undefined {
    return (key) => {
      const id = buildShipmentDocId({
        ...key,
        sourceMessageId: 'n/a',
      });
      // For normal AWBs sourceMessageId is unused in doc id
      if (!key.awbNumber.startsWith('NEEDS_CHECK-')) {
        return this.shipments.get(id);
      }
      return undefined;
    };
  }

  asFindByMessageId(): (sourceMessageId: string) => ShipmentRecord | undefined {
    return (sourceMessageId) => {
      const docId = this.bySourceMessage.get(sourceMessageId);
      return docId ? this.shipments.get(docId) : undefined;
    };
  }

  asFindByAwbSuffix(): (key: { groupId: string; suffix: string }) => ShipmentRecord | undefined {
    return (key) => {
      const matches = [...this.shipments.values()].filter(
        (d) => d.groupId === key.groupId && d.awbNumber.replace(/\D/g, '').endsWith(key.suffix),
      );
      return matches.length === 1 ? matches[0] : undefined;
    };
  }

  async listByFlightDateRange(params: {
    fromIso: string;
    toIso: string;
    groupId?: string | undefined;
    limit?: number | undefined;
  }): Promise<ShipmentDoc[]> {
    const limit = params.limit ?? 500;
    const out: ShipmentDoc[] = [];
    for (const doc of this.shipments.values()) {
      if (params.groupId && doc.groupId !== params.groupId) continue;
      if (doc.flightDate < params.fromIso || doc.flightDate > params.toIso) continue;
      out.push(doc);
      if (out.length >= limit) break;
    }
    return out.sort(
      (a, b) => a.flightDate.localeCompare(b.flightDate) || a.awbNumber.localeCompare(b.awbNumber),
    );
  }
}

export function applyDomainUpdate(
  existing: ShipmentRecord,
  patch: { pieces?: number; weightKg?: number },
  sourceMessageId: string,
  reasonVi: string,
): ShipmentRecord {
  return applyShipmentUpdate({
    existing,
    detection: {
      intent: 'UPDATE_SHIPMENT',
      awbHint: existing.awbNumber,
      piecesHint: patch.pieces ?? null,
      weightHint: patch.weightKg ?? null,
      securityFeeHint: null,
      reason: reasonVi,
    },
    sourceMessageId,
    reasonVi,
  });
}

export function applyDomainCancel(
  existing: ShipmentRecord,
  sourceMessageId: string,
  reasonVi: string,
): ShipmentRecord {
  return applyShipmentCancel({ existing, sourceMessageId, reasonVi });
}
