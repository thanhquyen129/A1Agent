import { describe, expect, it } from 'vitest';
import { mapZcaMessage } from './map-message.js';

describe('mapZcaMessage', () => {
  it('maps group text message with quote', () => {
    const mapped = mapZcaMessage({
      threadId: 'g1',
      isSelf: false,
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
  });

  it('returns null for invalid payload', () => {
    expect(mapZcaMessage(null)).toBeNull();
    expect(mapZcaMessage({})).toBeNull();
  });
});
