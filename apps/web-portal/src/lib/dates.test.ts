import { describe, expect, it } from 'vitest';

import { addDaysIso, formatIsoDateVi, resolvePresetRange } from './dates.js';

describe('dates', () => {
  it('formatIsoDateVi', () => {
    expect(formatIsoDateVi('2026-12-11')).toBe('11/12/2026');
  });

  it('addDaysIso', () => {
    expect(addDaysIso('2026-12-11', -1)).toBe('2026-12-10');
  });

  it('resolvePresetRange today', () => {
    expect(resolvePresetRange('today', '2026-12-15')).toEqual({
      start: '2026-12-15',
      end: '2026-12-15',
    });
  });

  it('resolvePresetRange last7', () => {
    expect(resolvePresetRange('last7', '2026-12-15')).toEqual({
      start: '2026-12-09',
      end: '2026-12-15',
    });
  });
});
