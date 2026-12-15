import { type ShipmentStatus } from '@a1agent/shared';

export function isCountableForKpi(status: ShipmentStatus): boolean {
  return status !== 'CANCELLED';
}

export function statusLabelVi(status: ShipmentStatus): string {
  switch (status) {
    case 'OK':
      return 'Đã kiểm tra';
    case 'UPDATED':
      return 'Tin nhắn đã sửa';
    case 'CANCELLED':
      return 'Đã hủy';
    case 'NEEDS_CHECK':
      return 'Cần kiểm tra';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export function statusRowClassName(status: ShipmentStatus): string {
  switch (status) {
    case 'NEEDS_CHECK':
    case 'UPDATED':
      return 'bg-amber-50';
    case 'CANCELLED':
      return 'bg-rose-50 line-through text-slate-600';
    default:
      return '';
  }
}

export function statusBadgeClassName(status: ShipmentStatus): string {
  switch (status) {
    case 'NEEDS_CHECK':
    case 'UPDATED':
      return 'bg-amber-100 text-amber-900 border border-amber-200';
    case 'CANCELLED':
      return 'bg-rose-100 text-rose-900 border border-rose-200';
    case 'OK':
      return 'bg-emerald-100 text-emerald-900 border border-emerald-200';
    default:
      return 'bg-slate-100 text-slate-800 border border-slate-200';
  }
}
