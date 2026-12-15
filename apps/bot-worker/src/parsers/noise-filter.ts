const NOISE_EXACT = new Set([
  'ok',
  'ok anh',
  'ok chị',
  'ok em',
  'dạ',
  'vâng',
  'ừ',
  'uh',
  'ừm',
  'thanks',
  'thank you',
  'cảm ơn',
  'cam on',
  'đã nhận',
  'da nhan',
]);

const NOISE_PHRASES = [
  /^đã nhận thông tin/i,
  /^cảm ơn/i,
  /^cam on/i,
  /lát .+ gửi bill/i,
  /lat .+ gui bill/i,
  /^👍+$/u,
  /^👌+$/u,
  /^🙏+$/u,
  /^😀+$/u,
  /^😂+$/u,
  /^❤+$/u,
  /^♥+$/u,
];

/**
 * Zero-AI noise filter. Returns true when the message should be ignored (not persisted).
 */
export function isNoiseMessage(rawText: string, hasAttachment = false): boolean {
  if (hasAttachment) {
    return false;
  }
  const text = rawText.trim();
  if (text.length === 0) {
    return true;
  }
  // Pure sticker / emoji-only short messages
  if (/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s]+$/u.test(text) && text.length <= 8) {
    return true;
  }
  const normalized = text.toLowerCase().replace(/\s+/g, ' ').trim();
  if (NOISE_EXACT.has(normalized)) {
    return true;
  }
  if (NOISE_PHRASES.some((re) => re.test(normalized))) {
    return true;
  }
  // Very short chatter without cargo keywords
  const hasCargoSignal =
    /\b(awb|vận đơn|van don|kiện|kien|kg|chặng|chang|chuyến bay|chuyen bay|báo hàng|bao hang|hủy|huy|sửa|sua)\b/i.test(
      text,
    ) || /\d{3}\s*-?\s*\d{4}/.test(text);
  if (!hasCargoSignal && normalized.length <= 40) {
    // Soft chatter like "Đã nhận thông tin, cảm ơn em nhé"
    if (/cảm ơn|cam on|đã nhận|da nhan|ok\b/i.test(normalized)) {
      return true;
    }
  }
  return false;
}
