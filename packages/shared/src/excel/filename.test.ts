import { describe, expect, it } from 'vitest';
import { buildGroupExcelFilename, isoToDdMmYyyy, slugifyGroupName } from './filename.js';

describe('excel filename helpers', () => {
  it('handles empty / special chars', () => {
    expect(slugifyGroupName('@@@')).toBe('Group');
    expect(slugifyGroupName('đường_bay')).toMatch(/duong/i);
  });

  it('isoToDdMmYyyy validates', () => {
    expect(isoToDdMmYyyy('2026-01-02')).toBe('02-01-2026');
    expect(() => isoToDdMmYyyy('bad')).toThrow(/Invalid ISO/);
  });

  it('buildGroupExcelFilename', () => {
    expect(buildGroupExcelFilename('A B', '2026-12-01')).toBe('LSS_A_B_01-12-2026.xlsx');
  });
});
