import { describe, expect, it } from 'vitest';
import { parsePiecesAndWeight } from './pieces-weight.js';

describe('parsePiecesAndWeight (Sample 08)', () => {
  it('parses canonical kiện=kg', () => {
    expect(parsePiecesAndWeight('09 kiện= 106kg')).toEqual({ pieces: 9, weightKg: 106 });
  });

  it('parses k / ký with decimal comma', () => {
    expect(parsePiecesAndWeight('9k = 106,5 ký')).toEqual({ pieces: 9, weightKg: 106.5 });
  });

  it('parses kien / kgs variant', () => {
    expect(parsePiecesAndWeight('09 kien / 106.5 kgs')).toEqual({ pieces: 9, weightKg: 106.5 });
  });

  it('returns null for empty', () => {
    expect(parsePiecesAndWeight(null)).toBeNull();
    expect(parsePiecesAndWeight('')).toBeNull();
    expect(parsePiecesAndWeight('hello world')).toBeNull();
  });

  it('parses pieces-only line', () => {
    expect(parsePiecesAndWeight('05 kiện (chưa cân xong)')).toEqual({ pieces: 5, weightKg: 0 });
  });

  it('parses weight-only and undefined input', () => {
    expect(parsePiecesAndWeight(undefined)).toBeNull();
    expect(parsePiecesAndWeight('106.5 kg only')).toEqual({ pieces: 0, weightKg: 106.5 });
  });
});
