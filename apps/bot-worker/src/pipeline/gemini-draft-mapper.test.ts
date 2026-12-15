import { describe, expect, it } from 'vitest';
import { buildDraftMapperParams, draftsToShipments } from './gemini-draft-mapper.js';

describe('gemini-draft-mapper', () => {
  it('flags missing weight/pieces/invalid AWB and maps UNKNOWN cargo via notes', () => {
    const shipments = draftsToShipments(
      buildDraftMapperParams({
        drafts: [
          {
            billName: 'X',
            route: 'HAN-DAD',
            flightNumber: '9G1',
            flightTime: '10:00',
            flightDate: '2026-12-11',
            awbNumber: 'bad',
            cargoType: 'UNKNOWN',
            pieces: 0,
            weightKg: 0,
            securityFeeVnd: 0,
            notes: 'lithium VUL',
          },
        ],
        groupId: 'g1',
        sourceMessageId: 'm1',
        rawText: 'raw',
        parserSource: 'gemini_fast',
        messageTimestamp: '2026-12-11T01:00:00+07:00',
        attachmentUrl: 'https://drive.example/a',
      }),
    );
    expect(shipments[0]?.status).toBe('NEEDS_CHECK');
    expect(shipments[0]?.checkReasons.length).toBeGreaterThanOrEqual(2);
    expect(shipments[0]?.cargoType).toBe('VUL');
    expect(shipments[0]?.attachmentUrl).toBe('https://drive.example/a');
    expect(shipments[0]?.notes).toBe('lithium VUL');
  });

  it('falls back flightDate from rawText when draft omits date and no timestamp', () => {
    const shipments = draftsToShipments({
      drafts: [
        {
          billName: 'Y',
          route: 'HAN-SGN',
          flightNumber: 'VN1',
          flightTime: '11:00',
          awbNumber: '809-20121111',
          cargoType: 'HTT',
          pieces: 2,
          weightKg: 20,
          securityFeeVnd: 0,
        },
      ],
      groupId: 'g1',
      sourceMessageId: 'm2',
      rawText: 'Báo hàng ngày 10/12/2026\nSố vận đơn: 809-20121111',
      parserSource: 'gemini_vision',
    });
    expect(shipments[0]?.flightDate).toBe('2026-12-10');
    expect(shipments[0]?.status).toBe('OK');
  });
});
