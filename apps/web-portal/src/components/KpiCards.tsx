import { formatIntegerVi, formatVnd } from '../lib/format.js';
import { type KpiTotals } from '../services/shipmentService.js';

interface KpiCardsProps {
  totals: KpiTotals;
}

export function KpiCards({ totals }: KpiCardsProps) {
  const items = [
    { title: 'Vận đơn hợp lệ', value: formatIntegerVi(totals.shipmentCount) },
    { title: 'Tổng số kiện', value: formatIntegerVi(totals.totalPieces) },
    {
      title: 'Tổng trọng lượng',
      value: `${formatIntegerVi(Math.round(totals.totalWeightKg * 10) / 10)} kg`,
    },
    { title: 'Phí an ninh (VNĐ)', value: formatVnd(totals.totalSecurityFeeVnd) },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <article
          key={item.title}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <p className="text-sm font-medium text-slate-600">{item.title}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{item.value}</p>
        </article>
      ))}
      {totals.needsCheckCount > 0 ? (
        <p className="col-span-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Có {formatIntegerVi(totals.needsCheckCount)} dòng cần kiểm tra — ưu tiên đối chiếu trước
          khi chốt Excel.
        </p>
      ) : null}
    </div>
  );
}
