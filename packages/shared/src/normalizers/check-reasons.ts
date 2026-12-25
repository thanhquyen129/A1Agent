const AI_UNREADABLE_FALLBACK_VI = 'AI chưa tự đọc được tin này — bấm Xem tin gốc để đối chiếu';
const GENERIC_CHECK_REASON_VI = 'Cần đối chiếu lại với tin nhắn gốc';
const TEMPORARY_AWB_LABEL_VI = 'Chưa nhận diện được AWB';

const CHECK_REASON_LABELS_VI: Record<string, string> = {
  IMPLICIT_OVERWRITE_NEW_MESSAGE: 'Đã cập nhật theo tin nhắn mới',
  AI_DAILY_BUDGET_EXCEEDED: 'Đã chạm hạn mức AI hôm nay — cần kiểm tra thủ công',
  AI_QUOTA_EXCEEDED_MANUAL_REVIEW: AI_UNREADABLE_FALLBACK_VI,
  AI_MODEL_NOT_FOUND: AI_UNREADABLE_FALLBACK_VI,
  AI_AUTH_ERROR: AI_UNREADABLE_FALLBACK_VI,
  AI_TIMEOUT: AI_UNREADABLE_FALLBACK_VI,
  AI_PARSE_ERROR: AI_UNREADABLE_FALLBACK_VI,
  AI_API_ERROR: AI_UNREADABLE_FALLBACK_VI,
  PARSE_PIPELINE_FAILURE: AI_UNREADABLE_FALLBACK_VI,
  UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND:
    'Không tìm thấy vận đơn cũ cần sửa/hủy — cần đối chiếu thủ công',
  PDF_LARGE_PAGE_COUNT_VERIFY: 'Tệp PDF nhiều trang — cần kiểm tra lại đủ số dòng',
  PDF_INVALID_MAGIC_BYTES: 'Tệp PDF không hợp lệ — cần kiểm tra tệp gốc',
  ATTACHMENT_TOO_LARGE: 'Tệp đính kèm vượt giới hạn dung lượng — cần kiểm tra tệp gốc',
  ATTACHMENT_MIME_UNSUPPORTED: 'Định dạng tệp đính kèm chưa được hỗ trợ',
  ATTACHMENT_UPLOAD_FAILED: 'Chưa lưu được chứng từ lên Google Drive — cần kiểm tra lại',
  GDRIVE_TIMEOUT: 'Kết nối Google Drive tạm chậm — cần kiểm tra lại chứng từ',
  OCR_BLURRY: 'Ảnh chứng từ bị mờ — cần kiểm tra lại số liệu',
  USER_CANCEL: 'Hủy vận đơn theo yêu cầu từ Zalo',
  TEMPLATE_PREVIEW_NO_AWB: 'Không tìm thấy số vận đơn (AWB) trong tin nhắn',
  MANUAL: 'Đã chỉnh sửa thủ công',
};

const UPPER_SNAKE_CODE_RE = /^[A-Z0-9]+(?:_[A-Z0-9]+)+$/;
const RAW_API_ERROR_RE =
  /models\/gemini|\bApiError\b|\bGemini\s+HTTP\s+\d{3}\b|\b(?:NOT_FOUND|PERMISSION_DENIED|RESOURCE_EXHAUSTED|UNAUTHENTICATED|INVALID_ARGUMENT)\b/i;

function looksLikeRawApiError(trimmed: string): boolean {
  if (
    trimmed.startsWith('{') &&
    (trimmed.includes('"error"') || trimmed.includes('"code"') || trimmed.includes('"status"'))
  ) {
    return true;
  }
  return RAW_API_ERROR_RE.test(trimmed);
}

/**
 * Deduplicate checkReasons preserving first-seen order while trimming blank entries.
 */
export function dedupeCheckReasons(reasons: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of reasons) {
    const clean = raw.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

/**
 * Convert an internal reason code or raw API error string into friendly Vietnamese for ops staff.
 */
export function formatCheckReasonVi(reason: string): string {
  const trimmed = reason.trim();
  if (!trimmed) return '';
  const exact = CHECK_REASON_LABELS_VI[trimmed];
  if (exact) return exact;
  if (looksLikeRawApiError(trimmed)) return AI_UNREADABLE_FALLBACK_VI;
  if (UPPER_SNAKE_CODE_RE.test(trimmed)) return GENERIC_CHECK_REASON_VI;
  return trimmed;
}

/**
 * Convert and deduplicate a list of checkReasons for Web Portal and Excel display.
 */
export function formatCheckReasonsVi(reasons: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of reasons) {
    const label = formatCheckReasonVi(raw);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push(label);
  }
  return out;
}

interface AwbDisplayVi {
  label: string;
  shortRef: string | null;
  isTemporary: boolean;
}

/**
 * Normalize temporary fallback AWB ids (`NEEDS_CHECK-...`) into a friendly Vietnamese label.
 */
export function formatAwbDisplayVi(awbNumber: string): AwbDisplayVi {
  const trimmed = awbNumber.trim();
  if (!/^NEEDS_CHECK-/i.test(trimmed)) {
    return { label: trimmed, shortRef: null, isTemporary: false };
  }
  const suffix = trimmed.slice('NEEDS_CHECK-'.length).trim();
  const shortRef = suffix ? `#${suffix.slice(-6)}` : null;
  return {
    label: TEMPORARY_AWB_LABEL_VI,
    shortRef,
    isTemporary: true,
  };
}

const INFRA_ERROR_RE =
  /FAILED_PRECONDITION|requires an index|console\.firebase\.google\.com|PERMISSION_DENIED|UNAUTHENTICATED|DEADLINE_EXCEEDED|UNAVAILABLE|invalid_grant|ZALO_SEND_CIRCUIT_OPEN|Zalo API not initialized/i;

const TECHNICAL_ERROR_RE =
  /https?:\/\/|^\d+\s+[A-Z_]{3,}|Error:|TypeError:|RangeError:|ECONNRESET|ETIMEDOUT|ENOTFOUND|stack|grpc/i;

/**
 * Detect whether a command execution error indicates an infrastructure/service problem
 * warranting a Telegram alert to the tech team.
 */
export function isInfraBotCommandError(rawError: string): boolean {
  return INFRA_ERROR_RE.test(rawError);
}

/**
 * Convert raw backend/Firestore/Zalo errors in Settings tabs into concise Vietnamese for non-tech staff.
 * Never exposes Firebase Console URLs, gRPC codes, or raw JSON stack strings.
 */
export function formatBotCommandErrorVi(rawError: string | null | undefined): string {
  const trimmed = (rawError ?? '').trim();
  if (!trimmed) {
    return 'Chưa thực hiện được yêu cầu. Vui lòng thử lại.';
  }
  if (/FAILED_PRECONDITION|requires an index|console\.firebase\.google\.com/i.test(trimmed)) {
    return 'Hệ thống cơ sở dữ liệu đang cập nhật chỉ mục — vui lòng thử lại sau ít phút hoặc báo kỹ thuật.';
  }
  if (/PERMISSION_DENIED|UNAUTHENTICATED/i.test(trimmed)) {
    return 'Thiếu quyền truy cập dịch vụ dữ liệu — vui lòng báo kỹ thuật kiểm tra.';
  }
  if (/ZALO_DAILY_QUOTA_EXCEEDED/i.test(trimmed)) {
    return 'Đã đạt hạn mức gửi tin an toàn hôm nay — tự động mở lại vào 00:00 ngày mai.';
  }
  if (/ZALO_SEND_CIRCUIT_OPEN|Zalo API not initialized|ZALO_SEND_FILE_EMPTY/i.test(trimmed)) {
    return 'Kết nối Zalo tạm gián đoạn — vui lòng kiểm tra trạng thái bot và thử lại sau.';
  }
  if (/GDRIVE|invalid_grant|oauth|google drive/i.test(trimmed)) {
    return 'Không kết nối được Google Drive — vui lòng báo kỹ thuật kiểm tra.';
  }
  if (
    /ETIMEDOUT|ECONNRESET|ENOTFOUND|DEADLINE_EXCEEDED|UNAVAILABLE|timeout|network/i.test(trimmed)
  ) {
    return 'Kết nối mạng tạm thời bị gián đoạn — vui lòng thử lại sau vài giây.';
  }
  if (
    looksLikeRawApiError(trimmed) ||
    TECHNICAL_ERROR_RE.test(trimmed) ||
    UPPER_SNAKE_CODE_RE.test(trimmed)
  ) {
    return 'Hệ thống gặp sự cố kỹ thuật tạm thời — đã ghi nhận nhật ký, vui lòng thử lại sau.';
  }
  return trimmed;
}
