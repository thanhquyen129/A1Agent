import { describe, expect, it } from 'vitest';
import { normalizeAwb } from './awb.js';

describe('normalizeAwb (Sample 06)', () => {
  it('normalizes spaced AWB with hyphen', () => {
    expect(normalizeAwb('809-2012 5081')).toBe('809-20125081');
  });

  it('normalizes messy spaces around hyphen', () => {
    expect(normalizeAwb('809 - 2012  5081')).toBe('809-20125081');
  });

  it('inserts hyphen for 11 continuous digits', () => {
    expect(normalizeAwb('80920125081')).toBe('809-20125081');
  });

  it('returns empty string for empty input', () => {
    expect(normalizeAwb('')).toBe('');
    expect(normalizeAwb('abc')).toBe('');
  });

  it('keeps hyphen for non-11-digit prefix-serial', () => {
    expect(normalizeAwb('809-2012')).toBe('809-2012');
  });

  it('returns digits only when no hyphen pattern', () => {
    expect(normalizeAwb('12345')).toBe('12345');
  });
});
