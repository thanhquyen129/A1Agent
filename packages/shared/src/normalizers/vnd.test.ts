import { describe, expect, it } from 'vitest';
import { parseVndAmount } from './vnd.js';

describe('parseVndAmount (Sample 07)', () => {
  it('parses k / dotted / comma / tr variants to integer VND', () => {
    expect(parseVndAmount('200k')).toBe(200_000);
    expect(parseVndAmount('200.000đ')).toBe(200_000);
    expect(parseVndAmount('200,000 VND')).toBe(200_000);
    expect(parseVndAmount('0.2tr')).toBe(200_000);
    expect(parseVndAmount('1tr2')).toBe(1_200_000);
    expect(parseVndAmount('1.5tr')).toBe(1_500_000);
  });

  it('returns 0 for missing or blank', () => {
    expect(parseVndAmount(null)).toBe(0);
    expect(parseVndAmount(undefined)).toBe(0);
    expect(parseVndAmount('')).toBe(0);
    expect(parseVndAmount('   ')).toBe(0);
  });

  it('parses multi-digit tr partial and plain integers', () => {
    expect(parseVndAmount('1tr25')).toBe(1_250_000);
    expect(parseVndAmount('500000')).toBe(500_000);
    expect(parseVndAmount('1.200.000')).toBe(1_200_000);
  });

  it('handles decimal-like single separator', () => {
    expect(parseVndAmount('200,5')).toBe(201);
  });

  it('covers currency-stripped empty and thousands-style single separator', () => {
    expect(parseVndAmount('đồng')).toBe(0);
    expect(parseVndAmount('1,200')).toBe(1_200);
    expect(parseVndAmount('abc')).toBe(0);
  });
});
