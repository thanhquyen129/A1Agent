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

  it('reduces jpeg quality when optimized buffer still exceeds 1.5MB', async () => {
    const width = 3200;
    const height = 3200;
    const raw = Buffer.alloc(width * height * 3);
    for (let i = 0; i < raw.length; i += 1) {
      raw[i] = (i * 17 + 31) % 256;
    }
    const noisy = await sharp(raw, { raw: { width, height, channels: 3 } })
      .png()
      .toBuffer();
    const optimized = await optimizeImageForVision(noisy);
    expect(optimized.buffer.byteLength).toBeLessThanOrEqual(Math.floor(1.5 * 1024 * 1024));
  });

  it('rejects oversized image and parses without adjacent context', async () => {
    await expect(
      parseImageAttachment({
        buffer: Buffer.alloc(25 * 1024 * 1024, 1),
        groupId: 'g1',
        sourceMessageId: 'big',
        gemini: createMockGeminiQueue(),
      }),
    ).rejects.toThrow(/MAX_ATTACHMENT_MB/);

    const small = await sharp({
      create: { width: 40, height: 40, channels: 3, background: { r: 10, g: 10, b: 10 } },
    })
      .png()
      .toBuffer();
    const result = await parseImageAttachment({
      buffer: small,
      groupId: 'g1',
      sourceMessageId: 'img2',
      gemini: createMockGeminiQueue({
        parseVision: async () => ({
          shipments: [
            {
              billName: 'X',
              route: 'HAN-DAD',
              flightNumber: '9G1',
              flightTime: '01:00',
              flightDate: '2026-12-11',
              awbNumber: '809-20127777',
              cargoType: 'HTT',
              pieces: 1,
              weightKg: 1,
              securityFeeVnd: 0,
            },
          ],
        }),
      }),
    });
    expect(result.rawText).toBe('[image attachment]');

    const blurry = await parseImageAttachment({
      buffer: small,
      groupId: 'g1',
      sourceMessageId: 'img-blurry',
      adjacentContext: '   ',
      gemini: createMockGeminiQueue({
        parseVision: async () => ({ shipments: [] }),
      }),
    });
    expect(blurry.intent).toBe('NEEDS_CHECK');
    expect(blurry.shipments[0]?.checkReasons).toEqual(['OCR_BLURRY']);
    expect(blurry.shipments[0]?.rawText).toBe('[image attachment]');
  });
});
