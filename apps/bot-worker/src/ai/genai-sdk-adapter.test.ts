import { describe, expect, it, vi } from 'vitest';

vi.mock('@google/genai', () => {
  class GoogleGenAI {
    models = {
      generateContent: vi.fn(async () => ({ text: '{"ok":true}' })),
    };
    files = {
      upload: vi.fn(async () => ({ name: 'files/1', uri: 'files/1', state: 'ACTIVE' })),
      get: vi.fn(async ({ name }: { name: string }) => ({ name, uri: name, state: 'ACTIVE' })),
      delete: vi.fn(async () => undefined),
    };
    constructor(_opts: { apiKey: string }) {}
  }
  return { GoogleGenAI };
});

import {
  createGenAiSdkAdapterFromClient,
  createLiveGenAiSdkAdapter,
  extractText,
  extractUsage,
  type GenAiSdkClientLike,
} from './genai-sdk-adapter.js';

function makeClient(overrides: {
  generateContent?: GenAiSdkClientLike['models']['generateContent'];
  upload?: GenAiSdkClientLike['files']['upload'];
  get?: GenAiSdkClientLike['files']['get'];
  delete?: GenAiSdkClientLike['files']['delete'];
}): GenAiSdkClientLike {
  return {
    models: {
      generateContent:
        overrides.generateContent ??
        (async () => ({
          text: '{"ok":true}',
          usageMetadata: {
            promptTokenCount: 1,
            candidatesTokenCount: 2,
            totalTokenCount: 3,
          },
        })),
    },
    files: {
      upload:
        overrides.upload ??
        (async () => ({
          name: 'files/1',
          uri: 'files/1',
          state: 'ACTIVE',
        })),
      get: overrides.get ?? (async ({ name }) => ({ name, uri: name, state: 'ACTIVE' })),
      delete: overrides.delete ?? (async () => undefined),
    },
  };
}

describe('genai-sdk-adapter (DI surface)', () => {
  it('extractText handles string / object.text / fallback stringify', () => {
    expect(extractText('raw')).toBe('raw');
    expect(extractText({ text: 'hi' })).toBe('hi');
    expect(extractText({ other: 1 })).toBe('{"other":1}');
    expect(extractText(null)).toBe('null');
  });

  it('extractUsage covers missing / partial / full metadata', () => {
    expect(extractUsage(undefined)).toBeUndefined();
    expect(extractUsage('x')).toBeUndefined();
    expect(extractUsage({})).toBeUndefined();
    expect(extractUsage({ usageMetadata: { promptTokenCount: 9 } })).toEqual({
      promptTokenCount: 9,
    });
    expect(
      extractUsage({
        usageMetadata: {
          promptTokenCount: 1,
          candidatesTokenCount: 2,
          totalTokenCount: 3,
          ignore: 'x',
        },
      }),
    ).toEqual({
      promptTokenCount: 1,
      candidatesTokenCount: 2,
      totalTokenCount: 3,
    });
  });

  it('generateContent with and without config + usage', async () => {
    const calls: unknown[] = [];
    const adapter = createGenAiSdkAdapterFromClient(
      makeClient({
        generateContent: async (args) => {
          calls.push(args);
          return { text: '{"shipments":[]}', usageMetadata: { totalTokenCount: 4 } };
        },
      }),
    );
    const withCfg = await adapter.generateContent({
      model: 'm',
      contents: 'c',
      config: { responseMimeType: 'application/json' },
    });
    expect(withCfg.usageMetadata?.totalTokenCount).toBe(4);
    const bare = await adapter.generateContent({ model: 'm2', contents: 'c2' });
    expect(bare.text).toContain('shipments');
    expect(calls).toHaveLength(2);
  });

  it('generateContent omits usage when absent', async () => {
    const adapter = createGenAiSdkAdapterFromClient(
      makeClient({
        generateContent: async () => ({ text: 'plain' }),
      }),
    );
    const result = await adapter.generateContent({ model: 'm', contents: 'c' });
    expect(result.usageMetadata).toBeUndefined();
  });

  it('uploadFile / getFile / deleteFile cover defaults and provided fields', async () => {
    const deleted: string[] = [];
    const adapter = createGenAiSdkAdapterFromClient(
      makeClient({
        upload: async () => ({}),
        get: async () => ({}),
        delete: async ({ name }) => {
          deleted.push(name);
        },
      }),
    );
    const uploaded = await adapter.uploadFile({
      data: Buffer.from('x'),
      mimeType: 'application/pdf',
    });
    expect(uploaded.name).toBe('');
    expect(uploaded.state).toBe('PROCESSING');
    const got = await adapter.getFile('files/z');
    expect(got.name).toBe('files/z');
    expect(got.state).toBe('UNKNOWN');
    await adapter.deleteFile('files/z');
    expect(deleted).toEqual(['files/z']);
  });

  it('uploadFile uses displayName override', async () => {
    const spy = vi.fn(async () => ({ name: 'files/n', uri: 'u', state: 'ACTIVE' }));
    const adapter = createGenAiSdkAdapterFromClient(makeClient({ upload: spy }));
    await adapter.uploadFile({
      data: Buffer.from('y'),
      mimeType: 'image/jpeg',
      displayName: 'custom',
    });
    expect(spy.mock.calls[0]?.[0]?.config.displayName).toBe('custom');
  });

  it('createLiveGenAiSdkAdapter wraps GoogleGenAI (mocked)', async () => {
    const live = createLiveGenAiSdkAdapter('test-key');
    const result = await live.generateContent({ model: 'm', contents: 'c' });
    expect(result.text).toContain('ok');
  });
});
