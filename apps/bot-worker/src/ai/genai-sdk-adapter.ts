import { GoogleGenAI } from '@google/genai';

export interface GenAiGenerateParams {
  model: string;
  contents: unknown;
  config?: { responseMimeType?: string } | undefined;
}

export interface GenAiGenerateResult {
  text: string;
  usageMetadata?:
    | {
        promptTokenCount?: number | undefined;
        candidatesTokenCount?: number | undefined;
        totalTokenCount?: number | undefined;
      }
    | undefined;
}

export interface GenAiUploadedFile {
  name: string;
  uri: string;
  state: string;
}

/**
 * Injectable abstraction over `@google/genai` for unit-testable DI.
 */
export interface IGenAiSdkAdapter {
  generateContent(params: GenAiGenerateParams): Promise<GenAiGenerateResult>;
  uploadFile(params: {
    data: Buffer;
    mimeType: string;
    displayName?: string;
  }): Promise<GenAiUploadedFile>;
  getFile(name: string): Promise<GenAiUploadedFile>;
  deleteFile(name: string): Promise<void>;
}

/** Duck-typed subset of GoogleGenAI used by the adapter (testable without live SDK). */
export interface GenAiSdkClientLike {
  models: {
    generateContent: (args: {
      model: string;
      contents: unknown;
      config?: { responseMimeType?: string };
    }) => Promise<unknown>;
  };
  files: {
    upload: (args: {
      file: Blob;
      config: { mimeType: string; displayName: string };
    }) => Promise<{ name?: string; uri?: string; state?: string }>;
    get: (args: { name: string }) => Promise<{ name?: string; uri?: string; state?: string }>;
    delete: (args: { name: string }) => Promise<unknown>;
  };
}

export function extractText(response: unknown): string {
  if (typeof response === 'string') {
    return response;
  }
  if (response && typeof response === 'object') {
    const maybe = response as { text?: unknown };
    if (typeof maybe.text === 'string') {
      return maybe.text;
    }
  }
  return JSON.stringify(response);
}

export function extractUsage(response: unknown): GenAiGenerateResult['usageMetadata'] {
  if (!response || typeof response !== 'object') {
    return undefined;
  }
  const usage = (response as { usageMetadata?: Record<string, unknown> }).usageMetadata;
  if (!usage) {
    return undefined;
  }
  const meta: NonNullable<GenAiGenerateResult['usageMetadata']> = {};
  if (typeof usage['promptTokenCount'] === 'number') {
    meta.promptTokenCount = usage['promptTokenCount'];
  }
  if (typeof usage['candidatesTokenCount'] === 'number') {
    meta.candidatesTokenCount = usage['candidatesTokenCount'];
  }
  if (typeof usage['totalTokenCount'] === 'number') {
    meta.totalTokenCount = usage['totalTokenCount'];
  }
  return meta;
}

/** Build adapter from any client implementing the GenAI surface (unit-test friendly). */
export function createGenAiSdkAdapterFromClient(ai: GenAiSdkClientLike): IGenAiSdkAdapter {
  return {
    async generateContent(params) {
      const response = params.config
        ? await ai.models.generateContent({
            model: params.model,
            contents: params.contents,
            config: params.config,
          })
        : await ai.models.generateContent({
            model: params.model,
            contents: params.contents,
          });
      const result: GenAiGenerateResult = {
        text: extractText(response),
      };
      const usage = extractUsage(response);
      if (usage) {
        result.usageMetadata = usage;
      }
      return result;
    },
    async uploadFile(params) {
      const uploaded = await ai.files.upload({
        file: new Blob([new Uint8Array(params.data)], { type: params.mimeType }),
        config: {
          mimeType: params.mimeType,
          displayName: params.displayName ?? 'a1agent-upload',
        },
      });
      const name = uploaded.name ?? '';
      const uri = uploaded.uri ?? name;
      const state = String(uploaded.state ?? 'PROCESSING');
      return { name, uri, state };
    },
    async getFile(name) {
      const file = await ai.files.get({ name });
      return {
        name: file.name ?? name,
        uri: file.uri ?? name,
        state: String(file.state ?? 'UNKNOWN'),
      };
    },
    async deleteFile(name) {
      await ai.files.delete({ name });
    },
  };
}

/** Live adapter wrapping GoogleGenAI SDK. */
export function createLiveGenAiSdkAdapter(apiKey: string): IGenAiSdkAdapter {
  const ai = new GoogleGenAI({ apiKey });
  return createGenAiSdkAdapterFromClient(ai as unknown as GenAiSdkClientLike);
}
