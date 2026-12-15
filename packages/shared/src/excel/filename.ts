/**
 * ASCII-safe Vietnamese slug for Excel filenames (no diacritics / illegal chars).
 */
export function slugifyGroupName(raw: string): string {
  const noDiacritics = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, (m) => (m === 'đ' ? 'd' : 'D'));
  const cleaned = noDiacritics
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
  return cleaned.length > 0 ? cleaned : 'Group';
}

/** Format YYYY-MM-DD → DD-MM-YYYY for filenames. */
export function isoToDdMmYyyy(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m?.[1] || !m[2] || !m[3]) {
    throw new Error(`Invalid ISO date for filename: ${iso}`);
  }
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export function buildGroupExcelFilename(groupName: string, flightDateIso: string): string {
  return `LSS_${slugifyGroupName(groupName)}_${isoToDdMmYyyy(flightDateIso)}.xlsx`;
}
