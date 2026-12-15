const VN_TZ = 'Asia/Ho_Chi_Minh';

function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Convert a Date (or ISO string) into YYYY-MM-DD in Asia/Ho_Chi_Minh.
 */
export function toFlightDateInVn(input: Date | string): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid timestamp for VN flight date: ${String(input)}`);
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  if (!year || !month || !day) {
    throw new Error('Failed to format VN flight date parts');
  }
  return `${year}-${month}-${day}`;
}

/**
 * Parse Vietnamese day/month[/year] into YYYY-MM-DD.
 * If year is omitted, use fallbackYear (typically from messageTimestamp in +07).
 * Returns null when no date can be extracted.
 */
export function parseDateVN(raw: string | null | undefined, fallbackYear?: number): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const match = raw.match(/(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?/);
  if (!match?.[1] || !match[2]) {
    return null;
  }
  const day = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  let year: number;
  if (match[3]) {
    const y = Number.parseInt(match[3], 10);
    year = y < 100 ? 2000 + y : y;
  } else if (fallbackYear !== undefined) {
    year = fallbackYear;
  } else {
    return null;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return toIsoDate(year, month, day);
}

/**
 * Resolve flightDate: prefer date written in message body; else messageTimestamp in +07.
 */
export function resolveFlightDate(params: {
  messageBody: string;
  messageTimestamp?: Date | string | undefined;
}): string | null {
  const fromBody = parseDateVN(
    params.messageBody,
    params.messageTimestamp
      ? Number.parseInt(toFlightDateInVn(params.messageTimestamp).slice(0, 4), 10)
      : undefined,
  );
  if (fromBody) {
    return fromBody;
  }
  if (params.messageTimestamp) {
    return toFlightDateInVn(params.messageTimestamp);
  }
  return null;
}
