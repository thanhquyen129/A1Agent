import ExcelJS from 'exceljs';
import { formatAwbDisplayVi, formatCheckReasonsVi } from '../normalizers/check-reasons.js';
import { formatExcelSentAtVi, resolveShipmentSentAtIso } from '../normalizers/message-time.js';
import type { ShipmentRecord } from '../schemas/shipment.js';
import { buildGroupExcelFilename, isoToDdMmYyyy, slugifyGroupName } from './filename.js';
import { CANCELLED_STATUS_LABEL, statusToViLabel } from './status-label.js';

export const EXCEL_COLUMNS = [
  'STT',
  'Ngày bay',
  'Tên khách / Bill',
  'Chặng',
  'Chuyến bay',
  'Giờ bay',
  'Số vận đơn (AWB)',
  'Loại hàng',
  'Số kiện',
  'Trọng lượng (kg)',
  'Phí an ninh (VNĐ)',
  'Ghi chú / Phụ phí',
  'Chứng từ gốc',
  'Thời gian báo tin',
  'Trạng thái kiểm tra',
] as const;

export const HEADER_ROW = 4;
export const DATA_START_ROW = 5;

const NAVY = 'FF1F4E78';
const BORDER = 'FFD9D9D9';
const WARN_BG = 'FFFFF3CD';
const WARN_FG = 'FF856404';
const CANCEL_BG = 'FFF8D7DA';
const CANCEL_FG = 'FF6C757D';
const TOTAL_BG = 'FFF2F4F7';

export interface ExcelShipmentRow extends ShipmentRecord {
  groupName?: string | undefined;
}

export interface ExportGroupOptions {
  groupName: string;
  dateLabel: string;
  /** Used for filename DD-MM-YYYY (single day preferred). */
  filenameDateIso: string;
  sheetName?: string | undefined;
}

export interface ExportConsolidatedGroup {
  groupId: string;
  groupName: string;
  shipments: ExcelShipmentRow[];
}

export interface ExportConsolidatedOptions {
  dateLabel: string;
  filenameDateIso: string;
  groups: ExportConsolidatedGroup[];
}

export interface WorkbookExportResult {
  buffer: ArrayBuffer;
  filename: string;
  workbook: ExcelJS.Workbook;
}

function thinBorder(): Partial<ExcelJS.Borders> {
  const edge: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: BORDER } };
  return { top: edge, left: edge, bottom: edge, right: edge };
}

function formatIsoDdMmYyyy(iso: string): string {
  try {
    return isoToDdMmYyyy(iso).replace(/-/g, '/');
  } catch {
    return iso;
  }
}

function autoFitWidth(
  sheet: ExcelJS.Worksheet,
  colCount: number,
  minWidth = 10,
  maxWidth = 45,
): void {
  for (let c = 1; c <= colCount; c += 1) {
    let max = minWidth;
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const cell = row.getCell(c);
      const text = String(cell.text ?? cell.value ?? '');
      max = Math.min(maxWidth, Math.max(max, text.length + 2));
    });
    const col = sheet.getColumn(c);
    col.width = max;
  }
}

function applyBrandHeader(sheet: ExcelJS.Worksheet, title: string, endCol = 'O'): void {
  sheet.mergeCells(`A1:${endCol}1`);
  const r1 = sheet.getCell('A1');
  r1.value = 'CÔNG TY LSS LOGISTICS';
  r1.font = { name: 'Arial', size: 14, bold: true, color: { argb: NAVY } };
  r1.alignment = { horizontal: 'left', vertical: 'middle' };

  sheet.mergeCells(`A2:${endCol}2`);
  const r2 = sheet.getCell('A2');
  r2.value = title;
  r2.font = { name: 'Arial', size: 12, bold: true };
  r2.alignment = { horizontal: 'left', vertical: 'middle' };

  sheet.mergeCells(`A3:${endCol}3`);
  const r3 = sheet.getCell('A3');
  r3.value = 'Powered by A1 Logistics Platform';
  r3.font = { name: 'Arial', size: 9, italic: true };
  r3.alignment = { horizontal: 'right', vertical: 'middle' };
}

function writeColumnHeaders(sheet: ExcelJS.Worksheet): void {
  const header = sheet.getRow(HEADER_ROW);
  header.height = 28;
  EXCEL_COLUMNS.forEach((label, idx) => {
    const cell = header.getCell(idx + 1);
    cell.value = label;
    cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = thinBorder();
  });
  // Hidden raw text column (P)
  const rawHeader = header.getCell(16);
  rawHeader.value = 'Nội dung gốc';
  rawHeader.font = { name: 'Arial', size: 10 };
  sheet.getColumn(16).hidden = true;
}

function styleDataRow(row: ExcelJS.Row, status: ShipmentRecord['status']): void {
  for (let c = 1; c <= 16; c += 1) {
    const cell = row.getCell(c);
    cell.border = thinBorder();
    cell.font = { name: 'Arial', size: 11 };
    if (status === 'NEEDS_CHECK' || status === 'UPDATED') {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WARN_BG } };
      cell.font = { name: 'Arial', size: 11, color: { argb: WARN_FG } };
    } else if (status === 'CANCELLED') {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CANCEL_BG } };
      cell.font = {
        name: 'Arial',
        size: 11,
        color: { argb: CANCEL_FG },
        strike: true,
      };
    }
  }
}

function writeShipmentRows(sheet: ExcelJS.Worksheet, shipments: ExcelShipmentRow[]): number {
  let rowIdx = DATA_START_ROW;
  shipments.forEach((s, i) => {
    const row = sheet.getRow(rowIdx);
    const statusLabel = statusToViLabel(s.status);
    row.getCell(1).value = i + 1;
    row.getCell(1).alignment = { horizontal: 'center' };
    row.getCell(2).value = formatIsoDdMmYyyy(s.flightDate);
    row.getCell(2).alignment = { horizontal: 'center' };
    row.getCell(3).value = s.billName;
    row.getCell(3).alignment = { horizontal: 'left' };
    row.getCell(4).value = s.route;
    row.getCell(4).alignment = { horizontal: 'center' };
    row.getCell(5).value = s.flightNumber;
    row.getCell(5).alignment = { horizontal: 'center' };
    row.getCell(6).value = s.flightTime;
    row.getCell(6).alignment = { horizontal: 'center' };
    row.getCell(7).value = formatAwbDisplayVi(s.awbNumber).label;
    row.getCell(7).alignment = { horizontal: 'center' };
    row.getCell(8).value = s.cargoType;
    row.getCell(8).alignment = { horizontal: 'left' };
    row.getCell(9).value = s.pieces;
    row.getCell(9).numFmt = '#,##0';
    row.getCell(9).alignment = { horizontal: 'right' };
    row.getCell(10).value = s.weightKg;
    row.getCell(10).numFmt = '#,##0.##';
    row.getCell(10).alignment = { horizontal: 'right' };
    row.getCell(11).value = s.securityFeeVnd;
    row.getCell(11).numFmt = '#,##0';
    row.getCell(11).alignment = { horizontal: 'right' };
    const formattedReasons = formatCheckReasonsVi(s.checkReasons).join('; ');
    row.getCell(12).value = s.notes ? s.notes : formattedReasons;
    row.getCell(12).alignment = { horizontal: 'left', wrapText: true };
    const url = s.attachmentUrl;
    if (url) {
      row.getCell(13).value = { text: 'Xem file', hyperlink: url };
      row.getCell(13).font = {
        name: 'Arial',
        size: 11,
        color: { argb: 'FF0563C1' },
        underline: true,
      };
    } else {
      row.getCell(13).value = '';
    }
    row.getCell(13).alignment = { horizontal: 'center' };
    row.getCell(14).value = formatExcelSentAtVi(resolveShipmentSentAtIso(s));
    row.getCell(14).alignment = { horizontal: 'center' };
    row.getCell(15).value = statusLabel;
    row.getCell(15).alignment = { horizontal: 'center' };
    row.getCell(16).value = s.rawText;
    styleDataRow(row, s.status);
    rowIdx += 1;
  });
  return rowIdx;
}

function writeTotalsRow(sheet: ExcelJS.Worksheet, dataEndRow: number): void {
  const totalRowIdx = dataEndRow;
  const row = sheet.getRow(totalRowIdx);
  const lastData = Math.max(DATA_START_ROW, dataEndRow - 1);
  const hasData = dataEndRow > DATA_START_ROW;

  row.getCell(1).value = 'TỔNG CỘNG';
  row.getCell(1).font = { name: 'Arial', size: 11, bold: true };
  for (let c = 1; c <= 15; c += 1) {
    const cell = row.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TOTAL_BG } };
    cell.border = thinBorder();
    cell.font = { name: 'Arial', size: 11, bold: true };
  }

  if (hasData) {
    // Columns: I=pieces, J=weight, K=fee, O=status label
    row.getCell(9).value = {
      formula: `SUMIF(O${DATA_START_ROW}:O${lastData},"<>${CANCELLED_STATUS_LABEL}",I${DATA_START_ROW}:I${lastData})`,
    };
    row.getCell(9).numFmt = '#,##0';
    row.getCell(10).value = {
      formula: `SUMIF(O${DATA_START_ROW}:O${lastData},"<>${CANCELLED_STATUS_LABEL}",J${DATA_START_ROW}:J${lastData})`,
    };
    row.getCell(10).numFmt = '#,##0.##';
    row.getCell(11).value = {
      formula: `SUMIF(O${DATA_START_ROW}:O${lastData},"<>${CANCELLED_STATUS_LABEL}",K${DATA_START_ROW}:K${lastData})`,
    };
    row.getCell(11).numFmt = '#,##0';
  } else {
    row.getCell(9).value = 0;
    row.getCell(10).value = 0;
    row.getCell(11).value = 0;
  }
  row.getCell(9).alignment = { horizontal: 'right' };
  row.getCell(10).alignment = { horizontal: 'right' };
  row.getCell(11).alignment = { horizontal: 'right' };
}

function finalizeSheet(sheet: ExcelJS.Worksheet, lastRow: number): void {
  sheet.views = [{ state: 'frozen', ySplit: HEADER_ROW }];
  sheet.autoFilter = {
    from: { row: HEADER_ROW, column: 1 },
    to: { row: Math.max(HEADER_ROW, lastRow - 1), column: 15 },
  };
  autoFitWidth(sheet, 15);
}

function fillDetailSheet(
  sheet: ExcelJS.Worksheet,
  title: string,
  shipments: ExcelShipmentRow[],
): void {
  applyBrandHeader(sheet, title);
  writeColumnHeaders(sheet);
  const nextRow = writeShipmentRows(sheet, shipments);
  writeTotalsRow(sheet, nextRow);
  finalizeSheet(sheet, nextRow);
}

async function workbookToBuffer(workbook: ExcelJS.Workbook): Promise<ArrayBuffer> {
  const buf = await workbook.xlsx.writeBuffer();
  // exceljs may return Buffer (Node) or ArrayBuffer (browser) — normalize to ArrayBuffer.
  const u8 = buf instanceof ArrayBuffer ? new Uint8Array(buf) : new Uint8Array(buf);
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
}

/**
 * Mode 1 — one workbook per Zalo group (isomorphic Node + browser).
 */
export async function exportGroupWorkbook(
  shipments: ExcelShipmentRow[],
  opts: ExportGroupOptions,
): Promise<WorkbookExportResult> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'A1 Logistics Platform';
  workbook.created = new Date();
  const sheetName = (opts.sheetName || slugifyGroupName(opts.groupName)).slice(0, 31) || 'Sheet1';
  const sheet = workbook.addWorksheet(sheetName);
  const title = `BẢNG KÊ BÁO HÀNG KHÔNG — ${opts.groupName} (${opts.dateLabel})`;
  fillDetailSheet(sheet, title, shipments);
  const buffer = await workbookToBuffer(workbook);
  return {
    buffer,
    filename: buildGroupExcelFilename(opts.groupName, opts.filenameDateIso),
    workbook,
  };
}

function isCountable(status: ShipmentRecord['status']): boolean {
  return status !== 'CANCELLED';
}

/**
 * Mode 2 — consolidated workbook: TONG_HOP + one sheet per group.
 */
export async function exportConsolidatedWorkbook(
  opts: ExportConsolidatedOptions,
): Promise<WorkbookExportResult> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'A1 Logistics Platform';
  workbook.created = new Date();

  const tongHop = workbook.addWorksheet('TONG_HOP');
  applyBrandHeader(tongHop, `BẢNG KÊ TỔNG HỢP — (${opts.dateLabel})`, 'F');
  const headers = [
    'Tên nhóm',
    'Tổng số vận đơn hợp lệ',
    'Tổng số kiện',
    'Tổng trọng lượng (kg)',
    'Tổng phí an ninh (VNĐ)',
    'Số dòng cảnh báo',
  ];
  const hRow = tongHop.getRow(HEADER_ROW);
  hRow.height = 28;
  headers.forEach((label, idx) => {
    const cell = hRow.getCell(idx + 1);
    cell.value = label;
    cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    cell.border = thinBorder();
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });

  let rowIdx = DATA_START_ROW;
  for (const g of opts.groups) {
    const active = g.shipments.filter((s) => isCountable(s.status));
    const warn = g.shipments.filter((s) => s.status === 'NEEDS_CHECK' || s.status === 'UPDATED');
    const row = tongHop.getRow(rowIdx);
    row.getCell(1).value = g.groupName;
    row.getCell(2).value = active.length;
    row.getCell(3).value = active.reduce((a, s) => a + s.pieces, 0);
    row.getCell(3).numFmt = '#,##0';
    row.getCell(4).value = active.reduce((a, s) => a + s.weightKg, 0);
    row.getCell(4).numFmt = '#,##0.##';
    row.getCell(5).value = active.reduce((a, s) => a + s.securityFeeVnd, 0);
    row.getCell(5).numFmt = '#,##0';
    row.getCell(6).value = warn.length;
    for (let c = 1; c <= 6; c += 1) {
      row.getCell(c).border = thinBorder();
      row.getCell(c).font = { name: 'Arial', size: 11 };
    }
    rowIdx += 1;
  }
  tongHop.views = [{ state: 'frozen', ySplit: HEADER_ROW }];
  tongHop.autoFilter = {
    from: { row: HEADER_ROW, column: 1 },
    to: { row: Math.max(HEADER_ROW, rowIdx - 1), column: 6 },
  };
  autoFitWidth(tongHop, 6);

  const usedNames = new Set<string>(['TONG_HOP']);
  for (const g of opts.groups) {
    const base = slugifyGroupName(g.groupName).slice(0, 28) || 'Group';
    let name = base;
    let n = 2;
    while (usedNames.has(name)) {
      name = `${base}_${n}`.slice(0, 31);
      n += 1;
    }
    usedNames.add(name);
    const sheet = workbook.addWorksheet(name);
    fillDetailSheet(
      sheet,
      `BẢNG KÊ BÁO HÀNG KHÔNG — ${g.groupName} (${opts.dateLabel})`,
      g.shipments,
    );
  }

  const buffer = await workbookToBuffer(workbook);
  return {
    buffer,
    filename: `LSS_TONG_HOP_${isoToDdMmYyyy(opts.filenameDateIso)}.xlsx`,
    workbook,
  };
}

/** Browser helper — ArrayBuffer → downloadable Blob. */
export function workbookBufferToBlob(buffer: ArrayBuffer): Blob {
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export { buildGroupExcelFilename, slugifyGroupName, statusToViLabel, CANCELLED_STATUS_LABEL };
