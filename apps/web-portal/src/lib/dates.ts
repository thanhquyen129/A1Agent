const HCM_TZ = 'Asia/Ho_Chi_Minh';

/** ISO date `YYYY-MM-DD` in Ho Chi Minh timezone. */
export function todayIsoInHcm(base = new Date()): string {
  return base.toLocaleDateString('en-CA', { timeZone: HCM_TZ });
}

export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map((p) => Number(p));
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

export function addDaysIso(iso: string, days: number): string {
  const dt = isoToDate(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export type DatePreset = 'today' | 'yesterday' | 'last7' | 'thisMonth' | 'custom';

export interface DateRange {
  start: string;
  end: string;
  preset: DatePreset;
}

export function resolvePresetRange(
  preset: Exclude<DatePreset, 'custom'>,
  anchor = todayIsoInHcm(),
): {
  start: string;
  end: string;
} {
  switch (preset) {
    case 'today':
      return { start: anchor, end: anchor };
    case 'yesterday': {
      const y = addDaysIso(anchor, -1);
      return { start: y, end: y };
    }
    case 'last7':
      return { start: addDaysIso(anchor, -6), end: anchor };
    case 'thisMonth': {
      const [y, m] = anchor.split('-');
      const start = `${y}-${m}-01`;
      return { start, end: anchor };
    }
    default: {
      const _exhaustive: never = preset;
      return _exhaustive;
    }
  }
}

export function formatIsoDateVi(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function dateRangeLabel(range: DateRange): string {
  if (range.start === range.end) {
    return formatIsoDateVi(range.start);
  }
  return `${formatIsoDateVi(range.start)} – ${formatIsoDateVi(range.end)}`;
}
