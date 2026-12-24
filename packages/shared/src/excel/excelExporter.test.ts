import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { type ShipmentRecord } from '../schemas/shipment.js';
import {
  EXCEL_COLUMNS,
  exportConsolidatedWorkbook,
  exportGroupWorkbook,
  workbookBufferToBlob,
} from './excelExporter.js';
import { buildGroupExcelFilename, slugifyGroupName } from './filename.js';
import { statusToViLabel } from './status-label.js';

function sample(
  partial: Partial<ShipmentRecord> & Pick<ShipmentRecord, 'status' | 'awbNumber'>,
): ShipmentRecord {
  return {
    groupId: 'g1',
    flightDate: '2026-12-11',
    billName: 'Netpost',
    route: 'HAN-DAD',
    flightNumber: '9G905',
    flightTime: '05:45',
    cargoType: 'HTT',
    pieces: 9,
    weightKg: 106,
    securityFeeVnd: 200000,
    checkReasons: [],
    parserSource: 'regex',
    rawText: 'Báo hàng ngày 11/12/2026 — tiếng Việt đầy đủ',
    sourceMessageId: 'm1',
    revisionHistory: [],
    ...partial,
  };
}

describe('excelExporter', () => {
  it('slugify + filename are ASCII-safe', () => {
    expect(slugifyGroupName('Nhóm Netpost (Kho)')).toBe('Nhom_Netpost_Kho');
    expect(buildGroupExcelFilename('Netpost', '2026-12-11')).toBe('LSS_Netpost_11-12-2026.xlsx');
  });

  it('status labels map OK (not CONFIRMED) and CANCELLED → ĐÃ HỦY', () => {
    expect(statusToViLabel('OK')).toBe('OK');
    expect(statusToViLabel('CANCELLED')).toBe('ĐÃ HỦY');
    expect(statusToViLabel('NEEDS_CHECK')).toBe('CẦN KIỂM TRA');
    expect(statusToViLabel('UPDATED')).toBe('ĐÃ CẬP NHẬT');
  });

  it('exportGroupWorkbook: 15 columns with Thời gian báo tin, SUMIF(O5:O8), warn/cancel fills, Vietnamese intact', async () => {
    const rows = [
      sample({
        awbNumber: '809-20125081',
        status: 'OK',
        pieces: 9,
        weightKg: 106,
        securityFeeVnd: 200000,
        sourceMessageSentAt: '2026-12-11T10:42:00.000Z',
      }),
      sample({
        awbNumber: '809-20125082',
        status: 'NEEDS_CHECK',
        pieces: 2,
        weightKg: 10,
        securityFeeVnd: 0,
        checkReasons: ['Đọc từ ảnh'],
        attachmentUrl: 'https://drive.google.com/file/d/abc',
        createdAt: '2026-12-10T15:15:00.000Z',
      }),
      sample({
        awbNumber: '809-20125083',
        status: 'CANCELLED',
        pieces: 5,
        weightKg: 50,
        securityFeeVnd: 100000,
      }),
      sample({
        awbNumber: '809-20125084',
        status: 'UPDATED',
        pieces: 1,
        weightKg: 1.5,
        securityFeeVnd: 0,
        notes: 'Sửa kiện',
        flightDate: 'bad-date',
      }),
    ];
    const { buffer, filename, workbook } = await exportGroupWorkbook(rows, {
      groupName: 'Netpost',
      dateLabel: '11/12/2026',
      filenameDateIso: '2026-12-11',
    });
    expect(filename).toBe('LSS_Netpost_11-12-2026.xlsx');
    expect(buffer.byteLength).toBeGreaterThan(1000);

    const reloaded = new ExcelJS.Workbook();
    await reloaded.xlsx.load(Buffer.from(buffer));
    const sheet = reloaded.worksheets[0];
    expect(sheet).toBeTruthy();
    expect(sheet!.getCell('A1').value).toBe('CÔNG TY LSS LOGISTICS');
    expect(String(sheet!.getCell('A2').value)).toContain('Netpost');
    expect(String(sheet!.getCell('A3').value)).toContain('A1 Logistics Platform');

    for (let i = 0; i < EXCEL_COLUMNS.length; i += 1) {
      expect(sheet!.getRow(4).getCell(i + 1).value).toBe(EXCEL_COLUMNS[i]);
    }

    const totalRow = sheet!.getRow(9);
    const formulaOf = (cell: ExcelJS.Cell): string => {
      const v = cell.value;
      if (v && typeof v === 'object' && 'formula' in v) {
        return String((v as { formula: string }).formula);
      }
      return String(v ?? '');
    };
    const piecesFormula = formulaOf(totalRow.getCell(9));
    const weightFormula = formulaOf(totalRow.getCell(10));
    const feeFormula = formulaOf(totalRow.getCell(11));
    expect(EXCEL_COLUMNS).toHaveLength(15);
    expect(EXCEL_COLUMNS[13]).toBe('Thời gian báo tin');
    expect(EXCEL_COLUMNS[14]).toBe('Trạng thái kiểm tra');
    expect(piecesFormula).toMatch(/SUMIF\(O5:O8/i);
    expect(piecesFormula).toContain('ĐÃ HỦY');
    expect(weightFormula).toMatch(/SUMIF\(O5:O8/i);
    expect(feeFormula).toMatch(/SUMIF\(O5:O8/i);

    const warnFill = sheet!.getRow(6).getCell(1).fill as ExcelJS.FillPattern;
    expect(warnFill.fgColor?.argb?.toUpperCase()).toBe('FFFFF3CD');
    const cancelFont = sheet!.getRow(7).getCell(1).font;
    expect(cancelFont?.strike).toBe(true);

    expect(String(sheet!.getRow(5).getCell(3).value)).toBe('Netpost');
    expect(String(sheet!.getRow(5).getCell(14).value)).toBe('11/12/2026 17:42');
    expect(String(sheet!.getRow(5).getCell(15).value)).toBe('OK');
    expect(String(sheet!.getRow(5).getCell(16).value)).toContain('tiếng Việt');
    expect(String(sheet!.getRow(6).getCell(14).value)).toBe('10/12/2026 22:15');
    expect(String(sheet!.getRow(6).getCell(15).value)).toBe('CẦN KIỂM TRA');

    const updatedFill = sheet!.getRow(8).getCell(1).fill as ExcelJS.FillPattern;
    expect(updatedFill.fgColor?.argb?.toUpperCase()).toBe('FFFFF3CD');

    // Also verify original workbook formulas before serialize round-trip quirks
    const origTotal = workbook.worksheets[0]!.getRow(9);
    expect(String((origTotal.getCell(9).value as { formula?: string }).formula ?? '')).toMatch(
      /SUMIF/i,
    );

    // Blob helper for browser path
    const blob = workbookBufferToBlob(buffer);
    expect(blob.type).toContain('spreadsheetml');
    expect(blob.size).toBe(buffer.byteLength);
  });

  it('exportGroupWorkbook handles empty sheet + duplicate consolidated names', async () => {
    const empty = await exportGroupWorkbook([], {
      groupName: 'Empty',
      dateLabel: '15/12/2026',
      filenameDateIso: '2026-12-15',
    });
    expect(empty.workbook.worksheets[0]!.getRow(5).getCell(1).value).toBe('TỔNG CỘNG');
    expect(empty.workbook.worksheets[0]!.getRow(5).getCell(9).value).toBe(0);

    const dup = await exportConsolidatedWorkbook({
      dateLabel: '15/12/2026',
      filenameDateIso: '2026-12-15',
      groups: [
        {
          groupId: 'a',
          groupName: 'Same',
          shipments: [sample({ awbNumber: '809-20125001', status: 'OK' })],
        },
        {
          groupId: 'b',
          groupName: 'Same',
          shipments: [sample({ awbNumber: '809-20125002', status: 'OK' })],
        },
      ],
    });
    const names = dup.workbook.worksheets.map((w) => w.name);
    expect(names.filter((n) => n.startsWith('Same')).length).toBe(2);
  });

  it('exportConsolidatedWorkbook includes TONG_HOP + group sheets', async () => {
    const { workbook, filename } = await exportConsolidatedWorkbook({
      dateLabel: '11/12/2026',
      filenameDateIso: '2026-12-11',
      groups: [
        {
          groupId: 'g1',
          groupName: 'Netpost',
          shipments: [sample({ awbNumber: '809-20125081', status: 'OK' })],
        },
        {
          groupId: 'g2',
          groupName: 'Kho Nội Bài',
          shipments: [
            sample({ awbNumber: '809-20125099', status: 'UPDATED', groupId: 'g2' }),
            sample({ awbNumber: '809-20125100', status: 'CANCELLED', groupId: 'g2' }),
          ],
        },
      ],
    });
    expect(filename).toBe('LSS_TONG_HOP_11-12-2026.xlsx');
    expect(workbook.worksheets.map((w) => w.name)).toContain('TONG_HOP');
    expect(workbook.worksheets.length).toBeGreaterThanOrEqual(3);
    const tong = workbook.getWorksheet('TONG_HOP');
    expect(tong?.getRow(5).getCell(1).value).toBe('Netpost');
    expect(tong?.getRow(5).getCell(2).value).toBe(1);
  });

  it('localizes internal checkReasons, deduplicates repeats, and hides raw JSON/NEEDS_CHECK- in Excel', async () => {
    const { workbook } = await exportGroupWorkbook(
      [
        sample({
          awbNumber: 'NEEDS_CHECK-8633979435124',
          status: 'NEEDS_CHECK',
          checkReasons: [
            '{"error":{"code":404,"message":"models/gemini-2.5-flash","status":"NOT_FOUND"}}',
            'IMPLICIT_OVERWRITE_NEW_MESSAGE',
            'IMPLICIT_OVERWRITE_NEW_MESSAGE',
          ],
        }),
      ],
      {
        groupName: 'Test AI',
        dateLabel: '24/12/2026',
        filenameDateIso: '2026-12-24',
      },
    );
    const sheet = workbook.worksheets[0]!;
    expect(sheet.getRow(5).getCell(7).value).toBe('Chưa nhận diện được AWB');
    expect(sheet.getRow(5).getCell(12).value).toBe(
      'AI chưa tự đọc được tin này — bấm Xem tin gốc để đối chiếu; Đã cập nhật theo tin nhắn mới',
    );
  });
});
