import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadEnv } from '../../config/env.js';
import { SAMPLE_05 } from '../../test-utils/fixtures.js';
import { createMockGeminiQueue } from '../../test-utils/mock-gemini.js';
import { parseWordAttachment } from './word.js';

vi.mock('mammoth', () => ({
  default: {
    convertToHtml: async () => ({ value: `<p>${SAMPLE_05.replace(/\n/g, '<br/>')}</p>` }),
  },
}));

beforeAll(() => {
  loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'test' });
});

describe('word preprocessor — Sample 22', () => {
  it('extracts text via mammoth then regex-parses 3 AWBs', async () => {
    const result = await parseWordAttachment({
      buffer: Buffer.from('fake-docx'),
      groupId: 'g1',
      sourceMessageId: 'msg_22',
      gemini: createMockGeminiQueue(),
      attachmentUrl: 'https://drive.example/file22',
    });
    expect(result.shipments).toHaveLength(3);
    expect(result.parserSource).toBe('word');
    expect(result.shipments[0]!.attachmentUrl).toBe('https://drive.example/file22');
  });
});
