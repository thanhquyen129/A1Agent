import { type ShipmentRecord } from '@a1agent/shared';

export interface ShipmentRevisionEntry {
  modifiedAt: string;
  modifiedBy: string;
  action: 'CREATE' | 'UPDATE' | 'CANCEL';
  previousData: Partial<ShipmentRecord>;
  rawMessage: string;
}

export interface ShipmentDoc extends ShipmentRecord {
  docId: string;
  groupName: string;
  senderId: string;
  senderName: string;
  attachmentUrls: string[];
  firestoreRevisionHistory: ShipmentRevisionEntry[];
}

export interface ProcessedMessageDoc {
  sourceMessageId: string;
  processedAt: string;
  ttl: string;
}

export interface UpsertShipmentInput {
  shipment: ShipmentRecord;
  groupName: string;
  senderId: string;
  senderName: string;
  rawMessage: string;
  attachmentUrls?: string[];
  implicitOverwrite?: boolean;
}

export interface IShipmentRepository {
  hasProcessed(sourceMessageId: string): Promise<boolean>;
  markProcessed(sourceMessageId: string): Promise<void>;
  findByDocKey(key: {
    groupId: string;
    awbNumber: string;
    flightDate: string;
    sourceMessageId: string;
  }): Promise<ShipmentDoc | null>;
  findBySourceMessageId(sourceMessageId: string): Promise<ShipmentDoc | null>;
  findByAwbSuffix(key: {
    groupId: string;
    suffix: string;
    withinDays?: number;
  }): Promise<ShipmentDoc[]>;
  createOrUpdateShipment(input: UpsertShipmentInput): Promise<{
    doc: ShipmentDoc;
    created: boolean;
    skippedDuplicateMessage: boolean;
  }>;
  updateShipment(params: {
    docId: string;
    next: ShipmentRecord;
    modifiedBy: string;
    action: 'UPDATE' | 'CANCEL';
    rawMessage: string;
    checkReason?: string;
  }): Promise<ShipmentDoc>;
  saveNeedsCheck(input: UpsertShipmentInput & { reasons: string[] }): Promise<ShipmentDoc>;
  listByFlightDateRange(params: {
    fromIso: string;
    toIso: string;
    groupId?: string | undefined;
    limit?: number | undefined;
  }): Promise<ShipmentDoc[]>;
}
