import { type ShipmentStatus } from '../schemas/enums.js';

/** Vietnamese Excel/UI label for shipment status (SUMIF excludes ĐÃ HỦY). */
export function statusToViLabel(status: ShipmentStatus): string {
  switch (status) {
    case 'OK':
      return 'OK';
    case 'UPDATED':
      return 'ĐÃ CẬP NHẬT';
    case 'NEEDS_CHECK':
      return 'CẦN KIỂM TRA';
    case 'CANCELLED':
      return 'ĐÃ HỦY';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export const CANCELLED_STATUS_LABEL = 'ĐÃ HỦY';
