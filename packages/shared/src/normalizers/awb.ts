/**
 * Normalize AWB numbers used as the primary dedup key within (groupId, flightDate).
 * Examples:
 *   "809-2012 5081"  -> "809-20125081"
 *   "809 - 2012  5081" -> "809-20125081"
 *   "80920125081" -> "809-20125081"
 */
export function normalizeAwb(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  if (digits.length === 0) {
    return '';
  }
  // Preserve a hyphenated look when prefix-serial is already present but non-standard length.
  const hyphenMatch = raw.match(/(\d{3})\s*-\s*([\d\s]+)/);
  if (hyphenMatch?.[1] && hyphenMatch[2]) {
    const serial = hyphenMatch[2].replace(/\D/g, '');
    return `${hyphenMatch[1]}-${serial}`;
  }
  return digits;
}
