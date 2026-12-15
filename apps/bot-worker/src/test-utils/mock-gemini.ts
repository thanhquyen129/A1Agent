import { type GeminiClient } from '../ai/gemini-client.js';
import { createGeminiQueue, type GeminiQueue } from '../ai/gemini-queue.js';
import {
  GeminiTransientError,
  type GeminiColumnMap,
  type GeminiParseResponse,
} from '../ai/gemini-types.js';

export function createMockGeminiClient(handlers: {
  parseFreeText?: (prompt: string) => Promise<GeminiParseResponse>;
  mapExcelColumns?: (payload: string) => Promise<GeminiColumnMap>;
  parseVision?: (params: {
    prompt: string;
    mimeType: string;
    base64Data: string;
  }) => Promise<GeminiParseResponse>;
}): GeminiClient {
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
  };
}
