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
});
