import { describe, expect, it } from 'vitest';
import { buildNeedsCheckParams, needsCheckFallback } from './needs-check.js';

describe('needs-check fallback', () => {
  it('uses 1970-01-01 without timestamp and keeps attachmentUrl', () => {
    const result = needsCheckFallback(
      buildNeedsCheckParams({
        groupId: 'g1',
        sourceMessageId: 'n1',
        rawText: 'x',
        reason: 'PARSE_FAIL',
        attachmentUrl: 'https://drive.example/a',
      }),
    );
    expect(result.shipments[0]?.flightDate).toBe('1970-01-01');
    expect(result.shipments[0]?.attachmentUrl).toBe('https://drive.example/a');
  });

  it('derives flightDate from messageTimestamp when provided', () => {
    const result = needsCheckFallback(
      buildNeedsCheckParams({
        groupId: 'g1',
        sourceMessageId: 'n2',
        rawText: 'y',
        reason: 'X',
        messageTimestamp: '2026-12-11T23:30:00+07:00',
      }),
    );
    expect(result.shipments[0]?.flightDate).toBe('2026-12-11');
  });
});
