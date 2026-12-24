const VN_TZ = 'Asia/Ho_Chi_Minh';

interface VnDateTimeParts {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
}

function parseValidDate(input: Date | string | null | undefined): Date | null {
  if (!input) return null;
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function extractVnParts(date: Date): VnDateTimeParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: VN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  const rawHour = map['hour'] ?? '00';
  return {
    year: map['year'] ?? '1970',
    month: map['month'] ?? '01',
    day: map['day'] ?? '01',
    hour: rawHour === '24' ? '00' : rawHour,
    minute: map['minute'] ?? '00',
    second: map['second'] ?? '00',
  };
}

/**
 * Normalize Date or ISO timestamp input into an ISO-8601 UTC string (undefined when invalid).
 */
export function toIsoTimestamp(input: Date | string | undefined): string | undefined {
  const d = parseValidDate(input);
  return d ? d.toISOString() : undefined;
}

/**
 * Resolve canonical message sent timestamp for display/sorting:
 * prefers original Zalo `sourceMessageSentAt`, falling back to `createdAt` for legacy/manual rows.
 */
export function resolveShipmentSentAtIso(record: {
  sourceMessageSentAt?: string | undefined;
  createdAt?: string | undefined;
}): string | null {
  if (parseValidDate(record.sourceMessageSentAt)) {
    return record.sourceMessageSentAt!;
  }
  if (parseValidDate(record.createdAt)) {
    return record.createdAt!;
  }
  return null;
}

/**
 * Format compact sent-time subtitle under `Ngày bay` on the Web Portal table (Asia/Ho_Chi_Minh):
 * - Same calendar day as `flightDateIso`: `Báo HH:mm`
 * - Different calendar day: `Báo DD/MM HH:mm`
 */
export function formatSentAtForTableVi(
  sentAtIso: string | null | undefined,
  flightDateIso: string,
): string | null {
  const d = parseValidDate(sentAtIso);
  if (!d) return null;
  const p = extractVnParts(d);
  const sentDateIso = `${p.year}-${p.month}-${p.day}`;
  if (sentDateIso === flightDateIso) {
    return `Báo ${p.hour}:${p.minute}`;
  }
  return `Báo ${p.day}/${p.month} ${p.hour}:${p.minute}`;
}

/**
 * Format full timestamp `DD/MM/YYYY HH:mm:ss` in Asia/Ho_Chi_Minh for RawMessageModal.
 */
export function formatDateTimeFullVi(iso: string | null | undefined): string | null {
  const d = parseValidDate(iso);
  if (!d) return null;
  const p = extractVnParts(d);
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second}`;
}

/**
 * Format Excel `Thời gian báo tin` column as `DD/MM/YYYY HH:mm` in Asia/Ho_Chi_Minh.
 */
export function formatExcelSentAtVi(iso: string | null | undefined): string {
  const d = parseValidDate(iso);
  if (!d) return '';
  const p = extractVnParts(d);
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}

function toSortMillis(record: {
  sourceMessageSentAt?: string | undefined;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
}): number {
  const candidate = resolveShipmentSentAtIso(record) ?? record.updatedAt;
  const d = parseValidDate(candidate);
  return d ? d.getTime() : 0;
}

/**
 * Sort shipments by `flightDate` DESC, then newest message sent time DESC within the same flightDate.
 */
export function compareShipmentsByFlightDateThenSentDesc(
  a: {
    flightDate: string;
    sourceMessageSentAt?: string | undefined;
    createdAt?: string | undefined;
    updatedAt?: string | undefined;
    awbNumber: string;
  },
  b: {
    flightDate: string;
    sourceMessageSentAt?: string | undefined;
    createdAt?: string | undefined;
    updatedAt?: string | undefined;
    awbNumber: string;
  },
): number {
  const dateDiff = b.flightDate.localeCompare(a.flightDate);
  if (dateDiff !== 0) return dateDiff;
  const timeDiff = toSortMillis(b) - toSortMillis(a);
  if (timeDiff !== 0) return timeDiff;
  return a.awbNumber.localeCompare(b.awbNumber);
}
