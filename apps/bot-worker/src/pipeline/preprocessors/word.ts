import mammoth from 'mammoth';
import { type ParseResult, type ShipmentRecord } from '@a1agent/shared';
import { type GeminiQueue } from '../../ai/gemini-queue.js';
import { GEMINI_SHIPMENT_JSON_SCHEMA_HINT } from '../../ai/gemini-types.js';
import { createLogger } from '../../ops/logger.js';
import { parseWithRegex, type RegexParseContext } from '../../parsers/regex-parser.js';
import { parseWithTemplates } from '../../parsers/template-parser.js';
import { buildDraftMapperParams, draftsToShipments } from '../gemini-draft-mapper.js';
import { setOptional } from '../optional.js';

const log = createLogger('word-preprocessor');

export interface WordParseParams {
  buffer: Buffer;
  groupId: string;
  sourceMessageId: string;
  messageTimestamp?: Date | string | undefined;
  gemini: GeminiQueue;
  attachmentUrl?: string | undefined;
}

/** Convert HTML tables to structured text preserving AWB↔weight linkage. */
export function htmlTablesToStructuredText(html: string): string {
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/gi)];
  if (tables.length === 0) {
    return html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  const blocks: string[] = [];
  for (const match of tables) {
    const tableHtml = match[0] ?? '';
    const rows = [...tableHtml.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((r) => r[0] ?? '');
    const parsedRows: string[][] = [];
    for (const rowHtml of rows) {
      const cells = [...rowHtml.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) =>
        (c[1] ?? '')
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/g, ' ')
          .trim(),
      );
      if (cells.some((c) => c.length > 0)) {
        parsedRows.push(cells);
      }
    }
    if (parsedRows.length === 0) {
      continue;
    }
    const header = parsedRows[0] ?? [];
    const data = parsedRows.slice(1);
    for (const cells of data) {
      const pairs = header.map((h, i) => `${h}: ${cells[i] ?? ''}`);
      blocks.push(pairs.join('\n'));
    }
  }

  const plain = html
    .replace(/<table[\s\S]*?<\/table>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();

  return [plain, ...blocks].filter((s) => s.length > 0).join('\n\n');
}

/**
 * Word .docx: mammoth HTML (preserve tables) → template/regex → Gemini Fast fallback.
 */
export async function parseWordAttachment(params: WordParseParams): Promise<ParseResult> {
  const extracted = await mammoth.convertToHtml({ buffer: params.buffer });
  const text = htmlTablesToStructuredText(extracted.value);
  log.info({ sourceMessageId: params.sourceMessageId, chars: text.length }, 'word_html_extracted');

  const templateResult = parseWithTemplates({
    groupId: params.groupId,
    sourceMessageId: params.sourceMessageId,
    rawText: text,
    messageTimestamp: params.messageTimestamp,
  });
  if (templateResult && templateResult.shipments.length > 0) {
    const shipments = templateResult.shipments.map((s) => {
      const next: ShipmentRecord = { ...s, parserSource: 'word' };
      setOptional(next, 'attachmentUrl', params.attachmentUrl);
      return next;
    });
    return { ...templateResult, shipments, parserSource: 'word', rawText: text };
  }

  const ctx: RegexParseContext = {
    groupId: params.groupId,
    sourceMessageId: params.sourceMessageId,
    rawText: text,
  };
  setOptional(ctx, 'messageTimestamp', params.messageTimestamp);

  const regexResult = parseWithRegex(ctx);
  if (regexResult && regexResult.shipments.length > 0) {
    const shipments: ShipmentRecord[] = regexResult.shipments.map((s) => {
      const next: ShipmentRecord = { ...s, parserSource: 'word' };
      setOptional(next, 'attachmentUrl', params.attachmentUrl);
      return next;
    });
    return {
      ...regexResult,
      shipments,
      parserSource: 'word',
      rawText: text,
    };
  }

  const geminiResponse = await params.gemini.parseFreeText(
    `Parse Vietnamese air-cargo report into JSON shipments.\n${GEMINI_SHIPMENT_JSON_SCHEMA_HINT}\n${text}`,
  );
  const shipments = draftsToShipments(
    buildDraftMapperParams({
      drafts: geminiResponse.shipments,
      groupId: params.groupId,
      sourceMessageId: params.sourceMessageId,
      rawText: text,
      parserSource: 'word',
      messageTimestamp: params.messageTimestamp,
      attachmentUrl: params.attachmentUrl,
    }),
  );

  return {
    intent: 'CREATE_SHIPMENT',
    shipments,
    parserSource: 'word',
    rawText: text,
    warnings: [],
  };
}
