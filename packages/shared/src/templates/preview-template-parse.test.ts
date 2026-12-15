import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LSS_TEMPLATES,
  MessageTemplateSchema,
  type MessageTemplate,
} from '../schemas/template.js';
import { previewTemplateParse } from './preview-template-parse.js';

const baseTs = '2026-12-01T00:00:00.000Z';

function makeTemplate(
  partial: Partial<MessageTemplate> & Pick<MessageTemplate, 'id' | 'name' | 'sampleMessage'>,
): MessageTemplate {
  return MessageTemplateSchema.parse({
    description: '',
    groupIds: [],
    priority: 50,
    enabled: true,
    fieldAliases: {
      flightDate: ['Báo hàng ngày'],
      billName: ['Bill'],
      route: ['Chặng'],
      flightNumber: ['Chuyến bay'],
      flightTime: ['Giờ bay'],
      awbNumber: ['Số vận đơn', 'AWB'],
      cargoType: ['Loại hàng'],
      piecesAndWeight: ['Số kiện bay'],
      piecesOnly: ['Số kiện'],
      weightOnly: ['Trọng lượng', 'Kg'],
      securityFeeKeywords: ['an ninh'],
      note: ['Ghi chú'],
    },
    defaults: {},
    createdAt: baseTs,
    updatedAt: baseTs,
    updatedBy: 'test',
    ...partial,
  });
}

const HEADER = `Báo hàng ngày 11/12/2026
Bill: Test
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05h45
Số vận đơn: 809-2012 5081`;

describe('previewTemplateParse branch coverage', () => {
  it('returns NEEDS_CHECK when no AWB matched', () => {
    const tpl = makeTemplate({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      name: 'no-awb',
      sampleMessage: 'x',
    });
    const result = previewTemplateParse(tpl, 'hello world no cargo');
    expect(result.intent).toBe('NEEDS_CHECK');
    expect(result.shipments).toHaveLength(0);
    expect(result.warnings).toContain('TEMPLATE_PREVIEW_NO_AWB');
    expect(result.confidence).toBe(0.1);
  });

  it('skips invalid AWB and empty alias entries', () => {
    const tpl = makeTemplate({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      name: 'bad-awb',
      sampleMessage: 'x',
      fieldAliases: {
        flightDate: ['Báo hàng ngày'],
        billName: ['Bill'],
        route: ['Chặng'],
        flightNumber: ['Chuyến bay'],
        flightTime: ['Giờ bay'],
        awbNumber: ['', '   ', 'Số vận đơn'],
        cargoType: ['Loại hàng'],
        piecesAndWeight: [],
        piecesOnly: ['Số kiện'],
        weightOnly: ['Trọng lượng'],
        securityFeeKeywords: [],
        note: [],
      },
    });
    const result = previewTemplateParse(
      tpl,
      `${HEADER.replace('809-2012 5081', 'not-an-awb')}
Số kiện: 2
Trọng lượng: 10 kg`,
    );
    expect(result.shipments).toHaveLength(0);
  });

  it('covers cargo types VUL/PER/GEN/OTHER + defaults + note + fee without keyword filter', () => {
    const cases: Array<{ cargo: string; expect: string }> = [
      { cargo: 'VUL pin', expect: 'VUL' },
      { cargo: 'PER fresh', expect: 'PER' },
      { cargo: 'GEN box', expect: 'GEN' },
      { cargo: 'XYZ special', expect: 'OTHER' },
    ];
    for (const c of cases) {
      const tpl = makeTemplate({
        id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        name: `cargo-${c.expect}`,
        sampleMessage: 'x',
        defaults: { billName: 'DefaultBill', route: 'SGN-HAN', cargoType: 'HTT' },
        fieldAliases: {
          flightDate: ['Báo hàng ngày'],
          billName: ['BillX'],
          route: ['RouteX'],
          flightNumber: ['Chuyến bay'],
          flightTime: ['Giờ bay'],
          awbNumber: ['Số vận đơn'],
          cargoType: ['Loại hàng'],
          piecesAndWeight: [],
          piecesOnly: ['Số kiện'],
          weightOnly: ['Trọng lượng'],
          securityFeeKeywords: [],
          note: ['Ghi chú'],
        },
      });
      const result = previewTemplateParse(
        tpl,
        `Báo hàng ngày 11/12/2026
Chuyến bay: VN1
Giờ bay: 10:00
Số vận đơn: 738-11112222
Loại hàng: ${c.cargo}
Số kiện: 3
Trọng lượng: abc
Ghi chú: kiểm tra tay
(150k xử lý)`,
      );
      expect(result.shipments[0]?.cargoType).toBe(c.expect);
      expect(result.shipments[0]?.billName).toBe('DefaultBill');
      expect(result.shipments[0]?.route).toBe('SGN-HAN');
      expect(result.shipments[0]?.notes).toBe('kiểm tra tay');
      expect(result.shipments[0]?.securityFeeVnd).toBe(150_000);
      expect(result.shipments[0]?.weightKg).toBe(0);
    }
  });

  it('covers UNKNOWN cargo when field missing and no default', () => {
    const tpl = makeTemplate({
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      name: 'unknown-cargo',
      sampleMessage: 'x',
      fieldAliases: {
        flightDate: ['Báo hàng ngày'],
        billName: ['Bill'],
        route: ['Chặng'],
        flightNumber: ['Chuyến bay'],
        flightTime: ['Giờ bay'],
        awbNumber: ['Số vận đơn'],
        cargoType: ['LoạiXYZ'],
        piecesAndWeight: ['Số kiện bay'],
        piecesOnly: [],
        weightOnly: [],
        securityFeeKeywords: ['an ninh'],
        note: [],
      },
    });
    const result = previewTemplateParse(
      tpl,
      `${HEADER}
Số kiện bay: 02 kiện= 20kg
(ghi chú không số)`,
    );
    expect(result.shipments[0]?.cargoType).toBe('UNKNOWN');
    expect(result.shipments[0]?.securityFeeVnd).toBe(0);
  });

  it('parses multi-block messages separated by blank line and dashes', () => {
    const tpl = DEFAULT_LSS_TEMPLATES[0]!;
    const text = `${tpl.sampleMessage}

---
Báo hàng ngày 12/12/2026
Bill : Netpost
Chặng: HAN-SGN
Chuyến bay: VN100
Giờ bay: 09:00
Số vận đơn: 809-2012 9999
Loại hàng: HTT
Số kiện bay: 01 kiện= 5kg`;
    const result = previewTemplateParse(tpl, text);
    expect(result.shipments).toHaveLength(2);
    expect(result.shipments[1]?.awbNumber).toBe('809-20129999');
  });

  it('falls back flightDate 1970-01-01 when date missing', () => {
    const tpl = makeTemplate({
      id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      name: 'no-date',
      sampleMessage: 'x',
      fieldAliases: {
        flightDate: ['NgàyBayXYZ'],
        billName: ['Bill'],
        route: ['Chặng'],
        flightNumber: ['Chuyến bay'],
        flightTime: ['Giờ bay'],
        awbNumber: ['AWB'],
        cargoType: ['Loại hàng'],
        piecesAndWeight: [],
        piecesOnly: ['Số kiện'],
        weightOnly: ['Kg'],
        securityFeeKeywords: ['pin'],
        note: [],
      },
    });
    const result = previewTemplateParse(
      tpl,
      `AWB: 809-33334444
Bill: X
Chặng: HAN-DAD
Chuyến bay: A1
Giờ bay: 1
Loại hàng: HTT
Số kiện: 1
Kg: 2kg
(300k pin lithium)`,
    );
    expect(result.shipments[0]?.flightDate).toBe('1970-01-01');
    expect(result.shipments[0]?.securityFeeVnd).toBe(300_000);
    expect(result.shipments[0]?.weightKg).toBe(2);
  });

  it('skips paren fee without keyword match or amount', () => {
    const tpl = makeTemplate({
      id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
      name: 'fee-skip',
      sampleMessage: 'x',
    });
    const result = previewTemplateParse(
      tpl,
      `${HEADER}
Số kiện: 1
Trọng lượng: 1 kg
(ghi chú chung)`,
    );
    expect(result.shipments[0]?.securityFeeVnd).toBe(0);
  });
});
