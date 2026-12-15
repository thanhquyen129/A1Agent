import { describe, expect, it } from 'vitest';
import { normalizeRoute } from './route.js';

describe('normalizeRoute', () => {
  it('uppercases and collapses spaced IATA', () => {
    expect(normalizeRoute('han - sgn')).toBe('HAN-SGN');
  });

  it('maps HN-ĐN alias to HAN-DAD', () => {
    expect(normalizeRoute('HN-ĐN')).toBe('HAN-DAD');
  });

  it('returns empty for nullish', () => {
    expect(normalizeRoute(null)).toBe('');
    expect(normalizeRoute(undefined)).toBe('');
  });

  it('uppercases unstructured route text', () => {
    expect(normalizeRoute('direct')).toBe('DIRECT');
  });
});
