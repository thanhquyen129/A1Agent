import { describe, expect, it } from 'vitest';

import { isCountableForKpi, statusLabelVi, statusRowClassName } from './status.js';

describe('status', () => {
  it('KPI excludes cancelled', () => {
    expect(isCountableForKpi('OK')).toBe(true);
    expect(isCountableForKpi('CANCELLED')).toBe(false);
  });

  it('Vietnamese labels', () => {
    expect(statusLabelVi('NEEDS_CHECK')).toContain('kiểm tra');
    expect(statusLabelVi('OK')).toBe('Đã kiểm tra');
  });

  it('row classes', () => {
    expect(statusRowClassName('CANCELLED')).toContain('line-through');
    expect(statusRowClassName('NEEDS_CHECK')).toContain('amber');
  });
});
