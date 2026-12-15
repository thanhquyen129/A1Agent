/**
 * Convert Vietnamese informal currency text into integer VND.
 * Missing / unparseable -> 0.
 */
export function parseVndAmount(raw: string | null | undefined): number {
  if (raw === null || raw === undefined) {
    return 0;
  }
  const text = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (text.length === 0) {
    return 0;
  }

  // "1tr2" / "1tr5" style (triệu + tenths)
  const trPartial = text.match(/^(\d+)tr(\d+)$/i);
  if (trPartial?.[1] && trPartial[2] !== undefined) {
    const millions = Number.parseInt(trPartial[1], 10);
    const tenthsRaw = trPartial[2];
    const tenths =
      tenthsRaw.length === 1
        ? Number.parseInt(tenthsRaw, 10) * 100_000
        : Number.parseInt(tenthsRaw.padEnd(3, '0').slice(0, 3), 10) * 1_000;
    return millions * 1_000_000 + tenths;
  }

  // "0.2tr" / "1.2tr" / "1,5tr"
  const trDecimal = text.match(/^(\d+[.,]?\d*)\s*tr(?:iệu)?$/i);
  if (trDecimal?.[1]) {
    const n = Number.parseFloat(trDecimal[1].replace(',', '.'));
    if (!Number.isNaN(n)) {
      return Math.round(n * 1_000_000);
    }
  }

  // "200k" / "350K"
  const kMatch = text.match(/^(\d+[.,]?\d*)\s*k$/i);
  if (kMatch?.[1]) {
    const n = Number.parseFloat(kMatch[1].replace(',', '.'));
    if (!Number.isNaN(n)) {
      return Math.round(n * 1_000);
    }
  }

  // Strip currency markers then parse dotted/comma thousands: "200.000đ", "200,000 VND"
  const cleaned = text.replace(/vnd|vnđ|đồng|dong|đ/gi, '').replace(/[^\d.,]/g, '');

  if (cleaned.length === 0) {
    return 0;
  }

  // "200.000" or "1.200.000" (VN thousands) vs "200,5" decimals — prefer thousands when multiple separators
  if (/^\d{1,3}([.,]\d{3})+$/.test(cleaned)) {
    return Number.parseInt(cleaned.replace(/[.,]/g, ''), 10);
  }

  if (/^\d+[.,]\d+$/.test(cleaned)) {
    // Ambiguous single separator: treat as thousands if 3 digits after separator
    const parts = cleaned.split(/[.,]/);
    const right = parts[1] ?? '';
    if (right.length === 3) {
      return Number.parseInt(cleaned.replace(/[.,]/g, ''), 10);
    }
    return Math.round(Number.parseFloat(cleaned.replace(',', '.')));
  }

  const asInt = Number.parseInt(cleaned.replace(/[.,]/g, ''), 10);
  return Number.isNaN(asInt) ? 0 : asInt;
}
