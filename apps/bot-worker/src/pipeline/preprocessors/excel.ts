import ExcelJS from 'exceljs';
import {
  normalizeAwb,
  normalizeRoute,
  parseDateVN,
  parsePiecesAndWeight,
  parseVndAmount,
  toFlightDateInVn,
  type ShipmentRecord,
} from '@a1agent/shared';
import { type GeminiQueue } from '../../ai/gemini-queue.js';
import { type GeminiColumnMap } from '../../ai/gemini-types.js';
import { createLogger } from '../../ops/logger.js';
import { parseCargoType } from '../../parsers/cargo-type.js';

const log = createLogger('excel-preprocessor');

export interface ExcelParseParams {
  buffer: Buffer;
  groupId: string;
  sourceMessageId: string;
  messageTimestamp?: Date | string | undefined;
  gemini: GeminiQueue;
  attachmentUrl?: string | undefined;
}

function cellToString(value: unknown): string {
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

async function readRows(buffer: Buffer): Promise<string[][]> {
  if (!isZipXlsx(buffer)) {
    const text = buffer.toString('utf8');
    return text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => line.split(',').map((c) => c.trim()));
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return [];
  }
  const rows: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values = row.values;
    if (!Array.isArray(values)) {
      return;
    }
    const cells = values.slice(1).map((v) => cellToString(v));
    if (cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
  });
  return rows;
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
 * Excel/CSV preprocessor: exceljs reads 100% of rows; Gemini receives header + <=4 sample rows only.
 */
export async function parseExcelAttachment(params: ExcelParseParams): Promise<{
  shipments: ShipmentRecord[];
  sampleRowsSentToGemini: number;
  totalDataRows: number;
}> {
  const rows = await readRows(params.buffer);
  if (rows.length === 0) {
    log.warn({ sourceMessageId: params.sourceMessageId }, 'excel_empty');
    return { shipments: [], sampleRowsSentToGemini: 0, totalDataRows: 0 };
  }
  const header = rows[0] ?? [];
  const dataRows = rows.slice(1);
  const sample = dataRows.slice(0, 4);
  const payload = JSON.stringify({ header, sampleRows: sample });
  const columns = await params.gemini.mapExcelColumns(payload);
  const shipments = mapRowsWithColumns(header, dataRows, columns, params);
  return {
    shipments,
    sampleRowsSentToGemini: sample.length,
    totalDataRows: dataRows.length,
  };
}
