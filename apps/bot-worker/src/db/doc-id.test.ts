import { describe, expect, it } from 'vitest';
import { buildShipmentDocId } from './doc-id.js';

describe('buildShipmentDocId (Audit Gate)', () => {
  it('uses business key for normal AWB', () => {
    expect(
      buildShipmentDocId({
        groupId: 'g1',
        awbNumber: '809-20125081',
        flightDate: '2026-12-11',
        sourceMessageId: 'msg_a',
      }),
    ).toBe('g1_809-20125081_2026-12-11');
  });

  it('uses groupId_sourceMessageId for NEEDS_CHECK fallbacks', () => {
    expect(
      buildShipmentDocId({
        groupId: 'g1',
        awbNumber: 'NEEDS_CHECK-msg_25',
        flightDate: '2026-12-11',
        sourceMessageId: 'msg_25',
      }),
    ).toBe('g1_msg_25');
  });

  it('does not collide two NEEDS_CHECK messages same day', () => {
    const a = buildShipmentDocId({
      groupId: 'g1',
      awbNumber: 'NEEDS_CHECK-m1',
      flightDate: '2026-12-11',
      sourceMessageId: 'm1',
    });
    const b = buildShipmentDocId({
      groupId: 'g1',
      awbNumber: 'NEEDS_CHECK-m2',
      flightDate: '2026-12-11',
      sourceMessageId: 'm2',
    });
    expect(a).not.toBe(b);
  });
});
