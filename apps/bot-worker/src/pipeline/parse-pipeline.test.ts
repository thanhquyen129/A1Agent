import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { type ShipmentRecord } from '@a1agent/shared';
import { createGeminiQueue } from '../ai/gemini-queue.js';
import { GeminiTimeoutError } from '../ai/gemini-types.js';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import { setAlertSinkForTests } from '../ops/telegram-alert.js';
import { SAMPLE_01, SAMPLE_11, SAMPLE_15, SAMPLE_16 } from '../test-utils/fixtures.js';
// SAMPLE_15 = reply edit text used when AWB missing in store

import { createMemoryStore } from '../test-utils/memory-store.js';
import { createAlways429Client, createMockGeminiQueue } from '../test-utils/mock-gemini.js';
import { runParsePipeline } from './parse-pipeline.js';
import { parseWithRegex } from '../parsers/regex-parser.js';

beforeAll(() => {
  resetEnvCacheForTests();
  loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    GEMINI_API_KEY: 'test',
    GEMINI_MAX_RETRIES: '2',
    GEMINI_RPM_LIMIT: '4',
  });
});

describe('parse pipeline — Samples 11, 13-16, 25', () => {
  let alerts: string[];

  beforeEach(() => {
    alerts = [];
    setAlertSinkForTests(async (m) => {
      alerts.push(m);
    });
  });

  it('Sample 11 — free-form falls through to Gemini Fast', async () => {
    const gemini = createMockGeminiQueue({
      parseFreeText: async () => ({
        shipments: [
          {
            billName: 'Netpost',
            route: 'HAN-DAD',
            flightNumber: '9G905',
            flightTime: '05:45',
            flightDate: '2026-12-11',
            awbNumber: '809-2012 6677',
            cargoType: 'VUL',
            pieces: 6,
            weightKg: 74,
            securityFeeVnd: 250_000,
          },
        ],
      }),
    });

    const result = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'msg_11',
        rawText: SAMPLE_11,
        messageTimestamp: '2026-12-11T10:00:00+07:00',
      },
      { gemini },
    );

    expect(result.parserSource).toBe('gemini_fast');
    const s = result.shipments[0]!;
    expect(s.awbNumber).toBe('809-20126677');
    expect(s.route).toBe('HAN-DAD');
    expect(s.cargoType).toBe('VUL');
    expect(s.pieces).toBe(6);
    expect(s.weightKg).toBe(74);
    expect(s.securityFeeVnd).toBe(250_000);
  });

  it('Sample 13 — reply edit updates existing with revisionHistory', async () => {
    const original = parseWithRegex({
      groupId: 'g1',
      sourceMessageId: 'msg_100',
      rawText: SAMPLE_01,
    })!.shipments[0]!;
    const store = createMemoryStore([original]);
    const gemini = createMockGeminiQueue();

    const result = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'msg_101',
        quoteMessageId: 'msg_100',
        rawText: 'Sửa lại giúp em bill 5081 thành 10 kiện = 118kg nhé, vẫn 200k an ninh',
      },
      { gemini, ...store.deps },
    );

    expect(result.intent).toBe('UPDATE_SHIPMENT');
    const s = result.shipments[0]!;
    expect(s.pieces).toBe(10);
    expect(s.weightKg).toBe(118);
    expect(s.status).toBe('UPDATED');
    expect(s.revisionHistory).toHaveLength(1);
  });

  it('Sample 14 — resent same AWB updates instead of duplicate', async () => {
    const original = parseWithRegex({
      groupId: 'g1',
      sourceMessageId: 'msg_100',
      rawText: SAMPLE_01,
    })!.shipments[0]!;
    const store = createMemoryStore([original]);
    const gemini = createMockGeminiQueue();

    const resent = `Báo hàng ngày 11/12/2026
Bill : Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-2012 5081
Loại hàng: HTT
Số kiện bay: 09 kiện= 106kg
(300k an ninh)`;

    const result = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'msg_140',
        rawText: resent,
      },
      { gemini, ...store.deps },
    );

    expect(result.intent).toBe('UPDATE_SHIPMENT');
    expect(result.shipments).toHaveLength(1);
    expect(result.shipments[0]!.securityFeeVnd).toBe(300_000);
    expect(result.shipments[0]!.status).toBe('UPDATED');
  });

  it('Sample 15 — cancel soft-deletes', async () => {
    const original = parseWithRegex({
      groupId: 'g1',
      sourceMessageId: 'msg_100',
      rawText: SAMPLE_01,
    })!.shipments[0]!;
    const store = createMemoryStore([original]);
    const gemini = createMockGeminiQueue();

    const result = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'msg_15',
        rawText: SAMPLE_15,
      },
      { gemini, ...store.deps },
    );

    expect(result.intent).toBe('CANCEL_SHIPMENT');
    expect(result.shipments[0]!.status).toBe('CANCELLED');
    expect(result.shipments[0]!.awbNumber).toBe('809-20125081');
  });

  it('Sample 16 — ambiguous edit -> NEEDS_CHECK', async () => {
    const result = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'msg_16',
        rawText: SAMPLE_16,
      },
      { gemini: createMockGeminiQueue() },
    );
    expect(result.intent).toBe('NEEDS_CHECK');
    expect(result.shipments[0]!.status).toBe('NEEDS_CHECK');
    expect(result.shipments[0]!.rawText).toBe(SAMPLE_16);
  });

  it('Sample 25 — Gemini 429 storm -> NEEDS_CHECK + telegram alert', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const queue = createGeminiQueue(createAlways429Client());
    const result = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'msg_25',
        rawText: SAMPLE_11,
      },
      { gemini: queue },
    );
    expect(result.intent).toBe('NEEDS_CHECK');
    expect(result.shipments[0]!.checkReasons).toContain('AI_QUOTA_EXCEEDED_MANUAL_REVIEW');
    expect(alerts.some((a) => /QUOTA|429|AI_QUOTA/i.test(a))).toBe(true);
    vi.restoreAllMocks();
  });

  it('Samples 17-20 via pipeline return NOISE', async () => {
    for (const text of [
      'Ok anh',
      'Đã nhận thông tin, cảm ơn em nhé',
      '👍',
      'Chị ơi lát em gửi bill nhé',
    ]) {
      const result = await runParsePipeline(
        { groupId: 'g1', sourceMessageId: 'n', rawText: text },
        { gemini: createMockGeminiQueue() },
      );
      expect(result.intent).toBe('NOISE');
      expect(result.shipments).toHaveLength(0);
    }
  });

  it('keeps ShipmentRecord shape after update', async () => {
    const original = parseWithRegex({
      groupId: 'g1',
      sourceMessageId: 'msg_100',
      rawText: SAMPLE_01,
    })!.shipments[0]! as ShipmentRecord;
    expect(original.revisionHistory).toEqual([]);
  });

  it('UPDATE_SHIPMENT without matching AWB -> NEEDS_CHECK', async () => {
    const result = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'upd-miss',
        rawText: 'Sửa bill 809-2012 9999 thành 10 kiện = 118kg, 250k an ninh',
        quotedMessageId: 'missing',
      },
      { gemini: createMockGeminiQueue(), findByAwb: () => undefined },
    );
    expect(result.intent).toBe('NEEDS_CHECK');
    expect(result.shipments[0]?.checkReasons).toContain('UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND');
  });

  it('template path + mergeIfNeeded upsert + generic error fallback', async () => {
    const templated = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'tpl1',
        rawText: SAMPLE_01,
        messageTimestamp: '2026-12-11T10:00:00+07:00',
      },
      { gemini: createMockGeminiQueue() },
    );
    expect(templated.parserSource).toBe('template');
    expect(templated.shipments[0]?.matchedTemplateId).toBeTruthy();

    const store = createMemoryStore([templated.shipments[0]!]);
    const merged = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'tpl2',
        rawText: SAMPLE_01,
        messageTimestamp: '2026-12-11T10:00:00+07:00',
      },
      { gemini: createMockGeminiQueue(), findByAwb: store.findByAwb },
    );
    expect(merged.intent === 'CREATE_SHIPMENT' || merged.intent === 'UPDATE_SHIPMENT').toBe(true);

    const boom = await runParsePipeline(
      {
        groupId: 'g1',
        sourceMessageId: 'boom',
        rawText: SAMPLE_11,
      },
      {
        gemini: {
          ...createMockGeminiQueue(),
          parseFreeText: async () => {
            throw new Error('unexpected_pipeline_boom');
          },
        },
      },
    );
    expect(boom.intent).toBe('NEEDS_CHECK');
    expect(boom.shipments[0]?.checkReasons).toEqual(['PARSE_PIPELINE_FAILURE']);
  });

  it('sanitizes raw Gemini API errors (404/401/timeout/parse) without leaking JSON and alerts Telegram on 404/401', async () => {
    const raw404 =
      '{"error":{"code":404,"message":"This model models/gemini-2.5-flash is no longer available to new users.","status":"NOT_FOUND"}}';
    const r404 = await runParsePipeline(
      { groupId: 'g1', sourceMessageId: 'err404', rawText: SAMPLE_11 },
      {
        gemini: {
          ...createMockGeminiQueue(),
          parseFreeText: async () => {
            throw Object.assign(new Error(raw404), { status: 404 });
          },
        },
      },
    );
    expect(r404.shipments[0]?.checkReasons).toEqual(['AI_MODEL_NOT_FOUND']);
    expect(alerts.some((a) => a.includes('AI_MODEL_NOT_FOUND'))).toBe(true);

    const r401 = await runParsePipeline(
      { groupId: 'g1', sourceMessageId: 'err401', rawText: SAMPLE_11 },
      {
        gemini: {
          ...createMockGeminiQueue(),
          parseFreeText: async () => {
            throw Object.assign(new Error('API_KEY_INVALID'), { statusCode: 401 });
          },
        },
      },
    );
    expect(r401.shipments[0]?.checkReasons).toEqual(['AI_AUTH_ERROR']);
    expect(alerts.some((a) => a.includes('AI_AUTH_ERROR'))).toBe(true);

    const rTimeout = await runParsePipeline(
      { groupId: 'g1', sourceMessageId: 'errTimeout', rawText: SAMPLE_11 },
      {
        gemini: {
          ...createMockGeminiQueue(),
          parseFreeText: async () => {
            throw new GeminiTimeoutError('timed out');
          },
        },
      },
    );
    expect(rTimeout.shipments[0]?.checkReasons).toEqual(['AI_TIMEOUT']);

    const rParse = await runParsePipeline(
      { groupId: 'g1', sourceMessageId: 'errParse', rawText: SAMPLE_11 },
      {
        gemini: {
          ...createMockGeminiQueue(),
          parseFreeText: async () => {
            throw new SyntaxError('Unexpected token < in JSON');
          },
        },
      },
    );
    expect(rParse.shipments[0]?.checkReasons).toEqual(['AI_PARSE_ERROR']);

    const rApiJson = await runParsePipeline(
      { groupId: 'g1', sourceMessageId: 'err500', rawText: SAMPLE_11 },
      {
        gemini: {
          ...createMockGeminiQueue(),
          parseFreeText: async () => {
            throw Object.assign(new Error('{"error":{"code":500,"message":"internal"}}'), {
              status: 500,
            });
          },
        },
      },
    );
    expect(rApiJson.shipments[0]?.checkReasons).toEqual(['AI_API_ERROR']);
  });
});
