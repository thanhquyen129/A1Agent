import { beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../config/env.js';
import { createMockGeminiQueue } from '../../test-utils/mock-gemini.js';
import { parsePdfAttachment } from './pdf.js';

beforeAll(() => {
  loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    GEMINI_API_KEY: 'test',
    MAX_ATTACHMENT_MB: '20',
  });
});

describe('pdf preprocessor — Sample 24', () => {
  it('validates size and returns shipments with attachmentUrl', async () => {
    const buffer = Buffer.from('%PDF-1.4\nfake multi-page cargo awb\n/Type /Page\n');
    const gemini = createMockGeminiQueue({
      parseVision: async () => ({
        shipments: [
          {
            billName: 'Netpost',
            route: 'HAN-DAD',
            flightNumber: '9G905',
            flightTime: '05:45',
            flightDate: '2026-12-11',
            awbNumber: '809-20129999',
            cargoType: 'HTT',
            pieces: 1,
            weightKg: 12,
            securityFeeVnd: 0,
          },
        ],
      }),
    });

    const result = await parsePdfAttachment({
      buffer,
      groupId: 'g1',
      sourceMessageId: 'msg_24',
      gemini,
      attachmentUrl: 'https://drive.example/vault/file24.pdf',
    });

    expect(result.shipments).toHaveLength(1);
    expect(result.shipments[0]!.attachmentUrl).toBe('https://drive.example/vault/file24.pdf');
    expect(buffer.byteLength).toBeLessThan(20 * 1024 * 1024);
  });
});
