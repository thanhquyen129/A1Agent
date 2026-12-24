import { CargoTypeEnum, type CargoType, type MonitoredGroup } from '@a1agent/shared';
import { useState } from 'react';

import { todayIsoInHcm } from '../lib/dates.js';
import type { ManualShipmentInput } from '../services/shipmentService.js';

interface CreateShipmentModalProps {
  groups: MonitoredGroup[];
  actorEmail: string;
  onClose: () => void;
  onCreate: (input: ManualShipmentInput) => Promise<void>;
}

const CARGO_LABELS: Record<CargoType, string> = {
  HTT: 'Hàng thông thường (HTT)',
  VUL: 'Hàng giá trị cao (VUL)',
  PER: 'Hàng dễ hỏng / tươi sống (PER)',
  GEN: 'Hàng phổ thông (GEN)',
  OTHER: 'Loại khác',
  UNKNOWN: 'Chưa xác định',
};

export function CreateShipmentModal({
  groups,
  actorEmail,
  onClose,
  onCreate,
}: CreateShipmentModalProps) {
  const [flightDate, setFlightDate] = useState(todayIsoInHcm());
  const [groupId, setGroupId] = useState(groups[0]?.groupId ?? 'manual');
  const [billName, setBillName] = useState('');
  const [route, setRoute] = useState('HAN-SGN');
  const [flightNumber, setFlightNumber] = useState('');
  const [flightTime, setFlightTime] = useState('');
  const [awbNumber, setAwbNumber] = useState('');
  const [cargoType, setCargoType] = useState<CargoType>('HTT');
  const [pieces, setPieces] = useState('1');
  const [weightKg, setWeightKg] = useState('0');
  const [securityFeeVnd, setSecurityFeeVnd] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    const cleanAwb = awbNumber.replace(/\s+/g, '').toUpperCase();
    const p = Number.parseInt(pieces, 10);
    const w = Number.parseFloat(weightKg.replace(',', '.'));
    const fee = Number.parseInt(securityFeeVnd.replace(/[^\d]/g, '') || '0', 10);

    if (!cleanAwb) {
      setError('Vui lòng nhập số vận đơn (AWB).');
      return;
    }
    if (!flightDate) {
      setError('Vui lòng chọn ngày bay.');
      return;
    }
    if (!Number.isFinite(p) || p < 0) {
      setError('Số kiện không hợp lệ.');
      return;
    }
    if (!Number.isFinite(w) || w < 0) {
      setError('Trọng lượng (kg) không hợp lệ.');
      return;
    }
    if (!Number.isFinite(fee) || fee < 0) {
      setError('Phí an ninh không hợp lệ.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onCreate({
        flightDate,
        groupId: groupId || 'manual',
        billName,
        route,
        flightNumber,
        flightTime,
        awbNumber: cleanAwb,
        cargoType,
        pieces: p,
        weightKg: w,
        securityFeeVnd: fee,
        notes,
        actorEmail,
      });
      onClose();
    } catch (err) {
      console.error('[create-manual-shipment]', err);
      setError('Không lưu được vận đơn mới. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 text-sm shadow-xl">
        <h2 className="text-lg font-bold text-slate-900">Thêm vận đơn thủ công</h2>
        <p className="mt-1 text-sm text-slate-600">
          Dùng khi cần bổ sung đơn ngoài nhóm Zalo. Đơn mới sẽ được lưu ở trạng thái Đạt (OK).
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Ngày bay
            <input
              type="date"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={flightDate}
              onChange={(e) => setFlightDate(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Nhóm Zalo
            <select
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
            >
              {groups.length === 0 ? <option value="manual">Nhập thủ công</option> : null}
              {groups.map((g) => (
                <option key={g.groupId} value={g.groupId}>
                  {g.groupName}
                </option>
              ))}
              {groups.length > 0 ? (
                <option value="manual">Ngoài nhóm (Nhập thủ công)</option>
              ) : null}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Tên khách / Bill
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Ví dụ: Netpost"
              value={billName}
              onChange={(e) => setBillName(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Số vận đơn (AWB) *
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              placeholder="Ví dụ: 809-20125081"
              value={awbNumber}
              onChange={(e) => setAwbNumber(e.target.value)}
              onBlur={() => setAwbNumber((prev) => prev.replace(/\s+/g, '').toUpperCase())}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Chặng bay
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="HAN-SGN"
              value={route}
              onChange={(e) => setRoute(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Chuyến bay
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="VN215"
              value={flightNumber}
              onChange={(e) => setFlightNumber(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Giờ bay
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="05:45"
              value={flightTime}
              onChange={(e) => setFlightTime(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Loại hàng
            <select
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={cargoType}
              onChange={(e) => setCargoType(e.target.value as CargoType)}
            >
              {CargoTypeEnum.options.map((ct) => (
                <option key={ct} value={ct}>
                  {CARGO_LABELS[ct]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Số kiện
            <input
              type="number"
              min={0}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={pieces}
              onChange={(e) => setPieces(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Trọng lượng (kg)
            <input
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800 sm:col-span-2">
            Phí an ninh (VNĐ)
            <input
              type="number"
              min={0}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={securityFeeVnd}
              onChange={(e) => setSecurityFeeVnd(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800 sm:col-span-2">
            Ghi chú
            <textarea
              rows={2}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
        </div>

        {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800"
            onClick={onClose}
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void handleSubmit()}
          >
            {saving ? 'Đang lưu...' : 'Lưu vận đơn'}
          </button>
        </div>
      </div>
    </div>
  );
}
