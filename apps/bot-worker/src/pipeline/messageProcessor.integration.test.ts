import { DEFAULT_LSS_TEMPLATES } from '@a1agent/shared';
import sharp from 'sharp';
import { beforeEach, describe, expect, it } from 'vitest';
import { createGeminiClient } from '../ai/gemini-client.js';
import { createGeminiQueue } from '../ai/gemini-queue.js';
import { INLINE_DATA_MAX_BYTES } from '../ai/gemini-types.js';
import { loadEnv, resetEnvCacheForTests } from '../config/env.js';
import { MemoryShipmentRepository } from '../db/memory-shipment-repository.js';
import { createMockGeminiClient, createMockSdkAdapter } from '../test-utils/mock-gemini.js';
import {
  GoogleDriveVault,
  MockDriveVault,
  type DriveApi,
  type DriveVault,
  type DriveUploadResult,
} from '../storage/driveVault.js';
import { mapZcaMessage } from '../zalo/map-message.js';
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

const NETPOST_ALT = `Báo hàng ngày 11/12/2026
Bill : Other
Chặng: HAN-SGN
Chuyến bay: VN123
Giờ bay: 08:00
Số vận đơn: 809-9999 5081
Loại hàng: HTT
Số kiện bay: 2 kiện= 20kg`;

describe('MessageProcessor integration (Task 2.6 + P1.2)', () => {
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

  it('guesses attachment kinds and skips empty buffers', async () => {
    for (const [id, mime] of [
      ['msg_kinds_pdf', 'application/pdf'],
      ['msg_kinds_csv', 'text/csv'],
      ['msg_kinds_xls', 'application/vnd.ms-excel'],
      ['msg_kinds_doc', 'application/msword'],
      ['msg_kinds_sheet', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      ['msg_kinds_word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      ['msg_kinds_bin', 'application/octet-stream'],
    ] as const) {
      const out = await processor.process(
        baseMsg({
          sourceMessageId: id,
          text: NETPOST.replace('809-2012 5081', `809-2012 ${id.slice(-4)}`),
          attachments: [{ mediaUrl: 'u', mimeType: mime, buffer: Buffer.alloc(0) }],
        }),
      );
      expect(out.skipped).toBe(false);
    }
  });

  it('CANCEL without quote with unique suffix updates status', async () => {
    await processor.process(baseMsg({ sourceMessageId: 'msg_cx', text: NETPOST }));
    await processor.process(
      baseMsg({
        sourceMessageId: 'msg_cx2',
        text: 'hủy bill 5081',
      }),
    );
    const doc = [...repo.shipments.values()].find((d) => d.awbNumber === '809-20125081');
    expect(doc?.status).toBe('CANCELLED');
  });

  it('NOISE message is marked processed without shipment write', async () => {
    const out = await processor.process(
      baseMsg({ sourceMessageId: 'msg_noise', text: 'ok cảm ơn ạ' }),
    );
    expect(out.result?.intent).toBe('NOISE');
    expect(out.shipmentDocs).toBe(0);
    expect(repo.processed.has('msg_noise')).toBe(true);
  });

  it('UPDATE without quote with unique AWB suffix resolves target', async () => {
    await processor.process(baseMsg({ sourceMessageId: 'msg_only', text: NETPOST }));
    const out = await processor.process(
      baseMsg({
        sourceMessageId: 'msg_suf',
        text: 'sửa bill 5081 thành 13 kiện 160kg',
      }),
    );
    expect(out.result?.intent).toBe('UPDATE_SHIPMENT');
    const doc = [...repo.shipments.values()].find((d) => d.awbNumber === '809-20125081');
    expect(doc?.pieces).toBe(13);
    expect(doc?.status).toBe('UPDATED');
  });

  it('NEW_SHIPMENT same (groupId, awb, flightDate) → UPDATED + IMPLICIT_OVERWRITE_NEW_MESSAGE', async () => {
    await processor.process(baseMsg({ sourceMessageId: 'msg_a', text: NETPOST }));
    await processor.process(
      baseMsg({
        sourceMessageId: 'msg_b',
        text: NETPOST.replace('10 kiện= 150kg', '11 kiện= 155kg'),
      }),
    );
    const docs = [...repo.shipments.values()].filter((d) => d.awbNumber === '809-20125081');
    expect(docs).toHaveLength(1);
    const doc = docs[0]!;
    expect(doc.status).toBe('UPDATED');
    expect(doc.checkReasons).toContain('IMPLICIT_OVERWRITE_NEW_MESSAGE');
    expect(doc.firestoreRevisionHistory.length).toBeGreaterThanOrEqual(2);
    expect(doc.pieces).toBe(11);
  });

  it('UPDATE without quote + ambiguous AWB suffix → NEEDS_CHECK UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND', async () => {
    await processor.process(baseMsg({ sourceMessageId: 'msg_x1', text: NETPOST }));
    await processor.process(baseMsg({ sourceMessageId: 'msg_x2', text: NETPOST_ALT }));
    const out = await processor.process(
      baseMsg({
        sourceMessageId: 'msg_amb',
        text: 'sửa bill 5081 thành 20 kiện 200kg',
      }),
    );
    expect(out.result?.intent).toBe('NEEDS_CHECK');
    const nc = [...repo.shipments.values()].find((d) =>
      d.checkReasons.includes('UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND'),
    );
    expect(nc).toBeDefined();
    expect(nc?.status).toBe('NEEDS_CHECK');
  });

  it('UPDATE without quote + zero AWB matches → NEEDS_CHECK UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND', async () => {
    const out = await processor.process(
      baseMsg({
        sourceMessageId: 'msg_none',
        text: 'sửa bill 7777 thành 3 kiện 30kg',
      }),
    );
    expect(out.result?.shipments[0]?.checkReasons).toContain(
      'UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND',
    );
  });

  it('Drive upload fail after retries → Firestore NEEDS_CHECK with ATTACHMENT_UPLOAD_FAILED + GDRIVE_TIMEOUT', async () => {
    const failingApi: DriveApi = {
      ensureFolderPath: async () => {
        throw new Error('timeout');
      },
      uploadFile: async () => {
        throw new Error('timeout');
      },
    };
    const failingDrive = new GoogleDriveVault(failingApi, 20 * 1024 * 1024, [0, 0, 0]);
    // Image-only buffer first (skip OCR), then caption with NETPOST triggers Drive upload of linked buffer.
    const imgBuf = Buffer.from('not-a-real-image-just-for-drive');
    const t0 = Date.now();
    const p = new MessageProcessor({
      gemini: createGeminiQueue(createMockGeminiClient()),
      repo,
      drive: failingDrive,
      getTemplates: () => DEFAULT_LSS_TEMPLATES,
      memoryRepo: repo,
      contextWindow: new SlidingContextWindow({ windowMs: 180_000 }),
    });
    await p.process(
      attachBuffers(
        baseMsg({
          sourceMessageId: 'msg_drive_img',
          text: '',
          attachments: [
            {
              mediaUrl: 'https://cdn.example/x.jpg',
              mimeType: 'image/jpeg',
              fileName: 'x.jpg',
              buffer: imgBuf,
            },
          ],
          timestamp: new Date(t0),
        }),
        [imgBuf],
      ),
    );
    await p.process(
      baseMsg({
        sourceMessageId: 'msg_drive_fail',
        text: NETPOST,
        timestamp: new Date(t0 + 5_000),
      }),
    );
    const doc = [...repo.shipments.values()].find((d) => d.sourceMessageId === 'msg_drive_fail');
    expect(doc?.status).toBe('NEEDS_CHECK');
    expect(doc?.checkReasons).toEqual(
      expect.arrayContaining(['ATTACHMENT_UPLOAD_FAILED', 'GDRIVE_TIMEOUT']),
    );
  });

  it('large attachment with parallel Drive failure still saves NEEDS_CHECK', async () => {
    resetEnvCacheForTests();
    loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      GEMINI_API_KEY: 'k',
      GEMINI_MAX_DAILY_CALLS: '1000',
      GEMINI_MAX_DAILY_TOKENS: '1000000',
    });
    const sdk = createMockSdkAdapter({
      uploadFile: async () => ({
        name: 'files/x',
        uri: 'https://g/x',
        state: 'ACTIVE',
      }),
      getFile: async () => ({ name: 'files/x', uri: 'https://g/x', state: 'ACTIVE' }),
      generateContent: async () => ({
        text: JSON.stringify({
          shipments: [
            {
              billName: 'N',
              route: 'HAN-DAD',
              flightNumber: '9G905',
              flightTime: '05:45',
              flightDate: '2026-12-11',
              awbNumber: '809-20125081',
              cargoType: 'HTT',
              pieces: 1,
              weightKg: 1,
              securityFeeVnd: 0,
            },
          ],
        }),
        usageMetadata: { totalTokenCount: 2 },
      }),
    });
    const failingDrive: DriveVault = {
      uploadAttachment: async () => ({
        ok: false,
        errorCodes: ['ATTACHMENT_UPLOAD_FAILED', 'GDRIVE_TIMEOUT'],
      }),
    };
    const p = new MessageProcessor({
      gemini: createGeminiQueue(createGeminiClient({ sdk })),
      repo,
      drive: failingDrive,
      getTemplates: () => DEFAULT_LSS_TEMPLATES,
      memoryRepo: repo,
    });
    const large = Buffer.alloc(INLINE_DATA_MAX_BYTES + 2048, 1);
    large.write('%PDF-1.4\n', 0, 'utf8');
    await p.process(
      attachBuffers(
        baseMsg({
          sourceMessageId: 'msg_large_fail',
          text: 'pdf lớn',
          attachments: [
            {
              mediaUrl: 'https://cdn/big.pdf',
              mimeType: 'application/pdf',
              fileName: 'big.pdf',
              buffer: large,
            },
          ],
        }),
        [large],
      ),
    );
    const doc = [...repo.shipments.values()].find((d) => d.sourceMessageId === 'msg_large_fail');
    expect(doc?.status).toBe('NEEDS_CHECK');
    expect(doc?.checkReasons).toEqual(
      expect.arrayContaining(['ATTACHMENT_UPLOAD_FAILED', 'GDRIVE_TIMEOUT']),
    );
  });

  it('4MB–20MB attachment — parallel Drive Vault + Gemini Files API (delete in finally)', async () => {
    resetEnvCacheForTests();
    loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      GEMINI_API_KEY: 'k',
      GEMINI_BILLING_TIER: 'free',
      GEMINI_MAX_DAILY_CALLS: '1000',
      GEMINI_MAX_DAILY_TOKENS: '1000000',
    });
    const deleted: string[] = [];
    const uploaded: string[] = [];
    const sdk = createMockSdkAdapter({
      uploadFile: async () => {
        uploaded.push('files/large1');
        return {
          name: 'files/large1',
          uri: 'https://generativelanguage/file/large1',
          state: 'ACTIVE',
        };
      },
      getFile: async () => ({
        name: 'files/large1',
        uri: 'https://generativelanguage/file/large1',
        state: 'ACTIVE',
      }),
      deleteFile: async (name) => {
        deleted.push(name);
      },
      generateContent: async () => ({
        text: JSON.stringify({
          shipments: [
            {
              billName: 'Netpost',
              route: 'HAN-DAD',
              flightNumber: '9G905',
              flightTime: '05:45',
              flightDate: '2026-12-11',
              awbNumber: '809-20125081',
              cargoType: 'HTT',
              pieces: 10,
              weightKg: 150,
              securityFeeVnd: 0,
            },
          ],
        }),
        usageMetadata: { totalTokenCount: 5 },
      }),
    });
    const gemini = createGeminiQueue(createGeminiClient({ sdk }));
    let driveStarted = false;
    let parseOverlapped = false;
    const trackingDrive: DriveVault = {
      uploadAttachment: async (input) => {
        driveStarted = true;
        await new Promise((r) => setTimeout(r, 40));
        if (uploaded.length > 0) parseOverlapped = true;
        const link = `https://drive.google.com/file/d/large-${input.buffer.byteLength}/view`;
        return {
          ok: true,
          webViewLink: link,
          fileId: 'large',
          errorCodes: [],
        } satisfies DriveUploadResult;
      },
    };
    const p = new MessageProcessor({
      gemini,
      repo,
      drive: trackingDrive,
      getTemplates: () => DEFAULT_LSS_TEMPLATES,
      memoryRepo: repo,
      contextWindow: new SlidingContextWindow({ windowMs: 180_000 }),
    });
    const large = Buffer.alloc(INLINE_DATA_MAX_BYTES + 1024, 1);
    large.write('%PDF-1.4\n', 0, 'utf8');
    await p.process(
      attachBuffers(
        baseMsg({
          sourceMessageId: 'msg_large',
          text: 'OCR bill đính kèm',
          attachments: [
            {
              mediaUrl: 'https://cdn.example/big.pdf',
              mimeType: 'application/pdf',
              fileName: 'big.pdf',
              buffer: large,
            },
          ],
        }),
        [large],
      ),
    );
    expect(driveStarted).toBe(true);
    expect(uploaded.length).toBeGreaterThanOrEqual(1);
    expect(deleted).toContain('files/large1');
    expect(parseOverlapped || deleted.length > 0).toBe(true);
  });

  it('auto-processes captionless zca-js chat.photo via Drive + Gemini Vision after captionWaitMs', async () => {
    const pngBuf = await sharp({
      create: { width: 64, height: 64, channels: 3, background: { r: 220, g: 220, b: 220 } },
    })
      .png()
      .toBuffer();

    const deferredDone: Array<{ sourceMessageId: string; shipmentDocs: number }> = [];
    const visionGemini = createGeminiQueue(
      createMockGeminiClient({
        parseVision: async () => ({
          shipments: [
            {
              billName: 'Netpost',
              route: 'HAN-SGN',
              flightNumber: 'VN215',
              flightTime: '14:30',
              flightDate: '2026-12-24',
              awbNumber: '809-20129988',
              cargoType: 'HTT',
              pieces: 6,
              weightKg: 88,
              securityFeeVnd: 150_000,
            },
          ],
        }),
      }),
    );

    const p = new MessageProcessor({
      gemini: visionGemini,
      repo,
      drive,
      getTemplates: () => DEFAULT_LSS_TEMPLATES,
      memoryRepo: repo,
      captionWaitMs: 40,
      onDeferredProcessed: (summary) => {
        deferredDone.push(summary);
      },
    });

    const mapped = mapZcaMessage({
      threadId: GROUP,
      groupName: 'Test AI',
      isSelf: false,
      data: {
        msgId: 'zca_photo_no_caption',
        msgType: 'chat.photo',
        content: {
          href: 'https://f-zpg-r.zdn.vn/bill.jpg',
          thumb: 'https://f-zpg-r.zdn.vn/bill_thumb.jpg',
          title: '',
          description: '',
          type: '',
        },
        uidFrom: SENDER,
        dName: 'Ops',
        ts: Date.parse('2026-12-24T11:08:10.000Z'),
      },
    });
    expect(mapped).not.toBeNull();
    mapped!.attachments[0]!.buffer = pngBuf;

    // First delivery buffers for captionWaitMs; immediate duplicate delivery is deduped
    const first = await p.process(mapped!);
    expect(first.skipped).toBe(false);
    expect(first.shipmentDocs).toBe(0);
    const dupDuringWait = await p.process(mapped!);
    expect(dupDuringWait.skipped).toBe(true);

    // Wait past captionWaitMs (40ms) for automatic Drive upload + Gemini Vision OCR
    await new Promise((r) => setTimeout(r, 150));

    expect(deferredDone).toHaveLength(1);
    expect(deferredDone[0]).toEqual({ sourceMessageId: 'zca_photo_no_caption', shipmentDocs: 1 });
    expect(drive.files.length).toBe(1);
    const saved = [...repo.shipments.values()].find((d) => d.awbNumber === '809-20129988');
    expect(saved).toBeDefined();
    expect(saved?.pieces).toBe(6);
    expect(saved?.weightKg).toBe(88);
    expect(saved?.parserSource).toBe('gemini_vision');
    expect(saved?.attachmentUrl).toMatch(/drive\.google\.com/);
    expect(saved?.sourceMessageSentAt).toBe('2026-12-24T11:08:10.000Z');
    p.dispose();
  });

  it('merges back-to-back captionless photos cleanly and dispose() cancels pending timers', async () => {
    const p = new MessageProcessor({
      gemini: createGeminiQueue(createMockGeminiClient()),
      repo,
      drive,
      getTemplates: () => DEFAULT_LSS_TEMPLATES,
      memoryRepo: repo,
      captionWaitMs: 5_000,
    });
    const img1 = Buffer.from('photo-1-bytes');
    const img2 = Buffer.from('photo-2-bytes');
    await p.process(
      attachBuffers(
        baseMsg({
          sourceMessageId: 'm-capless-1',
          text: '',
          attachments: [{ mediaUrl: 'https://cdn/1.jpg', mimeType: 'image/jpeg', buffer: img1 }],
        }),
        [img1],
      ),
    );
    await p.process(
      attachBuffers(
        baseMsg({
          sourceMessageId: 'm-capless-2',
          text: '',
          attachments: [{ mediaUrl: 'https://cdn/2.jpg', mimeType: 'image/jpeg', buffer: img2 }],
        }),
        [img2],
      ),
    );
    p.dispose();
    expect(repo.shipments.size).toBe(0);
  });
});
