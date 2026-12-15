import { GoogleGenAI } from '@google/genai';
import { getEnv } from '../config/env.js';
import { createLogger } from '../ops/logger.js';
import {
  GeminiColumnMapSchema,
  GeminiParseResponseSchema,
  GeminiQuotaExceededError,
  GeminiTransientError,
  type GeminiColumnMap,
  type GeminiParseResponse,
} from './gemini-types.js';

const log = createLogger('gemini-client');

export interface GeminiClient {
  parseFreeText(prompt: string): Promise<GeminiParseResponse>;
  mapExcelColumns(headerAndSamples: string): Promise<GeminiColumnMap>;
  parseVision(params: {
    prompt: string;
    mimeType: string;
    base64Data: string;
  }): Promise<GeminiParseResponse>;
}

function extractText(response: unknown): string {
  if (typeof response === 'string') {
    return response;
  }
  if (response && typeof response === 'object') {
    const maybe = response as { text?: unknown; candidates?: unknown };
    if (typeof maybe.text === 'string') {
      return maybe.text;
    }
  }
  return JSON.stringify(response);
}

function parseJsonPayload(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced?.[1]?.trim() ?? text.trim();
  return JSON.parse(raw) as unknown;
}

function mapHttpError(err: unknown): never {
  const status =
    err && typeof err === 'object' && 'status' in err
      ? Number((err as { status: unknown }).status)
      : err && typeof err === 'object' && 'statusCode' in err
        ? Number((err as { statusCode: unknown }).statusCode)
        : undefined;
  if (status === 429 || status === 503) {
    throw new GeminiTransientError(`Gemini HTTP ${status}`, status);
  }
  throw err instanceof Error ? err : new Error(String(err));
}

export function createGeminiClient(apiKey = getEnv().GEMINI_API_KEY): GeminiClient {
  const env = getEnv();
  const ai = new GoogleGenAI({ apiKey });

  return {
    async parseFreeText(prompt: string): Promise<GeminiParseResponse> {
      try {
        const response = await ai.models.generateContent({
          model: env.GEMINI_MODEL_FAST,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        });
        const text = extractText(response);
        return GeminiParseResponseSchema.parse(parseJsonPayload(text));
      } catch (err) {
        log.error({ err }, 'gemini_fast_parse_failed');
        mapHttpError(err);
      }
    },

    async mapExcelColumns(headerAndSamples: string): Promise<GeminiColumnMap> {
      try {
        const response = await ai.models.generateContent({
          model: env.GEMINI_MODEL_FAST,
          contents: `Map Excel columns to cargo fields as JSON. Input:\n${headerAndSamples}`,
          config: {
            responseMimeType: 'application/json',
          },
        });
        const text = extractText(response);
        return GeminiColumnMapSchema.parse(parseJsonPayload(text));
      } catch (err) {
        log.error({ err }, 'gemini_excel_map_failed');
        mapHttpError(err);
      }
    },

    async parseVision(params): Promise<GeminiParseResponse> {
      try {
        const response = await ai.models.generateContent({
          model: env.GEMINI_MODEL_VISION,
          contents: [
            {
              role: 'user',
              parts: [
                { text: params.prompt },
                {
                  inlineData: {
                    mimeType: params.mimeType,
                    data: params.base64Data,
                  },
                },
              ],
            },
          ],
          config: {
            responseMimeType: 'application/json',
          },
        });
        const text = extractText(response);
        return GeminiParseResponseSchema.parse(parseJsonPayload(text));
      } catch (err) {
        log.error({ err }, 'gemini_vision_parse_failed');
        mapHttpError(err);
      }
    },
  };
}

export function isQuotaExhaustedError(err: unknown): err is GeminiQuotaExceededError {
  return err instanceof GeminiQuotaExceededError;
}
