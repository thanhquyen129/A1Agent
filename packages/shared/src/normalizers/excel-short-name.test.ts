import { describe, expect, it } from 'vitest';
import { suggestExcelShortName } from './excel-short-name.js';

describe('suggestExcelShortName', () => {
  it('strips Vietnamese diacritics and punctuation into Excel-safe slug', () => {
    expect(suggestExcelShortName('Báo Hàng Netpost - Hà Nội')).toBe('Bao_Hang_Netpost_Ha_Noi');
    expect(suggestExcelShortName('Đội Điều Phối / LSS (2026)')).toBe('Doi_Dieu_Phoi_LSS_2026');
  });

  it('caps length cleanly without trailing underscores', () => {
    const out = suggestExcelShortName('Nhóm Báo Hàng Khách Hàng Nội Bài Siêu Dài 12345');
    expect(out.length).toBeLessThanOrEqual(24);
    expect(out.endsWith('_')).toBe(false);
    expect(out).toBe('Nhom_Bao_Hang_Khach_Hang');
  });

  it('falls back to Nhom when input has no ASCII letters or digits', () => {
    expect(suggestExcelShortName('   --- !!!   ')).toBe('Nhom');
    expect(suggestExcelShortName('')).toBe('Nhom');
  });
});
