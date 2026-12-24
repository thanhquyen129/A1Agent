import {
  DEFAULT_LSS_TEMPLATES,
  escapeRegexSpecialChars,
  previewTemplateParse,
  toIsoTimestamp,
  type MessageTemplate,
  type ParseResult,
} from '@a1agent/shared';

export { escapeRegexSpecialChars };

interface TemplateParseContext {
  groupId: string;
  sourceMessageId: string;
  messageTimestamp?: Date | string | undefined;
  rawText: string;
  templates?: MessageTemplate[];
}

function sortTemplatesForGroup(templates: MessageTemplate[], groupId: string): MessageTemplate[] {
  const enabled = templates.filter((t) => t.enabled);
  const groupSpecific = enabled
    .filter((t) => t.groupIds.includes(groupId))
    .sort((a, b) => a.priority - b.priority);
  const global = enabled
    .filter((t) => t.groupIds.length === 0)
    .sort((a, b) => a.priority - b.priority);
  return [...groupSpecific, ...global];
}

function hasRequiredFields(result: ParseResult): boolean {
  if (result.shipments.length === 0) {
    return false;
  }
  return result.shipments.every(
    (s) =>
      Boolean(s.awbNumber) &&
      Boolean(s.flightDate) &&
      s.flightDate !== '1970-01-01' &&
      (s.pieces > 0 || s.weightKg > 0),
  );
}

/**
 * Dynamic template parser (0 AI tokens). Tries group-specific then global templates by priority.
 */
export function parseWithTemplates(ctx: TemplateParseContext): ParseResult | null {
  const catalog = ctx.templates ?? DEFAULT_LSS_TEMPLATES;
  const ordered = sortTemplatesForGroup(catalog, ctx.groupId);

  for (const template of ordered) {
    const preview = previewTemplateParse(template, ctx.rawText);
    if (!hasRequiredFields(preview)) {
      continue;
    }
    const sentAt = toIsoTimestamp(ctx.messageTimestamp);
    const shipments = preview.shipments.map((s) => ({
      ...s,
      groupId: ctx.groupId,
      sourceMessageId: ctx.sourceMessageId,
      ...(sentAt ? { sourceMessageSentAt: sentAt } : {}),
      parserSource: 'template' as const,
      matchedTemplateId: template.id,
    }));
    return {
      ...preview,
      shipments,
      parserSource: 'template',
      confidence: 0.92,
      warnings: [],
    };
  }
  return null;
}

/** Select up to 3 enabled templates for few-shot injection (group first). */
export function selectFewShotTemplates(
  groupId: string,
  templates: MessageTemplate[] = DEFAULT_LSS_TEMPLATES,
  limit = 3,
): MessageTemplate[] {
  return sortTemplatesForGroup(templates, groupId).slice(0, limit);
}

/** Build few-shot prompt section from templates. */
export function buildFewShotPromptSection(templates: MessageTemplate[]): string {
  if (templates.length === 0) {
    return '';
  }
  const parts = templates.map((t, i) => {
    return [
      `### Example ${i + 1}: ${t.name}`,
      t.aiHint ? `Hint: ${t.aiHint}` : '',
      'Sample message:',
      t.sampleMessage,
    ]
      .filter(Boolean)
      .join('\n');
  });
  return ['Known LSS message templates (few-shot):', ...parts].join('\n\n');
}
