import {
  DEFAULT_LSS_TEMPLATES,
  type MessageTemplate,
  type ParseResult,
  type ShipmentRecord,
} from '@a1agent/shared';
import { DailyBudgetExceededError } from '../ai/circuit-breaker.js';
import { type GeminiQueue } from '../ai/gemini-queue.js';
import {
  GEMINI_SHIPMENT_JSON_SCHEMA_HINT,
  GeminiQuotaExceededError,
  GeminiTimeoutError,
} from '../ai/gemini-types.js';
import {
  applyShipmentCancel,
  applyShipmentUpdate,
  upsertByAwb,
} from '../domain/shipment-revision.js';
import { createLogger } from '../ops/logger.js';
import { emitTelegramAlert } from '../ops/telegram-alert.js';
import { detectIntent } from '../parsers/intent-detector.js';
import { isNoiseMessage } from '../parsers/noise-filter.js';
import { parseWithRegex, type RegexParseContext } from '../parsers/regex-parser.js';
import {
  buildFewShotPromptSection,
  parseWithTemplates,
  selectFewShotTemplates,
} from '../parsers/template-parser.js';
import { buildDraftMapperParams, draftsToShipments } from './gemini-draft-mapper.js';
import { buildNeedsCheckParams, needsCheckFallback } from './needs-check.js';
import { setOptional } from './optional.js';
import { parseExcelAttachment, type ExcelParseParams } from './preprocessors/excel.js';
import { parseImageAttachment, type ImageParseParams } from './preprocessors/image.js';
import { parsePdfAttachment, type PdfParseParams } from './preprocessors/pdf.js';
import { parseWordAttachment, type WordParseParams } from './preprocessors/word.js';

const log = createLogger('parse-pipeline');

type AttachmentKind = 'none' | 'excel' | 'word' | 'image' | 'pdf';

interface IncomingMessage {
  groupId: string;
  sourceMessageId: string;
  rawText: string;
  messageTimestamp?: Date | string | undefined;
  quoteMessageId?: string | undefined;
  attachmentKind?: AttachmentKind | undefined;
  attachmentBuffer?: Buffer | undefined;
  attachmentMimeType?: string | undefined;
  attachmentUrl?: string | undefined;
  adjacentContext?: string | undefined;
}

export interface PipelineDeps {
  gemini: GeminiQueue;
  templates?: MessageTemplate[];
  findByAwb?: (key: {
    groupId: string;
    flightDate: string;
    awbNumber: string;
  }) => ShipmentRecord | undefined;
  findByMessageId?: (sourceMessageId: string) => ShipmentRecord | undefined;
  findByAwbSuffix?: (key: { groupId: string; suffix: string }) => ShipmentRecord | undefined;
}

async function parseFreeFormWithGemini(
  msg: IncomingMessage,
  gemini: GeminiQueue,
  templates: MessageTemplate[],
): Promise<ParseResult> {
  const fewShot = selectFewShotTemplates(msg.groupId, templates, 3);
  const fewShotSection = buildFewShotPromptSection(fewShot);
  const response = await gemini.parseFreeText(
    [
      'Parse Vietnamese air-cargo Zalo message into JSON shipments.',
      GEMINI_SHIPMENT_JSON_SCHEMA_HINT,
      fewShotSection,
      `Message:\n${msg.rawText}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
  );
  const shipments = draftsToShipments(
    buildDraftMapperParams({
      drafts: response.shipments,
      groupId: msg.groupId,
      sourceMessageId: msg.sourceMessageId,
      rawText: msg.rawText,
      parserSource: 'gemini_fast',
      messageTimestamp: msg.messageTimestamp,
      attachmentUrl: msg.attachmentUrl,
    }),
  );
  return {
    intent: 'CREATE_SHIPMENT',
    shipments,
    parserSource: 'gemini_fast',
    rawText: msg.rawText,
    warnings: [],
  };
}

function resolveExistingByHint(
  msg: IncomingMessage,
  deps: PipelineDeps,
  awbHint: string | null,
): ShipmentRecord | undefined {
  if (msg.quoteMessageId && deps.findByMessageId) {
    const byQuote = deps.findByMessageId(msg.quoteMessageId);
    if (byQuote) {
      return byQuote;
    }
  }
  if (!awbHint || !deps.findByAwbSuffix) {
    return undefined;
  }
  const digits = awbHint.replace(/\D/g, '');
  const suffix = digits.length >= 4 ? digits.slice(-4) : digits;
  return deps.findByAwbSuffix({ groupId: msg.groupId, suffix });
}

function extractErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  if ('status' in err && Number.isFinite(Number((err as { status: unknown }).status))) {
    return Number((err as { status: unknown }).status);
  }
  if ('statusCode' in err && Number.isFinite(Number((err as { statusCode: unknown }).statusCode))) {
    return Number((err as { statusCode: unknown }).statusCode);
  }
  return undefined;
}

function classifyPipelineError(
  err: unknown,
  sourceMessageId: string,
): { code: string; alertMessage?: string } {
  if (err instanceof DailyBudgetExceededError) {
    return {
      code: 'AI_DAILY_BUDGET_EXCEEDED',
      alertMessage: `A1Agent: AI_DAILY_BUDGET_EXCEEDED for message ${sourceMessageId}`,
    };
  }
  if (err instanceof GeminiQuotaExceededError) {
    return {
      code: 'AI_QUOTA_EXCEEDED_MANUAL_REVIEW',
      alertMessage: `A1Agent: AI_QUOTA_EXCEEDED_MANUAL_REVIEW for message ${sourceMessageId}`,
    };
  }
  if (err instanceof GeminiTimeoutError) {
    return { code: 'AI_TIMEOUT' };
  }

  const status = extractErrorStatus(err);
  const rawMsg = err instanceof Error ? err.message : String(err);

  if (status === 404 || /\b404\b|NOT_FOUND|no longer available|not found/i.test(rawMsg)) {
    return {
      code: 'AI_MODEL_NOT_FOUND',
      alertMessage: `A1Agent: AI_MODEL_NOT_FOUND (HTTP 404) — kiểm tra cấu hình GEMINI_MODEL_* (msg=${sourceMessageId})`,
    };
  }
  if (
    status === 401 ||
    status === 403 ||
    /\b401\b|\b403\b|UNAUTHENTICATED|PERMISSION_DENIED|API_KEY_INVALID|API key not valid/i.test(
      rawMsg,
    )
  ) {
    return {
      code: 'AI_AUTH_ERROR',
      alertMessage: `A1Agent: AI_AUTH_ERROR (HTTP ${status ?? '401/403'}) — kiểm tra GEMINI_API_KEY (msg=${sourceMessageId})`,
    };
  }
  if (status === 429 || /\b429\b|RESOURCE_EXHAUSTED/i.test(rawMsg)) {
    return {
      code: 'AI_QUOTA_EXCEEDED_MANUAL_REVIEW',
      alertMessage: `A1Agent: AI_QUOTA_EXCEEDED_MANUAL_REVIEW for message ${sourceMessageId}`,
    };
  }
  if (rawMsg.includes('PDF_INVALID_MAGIC_BYTES')) {
    return { code: 'PDF_INVALID_MAGIC_BYTES' };
  }
  if (/exceeds (?:MAX_ATTACHMENT_MB|absolute max)/i.test(rawMsg)) {
    return { code: 'ATTACHMENT_TOO_LARGE' };
  }
  if (
    err instanceof SyntaxError ||
    (err instanceof Error && err.name === 'ZodError') ||
    /Unexpected token|JSON/i.test(rawMsg)
  ) {
    return { code: 'AI_PARSE_ERROR' };
  }
  if (
    (status !== undefined && status >= 400) ||
    rawMsg.trim().startsWith('{') ||
    /gemini|ApiError/i.test(rawMsg)
  ) {
    return { code: 'AI_API_ERROR' };
  }
  return { code: 'PARSE_PIPELINE_FAILURE' };
}

/**
 * Hybrid parse pipeline: Noise → Intent → Regex → Gemini / Attachments.
 * Never crashes the worker on Gemini quota — falls back to NEEDS_CHECK.
 */
export async function runParsePipeline(
  msg: IncomingMessage,
  deps: PipelineDeps,
): Promise<ParseResult> {
  const hasAttachment = Boolean(msg.attachmentBuffer) && msg.attachmentKind !== 'none';

  if (isNoiseMessage(msg.rawText, hasAttachment)) {
    return {
      intent: 'NOISE',
      shipments: [],
      parserSource: 'noise',
      rawText: msg.rawText,
      warnings: [],
    };
  }

  try {
    if (msg.attachmentKind === 'excel' && msg.attachmentBuffer) {
      const excelParams: ExcelParseParams = {
        buffer: msg.attachmentBuffer,
        groupId: msg.groupId,
        sourceMessageId: msg.sourceMessageId,
        gemini: deps.gemini,
      };
      setOptional(excelParams, 'messageTimestamp', msg.messageTimestamp);
      setOptional(excelParams, 'attachmentUrl', msg.attachmentUrl);
      const excel = await parseExcelAttachment(excelParams);
      return {
        intent: 'CREATE_SHIPMENT',
        shipments: excel.shipments,
        parserSource: 'excel',
        rawText: msg.rawText,
        warnings: [],
      };
    }

    if (msg.attachmentKind === 'word' && msg.attachmentBuffer) {
      const wordParams: WordParseParams = {
        buffer: msg.attachmentBuffer,
        groupId: msg.groupId,
        sourceMessageId: msg.sourceMessageId,
        gemini: deps.gemini,
      };
      setOptional(wordParams, 'messageTimestamp', msg.messageTimestamp);
      setOptional(wordParams, 'attachmentUrl', msg.attachmentUrl);
      return parseWordAttachment(wordParams);
    }

    if (msg.attachmentKind === 'image' && msg.attachmentBuffer) {
      const imageParams: ImageParseParams = {
        buffer: msg.attachmentBuffer,
        groupId: msg.groupId,
        sourceMessageId: msg.sourceMessageId,
        gemini: deps.gemini,
      };
      setOptional(imageParams, 'messageTimestamp', msg.messageTimestamp);
      setOptional(imageParams, 'attachmentUrl', msg.attachmentUrl);
      setOptional(imageParams, 'adjacentContext', msg.adjacentContext);
      setOptional(imageParams, 'mimeType', msg.attachmentMimeType);
      return parseImageAttachment(imageParams);
    }

    if (msg.attachmentKind === 'pdf' && msg.attachmentBuffer) {
      const pdfParams: PdfParseParams = {
        buffer: msg.attachmentBuffer,
        groupId: msg.groupId,
        sourceMessageId: msg.sourceMessageId,
        gemini: deps.gemini,
      };
      setOptional(pdfParams, 'messageTimestamp', msg.messageTimestamp);
      setOptional(pdfParams, 'attachmentUrl', msg.attachmentUrl);
      setOptional(pdfParams, 'adjacentContext', msg.adjacentContext);
      return parsePdfAttachment(pdfParams);
    }

    const intent = detectIntent(msg.rawText, {
      hasQuoteMessage: Boolean(msg.quoteMessageId),
    });

    if (intent.intent === 'NEEDS_CHECK') {
      return needsCheckFallback(
        buildNeedsCheckParams({
          groupId: msg.groupId,
          sourceMessageId: msg.sourceMessageId,
          rawText: msg.rawText,
          reason: intent.reason,
          messageTimestamp: msg.messageTimestamp,
          attachmentUrl: msg.attachmentUrl,
        }),
      );
    }

    if (intent.intent === 'CANCEL_SHIPMENT') {
      const found = resolveExistingByHint(msg, deps, intent.awbHint);
      if (!found) {
        return needsCheckFallback(
          buildNeedsCheckParams({
            groupId: msg.groupId,
            sourceMessageId: msg.sourceMessageId,
            rawText: msg.rawText,
            reason: 'UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND',
            messageTimestamp: msg.messageTimestamp,
          }),
        );
      }
      const cancelled = applyShipmentCancel({
        existing: found,
        sourceMessageId: msg.sourceMessageId,
        reasonVi: 'Tin nhắn hủy vận đơn từ Zalo',
      });
      return {
        intent: 'CANCEL_SHIPMENT',
        shipments: [cancelled],
        parserSource: 'regex',
        rawText: msg.rawText,
        warnings: [],
      };
    }

    if (intent.intent === 'UPDATE_SHIPMENT') {
      const existing = resolveExistingByHint(msg, deps, intent.awbHint);
      if (!existing) {
        return needsCheckFallback(
          buildNeedsCheckParams({
            groupId: msg.groupId,
            sourceMessageId: msg.sourceMessageId,
            rawText: msg.rawText,
            reason: 'UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND',
            messageTimestamp: msg.messageTimestamp,
          }),
        );
      }
      const updated = applyShipmentUpdate({
        existing,
        detection: intent,
        sourceMessageId: msg.sourceMessageId,
        reasonVi: 'Tin nhắn đã sửa — cập nhật kiện/cân/phí',
      });
      return {
        intent: 'UPDATE_SHIPMENT',
        shipments: [updated],
        parserSource: 'regex',
        rawText: msg.rawText,
        warnings: [],
      };
    }

    const templates = deps.templates ?? DEFAULT_LSS_TEMPLATES;
    const templateResult = parseWithTemplates({
      groupId: msg.groupId,
      sourceMessageId: msg.sourceMessageId,
      rawText: msg.rawText,
      messageTimestamp: msg.messageTimestamp,
      templates,
    });
    if (templateResult) {
      return mergeIfNeeded(templateResult, deps);
    }

    const regexCtx: RegexParseContext = {
      groupId: msg.groupId,
      sourceMessageId: msg.sourceMessageId,
      rawText: msg.rawText,
    };
    setOptional(regexCtx, 'messageTimestamp', msg.messageTimestamp);
    const regexResult = parseWithRegex(regexCtx);
    if (regexResult) {
      return mergeIfNeeded(regexResult, deps);
    }

    return await parseFreeFormWithGemini(msg, deps.gemini, templates);
  } catch (err) {
    const classified = classifyPipelineError(err, msg.sourceMessageId);
    log.error(
      {
        err,
        reasonCode: classified.code,
        groupId: msg.groupId,
        sourceMessageId: msg.sourceMessageId,
      },
      'parse_pipeline_error',
    );

    if (classified.alertMessage) {
      await emitTelegramAlert(classified.alertMessage);
    }

    return needsCheckFallback(
      buildNeedsCheckParams({
        groupId: msg.groupId,
        sourceMessageId: msg.sourceMessageId,
        rawText: msg.rawText,
        reason: classified.code,
        messageTimestamp: msg.messageTimestamp,
        attachmentUrl: msg.attachmentUrl,
      }),
    );
  }
}

function mergeIfNeeded(result: ParseResult, deps: PipelineDeps): ParseResult {
  if (!deps.findByAwb) {
    return result;
  }
  const merged: ShipmentRecord[] = [];
  for (const incoming of result.shipments) {
    const existing = deps.findByAwb({
      groupId: incoming.groupId,
      flightDate: incoming.flightDate,
      awbNumber: incoming.awbNumber,
    });
    const { record } = upsertByAwb({
      existing,
      incoming,
      reasonVi: 'IMPLICIT_OVERWRITE_NEW_MESSAGE',
    });
    merged.push(record);
  }
  const anyUpdated = merged.some((s) => s.status === 'UPDATED');
  return {
    ...result,
    intent: anyUpdated ? 'UPDATE_SHIPMENT' : result.intent,
    shipments: merged,
  };
}
