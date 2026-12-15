import { describe, expect, it } from 'vitest';
import { escapeRegexSpecialChars, previewTemplateParse } from '../templates/index.js';
import { DEFAULT_LSS_TEMPLATES, MessageTemplateSchema } from './template.js';

describe('MessageTemplateSchema & DEFAULT_LSS_TEMPLATES (CR-01)', () => {
  it('parses DEFAULT_LSS_TEMPLATES (Netpost + Kho Nội Bài)', () => {
    expect(DEFAULT_LSS_TEMPLATES).toHaveLength(2);
    for (const t of DEFAULT_LSS_TEMPLATES) {
      expect(MessageTemplateSchema.parse(t).id).toBe(t.id);
    }
  });

  it('Test 1.5 — previewTemplateParse matches Netpost combined pieces/weight', () => {
    const netpost = DEFAULT_LSS_TEMPLATES[0]!;
    const result = previewTemplateParse(
      netpost,
      `Báo hàng ngày 11/12/2026
Bill : Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-2012 5081
Loại hàng: HTT
Số kiện bay: 09 kiện= 106kg
(200k an ninh)`,
    );
    expect(result.shipments).toHaveLength(1);
    expect(result.shipments[0]!.awbNumber).toBe('809-20125081');
    expect(result.shipments[0]!.pieces).toBe(9);
    expect(result.shipments[0]!.weightKg).toBe(106);
    expect(result.shipments[0]!.securityFeeVnd).toBe(200_000);
    expect(result.shipments[0]!.matchedTemplateId).toBe(netpost.id);
  });

  it('Test 1.1 — preview split pieces/weight (Kho Nội Bài)', () => {
    const noiBai = DEFAULT_LSS_TEMPLATES[1]!;
    const result = previewTemplateParse(
      noiBai,
      `Báo hàng ngày 11/12/2026
Bill: Kho Noi Bai
Chặng: HAN-SGN
Chuyến bay: VN215
Giờ bay: 14:30
Số vận đơn: 738-4455 1122
Loại hàng: HTT
Số kiện: 15
Trọng lượng: 230.5 kg`,
    );
    expect(result.shipments[0]!.pieces).toBe(15);
    expect(result.shipments[0]!.weightKg).toBe(230.5);
  });

  it('escapes regex special chars (ReDoS-safe)', () => {
    expect(escapeRegexSpecialChars('Số [kiện]+?')).toBe('Số \\[kiện\\]\\+\\?');
  });
});
