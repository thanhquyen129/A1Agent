import {
  formatAwbDisplayVi,
  formatCheckReasonsVi,
  formatSentAtForTableVi,
  resolveShipmentSentAtIso,
  type ShipmentRecord,
} from '@a1agent/shared';

import { formatIsoDateVi } from '../lib/dates.js';
import { formatVnd, formatWeightKg } from '../lib/format.js';
import { statusBadgeClassName, statusLabelVi, statusRowClassName } from '../lib/status.js';

interface ShipmentsTableProps {
  rows: ShipmentRecord[];
  groupNameFor: (groupId: string) => string;
  onEdit: (row: ShipmentRecord) => void;
  onViewRaw: (row: ShipmentRecord) => void;
  onConfirmOk?: (row: ShipmentRecord) => Promise<void>;
  onQuickReply?: (row: ShipmentRecord) => void;
  confirmingId?: string | null;
}

export function ShipmentsTable({
  rows,
  groupNameFor,
  onEdit,
  onViewRaw,
  onConfirmOk,
  onQuickReply,
  confirmingId,
}: ShipmentsTableProps) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
        Chưa có vận đơn trong khoảng ngày đã chọn.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full border-collapse text-sm">
        <thead className="bg-slate-900 text-left text-white">
          <tr>
            {[
              'Ngày bay',
              'Nhóm',
              'AWB',
              'Bill',
              'Kiện',
              'Kg',
              'Phí an ninh',
              'Trạng thái',
              'Thao tác',
            ].map((h) => (
              <th key={h} className="px-3 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const awb = formatAwbDisplayVi(row.awbNumber);
            const reasonsVi = formatCheckReasonsVi(row.checkReasons);
            const sentLabel = formatSentAtForTableVi(resolveShipmentSentAtIso(row), row.flightDate);
            return (
              <tr
                key={row.id ?? row.awbNumber}
                className={`border-t border-slate-100 ${statusRowClassName(row.status)}`}
              >
                <td className="px-3 py-2 whitespace-nowrap">
                  <div>{formatIsoDateVi(row.flightDate)}</div>
                  {sentLabel ? <p className="mt-0.5 text-xs text-slate-500">{sentLabel}</p> : null}
                </td>
                <td className="px-3 py-2">{groupNameFor(row.groupId)}</td>
                <td className="px-3 py-2">
                  {awb.isTemporary ? (
                    <div>
                      <span className="inline-flex rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                        {awb.label}
                      </span>
                      {awb.shortRef ? (
                        <p className="mt-0.5 font-mono text-xs text-slate-500">
                          Mã tạm {awb.shortRef}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <span className="font-mono">{awb.label}</span>
                  )}
                </td>
                <td className="px-3 py-2">{row.billName}</td>
                <td className="px-3 py-2 text-right">{row.pieces}</td>
                <td className="px-3 py-2 text-right">{formatWeightKg(row.weightKg)}</td>
                <td className="px-3 py-2 text-right">{formatVnd(row.securityFeeVnd)}</td>
                <td className="px-3 py-2">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${statusBadgeClassName(row.status)}`}
                  >
                    {statusLabelVi(row.status)}
                  </span>
                  {reasonsVi.length > 0 ? (
                    <p className="mt-1 text-xs text-amber-900">{reasonsVi.join(' · ')}</p>
                  ) : null}
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-2">
                    {onConfirmOk && (row.status === 'NEEDS_CHECK' || row.status === 'UPDATED') ? (
                      <button
                        type="button"
                        disabled={confirmingId === (row.id ?? row.awbNumber)}
                        className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                        onClick={() => void onConfirmOk(row)}
                      >
                        Xác nhận OK
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-sm font-semibold text-white"
                      onClick={() => onEdit(row)}
                    >
                      Sửa
                    </button>
                    {onQuickReply ? (
                      <button
                        type="button"
                        className="rounded-lg border border-sky-700 bg-sky-50 px-2.5 py-1.5 text-sm font-semibold text-sky-900 hover:bg-sky-100"
                        onClick={() => onQuickReply(row)}
                      >
                        Nhắn nhóm
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold"
                      onClick={() => onViewRaw(row)}
                    >
                      Xem tin gốc
                    </button>
                    {row.attachmentUrl ? (
                      <a
                        className="rounded-lg border border-sky-600 px-2.5 py-1.5 text-sm font-semibold text-sky-800"
                        href={row.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Mở chứng từ
                      </a>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
