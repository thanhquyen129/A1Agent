import { describe, expect, it } from 'vitest';
import {
  CargoTypeEnum,
  MonitoredGroupSchema,
  ParseResultSchema,
  ShipmentRecordSchema,
  ShipmentStatusEnum,
  SystemStatusSchema,
} from './index.js';

describe('Zod domain schemas', () => {
  it('accepts a valid ShipmentRecord', () => {
    const parsed = ShipmentRecordSchema.parse({
      groupId: 'g1',
      flightDate: '2026-12-11',
      billName: 'Netpost',
      route: 'HAN-DAD',
      flightNumber: '9G905',
      flightTime: '05:45',
      awbNumber: '809-20125081',
      cargoType: 'HTT',
      pieces: 9,
      weightKg: 106,
      securityFeeVnd: 200000,
      status: 'OK',
      checkReasons: [],
      parserSource: 'regex',
      rawText: 'sample',
      sourceMessageId: 'msg_1',
      revisionHistory: [],
    });
    expect(parsed.awbNumber).toBe('809-20125081');
    expect(CargoTypeEnum.parse('VUL')).toBe('VUL');
    expect(ShipmentStatusEnum.parse('NEEDS_CHECK')).toBe('NEEDS_CHECK');
  });

  it('accepts ParseResult / MonitoredGroup / SystemStatus', () => {
    expect(
      ParseResultSchema.parse({
        intent: 'CREATE_SHIPMENT',
        shipments: [],
        parserSource: 'regex',
        rawText: '',
        warnings: [],
      }).intent,
    ).toBe('CREATE_SHIPMENT');

    expect(
      MonitoredGroupSchema.parse({
        groupId: 'g1',
        groupName: 'LSS HAN',
      }).enabled,
    ).toBe(true);

    expect(
      SystemStatusSchema.parse({
        zaloConnected: false,
        lastHeartbeatAt: null,
        lastQrRequiredAt: null,
        workerVersion: '0.1.0',
      }).consecutiveGemini429,
    ).toBe(0);
  });
});
