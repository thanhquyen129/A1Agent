import { type GeminiClient } from '../ai/gemini-client.js';
import { createGeminiQueue, type GeminiQueue } from '../ai/gemini-queue.js';
import {
  GeminiTransientError,
  type GeminiColumnMap,
  type GeminiParseResponse,
  type GeminiSuggestedTemplate,
} from '../ai/gemini-types.js';
import { type IGenAiSdkAdapter } from '../ai/genai-sdk-adapter.js';

export function createMockGeminiClient(
  handlers: {
    parseFreeText?: (prompt: string) => Promise<GeminiParseResponse>;
    mapExcelColumns?: (payload: string) => Promise<GeminiColumnMap>;
    parseVision?: (params: {
      prompt: string;
      mimeType: string;
      data: Buffer;
    }) => Promise<GeminiParseResponse>;
    suggestTemplateFromSample?: (
      sampleMessage: string,
    ) => Promise<Partial<GeminiSuggestedTemplate>>;
  } = {},
): GeminiClient {
  return {
    parseFreeText:
      handlers.parseFreeText ??
      (async () => ({
        shipments: [],
      })),
    mapExcelColumns:
      handlers.mapExcelColumns ??
      (async () => ({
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
      })),
    parseVision:
      handlers.parseVision ??
      (async () => ({
        shipments: [],
      })),
    suggestTemplateFromSample:
      handlers.suggestTemplateFromSample ??
      (async () => ({
        name: 'Suggested',
        fieldAliases: {
          flightDate: ['Ngày'],
          billName: ['Bill'],
          route: ['Chặng'],
          flightNumber: ['Chuyến bay'],
          flightTime: ['Giờ bay'],
          awbNumber: ['AWB'],
          cargoType: ['Loại hàng'],
          piecesAndWeight: [],
          piecesOnly: ['Số kiện'],
          weightOnly: ['Trọng lượng'],
          securityFeeKeywords: [],
          note: [],
        },
        defaults: {},
      })),
  };
}

export function createMockGeminiQueue(
  handlers: Parameters<typeof createMockGeminiClient>[0] = {},
): GeminiQueue {
  return createGeminiQueue(createMockGeminiClient(handlers));
}

export function createAlways429Client(): GeminiClient {
  return {
    async parseFreeText() {
      throw new GeminiTransientError('Gemini HTTP 429', 429);
    },
    async mapExcelColumns() {
      throw new GeminiTransientError('Gemini HTTP 429', 429);
    },
    async parseVision() {
      throw new GeminiTransientError('Gemini HTTP 429', 429);
    },
    async suggestTemplateFromSample() {
      throw new GeminiTransientError('Gemini HTTP 429', 429);
    },
  };
}

export function createMockSdkAdapter(overrides: Partial<IGenAiSdkAdapter> = {}): IGenAiSdkAdapter {
  return {
    generateContent:
      overrides.generateContent ??
      (async () => ({
        text: JSON.stringify({ shipments: [] }),
        usageMetadata: { totalTokenCount: 10 },
      })),
    uploadFile:
      overrides.uploadFile ??
      (async () => ({
        name: 'files/mock-1',
        uri: 'files/mock-1',
        state: 'PROCESSING',
      })),
    getFile:
      overrides.getFile ??
      (async (name) => ({
        name,
        uri: name,
        state: 'ACTIVE',
      })),
    deleteFile: overrides.deleteFile ?? (async () => undefined),
  };
}
