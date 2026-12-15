import { getEnv } from '../config/env.js';
import { createLogger } from '../ops/logger.js';
import { DailyBudgetExceededError, getDailyBudgetCircuitBreaker } from './circuit-breaker.js';
import { createLiveGenAiSdkAdapter, type IGenAiSdkAdapter } from './genai-sdk-adapter.js';
import {
  ABSOLUTE_MAX_BYTES,
  GeminiColumnMapSchema,
  GeminiParseResponseSchema,
  GeminiQuotaExceededError,
  GeminiSuggestedTemplateSchema,
  GeminiTimeoutError,
  GeminiTransientError,
  INLINE_DATA_MAX_BYTES,
  type GeminiColumnMap,
  type GeminiParseResponse,
  type GeminiSuggestedTemplate,
} from './gemini-types.js';

const log = createLogger('gemini-client');

export interface GeminiClient {
  parseFreeText(prompt: string): Promise<GeminiParseResponse>;
  mapExcelColumns(headerAndSamples: string): Promise<GeminiColumnMap>;
  parseVision(params: {
    prompt: string;
    mimeType: string;
    data: Buffer;
  }): Promise<GeminiParseResponse>;
  suggestTemplateFromSample(sampleMessage: string): Promise<Partial<GeminiSuggestedTemplate>>;
}

function parseJsonPayload(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced?.[1]?.trim() ?? text.trim();
  return JSON.parse(raw) as unknown;
}

function mapHttpError(err: unknown): never {
  if (err instanceof DailyBudgetExceededError) {
    throw err;
  }
  if (err instanceof GeminiTimeoutError) {
    throw err;
  }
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

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new GeminiTimeoutError(`${label} exceeded ${ms}ms`));
    };
    if (controller.signal.aborted) {
      onAbort();
      return;
    }
    controller.signal.addEventListener('abort', onAbort, { once: true });
    promise
      .then((v) => {
        clearTimeout(timer);
        resolve(v);
      })
      .catch((err: unknown) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function waitUntilActive(
  sdk: IGenAiSdkAdapter,
  name: string,
  timeoutMs: number,
): Promise<{ name: string; uri: string }> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const file = await sdk.getFile(name);
    if (file.state === 'ACTIVE' || file.state === 'active') {
      return { name: file.name, uri: file.uri };
    }
    if (file.state === 'FAILED' || file.state === 'failed') {
      throw new Error(`Gemini file processing failed: ${name}`);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new GeminiTimeoutError(`File ${name} not ACTIVE within ${timeoutMs}ms`);
}

export function createGeminiClient(options?: {
  apiKey?: string;
  sdk?: IGenAiSdkAdapter;
  budget?: ReturnType<typeof getDailyBudgetCircuitBreaker>;
}): GeminiClient {
  const env = getEnv();
  const sdk = options?.sdk ?? createLiveGenAiSdkAdapter(options?.apiKey ?? env.GEMINI_API_KEY);
  const budget = options?.budget ?? getDailyBudgetCircuitBreaker();

  async function generateWithFallback(params: {
    promptContents: unknown;
    timeoutMs: number;
    preferVisionModel?: boolean;
  }) {
    budget.assertCanCall();
    const primary = params.preferVisionModel ? env.GEMINI_MODEL_VISION : env.GEMINI_MODEL_FAST;
    const models = [primary, env.GEMINI_MODEL_FALLBACK].filter((m, i, arr) => arr.indexOf(m) === i);

    let lastError: unknown;
    for (const model of models) {
      try {
        const result = await withTimeout(
          sdk.generateContent({
            model,
            contents: params.promptContents,
            config: { responseMimeType: 'application/json' },
          }),
          params.timeoutMs,
          `generateContent(${model})`,
        );
        budget.recordSuccess(result.usageMetadata);
        return result;
      } catch (err) {
        lastError = err;
        if (err instanceof GeminiTransientError && err.statusCode === 503) {
          log.warn({ err, model }, 'gemini_model_503_try_fallback');
          continue;
        }
        if (
          err instanceof Error &&
          /unavailable|not found|503/i.test(err.message) &&
          model !== env.GEMINI_MODEL_FALLBACK
        ) {
          log.warn({ err, model }, 'gemini_model_unavailable_try_fallback');
          continue;
        }
        mapHttpError(err);
      }
    }
    mapHttpError(lastError);
  }

  return {
    async parseFreeText(prompt: string): Promise<GeminiParseResponse> {
      try {
        const response = await generateWithFallback({
          promptContents: prompt,
          timeoutMs: env.GEMINI_REQUEST_TIMEOUT_MS,
        });
        return GeminiParseResponseSchema.parse(parseJsonPayload(response.text));
      } catch (err) {
        log.error({ err }, 'gemini_fast_parse_failed');
        mapHttpError(err);
      }
    },

    async mapExcelColumns(headerAndSamples: string): Promise<GeminiColumnMap> {
      try {
        const response = await generateWithFallback({
          promptContents: `Map Excel columns to cargo fields as JSON. Input:\n${headerAndSamples}`,
          timeoutMs: env.GEMINI_REQUEST_TIMEOUT_MS,
        });
        return GeminiColumnMapSchema.parse(parseJsonPayload(response.text));
      } catch (err) {
        log.error({ err }, 'gemini_excel_map_failed');
        mapHttpError(err);
      }
    },

    async parseVision(params): Promise<GeminiParseResponse> {
      if (params.data.byteLength > ABSOLUTE_MAX_BYTES) {
        throw new Error(
          `Attachment exceeds absolute max ${ABSOLUTE_MAX_BYTES} bytes (${params.data.byteLength})`,
        );
      }

      let uploadedName: string | undefined;
      try {
        budget.assertCanCall();
        let contents: unknown;

        if (params.data.byteLength <= INLINE_DATA_MAX_BYTES) {
          contents = [
            {
              role: 'user',
              parts: [
                { text: params.prompt },
                {
                  inlineData: {
                    mimeType: params.mimeType,
                    data: params.data.toString('base64'),
                  },
                },
              ],
            },
          ];
        } else {
          const uploaded = await sdk.uploadFile({
            data: params.data,
            mimeType: params.mimeType,
          });
          uploadedName = uploaded.name;
          const active = await waitUntilActive(sdk, uploaded.name, 30_000);
          contents = [
            {
              role: 'user',
              parts: [
                { text: params.prompt },
                { fileData: { fileUri: active.uri, mimeType: params.mimeType } },
              ],
            },
          ];
        }

        const response = await generateWithFallback({
          promptContents: contents,
          timeoutMs: env.GEMINI_DOCUMENT_TIMEOUT_MS,
          preferVisionModel: true,
        });
        return GeminiParseResponseSchema.parse(parseJsonPayload(response.text));
      } catch (err) {
        log.error({ err }, 'gemini_vision_parse_failed');
        mapHttpError(err);
      } finally {
        if (uploadedName) {
          try {
            await sdk.deleteFile(uploadedName);
          } catch (deleteErr) {
            log.error({ err: deleteErr, uploadedName }, 'gemini_file_delete_failed');
          }
        }
      }
    },

    async suggestTemplateFromSample(
      sampleMessage: string,
    ): Promise<Partial<GeminiSuggestedTemplate>> {
      try {
        const prompt = [
          'Analyze this Vietnamese air-cargo Zalo message and suggest MessageTemplate fieldAliases/defaults/aiHint as JSON.',
          sampleMessage,
        ].join('\n');
        const response = await generateWithFallback({
          promptContents: prompt,
          timeoutMs: env.GEMINI_REQUEST_TIMEOUT_MS,
        });
        return GeminiSuggestedTemplateSchema.parse(parseJsonPayload(response.text));
      } catch (err) {
        log.error({ err }, 'gemini_suggest_template_failed');
        mapHttpError(err);
      }
    },
  };
}

export function isQuotaExhaustedError(err: unknown): err is GeminiQuotaExceededError {
  return err instanceof GeminiQuotaExceededError;
}
