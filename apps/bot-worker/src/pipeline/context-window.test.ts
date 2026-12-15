import { describe, expect, it } from 'vitest';
import { SlidingContextWindow } from './context-window.js';

describe('SlidingContextWindow', () => {
  it('keeps max 5 messages within 3 minutes', () => {
    let now = 1_000_000;
    const w = new SlidingContextWindow({ maxMessages: 5, windowMs: 180_000, now: () => now });
    for (let i = 0; i < 7; i += 1) {
      w.push({
        sourceMessageId: `m${i}`,
        groupId: 'g',
        senderId: 's',
        text: `t${i}`,
        timestampMs: now,
        attachmentUrls: [],
        attachmentBuffers: [],
      });
      now += 1000;
    }
    expect(w.getRecent('g', 's')).toHaveLength(5);
    now += 200_000;
    expect(w.getRecent('g', 's')).toHaveLength(0);
  });

  it('builds adjacent context from image + caption', () => {
    const w = new SlidingContextWindow();
    w.push({
      sourceMessageId: 'i1',
      groupId: 'g',
      senderId: 's',
      text: '',
      timestampMs: Date.now(),
      attachmentUrls: ['u1'],
      attachmentBuffers: [{ buffer: Buffer.from('x'), mimeType: 'image/jpeg' }],
    });
    w.push({
      sourceMessageId: 't1',
      groupId: 'g',
      senderId: 's',
      text: '15 kiện 180kg',
      timestampMs: Date.now(),
      attachmentUrls: [],
      attachmentBuffers: [],
    });
    const ctx = w.buildAdjacentContext('g', 's');
    expect(ctx.textParts).toContain('15 kiện 180kg');
    expect(ctx.attachments).toHaveLength(1);
  });
});
