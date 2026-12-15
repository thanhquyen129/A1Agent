import { beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../config/env.js';
import { createMockGeminiQueue } from '../../test-utils/mock-gemini.js';
import { parseExcelAttachment, scoreHeaderRow } from './excel.js';

beforeAll(() => {
  loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'test' });
});

describe('excel preprocessor CSV + scoring branches', () => {
  it('parses CSV buffer path and empty workbook returns zeros', async () => {
    const csv = Buffer.from(
      ['AWB,Kiện,Kg,Ngày bay', '809-20125555,3,33,11/12/2026', '809-20126666,1,10,11/12/2026'].join(
        '\n',
      ),
      'utf8',
    );
    const result = await parseExcelAttachment({
      buffer: csv,
      groupId: 'g1',
      sourceMessageId: 'csv1',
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
      attachmentUrl: 'https://drive.example/c.csv',
    });
    expect(result.shipments).toHaveLength(2);
    expect(result.shipments[0]?.attachmentUrl).toBe('https://drive.example/c.csv');
    expect(scoreHeaderRow(['', '', ''])).toBe(0);
  });

  it('returns empty shipments for header-only CSV without AWB rows', async () => {
    const result = await parseExcelAttachment({
      buffer: Buffer.from('ColA,ColB\n', 'utf8'),
      groupId: 'g1',
      sourceMessageId: 'csv0',
      gemini: createMockGeminiQueue({
        mapExcelColumns: async () => ({
          billName: null,
          route: null,
          flightNumber: null,
          flightTime: null,
          flightDate: null,
          awbNumber: 'AWB',
          cargoType: null,
          pieces: null,
          weightKg: null,
          securityFeeVnd: null,
          notes: null,
        }),
      }),
    });
    expect(result.sheetsProcessed).toBe(1);
    expect(result.shipments).toHaveLength(0);
  });
});
