import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadEnv } from '../../config/env.js';
import { createMockGeminiQueue } from '../../test-utils/mock-gemini.js';

vi.mock('mammoth', () => ({
  default: {
    convertToHtml: async () => ({
      value: `<p>Bill: Z<br/>Chặng: HAN-DAD<br/>Chuyến bay: 9G9<br/>Giờ bay: 03:00<br/>Số vận đơn: 809-2012 5555<br/>Loại hàng: HTT<br/>Số kiện bay: 2 kiện= 22kg</p>`,
    }),
  },
}));

beforeAll(() => {
  loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'test' });
});

describe('word preprocessor regex fallback path', () => {
  it('uses regex when template misses required date label but AWB present', async () => {
    const { parseWordAttachment } = await import('./word.js');
    const result = await parseWordAttachment({
      buffer: Buffer.from('docx'),
      groupId: 'g1',
      sourceMessageId: 'w-regex',
      messageTimestamp: '2026-12-11T08:00:00+07:00',
      gemini: createMockGeminiQueue(),
      attachmentUrl: 'https://drive.example/w.docx',
    });
    expect(result.parserSource).toBe('word');
    expect(result.shipments[0]?.awbNumber).toBe('809-20125555');
    expect(result.shipments[0]?.attachmentUrl).toBe('https://drive.example/w.docx');
  });
});
