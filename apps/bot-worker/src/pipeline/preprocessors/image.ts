import sharp from 'sharp';
import { type ParseResult } from '@a1agent/shared';
import { type GeminiQueue } from '../../ai/gemini-queue.js';
import { GEMINI_SHIPMENT_JSON_SCHEMA_HINT } from '../../ai/gemini-types.js';
import { getEnv } from '../../config/env.js';
import { createLogger } from '../../ops/logger.js';
import { buildDraftMapperParams, draftsToShipments } from '../gemini-draft-mapper.js';
import { buildNeedsCheckParams, needsCheckFallback } from '../needs-check.js';

const log = createLogger('image-preprocessor');

const MAX_EDGE_PX = 1600;
const MAX_BYTES = Math.floor(1.5 * 1024 * 1024);

export interface ImageParseParams {
  buffer: Buffer;
  mimeType?: string | undefined;
  groupId: string;
  sourceMessageId: string;
  messageTimestamp?: Date | string | undefined;
  adjacentContext?: string | undefined;
  gemini: GeminiQueue;
  attachmentUrl?: string | undefined;
}

/**
 * Optimize image (<=1600px / <1.5MB) then send multimodal to Gemini Vision.
 */
export async function optimizeImageForVision(buffer: Buffer): Promise<{
  buffer: Buffer;
  mimeType: string;
}> {
  let pipeline = sharp(buffer).rotate().resize({
    width: MAX_EDGE_PX,
    height: MAX_EDGE_PX,
    fit: 'inside',
    withoutEnlargement: true,
  });

  let out = await pipeline.jpeg({ quality: 80 }).toBuffer();
  let quality = 80;
  while (out.byteLength > MAX_BYTES && quality > 40) {
    quality -= 10;
    pipeline = sharp(buffer).rotate().resize({
      width: MAX_EDGE_PX,
      height: MAX_EDGE_PX,
      fit: 'inside',
      withoutEnlargement: true,
    });
    out = await pipeline.jpeg({ quality }).toBuffer();
  }
  return { buffer: out, mimeType: 'image/jpeg' };
}

export async function parseImageAttachment(params: ImageParseParams): Promise<ParseResult> {
  const env = getEnv();
  if (params.buffer.byteLength > env.MAX_ATTACHMENT_MB * 1024 * 1024) {
    throw new Error(`Image exceeds MAX_ATTACHMENT_MB=${env.MAX_ATTACHMENT_MB}`);
  }

  const optimized = await optimizeImageForVision(params.buffer);
  log.info(
    {
      sourceMessageId: params.sourceMessageId,
      originalBytes: params.buffer.byteLength,
      optimizedBytes: optimized.buffer.byteLength,
    },
    'image_optimized',
  );

  const prompt = [
    'Extract Vietnamese air-cargo shipment fields from this image as JSON.',
    GEMINI_SHIPMENT_JSON_SCHEMA_HINT,
    params.adjacentContext ? `Adjacent chat context: ${params.adjacentContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const geminiResponse = await params.gemini.parseVision({
    prompt,
    mimeType: optimized.mimeType,
    data: optimized.buffer,
  });

  const rawText = params.adjacentContext?.trim() || '[image attachment]';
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

  if (shipments.length === 0) {
    return needsCheckFallback(
      buildNeedsCheckParams({
        groupId: params.groupId,
        sourceMessageId: params.sourceMessageId,
        rawText,
        reason: 'OCR_BLURRY',
        messageTimestamp: params.messageTimestamp,
        attachmentUrl: params.attachmentUrl,
      }),
    );
  }

  return {
    intent: 'CREATE_SHIPMENT',
    shipments,
    parserSource: 'gemini_vision',
    rawText,
    warnings: [],
  };
}
