import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../config/env.js';
import { createMockGeminiQueue } from '../../test-utils/mock-gemini.js';
import { cellToString, parseExcelAttachment, scoreHeaderRow } from './excel.js';

beforeAll(() => {
  loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'test' });
});

describe('excel cellToString + hidden sheet + notes branches', () => {
  it('covers cellToString variants', () => {
    expect(cellToString(null)).toBe('');
    expect(cellToString(undefined)).toBe('');
    expect(cellToString(true)).toBe('true');
    expect(cellToString(12)).toBe('12');
    expect(cellToString('x')).toBe('x');
    expect(cellToString(new Date('2026-12-11T00:00:00.000Z'))).toContain('2026-12-11');
    expect(cellToString({ text: 'rich' })).toBe('rich');
    expect(cellToString({ result: 42 })).toBe('42');
    expect(cellToString({ result: { text: 'nested' } })).toBe('nested');
    expect(cellToString({ weird: 1 })).toBe('[object Object]');

    expect(scoreHeaderRow(['AWB', 'Số kiện', 'Kg', 'Khách hàng', 'Chuyến bay'])).toBeGreaterThan(
      10,
    );
  });

  it('skips hidden sheets, maps notes, and numeric pieces/weight cells', async () => {
    const wb = new ExcelJS.Workbook();
    const hidden = wb.addWorksheet('Hidden');
    hidden.state = 'hidden';
    hidden.addRow(['AWB', 'Kiện', 'Kg']);
    hidden.addRow(['809-20129999', '9', '99']);

    const visible = wb.addWorksheet('Visible');
    visible.addRow(['AWB', 'Kiện', 'Kg', 'Ngày bay', 'Ghi chú', 'Phí']);
    visible.addRow(['809-20128888', 4, 40.5, '11/12/2026', 'ghi chú tay', '200k']);
    visible.addRow(['', 1, 1, '11/12/2026', '', '']);
    visible.addRow(['bad-awb', 1, 1, '11/12/2026', '', '']);

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const result = await parseExcelAttachment({
      buffer,
      groupId: 'g1',
      sourceMessageId: 'exb',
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
          securityFeeVnd: 'Phí',
          notes: 'Ghi chú',
        }),
      }),
      attachmentUrl: 'https://drive.example/x.xlsx',
    });
    expect(result.sheetsProcessed).toBe(1);
    expect(result.shipments).toHaveLength(1);
    expect(result.shipments[0]?.pieces).toBe(4);
    expect(result.shipments[0]?.weightKg).toBe(40.5);
    expect(result.shipments[0]?.notes).toBe('ghi chú tay');
    expect(result.shipments[0]?.securityFeeVnd).toBe(200_000);
  });
});
