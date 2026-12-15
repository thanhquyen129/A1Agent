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

export function normalizeAwbSearch(input: string): string {
  return input.replace(/\s+/g, '').replace(/-/g, '').toLowerCase();
}

export function awbMatchesSearch(awbNumber: string, query: string): boolean {
  const q = normalizeAwbSearch(query);
  if (!q) return true;
  const normalized = normalizeAwbSearch(awbNumber);
  return normalized.includes(q);
}
