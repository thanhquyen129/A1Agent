import { beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../config/env.js';
import {
  SAMPLE_01,
  SAMPLE_02,
  SAMPLE_03,
  SAMPLE_04,
  SAMPLE_05,
  SAMPLE_12,
} from '../test-utils/fixtures.js';
import { parseWithRegex } from './regex-parser.js';

beforeAll(() => {
  loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', GEMINI_API_KEY: 'test' });
});

describe('regex parser — Samples 01-05, 12', () => {
  it('Sample 01 — canonical with 200k security fee', () => {
    const result = parseWithRegex({
      groupId: 'g1',
      sourceMessageId: 'msg_01',
      rawText: SAMPLE_01,
    });
    expect(result).not.toBeNull();
    const s = result!.shipments[0]!;
    expect(s.flightDate).toBe('2026-12-11');
    expect(s.billName).toBe('Netpost');
    expect(s.route).toBe('HAN-DAD');
    expect(s.flightNumber).toBe('9G905');
    expect(s.flightTime).toBe('05:45');
    expect(s.awbNumber).toBe('809-20125081');
    expect(s.cargoType).toBe('HTT');
    expect(s.pieces).toBe(9);
    expect(s.weightKg).toBe(106);
    expect(s.securityFeeVnd).toBe(200_000);
    expect(s.parserSource).toBe('regex');
    expect(s.status).toBe('OK');
  });

  it('Sample 02 — no security fee + decimal weight', () => {
    const result = parseWithRegex({
      groupId: 'g1',
      sourceMessageId: 'msg_02',
      rawText: SAMPLE_02,
    });
    const s = result!.shipments[0]!;
    expect(s.awbNumber).toBe('738-44551122');
    expect(s.pieces).toBe(15);
    expect(s.weightKg).toBe(230.5);
    expect(s.securityFeeVnd).toBe(0);
    expect(s.parserSource).toBe('regex');
  });

  it('Sample 03 — VUL + route normalize + comma weight', () => {
    const result = parseWithRegex({
      groupId: 'g1',
      sourceMessageId: 'msg_03',
      rawText: SAMPLE_03,
    });
    const s = result!.shipments[0]!;
    expect(s.route).toBe('HAN-SGN');
    expect(s.awbNumber).toBe('978-88210094');
    expect(s.cargoType).toBe('VUL');
    expect(s.pieces).toBe(4);
    expect(s.weightKg).toBe(48.5);
    expect(s.securityFeeVnd).toBe(350_000);
  });

  it('Sample 04 — overnight date trap', () => {
    const result = parseWithRegex({
      groupId: 'g1',
      sourceMessageId: 'msg_04',
      rawText: SAMPLE_04,
      messageTimestamp: '2026-12-11T23:35:00+07:00',
    });
    expect(result!.shipments[0]!.flightDate).toBe('2026-12-12');
  });

  it('Sample 05 — multi AWB message', () => {
    const result = parseWithRegex({
      groupId: 'g1',
      sourceMessageId: 'msg_05',
      rawText: SAMPLE_05,
    });
    expect(result!.shipments).toHaveLength(3);
    expect(result!.shipments.map((s) => s.securityFeeVnd)).toEqual([0, 200_000, 500_000]);
  });

  it('Sample 12 — missing weight -> NEEDS_CHECK', () => {
    const result = parseWithRegex({
      groupId: 'g1',
      sourceMessageId: 'msg_12',
      rawText: SAMPLE_12,
    });
    const s = result!.shipments[0]!;
    expect(s.weightKg).toBe(0);
    expect(s.status).toBe('NEEDS_CHECK');
    expect(s.checkReasons.some((r) => /trọng lượng/i.test(r))).toBe(true);
  });
});
