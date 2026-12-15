import mammoth from 'mammoth';
import { type ParseResult, type ShipmentRecord } from '@a1agent/shared';
import { type GeminiQueue } from '../../ai/gemini-queue.js';
import { createLogger } from '../../ops/logger.js';
import { parseWithRegex, type RegexParseContext } from '../../parsers/regex-parser.js';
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

/**
 * Word .docx: mammoth extracts text → Regex first → Gemini Fast only if regex misses.
 */
export async function parseWordAttachment(params: WordParseParams): Promise<ParseResult> {
  const extracted = await mammoth.extractRawText({ buffer: params.buffer });
  const text = extracted.value.trim();
  log.info({ sourceMessageId: params.sourceMessageId, chars: text.length }, 'word_text_extracted');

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
    `Parse Vietnamese air-cargo report into JSON shipments.\n${text}`,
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
