import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LSS_TEMPLATES,
  MessageTemplateSchema,
  type MessageTemplate,
} from '@a1agent/shared';
import {
  buildFewShotPromptSection,
  escapeRegexSpecialChars,
  parseWithTemplates,
  selectFewShotTemplates,
} from './template-parser.js';

const baseTs = '2026-12-01T00:00:00.000Z';

function makeTemplate(
  partial: Partial<MessageTemplate> & Pick<MessageTemplate, 'id' | 'name'>,
): MessageTemplate {
  return MessageTemplateSchema.parse({
    description: '',
    groupIds: [],
    priority: 50,
    enabled: true,
    sampleMessage: 'sample',
    fieldAliases: {
      flightDate: ['Báo hàng ngày'],
      billName: ['Bill'],
      route: ['Chặng'],
      flightNumber: ['Chuyến bay'],
      flightTime: ['Giờ bay'],
      awbNumber: ['Số vận đơn'],
      cargoType: ['Loại hàng'],
      piecesAndWeight: ['Số kiện bay'],
      piecesOnly: [],
      weightOnly: [],
      securityFeeKeywords: ['an ninh'],
      note: [],
    },
    defaults: {},
    createdAt: baseTs,
    updatedAt: baseTs,
    updatedBy: 'test',
    ...partial,
  });
}

describe('template-parser (CR-01)', () => {
  it('Test 1.2 — combined pieces/weight complex line via Netpost template', () => {
    const result = parseWithTemplates({
      groupId: 'g1',
      sourceMessageId: 't1',
      rawText: DEFAULT_LSS_TEMPLATES[0]!.sampleMessage,
      templates: DEFAULT_LSS_TEMPLATES,
    });
    expect(result?.shipments[0]?.pieces).toBe(9);
    expect(result?.shipments[0]?.weightKg).toBe(106);
    expect(result?.parserSource).toBe('template');
  });

  it('Test 1.1 — split pieces/weight via Kho Nội Bài template', () => {
    const result = parseWithTemplates({
      groupId: 'g1',
      sourceMessageId: 't2',
      rawText: DEFAULT_LSS_TEMPLATES[1]!.sampleMessage,
      templates: DEFAULT_LSS_TEMPLATES,
    });
    expect(result?.shipments[0]?.pieces).toBe(15);
    expect(result?.shipments[0]?.weightKg).toBe(230.5);
  });

  it('Test 1.3 — group-specific template wins over global even with worse priority number', () => {
    const global = makeTemplate({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      name: 'global',
      groupIds: [],
      priority: 1,
      sampleMessage: 'x',
      fieldAliases: {
        ...DEFAULT_LSS_TEMPLATES[0]!.fieldAliases,
        billName: ['BillGlobal'],
      },
    });
    const groupSpecific = makeTemplate({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      name: 'group',
      groupIds: ['group-special'],
      priority: 99,
      sampleMessage: DEFAULT_LSS_TEMPLATES[0]!.sampleMessage,
      fieldAliases: DEFAULT_LSS_TEMPLATES[0]!.fieldAliases,
      defaults: { billName: 'GroupBill' },
    });
    const result = parseWithTemplates({
      groupId: 'group-special',
      sourceMessageId: 't3',
      rawText: DEFAULT_LSS_TEMPLATES[0]!.sampleMessage,
      templates: [global, groupSpecific],
    });
    expect(result?.shipments[0]?.matchedTemplateId).toBe(groupSpecific.id);
  });

  it('Test 1.4 — ReDoS-safe aliases with regex metacharacters', () => {
    const escaped = escapeRegexSpecialChars('AWB[id]*+?');
    expect(escaped).toContain('\\[');
    const tpl = makeTemplate({
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      name: 'meta',
      fieldAliases: {
        ...DEFAULT_LSS_TEMPLATES[0]!.fieldAliases,
        awbNumber: ['AWB[id]*+?', 'Số vận đơn'],
      },
      sampleMessage: DEFAULT_LSS_TEMPLATES[0]!.sampleMessage,
    });
    const result = parseWithTemplates({
      groupId: 'g1',
      sourceMessageId: 't4',
      rawText: DEFAULT_LSS_TEMPLATES[0]!.sampleMessage,
      templates: [tpl],
    });
    expect(result?.shipments[0]?.awbNumber).toBe('809-20125081');
  });

  it('Test 1.6 — few-shot builder embeds at most 3 samples for group', () => {
    const many = [
      makeTemplate({
        id: '11111111-1111-4111-8111-111111111101',
        name: 'g1',
        groupIds: ['gx'],
        priority: 1,
        sampleMessage: 'SAMPLE_A',
        aiHint: 'hint-a',
      }),
      makeTemplate({
        id: '11111111-1111-4111-8111-111111111102',
        name: 'g2',
        groupIds: ['gx'],
        priority: 2,
        sampleMessage: 'SAMPLE_B',
      }),
      makeTemplate({
        id: '11111111-1111-4111-8111-111111111103',
        name: 'g3',
        groupIds: ['gx'],
        priority: 3,
        sampleMessage: 'SAMPLE_C',
      }),
      makeTemplate({
        id: '11111111-1111-4111-8111-111111111104',
        name: 'g4',
        groupIds: ['gx'],
        priority: 4,
        sampleMessage: 'SAMPLE_D',
      }),
    ];
    const selected = selectFewShotTemplates('gx', many, 3);
    expect(selected).toHaveLength(3);
    const section = buildFewShotPromptSection(selected);
    expect(section).toContain('SAMPLE_A');
    expect(section).toContain('SAMPLE_B');
    expect(section).toContain('SAMPLE_C');
    expect(section).not.toContain('SAMPLE_D');
    expect(section).toContain('hint-a');
  });
});
