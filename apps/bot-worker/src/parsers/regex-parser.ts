import {
  normalizeAwb,
  normalizeRoute,
  parseDateVN,
  parsePiecesAndWeight,
  parseVndAmount,
  resolveFlightDate,
  toIsoTimestamp,
  type ParseResult,
  type ShipmentRecord,
  toFlightDateInVn,
} from '@a1agent/shared';
import { parseCargoType } from './cargo-type.js';

export interface RegexParseContext {
  groupId: string;
  sourceMessageId: string;
  messageTimestamp?: Date | string | undefined;
  rawText: string;
}

const BLOCK_SPLIT = /(?=(?:^|\n)\s*Báo\s+hàng\s+ngày\b)/giu;

function field(block: string, labels: string[]): string | null {
  for (const label of labels) {
    const re = new RegExp(`${label}\\s*:?\\s*(.+)$`, 'imu');
    const m = block.match(re);
    if (m?.[1]) {
      return m[1].trim();
    }
  }
  return null;
}

function extractSecurityFee(block: string): number {
  const paren = block.match(
    /\(([^)]*?(?:\d+[.,]?\d*\s*(?:k|tr)|[\d.,]+\s*(?:đ|vnd)?)[^)]*?(?:an ninh|xử lý|xu ly|pin)?[^)]*)\)/giu,
  );
  if (paren) {
    for (const p of paren) {
      if (/an ninh|xử lý|xu ly|pin|phụ phí/i.test(p) || /\d/.test(p)) {
        const amountMatch = p.match(/(\d+[.,]?\d*\s*(?:k|tr)|[\d.,]+)/i);
        if (amountMatch?.[1]) {
          return parseVndAmount(amountMatch[1]);
        }
      }
    }
  }
  const inline = block.match(
    /(?:phụ phí|phi|phí)\s*(?:an ninh)?\s*:?\s*(\d+[.,]?\d*\s*(?:k|tr)|[\d.,]+)/i,
  );
  if (inline?.[1]) {
    return parseVndAmount(inline[1]);
  }
  return 0;
}

function looksLikeCargoBlock(block: string): boolean {
  return /số\s*vận\s*đơn|van\s*don|awb|số\s*kiện|kien|bill\s*:/i.test(block);
}

function parseSingleBlock(
  block: string,
  ctx: RegexParseContext,
  sharedFlightDate: string | null,
): ShipmentRecord | null {
  if (!looksLikeCargoBlock(block)) {
    return null;
  }

  const awbRaw = field(block, ['Số vận đơn', 'So van don', 'AWB', 'Vận đơn']);
  if (!awbRaw) {
    return null;
  }
  const awbNumber = normalizeAwb(awbRaw);
  if (!awbNumber) {
    return null;
  }

  const yearFallback = ctx.messageTimestamp
    ? Number.parseInt(toFlightDateInVn(ctx.messageTimestamp).slice(0, 4), 10)
    : undefined;

  const flightDate =
    parseDateVN(block, yearFallback) ??
    sharedFlightDate ??
    resolveFlightDate({
      messageBody: ctx.rawText,
      messageTimestamp: ctx.messageTimestamp,
    }) ??
    (ctx.messageTimestamp ? toFlightDateInVn(ctx.messageTimestamp) : null);

  if (!flightDate) {
    return null;
  }

  const billName = field(block, ['Bill', 'Tên khách', 'Ten khach']) ?? '';
  const route = normalizeRoute(field(block, ['Chặng', 'Chang', 'Route']) ?? '');
  const flightNumber = field(block, ['Chuyến bay', 'Chuyen bay', 'Flight']) ?? '';
  const flightTimeRaw = field(block, ['Giờ bay', 'Gio bay', 'Time']) ?? '';
  const flightTime = flightTimeRaw.replace(/h/gi, ':').replace(/(\d{1,2}):?(\d{2})/, (_, h, m) => {
    return `${String(h).padStart(2, '0')}:${m}`;
  });
  const cargoType = parseCargoType(field(block, ['Loại hàng', 'Loai hang', 'Cargo']) ?? '');
  const piecesLine =
    field(block, ['Số kiện bay', 'So kien bay', 'Số kiện', 'So kien', 'Kiện']) ?? '';
  const pw = parsePiecesAndWeight(piecesLine) ?? { pieces: 0, weightKg: 0 };
  const securityFeeVnd = extractSecurityFee(block);

  const checkReasons: string[] = [];
  let status: ShipmentRecord['status'] = 'OK';

  if (!pw.weightKg || /chưa cân|chua can/i.test(block)) {
    if (/chưa cân|chua can/i.test(block) || pw.weightKg === 0) {
      checkReasons.push('Thiếu trọng lượng — cần đối chiếu thủ công');
      status = 'NEEDS_CHECK';
    }
  }
  if (!pw.pieces) {
    checkReasons.push('Thiếu số kiện');
    status = 'NEEDS_CHECK';
  }

  const sentAt = toIsoTimestamp(ctx.messageTimestamp);
  return {
    groupId: ctx.groupId,
    flightDate,
    billName,
    route,
    flightNumber,
    flightTime,
    awbNumber,
    cargoType,
    pieces: pw.pieces,
    weightKg: pw.weightKg,
    securityFeeVnd,
    status,
    checkReasons,
    parserSource: 'regex',
    rawText: block.trim(),
    sourceMessageId: ctx.sourceMessageId,
    ...(sentAt ? { sourceMessageSentAt: sentAt } : {}),
    revisionHistory: [],
  };
}

/**
 * Regex-first Air Cargo parser (0 AI tokens).
 * Supports multi-AWB messages split by repeated "Báo hàng ngày ..." headers.
 */
export function parseWithRegex(ctx: RegexParseContext): ParseResult | null {
  const text = ctx.rawText.trim();
  if (!text) {
    return null;
  }

  const yearFallback = ctx.messageTimestamp
    ? Number.parseInt(toFlightDateInVn(ctx.messageTimestamp).slice(0, 4), 10)
    : undefined;
  const sharedFlightDate = parseDateVN(text, yearFallback);

  const parts = text
    .split(BLOCK_SPLIT)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const blocks = parts.length > 1 ? parts : [text];
  const shipments: ShipmentRecord[] = [];

  for (const block of blocks) {
    const record = parseSingleBlock(block, ctx, sharedFlightDate);
    if (record) {
      shipments.push(record);
    }
  }

  // Fallback: single block without "Báo hàng ngày" header but with AWB fields
  if (shipments.length === 0) {
    const record = parseSingleBlock(text, ctx, sharedFlightDate);
    if (record) {
      shipments.push(record);
    }
  }

  if (shipments.length === 0) {
    return null;
  }

  return {
    intent: 'CREATE_SHIPMENT',
    shipments,
    parserSource: 'regex',
    rawText: text,
    confidence: 0.95,
    warnings: [],
  };
}
