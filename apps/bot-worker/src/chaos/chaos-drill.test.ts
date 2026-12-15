import { DEFAULT_LSS_TEMPLATES } from '@a1agent/shared';
import { beforeEach, describe, expect, it } from 'vitest';

import { createGeminiQueue } from '../ai/gemini-queue.js';
import { GeminiQuotaExceededError } from '../ai/gemini-types.js';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import { MemoryShipmentRepository } from '../db/memory-shipment-repository.js';
import { MessageProcessor } from '../pipeline/messageProcessor.js';
import { resetWorkerMetricsForTests } from '../pipeline/metrics.js';
import { MockDriveVault } from '../storage/driveVault.js';
import { createAlways429Client, createMockGeminiClient } from '../test-utils/mock-gemini.js';
import { MockMessagingGateway } from '../zalo/mock-gateway.js';
import { OutboundCircuitBreaker } from '../zalo/outbound-circuit-breaker.js';
import { SendQueue } from '../zalo/send-queue.js';
import type { InboundMessage } from '../zalo/types.js';

/**
 * Sprint 4 Task 4.3 — simulated chaos suite (CI-safe).
 * Live Oracle `kill -9` / Zalo QR revoke remain MANUAL_ACTION_REQUIRED in the report.
 */

function makeCargoText(i: number): string {
  const serial = String(2012 + (i % 80)).padStart(4, '0');
  const awbTail = String(5000 + i).padStart(4, '0');
  return `Báo hàng ngày 15/12/2026
Bill : Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-${serial} ${awbTail}
Loại hàng: HTT
Số kiện bay: 02 kiện= 20kg
(100k an ninh)`;
}

function inbound(
  i: number,
  text: string,
  attachments: InboundMessage['attachments'] = [],
): InboundMessage {
  return {
    sourceMessageId: `chaos-msg-${i}`,
    groupId: 'chaos-group',
    groupName: 'Chaos LSS',
    senderId: 'u-chaos',
    senderName: 'Chaos',
    text,
    timestamp: new Date('2026-12-15T10:00:00+07:00'),
    attachments,
    isSelf: false,
  };
}

describe('Sprint 4 chaos drill (simulated)', () => {
  beforeEach(() => {
    resetEnvCacheForTests();
    resetWorkerMetricsForTests();
    loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      GEMINI_MAX_RETRIES: '0',
      GEMINI_RPM_LIMIT: '60',
      GEMINI_CONCURRENCY: '2',
      SESSION_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    });
  });

  it('Scenario 1: burst 40 messages — zero uncaught drops, heap stable', async () => {
    const repo = new MemoryShipmentRepository();
    const processor = new MessageProcessor({
      gemini: createGeminiQueue(
        createMockGeminiClient({
          parseFreeText: async () => ({ shipments: [] }),
          parseVision: async () => ({ shipments: [] }),
        }),
      ),
      repo,
      drive: new MockDriveVault(),
      getTemplates: () => DEFAULT_LSS_TEMPLATES,
      memoryRepo: repo,
    });

    const memBefore = process.memoryUsage().heapUsed;
    for (let i = 0; i < 40; i += 1) {
      if (i < 20) {
        await processor.process(inbound(i, makeCargoText(i)));
      } else if (i < 30) {
        await processor.process(inbound(i, `tin lung tung ${i} không có vận đơn`));
      } else if (i < 35) {
        // Simulate blurry-image traffic as free-text OCR fallback (avoid invalid sharp buffers in CI).
        await processor.process(
          inbound(i, `ảnh mờ vận đơn ${i} — cần đối chiếu thủ công, không đọc được AWB`),
        );
      } else {
        // Excel-like chatter without binary preprocess — quota/path covered in attachment tests.
        await processor.process(
          inbound(i, `file excel đính kèm burst-${i}.xlsx (giả lập hàng đợi tải)`),
        );
      }
    }
    const heapDeltaMb = (process.memoryUsage().heapUsed - memBefore) / (1024 * 1024);
    expect(repo.processed.size).toBe(40);
    expect(heapDeltaMb).toBeLessThan(250);
  }, 120_000);

  it('Scenario 2: Gemini 429 storm → quota error surfaced, worker loop survives', async () => {
    const queue = createGeminiQueue(createAlways429Client());
    await expect(queue.parseFreeText('tin tự do')).rejects.toBeInstanceOf(GeminiQuotaExceededError);
    expect(queue.consecutive429).toBeGreaterThanOrEqual(1);
  });

  it('Scenario 3 (sim): gateway ONLINE → disconnect OFFLINE (QR path covered in zalo-client tests)', async () => {
    const gw = new MockMessagingGateway();
    await gw.initialize();
    expect(gw.getStatus()).toBe('ONLINE');
    await gw.disconnect();
    expect(gw.getStatus()).toBe('OFFLINE');
  });

  it('Scenario 4 (sim): outbound circuit opens after consecutive send failures', async () => {
    const cb = new OutboundCircuitBreaker(3, 60_000);
    const queue = new SendQueue({
      minJitterMs: 1,
      maxJitterMs: 2,
      maxPerMinute: 60,
      isCircuitOpen: () => cb.isOpen(),
    });
    let fails = 0;
    for (let i = 0; i < 3; i += 1) {
      try {
        await queue.enqueue(async () => {
          fails += 1;
          throw new Error('zalo down');
        });
      } catch {
        cb.recordFailure('zalo down');
      }
    }
    expect(fails).toBe(3);
    expect(cb.isOpen()).toBe(true);
    cb.recordSuccess();
    expect(cb.isOpen()).toBe(false);
  });
});
