import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../config/env.js';
import { createMockGeminiQueue } from '../../test-utils/mock-gemini.js';
import { detectHeaderRowIndex, parseExcelAttachment, scoreHeaderRow } from './excel.js';

beforeAll(() => {
  loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'test' });
});

describe('excel preprocessor CR-02 header + multi-sheet', () => {
  it('Test 3.1 — detects header on row 4 (skip company title rows)', async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('A');
    sheet.addRow(['CÔNG TY LSS LOGISTICS']);
    sheet.addRow(['Báo cáo hàng không']);
    sheet.addRow(['']);
    sheet.addRow(['Ngày bay', 'Bill', 'AWB', 'Kiện', 'Kg']);
    sheet.addRow(['11/12/2026', 'Netpost', '809-20121111', '2', '20']);
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());

    const rowsPreview = [
      ['CÔNG TY LSS LOGISTICS'],
      ['Báo cáo hàng không'],
      [''],
      ['Ngày bay', 'Bill', 'AWB', 'Kiện', 'Kg'],
      ['11/12/2026', 'Netpost', '809-20121111', '2', '20'],
    ];
    expect(detectHeaderRowIndex(rowsPreview)).toBe(3);
    expect(scoreHeaderRow(rowsPreview[3]!)).toBeGreaterThan(scoreHeaderRow(rowsPreview[0]!));

    const result = await parseExcelAttachment({
      buffer,
      groupId: 'g1',
      sourceMessageId: 'e1',
      messageTimestamp: '2026-12-11T08:00:00+07:00',
      gemini: createMockGeminiQueue({
        mapExcelColumns: async () => ({
          billName: 'Bill',
          route: null,
          flightNumber: null,
          flightTime: null,
          flightDate: 'Ngày bay',
          awbNumber: 'AWB',
          cargoType: null,
          pieces: 'Kiện',
          weightKg: 'Kg',
          securityFeeVnd: null,
          notes: null,
        }),
      }),
    });
    expect(result.headerRowIndexes[0]).toBe(3);
    expect(result.shipments).toHaveLength(1);
    expect(result.shipments[0]!.awbNumber).toBe('809-20121111');
  });

  it('Test 3.2 — processes two independent sheets', async () => {
    const wb = new ExcelJS.Workbook();
    for (const name of ['Sheet1', 'Sheet2']) {
      const sheet = wb.addWorksheet(name);
      sheet.addRow(['AWB', 'Kiện', 'Kg', 'Ngày bay']);
      sheet.addRow([name === 'Sheet1' ? '809-20122121' : '809-20123232', '1', '10', '11/12/2026']);
    }
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const result = await parseExcelAttachment({
      buffer,
      groupId: 'g1',
      sourceMessageId: 'e2',
      messageTimestamp: '2026-12-11T08:00:00+07:00',
      gemini: createMockGeminiQueue({
        mapExcelColumns: async () => ({
          billName: null,
          route: null,
          flightNumber: null,
          flightTime: null,
          flightDate: 'Ngày bay',
          awbNumber: 'AWB',
          cargoType: null,
          pieces: 'Kiện',
          weightKg: 'Kg',
          securityFeeVnd: null,
          notes: null,
        }),
      }),
    });
    expect(result.sheetsProcessed).toBe(2);
    expect(result.shipments).toHaveLength(2);
  });
});
