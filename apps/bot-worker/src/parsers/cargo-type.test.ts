import { describe, expect, it } from 'vitest';
import { parseCargoType } from './cargo-type.js';

describe('parseCargoType', () => {
  it('maps known codes and aliases', () => {
    expect(parseCargoType('HTT')).toBe('HTT');
    expect(parseCargoType('VUL pin lithium')).toBe('VUL');
    expect(parseCargoType('PER tươi sống')).toBe('PER');
    expect(parseCargoType('GEN')).toBe('GEN');
    expect(parseCargoType('hàng thường')).toBe('HTT');
  });

  it('handles empty and other', () => {
    expect(parseCargoType(null)).toBe('UNKNOWN');
    expect(parseCargoType(undefined)).toBe('UNKNOWN');
    expect(parseCargoType('SPECIAL')).toBe('OTHER');
    expect(parseCargoType('OTHER')).toBe('OTHER');
  });
});
