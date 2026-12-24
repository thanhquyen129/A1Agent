export function formatIntegerVi(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(n);
}

export function formatVnd(amount: number): string {
  return `${formatIntegerVi(amount)} đ`;
}

export function formatWeightKg(kg: number): string {
  const text = Number.isInteger(kg) ? String(kg) : kg.toFixed(1).replace(/\.0$/, '');
  return `${text} kg`;
}

function normalizeAwbSearch(input: string): string {
  return input.replace(/\s+/g, '').replace(/-/g, '').toLowerCase();
}

function stripDiacriticsLower(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}

function awbMatchesSearch(awbNumber: string, query: string): boolean {
  const q = normalizeAwbSearch(query);
  if (!q) return true;
  const normalized = normalizeAwbSearch(awbNumber);
  return normalized.includes(q);
}

/** CR-03: client-side search across AWB, flight number, route, and bill/customer name (0 Firestore reads). */
export function shipmentMatchesSearch(
  row: { awbNumber: string; flightNumber: string; route: string; billName: string },
  query: string,
): boolean {
  const trimmed = query.trim();
  if (!trimmed) return true;
  if (awbMatchesSearch(row.awbNumber, trimmed)) return true;
  const q = stripDiacriticsLower(trimmed);
  const fields = [row.flightNumber, row.route, row.billName];
  return fields.some((f) => stripDiacriticsLower(f).includes(q));
}
