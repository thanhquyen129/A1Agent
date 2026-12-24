import ExcelJS from 'exceljs';
import {
  normalizeAwb,
  normalizeRoute,
  parseDateVN,
  parsePiecesAndWeight,
  parseVndAmount,
  toFlightDateInVn,
  toIsoTimestamp,
  type ShipmentRecord,
} from '@a1agent/shared';
import { type GeminiQueue } from '../../ai/gemini-queue.js';
import { type GeminiColumnMap } from '../../ai/gemini-types.js';
import { createLogger } from '../../ops/logger.js';
import { parseCargoType } from '../../parsers/cargo-type.js';

const log = createLogger('excel-preprocessor');

const HEADER_KEYWORDS = [
  'awb',
  'vận đơn',
  'van don',
  'số kiện',
  'so kien',
  'trọng lượng',
  'trong luong',
  'kg',
  'tuyến',
  'tuyen',
  'khách hàng',
  'khach hang',
  'chuyến bay',
  'chuyen bay',
  'bill',
  'ngày bay',
  'ngay bay',
];

export interface ExcelParseParams {
  buffer: Buffer;
  groupId: string;
  sourceMessageId: string;
  messageTimestamp?: Date | string | undefined;
  gemini: GeminiQueue;
  attachmentUrl?: string | undefined;
}

/** Exported for unit tests covering ExcelJS cell value shapes. */
export function cellToString(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'object' && value !== null && 'text' in value) {
    return String((value as { text: unknown }).text);
  }
  if (typeof value === 'object' && value !== null && 'result' in value) {
    return cellToString((value as { result: unknown }).result);
  }
  return String(value);
}

function isZipXlsx(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  );
}

/** Score a row as likely header based on non-empty string cells + logistics keywords. */
export function scoreHeaderRow(cells: string[]): number {
  let score = 0;
  for (const cell of cells) {
    const t = cell.trim();
    if (!t) continue;
    score += 1;
    const lower = t.toLowerCase();
    if (HEADER_KEYWORDS.some((k) => lower.includes(k))) {
      score += 3;
    }
  }
  return score;
}

/** Detect header row index within first 10 rows (0-based). */
export function detectHeaderRowIndex(rows: string[][]): number {
  const limit = Math.min(10, rows.length);
  let bestIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < limit; i += 1) {
    const score = scoreHeaderRow(rows[i] ?? []);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

async function readSheetRows(sheet: ExcelJS.Worksheet): Promise<string[][]> {
  const rows: string[][] = [];
  const lastRow = sheet.rowCount;
  for (let r = 1; r <= lastRow; r += 1) {
    const row = sheet.getRow(r);
    const values = row.values;
    if (!Array.isArray(values)) {
      rows.push(['']);
      continue;
    }
    const cells = values.slice(1).map((v) => cellToString(v));
    rows.push(cells.length > 0 ? cells : ['']);
  }
  while (rows.length > 0 && (rows[rows.length - 1] ?? []).every((c) => c.trim().length === 0)) {
    rows.pop();
  }
  return rows;
}

async function readAllSheets(buffer: Buffer): Promise<Array<{ name: string; rows: string[][] }>> {
  if (!isZipXlsx(buffer)) {
    const text = buffer.toString('utf8');
    const rows = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => line.split(',').map((c) => c.trim()));
    return [{ name: 'csv', rows }];
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  const sheets: Array<{ name: string; rows: string[][] }> = [];
  for (const sheet of workbook.worksheets) {
    if (sheet.state === 'hidden' || sheet.state === 'veryHidden') {
      continue;
    }
    const rows = await readSheetRows(sheet);
    if (rows.length === 0) {
      continue;
    }
    sheets.push({ name: sheet.name, rows });
  }
  return sheets;
}

function pick(row: Record<string, string>, key: string | null): string {
  if (!key) {
    return '';
  }
  return row[key] ?? '';
}

function mapRowsWithColumns(
  header: string[],
  dataRows: string[][],
  columns: GeminiColumnMap,
  params: ExcelParseParams,
): ShipmentRecord[] {
  const shipments: ShipmentRecord[] = [];
  const fallbackDate = params.messageTimestamp
    ? toFlightDateInVn(params.messageTimestamp)
    : '1970-01-01';

  for (const cells of dataRows) {
    const row: Record<string, string> = {};
    for (let i = 0; i < header.length; i += 1) {
      const h = header[i];
      if (h) {
        row[h] = cells[i] ?? '';
      }
    }
    const awbRaw = pick(row, columns.awbNumber);
    if (!awbRaw) {
      continue;
    }
    const awbNumber = normalizeAwb(awbRaw);
    if (!awbNumber) {
      continue;
    }

    const piecesWeightRaw = `${pick(row, columns.pieces)} ${pick(row, columns.weightKg)}`;
    const parsedPw = parsePiecesAndWeight(piecesWeightRaw);
    const piecesFromCell = Number.parseInt(pick(row, columns.pieces) || '0', 10) || 0;
    const weightFromCell =
      Number.parseFloat((pick(row, columns.weightKg) || '0').replace(',', '.')) || 0;
    const pieces = parsedPw?.pieces ?? piecesFromCell;
    const weightKg = parsedPw?.weightKg ?? weightFromCell;

    const sentAt = toIsoTimestamp(params.messageTimestamp);
    const record: ShipmentRecord = {
      groupId: params.groupId,
      flightDate: parseDateVN(pick(row, columns.flightDate)) ?? fallbackDate,
      billName: pick(row, columns.billName),
      route: normalizeRoute(pick(row, columns.route)),
      flightNumber: pick(row, columns.flightNumber),
      flightTime: pick(row, columns.flightTime),
      awbNumber,
      cargoType: parseCargoType(pick(row, columns.cargoType)),
      pieces,
      weightKg,
      securityFeeVnd: parseVndAmount(pick(row, columns.securityFeeVnd)),
      status: 'OK',
      checkReasons: [],
      parserSource: 'excel',
      rawText: cells.join(' | '),
      sourceMessageId: params.sourceMessageId,
      ...(sentAt ? { sourceMessageSentAt: sentAt } : {}),
      revisionHistory: [],
    };
    if (params.attachmentUrl) {
      record.attachmentUrl = params.attachmentUrl;
    }
    const notes = pick(row, columns.notes);
    if (notes) {
      record.notes = notes;
    }
    shipments.push(record);
  }
  return shipments;
}

/**
 * Excel/CSV: multi-sheet, dynamic header detection (rows 1–10), Gemini maps <=4 sample rows only.
 */
export async function parseExcelAttachment(params: ExcelParseParams): Promise<{
  shipments: ShipmentRecord[];
  sampleRowsSentToGemini: number;
  totalDataRows: number;
  sheetsProcessed: number;
  headerRowIndexes: number[];
}> {
  const sheets = await readAllSheets(params.buffer);
  if (sheets.length === 0) {
    log.warn({ sourceMessageId: params.sourceMessageId }, 'excel_empty');
    return {
      shipments: [],
      sampleRowsSentToGemini: 0,
      totalDataRows: 0,
      sheetsProcessed: 0,
      headerRowIndexes: [],
    };
  }

  const allShipments: ShipmentRecord[] = [];
  let sampleSent = 0;
  let totalData = 0;
  const headerRowIndexes: number[] = [];

  for (const sheet of sheets) {
    const headerIdx = detectHeaderRowIndex(sheet.rows);
    headerRowIndexes.push(headerIdx);
    const header = sheet.rows[headerIdx] ?? [];
    const dataRows = sheet.rows.slice(headerIdx + 1);
    totalData += dataRows.length;
    const sample = dataRows.slice(0, 4);
    sampleSent = Math.max(sampleSent, sample.length);
    const payload = JSON.stringify({
      sheet: sheet.name,
      header,
      sampleRows: sample,
    });
    const columns = await params.gemini.mapExcelColumns(payload);
    allShipments.push(...mapRowsWithColumns(header, dataRows, columns, params));
  }

  return {
    shipments: allShipments,
    sampleRowsSentToGemini: sampleSent,
    totalDataRows: totalData,
    sheetsProcessed: sheets.length,
    headerRowIndexes,
  };
}
