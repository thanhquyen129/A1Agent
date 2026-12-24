import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { ShipmentRecord } from '@a1agent/shared';
import { downloadConsolidated, downloadSplitByGroup } from './excelDownload.js';

function row(
  partial: Partial<ShipmentRecord> & Pick<ShipmentRecord, 'awbNumber' | 'status' | 'groupId'>,
): ShipmentRecord {
  return {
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
    rawText: 'sample',
    sourceMessageId: 'm1',
    revisionHistory: [],
    ...partial,
  };
}

describe('excelDownload (lazy exceljs / jszip)', () => {
  it('1 group → single .xlsx; ≥2 groups → .zip via jszip', async () => {
    const one = await downloadSplitByGroup({
      groups: [
        {
          groupId: 'g1',
          groupName: 'Netpost',
          shipments: [row({ groupId: 'g1', awbNumber: '809-20125081', status: 'OK' })],
        },
      ],
      dateLabel: '11/12/2026',
      filenameDateIso: '2026-12-11',
    });
    expect(one).toHaveLength(1);
    expect(one[0]?.filename).toMatch(/\.xlsx$/);
    expect(one[0]?.mimeType).toContain('spreadsheetml');

    const multi = await downloadSplitByGroup({
      groups: [
        {
          groupId: 'g1',
          groupName: 'Netpost',
          shipments: [row({ groupId: 'g1', awbNumber: '809-20125081', status: 'OK' })],
        },
        {
          groupId: 'g2',
          groupName: 'Kho Noi Bai',
          shipments: [row({ groupId: 'g2', awbNumber: '809-20125099', status: 'NEEDS_CHECK' })],
        },
      ],
      dateLabel: '11/12/2026',
      filenameDateIso: '2026-12-11',
    });
    expect(multi).toHaveLength(1);
    expect(multi[0]?.filename).toMatch(/\.zip$/);
    expect(multi[0]?.mimeType).toBe('application/zip');
    expect(multi[0]?.blob.size).toBeGreaterThan(100);
  });

  it('consolidated workbook has TONG_HOP with 6 summary columns + SUMIF detail', async () => {
    const file = await downloadConsolidated({
      dateLabel: '11/12/2026',
      filenameDateIso: '2026-12-11',
      groups: [
        {
          groupId: 'g1',
          groupName: 'Netpost',
          shipments: [
            row({
              groupId: 'g1',
              awbNumber: '809-20125081',
              status: 'OK',
              sourceMessageSentAt: '2026-12-11T10:42:00.000Z',
            }),
            row({
              groupId: 'g1',
              awbNumber: '809-20125082',
              status: 'CANCELLED',
              sourceMessageId: 'm2',
            }),
          ],
        },
      ],
    });
    expect(file).toBeTruthy();
    expect(file!.filename).toMatch(/TONG_HOP/);

    const wb = new ExcelJS.Workbook();
    const bytes = new Uint8Array(await file!.blob.arrayBuffer());
    await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);
    expect(wb.worksheets.map((s) => s.name)).toContain('TONG_HOP');
    const tong = wb.getWorksheet('TONG_HOP')!;
    const headers = [1, 2, 3, 4, 5, 6].map((c) => String(tong.getRow(4).getCell(c).value ?? ''));
    expect(headers).toEqual([
      'Tên nhóm',
      'Tổng số vận đơn hợp lệ',
      'Tổng số kiện',
      'Tổng trọng lượng (kg)',
      'Tổng phí an ninh (VNĐ)',
      'Số dòng cảnh báo',
    ]);

    const detail = wb.getWorksheet('Netpost')!;
    expect(String(detail.getRow(4).getCell(14).value)).toBe('Thời gian báo tin');
    expect(String(detail.getRow(5).getCell(14).value)).toBe('11/12/2026 17:42');
    expect(String(detail.getRow(5).getCell(15).value)).toBe('OK');
    const totalPiecesFormula = (detail.getRow(7).getCell(9).value as { formula?: string }).formula;
    expect(totalPiecesFormula).toMatch(/SUMIF\(O5:O6/i);
  });
});
