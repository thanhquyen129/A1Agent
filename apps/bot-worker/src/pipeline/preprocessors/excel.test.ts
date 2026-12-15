import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../config/env.js';
import { createMockGeminiQueue } from '../../test-utils/mock-gemini.js';
import { parseExcelAttachment } from './excel.js';

beforeAll(() => {
  loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'test' });
});

async function buildWorkbookBuffer(rowCount: number): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet('BaoHang');
  sheet.addRow([
    'Ngày bay',
    'Bill',
    'Chặng',
    'Chuyến bay',
    'Giờ bay',
    'AWB',
    'Loại hàng',
    'Kiện',
    'Kg',
    'Phí an ninh',
    'Ghi chú',
  ]);
  for (let i = 1; i <= rowCount; i += 1) {
    const serial = String(1000 + i).padStart(8, '0');
    sheet.addRow([
      '11/12/2026',
      'Netpost',
      'HAN-DAD',
      '9G905',
      '05:45',
      `809-${serial}`,
      'HTT',
      1 + (i % 5),
      10 + i,
      i % 2 === 0 ? '200k' : '0',
      '',
    ]);
  }
  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

describe('excel preprocessor — Sample 21', () => {
  it('reads all 50 rows while Gemini only sees <=4 sample rows', async () => {
    const buffer = await buildWorkbookBuffer(50);
    let samplePayload = '';
    const gemini = createMockGeminiQueue({
      mapExcelColumns: async (payload) => {
        samplePayload = payload;
        return {
          billName: 'Bill',
          route: 'Chặng',
          flightNumber: 'Chuyến bay',
          flightTime: 'Giờ bay',
          flightDate: 'Ngày bay',
          awbNumber: 'AWB',
          cargoType: 'Loại hàng',
          pieces: 'Kiện',
          weightKg: 'Kg',
          securityFeeVnd: 'Phí an ninh',
          notes: 'Ghi chú',
        };
      },
    });

    const result = await parseExcelAttachment({
      buffer,
      groupId: 'g1',
      sourceMessageId: 'msg_21',
      messageTimestamp: '2026-12-11T08:00:00+07:00',
      gemini,
      attachmentUrl: 'https://drive.example/file21',
    });

    expect(result.totalDataRows).toBe(50);
    expect(result.sampleRowsSentToGemini).toBe(4);
    expect(result.shipments).toHaveLength(50);
    const parsed = JSON.parse(samplePayload) as { sampleRows: unknown[] };
    expect(parsed.sampleRows.length).toBeLessThanOrEqual(4);
    expect(result.shipments[0]!.attachmentUrl).toBe('https://drive.example/file21');
  });
});
