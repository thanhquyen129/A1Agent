import { DEFAULT_LSS_TEMPLATES } from '@a1agent/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGeminiQueue } from '../ai/gemini-queue.js';
import { MemoryShipmentRepository } from '../db/memory-shipment-repository.js';
import { createMockGeminiClient } from '../test-utils/mock-gemini.js';
import { MockDriveVault } from '../storage/driveVault.js';
import { type InboundMessage } from '../zalo/types.js';
import { SlidingContextWindow } from './context-window.js';
import { attachBuffers, MessageProcessor } from './messageProcessor.js';
import { resetWorkerMetricsForTests } from './metrics.js';

const GROUP = 'lss-test-group';
const SENDER = 'sender-1';

function baseMsg(
  partial: Partial<InboundMessage> & Pick<InboundMessage, 'sourceMessageId' | 'text'>,
): InboundMessage {
  return {
    groupId: GROUP,
    groupName: 'LSS Test',
    senderId: SENDER,
    senderName: 'Ops',
    timestamp: new Date('2026-12-11T10:00:00+07:00'),
    attachments: [],
    isSelf: false,
    ...partial,
  };
}

const NETPOST = `Báo hàng ngày 11/12/2026
Bill : Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-2012 5081
Loại hàng: HTT
Số kiện bay: 10 kiện= 150kg`;

describe('MessageProcessor integration (Task 2.6)', () => {
  let repo: MemoryShipmentRepository;
  let drive: MockDriveVault;
  let processor: MessageProcessor;

  beforeEach(() => {
    resetWorkerMetricsForTests();
    repo = new MemoryShipmentRepository();
    drive = new MockDriveVault();
    processor = new MessageProcessor({
      gemini: createGeminiQueue(createMockGeminiClient()),
      repo,
      drive,
      getTemplates: () => DEFAULT_LSS_TEMPLATES,
      memoryRepo: repo,
      contextWindow: new SlidingContextWindow({ windowMs: 180_000 }),
    });
  });

  it('Test 1 — Idempotency: same sourceMessageId processed once', async () => {
    const msg = baseMsg({ sourceMessageId: 'msg_001', text: NETPOST });
    const first = await processor.process(msg);
    const second = await processor.process(msg);
    expect(first.skipped).toBe(false);
    expect(first.shipmentDocs).toBe(1);
    expect(second.skipped).toBe(true);
    expect(repo.shipments.size).toBe(1);
    expect(repo.processed.has('msg_001')).toBe(true);
  });

  it('Test 2 — Update order flow via reply', async () => {
    const create = baseMsg({ sourceMessageId: 'msg_create', text: NETPOST });
    await processor.process(create);
    const update = baseMsg({
      sourceMessageId: 'msg_update',
      text: 'sửa lại thành 12 kiện 170kg',
      quoteMessageId: 'msg_create',
    });
    const out = await processor.process(update);
    expect(out.skipped).toBe(false);
    const doc = [...repo.shipments.values()][0];
    expect(doc).toBeDefined();
    expect(doc?.pieces).toBe(12);
    expect(doc?.weightKg).toBe(170);
    expect(doc?.status).toBe('UPDATED');
    expect(doc?.revisionHistory.length).toBeGreaterThanOrEqual(1);
  });

  it('Test 3 — Cancel order flow', async () => {
    await processor.process(baseMsg({ sourceMessageId: 'msg_c1', text: NETPOST }));
    const cancel = baseMsg({
      sourceMessageId: 'msg_cancel',
      text: 'hủy bill 5081',
      quoteMessageId: 'msg_c1',
    });
    await processor.process(cancel);
    const doc = [...repo.shipments.values()][0];
    expect(doc?.status).toBe('CANCELLED');
    expect(doc?.pieces).toBe(10);
    expect(doc?.revisionHistory.length).toBeGreaterThanOrEqual(1);
  });

  it('Test 4 — Multi-message context linking (image then caption)', async () => {
    const imgBuf = Buffer.from('fake-image-bytes-for-drive-upload');
    const t0 = Date.now();
    // Image-only → buffer in sliding window (must use "now" timestamps so 3-minute TTL keeps it).
    await processor.process(
      attachBuffers(
        baseMsg({
          sourceMessageId: 'msg_img',
          text: '',
          attachments: [
            {
              mediaUrl: 'https://cdn.example/bill.jpg',
              mimeType: 'image/jpeg',
              fileName: 'bill.jpg',
              buffer: imgBuf,
            },
          ],
          timestamp: new Date(t0),
        }),
        [imgBuf],
      ),
    );

    const caption = baseMsg({
      sourceMessageId: 'msg_caption',
      text: NETPOST.replace('10 kiện= 150kg', '15 kiện= 180kg'),
      timestamp: new Date(t0 + 20_000),
    });
    const out = await processor.process(caption);
    expect(out.shipmentDocs).toBeGreaterThanOrEqual(1);
    const doc = [...repo.shipments.values()].find((d) => d.awbNumber === '809-20125081');
    expect(doc?.pieces).toBe(15);
    expect(doc?.weightKg).toBe(180);
    expect(drive.files.length).toBeGreaterThanOrEqual(1);
    expect(doc?.attachmentUrl ?? doc?.attachmentUrls[0]).toMatch(/drive\.google\.com/);
  });
});
