import {
  formatAwbDisplayVi,
  formatCheckReasonVi,
  formatDateTimeFullVi,
  resolveShipmentSentAtIso,
  type ShipmentRecord,
} from '@a1agent/shared';

import { formatIsoDateVi } from '../lib/dates.js';

interface RawMessageModalProps {
  shipment: ShipmentRecord;
  onClose: () => void;
}

export function RawMessageModal({ shipment, onClose }: RawMessageModalProps) {
  const awbDisplay = formatAwbDisplayVi(shipment.awbNumber);
  const sentAtFull = formatDateTimeFullVi(resolveShipmentSentAtIso(shipment));
  const updatedAtFull = formatDateTimeFullVi(shipment.updatedAt);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-bold">
          Tin gốc — {awbDisplay.label}
          {awbDisplay.shortRef ? ` (${awbDisplay.shortRef})` : ''}
        </h2>
        <div className="mt-1 space-y-0.5 text-sm text-slate-600">
          <p>Ngày bay: {formatIsoDateVi(shipment.flightDate)}</p>
          <p>Thời gian gửi tin: {sentAtFull ?? 'Chưa ghi nhận'}</p>
          {updatedAtFull ? <p>Cập nhật gần nhất: {updatedAtFull}</p> : null}
        </div>
        <pre className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-900 p-4 text-sm text-slate-50">
          {shipment.rawText}
        </pre>

        {shipment.revisionHistory.length > 0 ? (
          <section className="mt-4">
            <h3 className="font-semibold text-slate-900">Lịch sử sửa</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {shipment.revisionHistory.map((rev, idx) => (
                <li key={`${rev.at}-${idx}`} className="rounded-lg border border-slate-200 p-3">
                  <p className="font-medium">{formatCheckReasonVi(rev.reason)}</p>
                  <p className="text-slate-600">{formatIsoDateVi(rev.at.slice(0, 10))}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <ModalCloseFooter onClose={onClose} />
      </div>
    </div>
  );
}

function ModalCloseFooter({ onClose }: { onClose: () => void }) {
  return (
    <div className="mt-6 flex justify-end">
      <button
        type="button"
        className="rounded-lg bg-slate-800 px-4 py-2 font-semibold text-white"
        onClick={onClose}
      >
        Đóng
      </button>
    </div>
  );
}
