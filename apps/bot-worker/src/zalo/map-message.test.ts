import { describe, expect, it } from 'vitest';
import { mapZcaMessage } from './map-message.js';

describe('mapZcaMessage', () => {
  it('maps group text message with quote', () => {
    const mapped = mapZcaMessage({
      threadId: 'g1',
      isSelf: false,
      groupName: 'LSS',
      data: {
        msgId: 'm1',
        content: 'hello',
        uidFrom: 'u1',
        dName: 'Ann',
        ts: 1_700_000_000_000,
        quote: { msgId: 'q1' },
      },
    });
    expect(mapped?.sourceMessageId).toBe('m1');
    expect(mapped?.quoteMessageId).toBe('q1');
    expect(mapped?.text).toBe('hello');
    expect(mapped?.groupName).toBe('LSS');
  });

  it('maps attachment object content', () => {
    const mapped = mapZcaMessage({
      threadId: 'g1',
      data: {
        msgId: 'm2',
        content: { href: 'https://cdn/x.jpg', type: 'image/jpeg', title: 'x.jpg' },
        uidFrom: 'u1',
        ts: '1700000000000',
      },
    });
    expect(mapped?.attachments[0]?.mediaUrl).toBe('https://cdn/x.jpg');
    expect(mapped?.attachments[0]?.fileName).toBe('x.jpg');
  });

  it('returns null for invalid payload', () => {
    expect(mapZcaMessage(null)).toBeNull();
    expect(mapZcaMessage({})).toBeNull();
    expect(mapZcaMessage({ threadId: 'g', data: {} })).toBeNull();
  });

  it('maps quote.messageId and non-finite timestamp fallback', () => {
    const mapped = mapZcaMessage({
      threadId: 'g1',
      data: {
        messageId: 'm3',
        content: 'x',
        senderId: 'u2',
        timestamp: 'not-a-number',
        quote: { messageId: 'q2' },
      },
    });
    expect(mapped?.sourceMessageId).toBe('m3');
    expect(mapped?.quoteMessageId).toBe('q2');
    expect(mapped?.timestamp).toBeInstanceOf(Date);
  });

  it('maps chat.photo caption and infers MIME types for Zalo photos and files', () => {
    const photo = mapZcaMessage({
      threadId: 'g1',
      data: {
        msgId: 'm-photo',
        msgType: 'chat.photo',
        content: {
          href: 'https://f-zpg-r.zdn.vn/photo123',
          title: 'Báo hàng ảnh bill',
          type: '',
        },
        uidFrom: 'u1',
        ts: '1700000000000',
      },
    });
    expect(photo?.text).toBe('Báo hàng ảnh bill');
    expect(photo?.attachments[0]?.mimeType).toBe('image/jpeg');

    const pdf = mapZcaMessage({
      threadId: 'g1',
      data: {
        msgId: 'm-pdf',
        msgType: 'share.file',
        content: {
          href: 'https://cdn/doc.pdf?v=1',
          title: 'doc.pdf',
          description: 'Gửi file pdf',
        },
        uidFrom: 'u1',
        ts: '1700000000000',
      },
    });
    expect(pdf?.text).toBe('Gửi file pdf');
    expect(pdf?.attachments[0]?.mimeType).toBe('application/pdf');

    for (const [href, expected] of [
      ['https://cdn/a.png', 'image/png'],
      ['https://cdn/a.webp', 'image/webp'],
      ['https://cdn/a.jpg', 'image/jpeg'],
      ['https://cdn/a.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      [
        'https://cdn/a.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
      ['https://cdn/a.csv', 'text/csv'],
      ['https://cdn/a.unknown', 'application/octet-stream'],
    ] as const) {
      const m = mapZcaMessage({
        threadId: 'g1',
        data: { msgId: 'm-ext', content: { href }, uidFrom: 'u1', ts: 1 },
      });
      expect(m?.attachments[0]?.mimeType).toBe(expected);
    }

    const customType = mapZcaMessage({
      threadId: 'g1',
      data: {
        msgId: 'm-custom',
        content: { href: 'https://cdn/bin', type: 'custom-type' },
        uidFrom: 'u1',
        ts: 1,
      },
    });
    expect(customType?.attachments[0]?.mimeType).toBe('custom-type');

    const captionlessPhoto = mapZcaMessage({
      threadId: 'g-test-ai',
      data: {
        msgId: '8634704460571',
        msgType: 'chat.photo',
        content: {
          href: 'https://f-zpg-r.zdn.vn/main.jpg',
          thumb: 'https://f-zpg-r.zdn.vn/thumb.jpg',
          title: '',
          description: '',
          params: JSON.stringify({ hd: 'https://f-zpg-r.zdn.vn/hd.jpg' }),
          type: '',
        },
        uidFrom: 'u1',
        dName: 'Ops',
        ts: '1798110490000',
      },
    });
    expect(captionlessPhoto?.text).toBe('');
    expect(captionlessPhoto?.attachments[0]?.mimeType).toBe('image/jpeg');
    expect(captionlessPhoto?.attachments[0]?.mediaUrl).toBe('https://f-zpg-r.zdn.vn/main.jpg');
    expect(captionlessPhoto?.attachments[0]?.fallbackUrls).toEqual([
      'https://f-zpg-r.zdn.vn/hd.jpg',
      'https://f-zpg-r.zdn.vn/thumb.jpg',
    ]);

    const badParams = mapZcaMessage({
      threadId: 'g1',
      data: {
        msgId: 'm-bad-params',
        msgType: 'chat.photo',
        content: { href: 'https://cdn/pic.jpg', params: '{bad-json' },
        uidFrom: 'u1',
        ts: 1,
      },
    });
    expect(badParams?.attachments[0]?.mediaUrl).toBe('https://cdn/pic.jpg');

    const stringifiedPhoto = mapZcaMessage({
      threadId: 'g1',
      data: {
        msgId: 'm-json-photo',
        msgType: 'chat.photo',
        content: JSON.stringify({
          href: 'https://f-zpg-r.zdn.vn/str.jpg',
          title: '',
          type: '',
        }),
        uidFrom: 'u1',
        quote: { globalMsgId: 99887766 },
        ts: 1,
      },
    });
    expect(stringifiedPhoto?.text).toBe('');
    expect(stringifiedPhoto?.quoteMessageId).toBe('99887766');
    expect(stringifiedPhoto?.attachments[0]?.mediaUrl).toBe('https://f-zpg-r.zdn.vn/str.jpg');
    expect(stringifiedPhoto?.attachments[0]?.mimeType).toBe('image/jpeg');

    const invalidStringPhoto = mapZcaMessage({
      threadId: 'g1',
      data: {
        msgId: 'm-bad-str',
        msgType: 'chat.photo',
        content: '{not-valid-json',
        uidFrom: 'u1',
        ts: 1,
      },
    });
    expect(invalidStringPhoto?.attachments).toHaveLength(0);
  });
});
