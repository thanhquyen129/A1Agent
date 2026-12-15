import { parseDateVN, toFlightDateInVn } from '@a1agent/shared';

export type ParsedCommand =
  | { kind: 'export_day'; dateIso: string; groupHint?: string | undefined }
  | {
      kind: 'export_range';
      fromIso: string;
      toIso: string;
      label: string;
      groupHint?: string | undefined;
    }
  | { kind: 'bot_status' }
  | { kind: 'summary_day'; dateIso: string }
  | { kind: 'lookup_awb'; awbQuery: string }
  | { kind: 'list_groups' }
  | { kind: 'unknown' };

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map((x) => Number.parseInt(x, 10));
  if (!y || !m || !d) throw new Error(`Invalid ISO date: ${iso}`);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

function startOfWeekMonday(iso: string): string {
  const [y, m, d] = iso.split('-').map((x) => Number.parseInt(x, 10));
  if (!y || !m || !d) throw new Error(`Invalid ISO date: ${iso}`);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0 Sun
  const diff = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return dt.toISOString().slice(0, 10);
}

function extractGroupHint(normalized: string, raw: string): string | undefined {
  // e.g. "xuat netpost hom nay" / "xuất Netpost hôm nay"
  const m = normalized.match(
    /(?:xuat|bang ke)\s+([a-z0-9 _-]{2,40}?)\s+(?:hom nay|hom qua|ngay|tuan|thang)/i,
  );
  if (m?.[1]) {
    const hint = m[1].trim();
    if (!['hom', 'ngay', 'tuan', 'thang', 'bang', 'ke'].includes(hint)) {
      return hint;
    }
  }
  const rawHint = raw.match(/(?:xuất|bảng kê)\s+([^\d]+?)\s+(?:hôm nay|hôm qua|ngày|tuần|tháng)/i);
  return rawHint?.[1]?.trim() || undefined;
}

/**
 * Natural-language Zalo command parser (Vietnamese, diacritic-insensitive).
 */
export function parseCommand(text: string, now: Date = new Date()): ParsedCommand {
  const raw = text.trim();
  const normalized = stripDiacritics(raw).replace(/\s+/g, ' ');
  const today = toFlightDateInVn(now);
  const groupHint = extractGroupHint(normalized, raw);

  // Sprint 4 handover aliases (#tongket, #trangthai, …)
  const hash = parseHashCommand(normalized, today);
  if (hash) return hash;

  if (/(trang thai bot|status bot|bot status|#?\s*trangthai)/.test(normalized)) {
    return { kind: 'bot_status' };
  }

  // Optional group name between verb and time keyword: "xuat netpost hom nay"
  if (/(?:xuat|bang ke)(?:\s+[a-z0-9 _-]{2,40})?\s+hom nay/.test(normalized)) {
    return { kind: 'export_day', dateIso: today, groupHint };
  }

  if (/(?:xuat|bang ke)(?:\s+[a-z0-9 _-]{2,40})?\s+hom qua/.test(normalized)) {
    return { kind: 'export_day', dateIso: addDaysIso(today, -1), groupHint };
  }

  const dayMatch = normalized.match(
    /(?:xuat|bang ke)(?:\s+[a-z0-9 _-]{2,40})?\s+ngay\s+(\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?)/,
  );
  if (dayMatch?.[1]) {
    const year = Number.parseInt(today.slice(0, 4), 10);
    const iso = parseDateVN(dayMatch[1].replace(/\./g, '/'), year);
    if (iso) {
      return { kind: 'export_day', dateIso: iso, groupHint };
    }
  }

  if (/(?:bang ke|xuat)(?:\s+[a-z0-9 _-]{2,40})?\s+tuan nay/.test(normalized)) {
    const from = startOfWeekMonday(today);
    return {
      kind: 'export_range',
      fromIso: from,
      toIso: today,
      label: 'tuần này',
      groupHint,
    };
  }

  const monthMatch = normalized.match(
    /(?:bang ke|xuat)(?:\s+[a-z0-9 _-]{2,40})?\s+thang\s+(\d{1,2})/,
  );
  if (monthMatch?.[1]) {
    const month = Number.parseInt(monthMatch[1], 10);
    const year = Number.parseInt(today.slice(0, 4), 10);
    if (month >= 1 && month <= 12) {
      const from = `${year}-${String(month).padStart(2, '0')}-01`;
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const to = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      return {
        kind: 'export_range',
        fromIso: from,
        toIso: to,
        label: `tháng ${month}`,
        groupHint,
      };
    }
  }

  return { kind: 'unknown' };
}

function parseHashCommand(normalized: string, today: string): ParsedCommand | undefined {
  if (/^#?\s*tongket\b/.test(normalized) || /^#?\s*tong_ket\b/.test(normalized)) {
    return { kind: 'summary_day', dateIso: today };
  }
  if (/^#?\s*trangthai\b/.test(normalized) || /^#?\s*trang_thai\b/.test(normalized)) {
    return { kind: 'bot_status' };
  }
  if (/^#?\s*danhsachnhom\b/.test(normalized) || /^#?\s*danh_sach_nhom\b/.test(normalized)) {
    return { kind: 'list_groups' };
  }
  const lookup = normalized.match(/^#?\s*kiemtra\s+(.+)$/);
  if (lookup?.[1]) {
    return { kind: 'lookup_awb', awbQuery: lookup[1].trim() };
  }
  const retail = normalized.match(/^#?\s*xuatbanle\s+(.+)$/);
  if (retail?.[1]) {
    return { kind: 'export_day', dateIso: today, groupHint: retail[1].trim() };
  }
  return undefined;
}

export function isCommandLike(text: string): boolean {
  const n = stripDiacritics(text);
  return /(xuat|bang ke|trang thai bot|#?\s*(tongket|kiemtra|xuatbanle|danhsachnhom|trangthai))/.test(
    n,
  );
}
