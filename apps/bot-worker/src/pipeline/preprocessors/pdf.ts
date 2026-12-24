import { dedupeCheckReasons, type ParseResult } from '@a1agent/shared';
import { type GeminiQueue } from '../../ai/gemini-queue.js';
import { GEMINI_SHIPMENT_JSON_SCHEMA_HINT } from '../../ai/gemini-types.js';
import { getEnv } from '../../config/env.js';
import { createLogger } from '../../ops/logger.js';
import { buildDraftMapperParams, draftsToShipments } from '../gemini-draft-mapper.js';

const log = createLogger('pdf-preprocessor');

export interface PdfParseParams {
  buffer: Buffer;
  groupId: string;
  sourceMessageId: string;
  messageTimestamp?: Date | string | undefined;
  adjacentContext?: string | undefined;
  gemini: GeminiQueue;
  attachmentUrl?: string | undefined;
}

export function isPdfMagic(buffer: Buffer): boolean {
  return buffer.length >= 5 && buffer.subarray(0, 5).toString('utf8') === '%PDF-';
}

/** Rough page count estimate from /Type /Page occurrences (excluding /Pages). */
export function estimatePdfPageCount(buffer: Buffer): number {
  const text = buffer.toString('latin1');
  const matches = text.match(/\/Type\s*\/Page(?!s)\b/g);
  return matches?.length ?? 0;
}

/**
 * Validate PDF magic + size; vision parse via dual-mode Gemini transport.
 */
export async function parsePdfAttachment(params: PdfParseParams): Promise<ParseResult> {
  const env = getEnv();
  if (!isPdfMagic(params.buffer)) {
    throw new Error('PDF_INVALID_MAGIC_BYTES');
  }
  const maxBytes = env.MAX_ATTACHMENT_MB * 1024 * 1024;
  if (params.buffer.byteLength > maxBytes) {
    throw new Error(`PDF exceeds MAX_ATTACHMENT_MB=${env.MAX_ATTACHMENT_MB}`);
  }

  const pageCount = estimatePdfPageCount(params.buffer);
  const checkExtra: string[] = [];
  if (pageCount > 20) {
    checkExtra.push('PDF_LARGE_PAGE_COUNT_VERIFY');
  }

  log.info(
    {
      sourceMessageId: params.sourceMessageId,
      bytes: params.buffer.byteLength,
      pageCount,
      attachmentUrl: params.attachmentUrl ?? null,
    },
    'pdf_validated',
  );

  const prompt = [
    'Extract Vietnamese air-cargo shipment fields from this PDF as JSON.',
    GEMINI_SHIPMENT_JSON_SCHEMA_HINT,
    params.adjacentContext ? `Adjacent chat context: ${params.adjacentContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const geminiResponse = await params.gemini.parseVision({
    prompt,
    mimeType: 'application/pdf',
    data: params.buffer,
  });

  const rawText = params.adjacentContext ?? '[pdf attachment]';
  const shipments = draftsToShipments(
    buildDraftMapperParams({
      drafts: geminiResponse.shipments,
      groupId: params.groupId,
      sourceMessageId: params.sourceMessageId,
      rawText,
      parserSource: 'gemini_vision',
      messageTimestamp: params.messageTimestamp,
      attachmentUrl: params.attachmentUrl,
    }),
  ).map((s) => ({
    ...s,
    checkReasons: dedupeCheckReasons([...s.checkReasons, ...checkExtra]),
    status: checkExtra.length > 0 ? ('NEEDS_CHECK' as const) : s.status,
  }));

  return {
    intent: 'CREATE_SHIPMENT',
    shipments,
    parserSource: 'gemini_vision',
    rawText,
    warnings: checkExtra,
  };
}
