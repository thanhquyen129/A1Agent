import { beforeEach, describe, expect, it } from 'vitest';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import {
  DailyBudgetCircuitBreaker,
  resetDailyBudgetCircuitBreakerForTests,
} from './circuit-breaker.js';
import { createGeminiClient } from './gemini-client.js';
import { GeminiTimeoutError, GeminiTransientError, INLINE_DATA_MAX_BYTES } from './gemini-types.js';
import { createMockSdkAdapter } from '../test-utils/mock-gemini.js';

beforeEach(() => {
  resetEnvCacheForTests();
  loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    GEMINI_API_KEY: 'k',
    GEMINI_MODEL_FAST: 'fast',
    GEMINI_MODEL_VISION: 'vision',
    GEMINI_MODEL_FALLBACK: 'fallback',
    GEMINI_REQUEST_TIMEOUT_MS: '50',
    GEMINI_DOCUMENT_TIMEOUT_MS: '200',
    GEMINI_MAX_DAILY_CALLS: '100',
    GEMINI_MAX_DAILY_TOKENS: '100000',
  });
  resetDailyBudgetCircuitBreakerForTests(new DailyBudgetCircuitBreaker(100, 100000));
});

describe('gemini-client dual-mode & resilience (CR-02)', () => {
  it('Test 2.1 — uses inlineData when <= 4MB', async () => {
    let sawInline = false;
    const sdk = createMockSdkAdapter({
      generateContent: async (params) => {
        const dump = JSON.stringify(params.contents);
        sawInline = dump.includes('inlineData');
        return {
          text: JSON.stringify({
            shipments: [
              {
                awbNumber: '809-20120001',
                billName: 'X',
                route: 'HAN-DAD',
                flightNumber: '9G905',
                flightTime: '05:45',
                flightDate: '2026-12-11',
                cargoType: 'HTT',
                pieces: 1,
                weightKg: 1,
                securityFeeVnd: 0,
              },
            ],
          }),
          usageMetadata: { totalTokenCount: 5 },
        };
      },
    });
    const client = createGeminiClient({ sdk });
    await client.parseVision({
      prompt: 'p',
      mimeType: 'application/pdf',
      data: Buffer.alloc(100, 1),
    });
    expect(sawInline).toBe(true);
  });

  it('Test 2.2 — uses Files API when > 4MB', async () => {
    let uploaded = false;
    let usedFileUri = false;
    const sdk = createMockSdkAdapter({
      uploadFile: async () => {
        uploaded = true;
        return { name: 'files/big', uri: 'files/big', state: 'PROCESSING' };
      },
      getFile: async () => ({ name: 'files/big', uri: 'files/big', state: 'ACTIVE' }),
      generateContent: async (params) => {
        usedFileUri = JSON.stringify(params.contents).includes('fileData');
        return {
          text: JSON.stringify({
            shipments: [
              {
                awbNumber: '809-20120002',
                billName: 'X',
                route: 'HAN-DAD',
                flightNumber: '9G905',
                flightTime: '05:45',
                flightDate: '2026-12-11',
                cargoType: 'HTT',
                pieces: 1,
                weightKg: 1,
                securityFeeVnd: 0,
              },
            ],
          }),
          usageMetadata: { totalTokenCount: 5 },
        };
      },
    });
    const client = createGeminiClient({ sdk });
    const data = Buffer.alloc(INLINE_DATA_MAX_BYTES + 10, 2);
    await client.parseVision({ prompt: 'p', mimeType: 'application/pdf', data });
    expect(uploaded).toBe(true);
    expect(usedFileUri).toBe(true);
  });

  it('Test 2.3 — files.delete always runs in finally even on generate failure', async () => {
    let deleted = false;
    const sdk = createMockSdkAdapter({
      uploadFile: async () => ({ name: 'files/x', uri: 'files/x', state: 'ACTIVE' }),
      getFile: async () => ({ name: 'files/x', uri: 'files/x', state: 'ACTIVE' }),
      generateContent: async () => {
        throw new Error('boom');
      },
      deleteFile: async () => {
        deleted = true;
      },
    });
    const client = createGeminiClient({ sdk });
    await expect(
      client.parseVision({
        prompt: 'p',
        mimeType: 'application/pdf',
        data: Buffer.alloc(INLINE_DATA_MAX_BYTES + 1, 3),
      }),
    ).rejects.toThrow();
    expect(deleted).toBe(true);
  });

  it('Test 2.4 — AbortController timeout rejects slow generateContent', async () => {
    const sdk = createMockSdkAdapter({
      generateContent: async () => {
        await new Promise((r) => setTimeout(r, 200));
        return { text: '{"shipments":[]}', usageMetadata: { totalTokenCount: 1 } };
      },
    });
    const client = createGeminiClient({ sdk });
    await expect(client.parseFreeText('hi')).rejects.toBeInstanceOf(GeminiTimeoutError);
  });

  it('Test 2.5 — falls back to GEMINI_MODEL_FALLBACK on 503', async () => {
    const models: string[] = [];
    const sdk = createMockSdkAdapter({
      generateContent: async (params) => {
        models.push(params.model);
        if (params.model === 'fast') {
          throw new GeminiTransientError('Gemini HTTP 503', 503);
        }
        return {
          text: JSON.stringify({
            shipments: [
              {
                awbNumber: '809-20120003',
                billName: 'X',
                route: 'HAN-DAD',
                flightNumber: '9G905',
                flightTime: '05:45',
                flightDate: '2026-12-11',
                cargoType: 'HTT',
                pieces: 1,
                weightKg: 1,
                securityFeeVnd: 0,
              },
            ],
          }),
          usageMetadata: { totalTokenCount: 2 },
        };
      },
    });
    const client = createGeminiClient({ sdk });
    const result = await client.parseFreeText('msg');
    expect(result.shipments).toHaveLength(1);
    expect(models).toEqual(['fast', 'fallback']);
  });

  it('rejects attachments > 20MB', async () => {
    const client = createGeminiClient({ sdk: createMockSdkAdapter() });
    await expect(
      client.parseVision({
        prompt: 'p',
        mimeType: 'application/pdf',
        data: Buffer.alloc(21 * 1024 * 1024, 1),
      }),
    ).rejects.toThrow(/absolute max/);
  });

  it('suggestTemplateFromSample parses fenced JSON', async () => {
    const sdk = createMockSdkAdapter({
      generateContent: async () => ({
        text: '```json\n{"name":"Suggested","fieldAliases":{"flightDate":["Ngày"],"billName":["Bill"],"route":["Chặng"],"flightNumber":["Chuyến bay"],"flightTime":["Giờ bay"],"awbNumber":["AWB"],"cargoType":["Loại"],"piecesAndWeight":[],"piecesOnly":["Số kiện"],"weightOnly":["Kg"],"securityFeeKeywords":[],"note":[]},"defaults":{}}\n```',
        usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
      }),
    });
    const client = createGeminiClient({ sdk });
    const suggested = await client.suggestTemplateFromSample('Bill: X\nAWB: 809-20120000');
    expect(suggested.name).toBe('Suggested');
  });

  it('mapExcelColumns parses column mapping JSON', async () => {
    const sdk = createMockSdkAdapter({
      generateContent: async () => ({
        text: JSON.stringify({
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
        usageMetadata: { totalTokenCount: 3 },
      }),
    });
    const cols = await createGeminiClient({ sdk }).mapExcelColumns('{"header":["AWB"]}');
    expect(cols.awbNumber).toBe('AWB');
  });

  it('maps HTTP status object errors and file FAILED / delete failure paths', async () => {
    const sdkFail = createMockSdkAdapter({
      generateContent: async () => {
        throw Object.assign(new Error('rate'), { status: 429 });
      },
    });
    await expect(createGeminiClient({ sdk: sdkFail }).parseFreeText('x')).rejects.toBeInstanceOf(
      GeminiTransientError,
    );

    let deleted = false;
    const sdkFileFail = createMockSdkAdapter({
      uploadFile: async () => ({ name: 'files/f', uri: 'files/f', state: 'PROCESSING' }),
      getFile: async () => ({ name: 'files/f', uri: 'files/f', state: 'FAILED' }),
      deleteFile: async () => {
        deleted = true;
        throw new Error('delete boom');
      },
    });
    await expect(
      createGeminiClient({ sdk: sdkFileFail }).parseVision({
        prompt: 'p',
        mimeType: 'application/pdf',
        data: Buffer.alloc(INLINE_DATA_MAX_BYTES + 2, 4),
      }),
    ).rejects.toThrow(/processing failed/);
    expect(deleted).toBe(true);
  });

  it('tolerantly coerces null fields, DD/MM/YYYY flightDate, and unknown cargoType from Gemini JSON', async () => {
    const sdk = createMockSdkAdapter({
      generateContent: async () => ({
        text: JSON.stringify({
          shipments: [
            {
              awbNumber: '809-20129999',
              billName: null,
              route: null,
              flightNumber: null,
              flightTime: null,
              flightDate: '24/12/2026',
              cargoType: 'Hàng thường',
              pieces: '12',
              weightKg: '45,5',
              securityFeeVnd: null,
              notes: null,
            },
            {
              awbNumber: '809-20128888',
              flightDate: 'invalid',
              cargoType: null,
              pieces: 'bad',
              weightKg: 'bad',
              securityFeeVnd: 200000,
              notes: 'Ghi chú',
            },
          ],
        }),
        usageMetadata: { totalTokenCount: 10 },
      }),
    });
    const out = await createGeminiClient({ sdk }).parseFreeText('test');
    expect(out.shipments[0]).toMatchObject({
      awbNumber: '809-20129999',
      billName: '',
      flightDate: '2026-12-24',
      cargoType: 'UNKNOWN',
      pieces: 12,
      weightKg: 45.5,
      securityFeeVnd: 0,
    });
    expect(out.shipments[1]).toMatchObject({
      awbNumber: '809-20128888',
      flightDate: null,
      cargoType: 'UNKNOWN',
      pieces: 0,
      weightKg: 0,
      securityFeeVnd: 200000,
      notes: 'Ghi chú',
    });
  });
});
