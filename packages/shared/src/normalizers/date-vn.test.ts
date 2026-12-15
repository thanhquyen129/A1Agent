import { describe, expect, it } from 'vitest';
import { parseDateVN, resolveFlightDate, toFlightDateInVn } from './date-vn.js';

describe('parseDateVN / resolveFlightDate', () => {
  it('Sample 09 — date without year uses fallback year', () => {
    expect(parseDateVN('Báo hàng ngày 15/12', 2026)).toBe('2026-12-15');
  });

  it('parses full DD/MM/YYYY', () => {
    expect(parseDateVN('Báo hàng ngày 11/12/2026')).toBe('2026-12-11');
  });

  it('parses short year YY', () => {
    expect(parseDateVN('11/12/26')).toBe('2026-12-11');
  });

  it('Sample 10 — missing body date falls back to messageTimestamp +07', () => {
    const flightDate = resolveFlightDate({
      messageBody: 'Bill: Netpost\nSố vận đơn: 809-2012 5081',
      messageTimestamp: '2026-12-11T23:35:00+07:00',
    });
    expect(flightDate).toBe('2026-12-11');
  });

  it('Sample 04 overnight trap — body date wins over send timestamp', () => {
    const flightDate = resolveFlightDate({
      messageBody: 'Báo hàng ngày 12/12/2026\nBill : Netpost',
      messageTimestamp: '2026-12-11T23:35:00+07:00',
    });
    expect(flightDate).toBe('2026-12-12');
  });

  it('toFlightDateInVn formats Asia/Ho_Chi_Minh calendar day', () => {
    expect(toFlightDateInVn('2026-12-11T23:35:00+07:00')).toBe('2026-12-11');
  });

  it('returns null for unparseable / invalid calendar', () => {
    expect(parseDateVN(null)).toBeNull();
    expect(parseDateVN('no date here')).toBeNull();
    expect(parseDateVN('15/12')).toBeNull();
    expect(parseDateVN('99/99/2026')).toBeNull();
  });

  it('resolveFlightDate returns null when no body date and no timestamp', () => {
    expect(resolveFlightDate({ messageBody: 'hello' })).toBeNull();
  });

  it('throws on invalid timestamp for toFlightDateInVn', () => {
    expect(() => toFlightDateInVn('not-a-date')).toThrow(/Invalid timestamp/);
  });
});
