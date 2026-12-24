import {
  formatAwbDisplayVi,
  ShipmentStatusEnum,
  type ShipmentRecord,
  type ShipmentStatus,
} from '@a1agent/shared';
import { useState } from 'react';

import { statusLabelVi } from '../lib/status.js';

interface EditShipmentModalProps {
  shipment: ShipmentRecord;
  onClose: () => void;
  onSave: (input: {
    pieces: number;
    weightKg: number;
    securityFeeVnd: number;
    notes: string;
    status: ShipmentStatus;
    markReviewed: boolean;
  }) => Promise<void>;
}

export function EditShipmentModal({ shipment, onClose, onSave }: EditShipmentModalProps) {
  const [pieces, setPieces] = useState(String(shipment.pieces));
  const [weightKg, setWeightKg] = useState(String(shipment.weightKg));
  const [securityFeeVnd, setSecurityFeeVnd] = useState(String(shipment.securityFeeVnd));
  const [notes, setNotes] = useState(shipment.notes ?? '');
  const [status, setStatus] = useState<ShipmentStatus>(shipment.status);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (markReviewed: boolean) => {
    setSaving(true);
    setError(null);
    const p = Number.parseInt(pieces, 10);
    const w = Number.parseFloat(weightKg.replace(',', '.'));
    const fee = Number.parseInt(securityFeeVnd, 10);
    if (!Number.isFinite(p) || p < 0) {
      setError('Số kiện không hợp lệ.');
      setSaving(false);
      return;
    }
    if (!Number.isFinite(w) || w < 0) {
      setError('Trọng lượng không hợp lệ.');
      setSaving(false);
      return;
    }
    if (!Number.isFinite(fee) || fee < 0) {
      setError('Phí an ninh không hợp lệ.');
      setSaving(false);
      return;
    }
    try {
      await onSave({ pieces: p, weightKg: w, securityFeeVnd: fee, notes, status, markReviewed });
      onClose();
    } catch (err) {
      console.error('[edit-shipment]', err);
      setError('Không lưu được. Thử lại sau vài giây.');
    } finally {
      setSaving(false);
    }
  };

  const awbDisplay = formatAwbDisplayVi(shipment.awbNumber);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-bold text-slate-900">
          Sửa vận đơn — {awbDisplay.label}
          {awbDisplay.shortRef ? ` (${awbDisplay.shortRef})` : ''}
        </h2>
        <p className="mt-1 text-sm text-slate-600">Hiện tại: {statusLabelVi(shipment.status)}</p>

        <CardFields
          pieces={pieces}
          weightKg={weightKg}
          securityFeeVnd={securityFeeVnd}
          notes={notes}
          status={status}
          onPieces={setPieces}
          onWeight={setWeightKg}
          onFee={setSecurityFeeVnd}
          onNotes={setNotes}
          onStatus={setStatus}
        />

        {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}

        <ModalActions
          saving={saving}
          onClose={onClose}
          onSave={() => void submit(false)}
          onReview={() => void submit(true)}
        />
      </div>
    </div>
  );
}

function CardFields(props: {
  pieces: string;
  weightKg: string;
  securityFeeVnd: string;
  notes: string;
  status: ShipmentStatus;
  onPieces: (v: string) => void;
  onWeight: (v: string) => void;
  onFee: (v: string) => void;
  onNotes: (v: string) => void;
  onStatus: (v: ShipmentStatus) => void;
}) {
  return (
    <div className="mt-4 grid gap-3">
      <label className="text-sm font-medium">
        Số kiện
        <input
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
          value={props.pieces}
          onChange={(e) => props.onPieces(e.target.value)}
        />
      </label>
      <label className="text-sm font-medium">
        Trọng lượng (kg)
        <input
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
          value={props.weightKg}
          onChange={(e) => props.onWeight(e.target.value)}
        />
      </label>
      <label className="text-sm font-medium">
        Phí an ninh (VNĐ)
        <input
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
          value={props.securityFeeVnd}
          onChange={(e) => props.onFee(e.target.value)}
        />
      </label>
      <label className="text-sm font-medium">
        Ghi chú
        <textarea
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
          rows={3}
          value={props.notes}
          onChange={(e) => props.onNotes(e.target.value)}
        />
      </label>
      <label className="text-sm font-medium">
        Trạng thái (khi lưu thường)
        <select
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
          value={props.status}
          onChange={(e) => props.onStatus(e.target.value as ShipmentStatus)}
        >
          {ShipmentStatusEnum.options.map((s) => (
            <option key={s} value={s}>
              {statusLabelVi(s)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function ModalActions({
  saving,
  onClose,
  onSave,
  onReview,
}: {
  saving: boolean;
  onClose: () => void;
  onSave: () => void;
  onReview: () => void;
}) {
  return (
    <div className="mt-6 flex flex-wrap justify-end gap-2">
      <button
        type="button"
        className="rounded-lg border border-slate-300 px-4 py-2 font-semibold"
        onClick={onClose}
        disabled={saving}
      >
        Đóng
      </button>
      <button
        type="button"
        className="rounded-lg bg-slate-700 px-4 py-2 font-semibold text-white"
        onClick={onSave}
        disabled={saving}
      >
        Lưu
      </button>
      <button
        type="button"
        className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white"
        onClick={onReview}
        disabled={saving}
      >
        Đã kiểm tra &amp; Lưu
      </button>
    </div>
  );
}
