import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../config/env.js';
import { createMockGeminiQueue } from '../../test-utils/mock-gemini.js';
import { optimizeImageForVision, parseImageAttachment } from './image.js';

beforeAll(() => {
  loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'test' });
});

describe('image preprocessor — Sample 23', () => {
  it('optimizes image and merges adjacent security-fee context', async () => {
    const buffer = await sharp({
      create: {
        width: 2000,
        height: 2000,
        channels: 3,
        background: { r: 240, g: 240, b: 240 },
      },
    })
      .png()
      .toBuffer();

    const optimized = await optimizeImageForVision(buffer);
    expect(optimized.buffer.byteLength).toBeLessThan(buffer.byteLength);
    expect(optimized.mimeType).toBe('image/jpeg');

    const meta = await sharp(optimized.buffer).metadata();
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBeLessThanOrEqual(1600);

    const gemini = createMockGeminiQueue({
      parseVision: async ({ prompt }) => {
        expect(prompt).toMatch(/200k an ninh/);
        return {
          shipments: [
            {
              billName: 'Netpost',
              route: 'HAN-DAD',
              flightNumber: '9G905',
              flightTime: '05:45',
              flightDate: '2026-12-11',
              awbNumber: '809-20128888',
              cargoType: 'VUL',
              pieces: 2,
              weightKg: 20,
              securityFeeVnd: 200_000,
            },
          ],
        };
      },
    });

    const result = await parseImageAttachment({
      buffer,
      groupId: 'g1',
      sourceMessageId: 'msg_23',
      adjacentContext: 'lô trên có 200k an ninh hàng pin nhé',
      gemini,
      attachmentUrl: 'https://drive.example/file23',
    });

    expect(result.shipments[0]!.securityFeeVnd).toBe(200_000);
    expect(result.shipments[0]!.attachmentUrl).toBe('https://drive.example/file23');
    expect(result.parserSource).toBe('gemini_vision');
  });
});
