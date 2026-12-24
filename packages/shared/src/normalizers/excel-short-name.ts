const MAX_EXCEL_SHORT_NAME_LEN = 24;

/**
 * Generate an Excel-safe short name from a Vietnamese Zalo group name
 * (strips diacritics, removes unsafe punctuation, collapses underscores, caps length).
 */
export function suggestExcelShortName(groupName: string): string {
  const noDiacritics = groupName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');

  const cleaned = noDiacritics
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');

  if (cleaned.length === 0) {
    return 'Nhom';
  }
  const sliced = cleaned.slice(0, MAX_EXCEL_SHORT_NAME_LEN).replace(/_+$/g, '');
  return sliced.length > 0 ? sliced : 'Nhom';
}
