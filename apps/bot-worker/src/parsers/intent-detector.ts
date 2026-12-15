import { normalizeAwb, parseVndAmount, type ParseIntent } from '@a1agent/shared';

export interface IntentDetection {
  intent: ParseIntent;
  awbHint: string | null;
  piecesHint: number | null;
  weightHint: number | null;
  securityFeeHint: number | null;
  reason: string;
}

export interface DetectIntentOptions {
  /** When true, a reply edit without AWB can still resolve via quoted message. */
  hasQuoteMessage?: boolean;
}

/**
 * Detect UPDATE / CANCEL / ambiguous edit intents before full parse.
 */
export function detectIntent(rawText: string, options: DetectIntentOptions = {}): IntentDetection {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  const awbMatch =
    text.match(/(?:bill|awb|vận đơn|van don)\s*:?\s*(\d{3}\s*-?\s*[\d\s]+)/i) ??
    text.match(/(\d{3}\s*-\s*\d{4}\s*\d{4})/) ??
    text.match(/(?:bill|awb)\s+(\d{3,4})\b/i);

  let awbHint: string | null = null;
  if (awbMatch?.[1]) {
    const candidate = awbMatch[1].trim();
    awbHint = candidate.length >= 8 ? normalizeAwb(candidate) : candidate.replace(/\D/g, '');
  }

  const piecesMatch = text.match(/(\d+)\s*(?:kiện|kien)\b/i);
  const weightMatch = text.match(/(\d+[.,]?\d*)\s*(?:kg|ký|ky|kgs)\b/i);
  const feeMatch = text.match(
    /(\d+[.,]?\d*\s*(?:k|tr)|[\d.,]+)\s*(?:an ninh|phụ phí|xu ly|xử lý)/i,
  );

  const piecesHint = piecesMatch?.[1] ? Number.parseInt(piecesMatch[1], 10) : null;
  const weightHint = weightMatch?.[1] ? Number.parseFloat(weightMatch[1].replace(',', '.')) : null;

  let securityFeeHint: number | null = null;
  if (feeMatch?.[1]) {
    securityFeeHint = parseVndAmount(feeMatch[1]);
  }

  if (/hủy|huỷ|cancel/i.test(lower)) {
    return {
      intent: 'CANCEL_SHIPMENT',
      awbHint,
      piecesHint,
      weightHint,
      securityFeeHint,
      reason: 'Phát hiện từ khóa hủy vận đơn',
    };
  }

  const isEdit = /sửa|sua|đổi lại|doi lai|chỉnh|chinh|thành\s+\d+\s*kiện|thanh\s+\d+\s*kien/i.test(
    lower,
  );

  if (isEdit) {
    const hasAwbSignal = Boolean(awbHint && awbHint.length >= 3) || /\d{3}\s*-/.test(text);
    if (!hasAwbSignal && !options.hasQuoteMessage) {
      return {
        intent: 'NEEDS_CHECK',
        awbHint: null,
        piecesHint,
        weightHint,
        securityFeeHint,
        reason: 'Sửa đơn mơ hồ — thiếu số AWB và không có tin reply',
      };
    }
    return {
      intent: 'UPDATE_SHIPMENT',
      awbHint,
      piecesHint,
      weightHint,
      securityFeeHint,
      reason: 'Phát hiện chỉnh sửa kiện/cân/phí',
    };
  }

  return {
    intent: 'CREATE_SHIPMENT',
    awbHint,
    piecesHint,
    weightHint,
    securityFeeHint,
    reason: 'Mặc định tạo mới',
  };
}
