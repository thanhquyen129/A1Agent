import { beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../config/env.js';
import { createMockGeminiQueue } from '../../test-utils/mock-gemini.js';
import { estimatePdfPageCount, isPdfMagic, parsePdfAttachment } from './pdf.js';

beforeAll(() => {
  loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    GEMINI_API_KEY: 'test',
    MAX_ATTACHMENT_MB: '20',
  });
});

describe('pdf preprocessor CR-02 guards', () => {
  it('Test 3.4 — rejects non-PDF magic bytes', async () => {
    expect(isPdfMagic(Buffer.from('NOTPDF'))).toBe(false);
    await expect(
      parsePdfAttachment({
        buffer: Buffer.from('NOTPDF'),
        groupId: 'g1',
        sourceMessageId: 'p1',
        gemini: createMockGeminiQueue(),
      }),
    ).rejects.toThrow(/PDF_INVALID_MAGIC_BYTES/);
  });

  it('Test 3.5 — flags PDF_LARGE_PAGE_COUNT_VERIFY when >20 pages', async () => {
    const pageMarkers = Array.from({ length: 25 }, () => '/Type /Page\n').join('');
    const buffer = Buffer.from(`%PDF-1.4\n${pageMarkers}`);
    expect(estimatePdfPageCount(buffer)).toBeGreaterThan(20);

    const result = await parsePdfAttachment({
      buffer,
      groupId: 'g1',
      sourceMessageId: 'p2',
      gemini: createMockGeminiQueue({
        parseVision: async () => ({
          shipments: [
            {
              billName: 'X',
              route: 'HAN-DAD',
              flightNumber: '9G905',
              flightTime: '05:45',
              flightDate: '2026-12-11',
              awbNumber: '809-20129999',
              cargoType: 'HTT',
              pieces: 1,
              weightKg: 1,
              securityFeeVnd: 0,
            },
          ],
        }),
      }),
    });
    expect(result.warnings).toContain('PDF_LARGE_PAGE_COUNT_VERIFY');
    expect(result.shipments[0]!.checkReasons).toContain('PDF_LARGE_PAGE_COUNT_VERIFY');
  });
});
