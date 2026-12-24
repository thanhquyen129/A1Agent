import { compareShipmentsByFlightDateThenSentDesc, type ShipmentRecord } from '@a1agent/shared';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { CreateShipmentModal } from '../components/CreateShipmentModal.js';
import { EditShipmentModal } from '../components/EditShipmentModal.js';
import { FilterBar, type FilterState } from '../components/FilterBar.js';
import { KpiCards } from '../components/KpiCards.js';
import { RawMessageModal } from '../components/RawMessageModal.js';
import { ShipmentsTable } from '../components/ShipmentsTable.js';
import { dateRangeLabel, resolvePresetRange, todayIsoInHcm } from '../lib/dates.js';
import { shipmentMatchesSearch } from '../lib/format.js';
import { type PortalUser } from '../services/authService.js';
import { downloadConsolidated, downloadSplitByGroup } from '../services/excelDownload.js';
import {
  computeKpiTotals,
  confirmShipmentOk,
  createManualShipment,
  listMonitoredGroups,
  resolveGroupName,
  subscribeShipmentsInRange,
  updateShipment,
  type ManualShipmentInput,
  type ShipmentUpdateInput,
} from '../services/shipmentService.js';

interface DashboardPageProps {
  user: PortalUser;
  onOpenAdmin?: () => void;
}

export function DashboardPage({ user, onOpenAdmin }: DashboardPageProps) {
  const today = todayIsoInHcm();
  const initialRange = resolvePresetRange('today', today);
  const [filter, setFilter] = useState<FilterState>({
    groupId: '',
    dateRange: { ...initialRange, preset: 'today' },
    awbQuery: '',
    needsCheckOnly: false,
  });
  const [groups, setGroups] = useState<Awaited<ReturnType<typeof listMonitoredGroups>>>([]);
  const [rows, setRows] = useState<ShipmentRecord[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editRow, setEditRow] = useState<ShipmentRecord | null>(null);
  const [rawRow, setRawRow] = useState<ShipmentRecord | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [excelBusy, setExcelBusy] = useState(false);
  const [excelError, setExcelError] = useState<string | null>(null);

  useEffect(() => {
    void listMonitoredGroups()
      .then(setGroups)
      .catch((err) => {
        console.error('[groups]', err);
      });
  }, []);

  useEffect(() => {
    return subscribeShipmentsInRange(filter.dateRange.start, filter.dateRange.end, setRows, (msg) =>
      setLoadError(msg),
    );
  }, [filter.dateRange.start, filter.dateRange.end]);

  const filtered = useMemo(() => {
    return rows
      .filter((r) => {
        if (filter.groupId && r.groupId !== filter.groupId) return false;
        if (filter.needsCheckOnly && r.status !== 'NEEDS_CHECK' && r.status !== 'UPDATED') {
          return false;
        }
        if (!shipmentMatchesSearch(r, filter.awbQuery)) return false;
        return true;
      })
      .sort(compareShipmentsByFlightDateThenSentDesc);
  }, [rows, filter]);

  const kpis = useMemo(() => computeKpiTotals(filtered), [filtered]);
  const groupNameFor = (groupId: string) => resolveGroupName(groups, groupId);

  const saveShipment = async (
    input: Omit<ShipmentUpdateInput, 'actorEmail'> & { markReviewed: boolean },
  ) => {
    if (!editRow) return;
    await updateShipment(editRow, { ...input, actorEmail: user.email });
  };

  const handleConfirmOk = async (row: ShipmentRecord) => {
    const key = row.id ?? row.awbNumber;
    setConfirmingId(key);
    setLoadError(null);
    try {
      await confirmShipmentOk(row, user.email);
    } catch (err) {
      console.error('[confirm-ok]', err);
      setLoadError('Không xác nhận được dòng này. Vui lòng thử lại.');
    } finally {
      setConfirmingId(null);
    }
  };

  const handleCreateManual = async (input: ManualShipmentInput) => {
    await createManualShipment(input);
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportByGroup = async () => {
    setExcelBusy(true);
    setExcelError(null);
    try {
      const byGroup = new Map<string, ShipmentRecord[]>();
      for (const row of filtered) {
        const bucket = byGroup.get(row.groupId) ?? [];
        bucket.push(row);
        byGroup.set(row.groupId, bucket);
      }
      if (byGroup.size === 0) {
        setExcelError('Không có dữ liệu để xuất Excel.');
        return;
      }
      const files = await downloadSplitByGroup({
        groups: [...byGroup.entries()].map(([groupId, groupRows]) => ({
          groupId,
          groupName: groupNameFor(groupId),
          shipments: groupRows,
        })),
        dateLabel: dateRangeLabel(filter.dateRange),
        filenameDateIso: filter.dateRange.end,
      });
      for (const f of files) {
        triggerDownload(f.blob, f.filename);
      }
    } catch (err) {
      console.error('[excel-group]', err);
      setExcelError('Xuất Excel thất bại. Thử lại hoặc thu hẹp bộ lọc.');
    } finally {
      setExcelBusy(false);
    }
  };

  const exportConsolidated = async () => {
    setExcelBusy(true);
    setExcelError(null);
    try {
      if (filtered.length === 0) {
        setExcelError('Không có dữ liệu để xuất Excel.');
        return;
      }
      const byGroup = new Map<string, ShipmentRecord[]>();
      for (const row of filtered) {
        const bucket = byGroup.get(row.groupId) ?? [];
        bucket.push(row);
        byGroup.set(row.groupId, bucket);
      }
      const file = await downloadConsolidated({
        groups: [...byGroup.entries()].map(([groupId, groupRows]) => ({
          groupId,
          groupName: groupNameFor(groupId),
          shipments: groupRows,
        })),
        dateLabel: dateRangeLabel(filter.dateRange),
        filenameDateIso: filter.dateRange.end,
      });
      if (!file) {
        setExcelError('Không có dữ liệu để xuất Excel.');
        return;
      }
      triggerDownload(file.blob, file.filename);
    } catch (err) {
      console.error('[excel-consolidated]', err);
      setExcelError('Xuất Excel gộp thất bại.');
    } finally {
      setExcelBusy(false);
    }
  };

  return (
    <DashboardLayout user={user} {...(onOpenAdmin ? { onOpenAdmin } : {})}>
      <FilterBar groups={groups} value={filter} onChange={setFilter} />
      <KpiCards totals={kpis} />

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white"
          onClick={() => setShowCreateModal(true)}
        >
          + Thêm vận đơn thủ công
        </button>
        <button
          type="button"
          disabled={excelBusy}
          className="rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold uppercase tracking-wide text-white disabled:opacity-50"
          onClick={() => void exportByGroup()}
        >
          Tải Excel tách theo group
        </button>
        <button
          type="button"
          disabled={excelBusy}
          className="rounded-xl bg-sky-800 px-4 py-3 text-sm font-bold uppercase tracking-wide text-white disabled:opacity-50"
          onClick={() => void exportConsolidated()}
        >
          Tải Excel gộp nhiều sheet
        </button>
      </div>
      {excelError ? <p className="text-sm text-rose-700">{excelError}</p> : null}
      {loadError ? <p className="text-sm text-rose-700">{loadError}</p> : null}

      <ShipmentsTable
        rows={filtered}
        groupNameFor={groupNameFor}
        onEdit={setEditRow}
        onViewRaw={setRawRow}
        onConfirmOk={handleConfirmOk}
        confirmingId={confirmingId}
      />

      {showCreateModal ? (
        <CreateShipmentModal
          groups={groups}
          actorEmail={user.email}
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreateManual}
        />
      ) : null}
      {editRow ? (
        <EditShipmentModal
          shipment={editRow}
          onClose={() => setEditRow(null)}
          onSave={saveShipment}
        />
      ) : null}
      {rawRow ? <RawMessageModal shipment={rawRow} onClose={() => setRawRow(null)} /> : null}
    </DashboardLayout>
  );
}

function DashboardLayout({
  user,
  onOpenAdmin,
  children,
}: {
  user: PortalUser;
  onOpenAdmin?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Bảng kê hàng không</h1>
          <p className="text-sm text-slate-600">Xin chào {user.displayName}</p>
        </div>
        {user.role === 'admin' && onOpenAdmin ? (
          <button
            type="button"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
            onClick={onOpenAdmin}
          >
            Cài đặt
          </button>
        ) : null}
      </header>
      {children}
    </div>
  );
}
