import { describe, expect, it } from 'vitest';
import {
  compareShipmentsByFlightDateThenSentDesc,
  formatDateTimeFullVi,
  formatExcelSentAtVi,
  formatSentAtForTableVi,
  resolveShipmentSentAtIso,
  toIsoTimestamp,
} from './message-time.js';

describe('message-time formatters & sorting (Asia/Ho_Chi_Minh)', () => {
  it('normalizes valid Date/ISO inputs and rejects invalid values', () => {
    expect(toIsoTimestamp(new Date('2026-12-24T10:42:15.000Z'))).toBe('2026-12-24T10:42:15.000Z');
    expect(toIsoTimestamp('2026-12-24T10:42:15+07:00')).toBe('2026-12-24T03:42:15.000Z');
    expect(toIsoTimestamp('not-a-date')).toBeUndefined();
    expect(toIsoTimestamp(undefined)).toBeUndefined();
  });

  it('resolves sourceMessageSentAt first, then createdAt fallback', () => {
    expect(
      resolveShipmentSentAtIso({
        sourceMessageSentAt: '2026-12-24T10:42:00.000Z',
        createdAt: '2026-12-24T10:43:00.000Z',
      }),
    ).toBe('2026-12-24T10:42:00.000Z');
    expect(resolveShipmentSentAtIso({ createdAt: '2026-12-24T10:43:00.000Z' })).toBe(
      '2026-12-24T10:43:00.000Z',
    );
    expect(resolveShipmentSentAtIso({ sourceMessageSentAt: 'bad', createdAt: 'bad' })).toBeNull();
  });

  it('formats same-day vs cross-day sent time in VN timezone for Web Portal table', () => {
    // 10:42 UTC = 17:42 ICT on 2026-12-24
    expect(formatSentAtForTableVi('2026-12-24T10:42:00.000Z', '2026-12-24')).toBe('Báo 17:42');
    // 15:15 UTC on 2026-12-23 = 22:15 ICT on 23/12 for flightDate 2026-12-24
    expect(formatSentAtForTableVi('2026-12-23T15:15:00.000Z', '2026-12-24')).toBe(
      'Báo 23/12 22:15',
    );
    expect(formatSentAtForTableVi(null, '2026-12-24')).toBeNull();
  });

  it('formats full datetime for modal and DD/MM/YYYY HH:mm for Excel', () => {
    expect(formatDateTimeFullVi('2026-12-24T10:42:09.000Z')).toBe('24/12/2026 17:42:09');
    expect(formatDateTimeFullVi(undefined)).toBeNull();
    expect(formatExcelSentAtVi('2026-12-23T15:15:00.000Z')).toBe('23/12/2026 22:15');
    expect(formatExcelSentAtVi('')).toBe('');
  });

  it('sorts by flightDate DESC then newest sent time DESC within the same flightDate', () => {
    const items = [
      {
        flightDate: '2026-12-24',
        sourceMessageSentAt: '2026-12-24T08:00:00.000Z',
        awbNumber: '809-10000001',
      },
      {
        flightDate: '2026-12-24',
        sourceMessageSentAt: '2026-12-24T10:30:00.000Z',
        awbNumber: '809-10000002',
      },
      {
        flightDate: '2026-12-23',
        createdAt: '2026-12-24T11:00:00.000Z',
        awbNumber: '809-10000003',
      },
      {
        flightDate: '2026-12-24',
        awbNumber: '809-10000000',
      },
    ];
    items.sort(compareShipmentsByFlightDateThenSentDesc);
    expect(items.map((x) => x.awbNumber)).toEqual([
      '809-10000002',
      '809-10000001',
      '809-10000000',
      '809-10000003',
    ]);
  });
});
