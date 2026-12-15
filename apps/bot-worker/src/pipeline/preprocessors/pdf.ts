import { type ParseResult } from '@a1agent/shared';
import { type GeminiQueue } from '../../ai/gemini-queue.js';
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

/**
 * Validate PDF size <= MAX_ATTACHMENT_MB, treat as multimodal Vision input.
 * Drive vault upload is represented via attachmentUrl (injected by caller).
 */
export async function parsePdfAttachment(params: PdfParseParams): Promise<ParseResult> {
  const env = getEnv();
  const maxBytes = env.MAX_ATTACHMENT_MB * 1024 * 1024;
  if (params.buffer.byteLength > maxBytes) {
    throw new Error(`PDF exceeds MAX_ATTACHMENT_MB=${env.MAX_ATTACHMENT_MB}`);
  }

  log.info(
    {
      sourceMessageId: params.sourceMessageId,
      bytes: params.buffer.byteLength,
      attachmentUrl: params.attachmentUrl ?? null,
    },
    'pdf_validated',
  );

  const prompt = [
    'Extract Vietnamese air-cargo shipment fields from this PDF as JSON {shipments:[...]}',
    params.adjacentContext ? `Adjacent chat context: ${params.adjacentContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const geminiResponse = await params.gemini.parseVision({
    prompt,
    mimeType: 'application/pdf',
    base64Data: params.buffer.toString('base64'),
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
  );

  return {
    intent: 'CREATE_SHIPMENT',
    shipments,
    parserSource: 'gemini_vision',
    rawText,
    warnings: [],
  };
}
