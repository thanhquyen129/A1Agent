import { beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../config/env.js';
import { createMockGeminiQueue } from '../../test-utils/mock-gemini.js';
import { parseExcelAttachment } from './excel.js';

beforeAll(() => {
  loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'test' });
});

describe('excel empty / csv path', () => {
  it('returns empty for blank csv', async () => {
    const result = await parseExcelAttachment({
      buffer: Buffer.from('\n\n'),
      groupId: 'g1',
      sourceMessageId: 'empty',
      gemini: createMockGeminiQueue(),
    });
    expect(result.shipments).toEqual([]);
    expect(result.totalDataRows).toBe(0);
  });

  it('returns empty metrics for workbook with only blank worksheet', async () => {
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet('Blank');
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const result = await parseExcelAttachment({
      buffer,
      groupId: 'g1',
      sourceMessageId: 'blank-wb',
      gemini: createMockGeminiQueue(),
    });
    expect(result.sheetsProcessed).toBe(0);
    expect(result.headerRowIndexes).toEqual([]);
  });

  it('parses csv rows without xlsx zip header', async () => {
    const csv = [
      'AWB,Kiện,Kg,Ngày bay,Bill',
      '809-20124444,3,33,11/12/2026,Netpost',
      '809-20125555,4,44,11/12/2026,GHN',
    ].join('\n');
    const result = await parseExcelAttachment({
      buffer: Buffer.from(csv, 'utf8'),
      groupId: 'g1',
      sourceMessageId: 'csv1',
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
    expect(result.totalDataRows).toBe(2);
    expect(result.shipments).toHaveLength(2);
  });
});
