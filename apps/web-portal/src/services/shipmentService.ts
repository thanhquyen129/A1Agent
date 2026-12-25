import {
  MessageTemplateSchema,
  MonitoredGroupSchema,
  ShipmentRecordSchema,
  SystemStatusSchema,
  type CargoType,
  type MessageTemplate,
  type MonitoredGroup,
  type ShipmentRecord,
  type ShipmentStatus,
  type SystemStatus,
} from '@a1agent/shared';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';

import { isCountableForKpi } from '../lib/status.js';
import { writeAuditLog } from './auditService.js';
import {
  demoGroupName,
  demoGroups,
  demoShipments,
  demoSystemStatus,
  demoTemplates,
} from './demoStore.js';
import { getFirestoreDb, isDemoModeActive, isFirebaseConfigured } from './firebase.js';

const demoShipmentListeners = new Set<() => void>();

function notifyDemoShipmentListeners(): void {
  for (const listener of demoShipmentListeners) {
    listener();
  }
}

export interface ShipmentUpdateInput {
  pieces: number;
  weightKg: number;
  securityFeeVnd: number;
  notes: string;
  status: ShipmentStatus;
  markReviewed: boolean;
  actorEmail: string;
}

export interface KpiTotals {
  shipmentCount: number;
  totalPieces: number;
  totalWeightKg: number;
  totalSecurityFeeVnd: number;
  needsCheckCount: number;
}

export function computeKpiTotals(rows: ShipmentRecord[]): KpiTotals {
  let shipmentCount = 0;
  let totalPieces = 0;
  let totalWeightKg = 0;
  let totalSecurityFeeVnd = 0;
  let needsCheckCount = 0;

  for (const row of rows) {
    // Sprint 4 P2: warning KPI counts both NEEDS_CHECK and UPDATED (amber rows).
    if (row.status === 'NEEDS_CHECK' || row.status === 'UPDATED') {
      needsCheckCount += 1;
    }
    if (!isCountableForKpi(row.status)) continue;
    shipmentCount += 1;
    totalPieces += row.pieces;
    totalWeightKg += row.weightKg;
    totalSecurityFeeVnd += row.securityFeeVnd;
  }

  return { shipmentCount, totalPieces, totalWeightKg, totalSecurityFeeVnd, needsCheckCount };
}

function parseShipmentDoc(id: string, data: Record<string, unknown>): ShipmentRecord {
  return ShipmentRecordSchema.parse({
    ...data,
    id,
    checkReasons: data['checkReasons'] ?? [],
    revisionHistory: data['revisionHistory'] ?? [],
  });
}

export function subscribeShipmentsInRange(
  start: string,
  end: string,
  onRows: (rows: ShipmentRecord[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  if (isDemoModeActive()) {
    const emit = () => {
      const rows = demoShipments.filter((s) => s.flightDate >= start && s.flightDate <= end);
      onRows(rows);
    };
    emit();
    demoShipmentListeners.add(emit);
    return () => {
      demoShipmentListeners.delete(emit);
    };
  }
  if (!isFirebaseConfigured()) {
    onError('Thiếu cấu hình Firebase — không tải được bảng kê.');
    return () => undefined;
  }

  const db = getFirestoreDb();
  const q = query(
    collection(db, 'shipments'),
    where('flightDate', '>=', start),
    where('flightDate', '<=', end),
    orderBy('flightDate', 'desc'),
    limit(500),
  );

  return onSnapshot(
    q,
    (snap) => {
      const rows: ShipmentRecord[] = [];
      snap.forEach((d) => {
        try {
          rows.push(parseShipmentDoc(d.id, d.data() as Record<string, unknown>));
        } catch (err) {
          console.error('[shipments] Bỏ qua bản ghi lỗi định dạng.', d.id, err);
        }
      });
      onRows(rows);
    },
    (err) => {
      console.error('[shipments] Lỗi tải danh sách.', err);
      onError('Không tải được bảng kê. Kiểm tra mạng hoặc thử lại sau.');
    },
  );
}

export async function updateShipment(
  shipment: ShipmentRecord,
  input: ShipmentUpdateInput,
): Promise<ShipmentRecord> {
  const nextStatus: ShipmentStatus = input.markReviewed ? 'OK' : input.status;
  const now = new Date().toISOString();
  const before = {
    pieces: shipment.pieces,
    weightKg: shipment.weightKg,
    securityFeeVnd: shipment.securityFeeVnd,
    notes: shipment.notes ?? '',
    status: shipment.status,
  };
  const updated: ShipmentRecord = {
    ...shipment,
    pieces: input.pieces,
    weightKg: input.weightKg,
    securityFeeVnd: input.securityFeeVnd,
    notes: input.notes,
    status: nextStatus,
    checkReasons: nextStatus === 'OK' ? [] : shipment.checkReasons,
    updatedAt: now,
  };

  if (isDemoModeActive()) {
    const idx = demoShipments.findIndex((s) => s.id === shipment.id);
    if (idx >= 0) {
      demoShipments[idx] = updated;
    }
    notifyDemoShipmentListeners();
  } else if (shipment.id) {
    const db = getFirestoreDb();
    await updateDoc(doc(db, 'shipments', shipment.id), {
      pieces: updated.pieces,
      weightKg: updated.weightKg,
      securityFeeVnd: updated.securityFeeVnd,
      notes: updated.notes,
      status: updated.status,
      checkReasons: updated.checkReasons,
      updatedAt: now,
    });
  }

  await writeAuditLog({
    actorEmail: input.actorEmail,
    action: input.markReviewed ? 'shipment.review_save' : 'shipment.update',
    entityType: 'shipment',
    entityId: shipment.id ?? shipment.awbNumber,
    before,
    after: {
      pieces: updated.pieces,
      weightKg: updated.weightKg,
      securityFeeVnd: updated.securityFeeVnd,
      notes: updated.notes ?? '',
      status: updated.status,
    },
    note: input.markReviewed ? 'Đã kiểm tra & Lưu' : 'Cập nhật từ cổng web',
  });

  return updated;
}

export interface ManualShipmentInput {
  flightDate: string;
  groupId: string;
  billName: string;
  route: string;
  flightNumber: string;
  flightTime: string;
  awbNumber: string;
  cargoType: CargoType;
  pieces: number;
  weightKg: number;
  securityFeeVnd: number;
  notes: string;
  actorEmail: string;
}

export async function confirmShipmentOk(
  shipment: ShipmentRecord,
  actorEmail: string,
): Promise<ShipmentRecord> {
  return updateShipment(shipment, {
    pieces: shipment.pieces,
    weightKg: shipment.weightKg,
    securityFeeVnd: shipment.securityFeeVnd,
    notes: shipment.notes ?? '',
    status: 'OK',
    markReviewed: true,
    actorEmail,
  });
}

export async function createManualShipment(input: ManualShipmentInput): Promise<ShipmentRecord> {
  const now = new Date().toISOString();
  const id = `manual_${crypto.randomUUID()}`;
  const cleanAwb = input.awbNumber.replace(/\s+/g, '').toUpperCase();
  const record = ShipmentRecordSchema.parse({
    id,
    groupId: input.groupId.trim() || 'manual',
    flightDate: input.flightDate,
    billName: input.billName.trim(),
    route: input.route.trim().toUpperCase(),
    flightNumber: input.flightNumber.trim().toUpperCase(),
    flightTime: input.flightTime.trim(),
    awbNumber: cleanAwb,
    cargoType: input.cargoType,
    pieces: input.pieces,
    weightKg: input.weightKg,
    securityFeeVnd: input.securityFeeVnd,
    notes: input.notes.trim(),
    status: 'OK',
    checkReasons: [],
    parserSource: 'manual',
    rawText: `Tạo thủ công trên cổng web bởi ${input.actorEmail}`,
    sourceMessageId: id,
    sourceMessageSentAt: now,
    revisionHistory: [],
    createdAt: now,
    updatedAt: now,
  });

  if (isDemoModeActive()) {
    demoShipments.unshift(record);
    notifyDemoShipmentListeners();
  } else {
    const db = getFirestoreDb();
    await setDoc(doc(db, 'shipments', id), record);
  }

  await writeAuditLog({
    actorEmail: input.actorEmail,
    action: 'shipment.create_manual',
    entityType: 'shipment',
    entityId: id,
    after: {
      awbNumber: record.awbNumber,
      billName: record.billName,
      pieces: record.pieces,
      weightKg: record.weightKg,
      securityFeeVnd: record.securityFeeVnd,
      status: record.status,
    },
    note: 'Tạo vận đơn thủ công từ bảng kê',
  });

  return record;
}

export async function listMonitoredGroups(): Promise<MonitoredGroup[]> {
  if (isDemoModeActive()) {
    return [...demoGroups];
  }
  const db = getFirestoreDb();
  const snap = await getDocs(collection(db, 'monitored_groups'));
  const groups: MonitoredGroup[] = [];
  snap.forEach((d) => {
    const parsed = MonitoredGroupSchema.safeParse({ groupId: d.id, ...d.data() });
    if (parsed.success) groups.push(parsed.data);
  });
  return groups.sort((a, b) => a.groupName.localeCompare(b.groupName, 'vi'));
}

export function resolveGroupName(groups: MonitoredGroup[], groupId: string): string {
  return groups.find((g) => g.groupId === groupId)?.groupName ?? demoGroupName(groupId);
}

export function subscribeSystemStatus(
  onStatus: (status: SystemStatus) => void,
  onError: (message: string) => void,
): Unsubscribe {
  if (isDemoModeActive()) {
    onStatus(demoSystemStatus);
    return () => undefined;
  }
  const db = getFirestoreDb();
  return onSnapshot(
    doc(db, 'system_status', 'zalo_bot'),
    (snap) => {
      if (!snap.exists()) {
        onStatus(SystemStatusSchema.parse({ workerVersion: 'unknown' }));
        return;
      }
      const parsed = SystemStatusSchema.safeParse(snap.data());
      if (!parsed.success) {
        console.error('[system_status] schema mismatch', parsed.error);
        onError('Dữ liệu trạng thái bot không hợp lệ.');
        return;
      }
      onStatus(parsed.data);
    },
    (err) => {
      console.error('[system_status]', err);
      onError('Không đọc được trạng thái bot.');
    },
  );
}

export async function listMessageTemplates(): Promise<MessageTemplate[]> {
  if (isDemoModeActive()) {
    return [...demoTemplates];
  }
  const db = getFirestoreDb();
  const snap = await getDocs(collection(db, 'message_templates'));
  const items: MessageTemplate[] = [];
  snap.forEach((d) => {
    const parsed = MessageTemplateSchema.safeParse({ id: d.id, ...d.data() });
    if (parsed.success) items.push(parsed.data);
  });
  return items.sort((a, b) => a.priority - b.priority);
}

export async function saveMessageTemplate(
  template: MessageTemplate,
  actorEmail: string,
  action: 'create' | 'update' | 'duplicate' | 'toggle',
): Promise<void> {
  if (isDemoModeActive()) {
    const idx = demoTemplates.findIndex((t) => t.id === template.id);
    if (idx >= 0) {
      demoTemplates[idx] = template;
    } else {
      demoTemplates.push(template);
    }
  } else {
    const db = getFirestoreDb();
    await setDoc(doc(db, 'message_templates', template.id), template, { merge: true });
  }

  await writeAuditLog({
    actorEmail,
    action: `message_template.${action}`,
    entityType: 'message_template',
    entityId: template.id,
    after: { name: template.name, enabled: template.enabled },
  });
}

export async function upsertMonitoredGroup(
  group: MonitoredGroup,
  actorEmail: string,
): Promise<void> {
  const now = new Date().toISOString();
  const cleanPayload: Record<string, unknown> = {
    groupId: group.groupId,
    groupName: group.groupName,
    enabled: group.enabled,
    active: group.active,
    timezone: group.timezone,
    dailyReportEnabled: group.dailyReportEnabled,
    excelSheetName: group.excelSheetName,
    cutoffTime: group.cutoffTime,
    reportRecipientGroupId: group.reportRecipientGroupId,
    ...(group.notes !== undefined ? { notes: group.notes } : {}),
    ...(group.tags !== undefined ? { tags: group.tags } : {}),
    ...(group.operationalNote !== undefined ? { operationalNote: group.operationalNote } : {}),
    ...(group.assignedStaffEmails !== undefined
      ? { assignedStaffEmails: group.assignedStaffEmails }
      : {}),
    ...(group.dormantThresholdHours !== undefined
      ? { dormantThresholdHours: group.dormantThresholdHours }
      : {}),
    updatedAt: now,
    updatedBy: actorEmail,
  };
  if (isDemoModeActive()) {
    const idx = demoGroups.findIndex((g) => g.groupId === group.groupId);
    if (idx >= 0) demoGroups[idx] = group;
    else demoGroups.push(group);
  } else {
    const db = getFirestoreDb();
    await setDoc(doc(db, 'monitored_groups', group.groupId), cleanPayload, { merge: true });
  }
  await writeAuditLog({
    actorEmail,
    action: 'monitored_group.upsert',
    entityType: 'monitored_group',
    entityId: group.groupId,
    after: {
      groupName: group.groupName,
      active: group.active,
      excelSheetName: group.excelSheetName,
      ...(group.tags !== undefined ? { tags: group.tags } : {}),
      ...(group.assignedStaffEmails !== undefined
        ? { assignedStaffEmails: group.assignedStaffEmails }
        : {}),
    },
  });
}
