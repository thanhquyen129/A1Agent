import { describe, expect, it } from 'vitest';
import { parseCargoType } from './cargo-type.js';
import { detectIntent } from './intent-detector.js';
import { isNoiseMessage } from './noise-filter.js';
import { parseWithRegex } from './regex-parser.js';

describe('parser edge branches (Test 3.6 coverage recovery)', () => {
  it('noise: empty / attachment bypass / soft chatter', () => {
    expect(isNoiseMessage('')).toBe(true);
    expect(isNoiseMessage('ok', true)).toBe(false);
    expect(isNoiseMessage('cam on anh')).toBe(true);
    expect(isNoiseMessage('😀😀')).toBe(true);
    expect(isNoiseMessage('đã nhận thông tin rồi nhé bạn')).toBe(true);
    expect(isNoiseMessage('lát nữa gửi bill nhé')).toBe(true);
    expect(isNoiseMessage('xin chào tạm')).toBe(false);
  });

  it('cargo type aliases & OTHER/UNKNOWN', () => {
    expect(parseCargoType('ắc quy')).toBe('VUL');
    expect(parseCargoType('perishable')).toBe('PER');
    expect(parseCargoType('hang thuong')).toBe('HTT');
    expect(parseCargoType('')).toBe('UNKNOWN');
  });

  it('intent cancel/update fee hints', () => {
    const cancel = detectIntent('Hủy lô 809-2012 5081 hôm nay');
    expect(cancel.intent).toBe('CANCEL_SHIPMENT');
    const update = detectIntent('Sửa bill 5081 thành 10 kiện = 118kg, 250k an ninh', {
      hasQuoteMessage: true,
    });
    expect(update.intent).toBe('UPDATE_SHIPMENT');
    expect(update.securityFeeHint).toBe(250_000);
  });

  it('regex: empty / no awb / security fee inline variants', () => {
    expect(parseWithRegex({ groupId: 'g', sourceMessageId: 'x', rawText: '   ' })).toBeNull();
    expect(
      parseWithRegex({
        groupId: 'g',
        sourceMessageId: 'x',
        rawText: 'Bill: X\nChặng: HAN-DAD\nKhông có vận đơn',
      }),
    ).toBeNull();
    const withFee = parseWithRegex({
      groupId: 'g',
      sourceMessageId: 'x',
      rawText: `Báo hàng ngày 11/12/2026
Bill: X
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-2012 1234
Loại hàng: HTT
Số kiện bay: 1 kiện= 10kg
Phí an ninh: 100k`,
    });
    expect(withFee?.shipments[0]?.securityFeeVnd).toBe(100_000);
  });

  it('regex: chưa cân NEEDS_CHECK + invalid AWB + multi header blocks + AWB-only fallback', () => {
    const missingWeight = parseWithRegex({
      groupId: 'g',
      sourceMessageId: 'x',
      messageTimestamp: '2026-12-11T23:00:00+07:00',
      rawText: `Báo hàng ngày 12/12/2026
Bill: X
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 5h45
Số vận đơn: 809-2012 7777
Loại hàng: HTT
Số kiện bay: 3 kiện
(chưa cân)`,
    });
    expect(missingWeight?.shipments[0]?.status).toBe('NEEDS_CHECK');
    expect(missingWeight?.shipments[0]?.flightTime).toBe('05:45');

    expect(
      parseWithRegex({
        groupId: 'g',
        sourceMessageId: 'x',
        rawText: `Bill: X
AWB: not-valid
Số kiện: 1`,
      }),
    ).toBeNull();

    const multi = parseWithRegex({
      groupId: 'g',
      sourceMessageId: 'x',
      messageTimestamp: '2026-12-11T10:00:00+07:00',
      rawText: `Báo hàng ngày 11/12/2026
Bill: A
Chặng: HAN-DAD
Chuyến bay: 9G1
Giờ bay: 01:00
Số vận đơn: 809-2012 1001
Loại hàng: HTT
Số kiện bay: 1 kiện= 10kg
Báo hàng ngày 11/12/2026
Bill: B
Chặng: HAN-SGN
Chuyến bay: VN1
Giờ bay: 02:00
Số vận đơn: 809-2012 1002
Loại hàng: HTT
Số kiện bay: 2 kiện= 20kg`,
    });
    expect(multi?.shipments).toHaveLength(2);

    const noHeader = parseWithRegex({
      groupId: 'g',
      sourceMessageId: 'x',
      messageTimestamp: '2026-12-11T10:00:00+07:00',
      rawText: `Bill: Z
Chặng: HAN-DAD
Chuyến bay: 9G9
Giờ bay: 03:00
Số vận đơn: 809-2012 1003
Loại hàng: HTT
Số kiện bay: 1 kiện= 5kg`,
    });
    expect(noHeader?.shipments[0]?.awbNumber).toBe('809-20121003');

    const weightOnly = parseWithRegex({
      groupId: 'g',
      sourceMessageId: 'x',
      messageTimestamp: '2026-12-11T10:00:00+07:00',
      rawText: `Bill: Z
Chặng: HAN-DAD
Chuyến bay: 9G9
Giờ bay: 03:00
Số vận đơn: 809-2012 1004
Loại hàng: HTT
Số kiện bay: 106kg`,
    });
    expect(weightOnly?.shipments[0]?.status).toBe('NEEDS_CHECK');
    expect(weightOnly?.shipments[0]?.checkReasons.some((r) => /kiện/i.test(r))).toBe(true);

    const splitRecover = parseWithRegex({
      groupId: 'g',
      sourceMessageId: 'x',
      messageTimestamp: '2026-12-11T10:00:00+07:00',
      rawText: `Báo hàng ngày 11/12/2026
không có AWB ở block này
Báo hàng ngày 11/12/2026
Bill: Z
Chặng: HAN-DAD
Chuyến bay: 9G9
Giờ bay: 03:00
Số vận đơn: 809-2012 1005
Loại hàng: HTT
Số kiện bay: 2 kiện= 12kg`,
    });
    expect(splitRecover?.shipments.some((s) => s.awbNumber === '809-20121005')).toBe(true);
  });
});
