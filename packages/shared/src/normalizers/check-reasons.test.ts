import { describe, expect, it } from 'vitest';
import {
  dedupeCheckReasons,
  formatAwbDisplayVi,
  formatBotCommandErrorVi,
  formatCheckReasonVi,
  formatCheckReasonsVi,
  isInfraBotCommandError,
} from './check-reasons.js';

describe('check-reasons normalizer & Vietnamese display formatter', () => {
  it('deduplicates reasons preserving order and trimming empty strings', () => {
    expect(
      dedupeCheckReasons([
        'IMPLICIT_OVERWRITE_NEW_MESSAGE',
        '  ',
        'IMPLICIT_OVERWRITE_NEW_MESSAGE',
        'OCR_BLURRY',
        'OCR_BLURRY ',
      ]),
    ).toEqual(['IMPLICIT_OVERWRITE_NEW_MESSAGE', 'OCR_BLURRY']);
  });

  it('translates known internal codes to natural Vietnamese', () => {
    expect(formatCheckReasonVi('IMPLICIT_OVERWRITE_NEW_MESSAGE')).toBe(
      'Đã cập nhật theo tin nhắn mới',
    );
    expect(formatCheckReasonVi('AI_DAILY_BUDGET_EXCEEDED')).toContain('hạn mức AI');
    expect(formatCheckReasonVi('UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND')).toContain(
      'Không tìm thấy vận đơn cũ',
    );
    expect(formatCheckReasonVi('PDF_LARGE_PAGE_COUNT_VERIFY')).toContain('PDF nhiều trang');
    expect(formatCheckReasonVi('ATTACHMENT_UPLOAD_FAILED')).toContain('Google Drive');
    expect(formatCheckReasonVi('')).toBe('');
  });

  it('hides raw JSON Gemini API errors behind friendly Vietnamese text', () => {
    const raw404 =
      '{"error":{"code":404,"message":"This model models/gemini-2.5-flash is no longer available to new users.","status":"NOT_FOUND"}}';
    expect(formatCheckReasonVi(raw404)).toBe(
      'AI chưa tự đọc được tin này — bấm Xem tin gốc để đối chiếu',
    );
    expect(formatCheckReasonVi('Gemini HTTP 503 service unavailable')).toBe(
      'AI chưa tự đọc được tin này — bấm Xem tin gốc để đối chiếu',
    );
    expect(formatCheckReasonVi('AI_MODEL_NOT_FOUND')).toBe(
      'AI chưa tự đọc được tin này — bấm Xem tin gốc để đối chiếu',
    );
  });

  it('never leaks unknown UPPER_SNAKE_CASE codes and keeps Vietnamese strings intact', () => {
    expect(formatCheckReasonVi('SOME_FUTURE_INTERNAL_FLAG')).toBe(
      'Cần đối chiếu lại với tin nhắn gốc',
    );
    expect(formatCheckReasonVi('Thiếu trọng lượng — cần đối chiếu thủ công')).toBe(
      'Thiếu trọng lượng — cần đối chiếu thủ công',
    );
  });

  it('deduplicates after translation when multiple codes map to the same Vietnamese message', () => {
    expect(
      formatCheckReasonsVi([
        'IMPLICIT_OVERWRITE_NEW_MESSAGE',
        'IMPLICIT_OVERWRITE_NEW_MESSAGE',
        'AI_MODEL_NOT_FOUND',
        '{"error":{"code":404,"status":"NOT_FOUND"}}',
        ' ',
      ]),
    ).toEqual([
      'Đã cập nhật theo tin nhắn mới',
      'AI chưa tự đọc được tin này — bấm Xem tin gốc để đối chiếu',
    ]);
  });

  it('formats temporary NEEDS_CHECK-* AWBs nicely while keeping real AWBs unchanged', () => {
    expect(formatAwbDisplayVi('809-20125851')).toEqual({
      label: '809-20125851',
      shortRef: null,
      isTemporary: false,
    });
    expect(formatAwbDisplayVi('NEEDS_CHECK-8633979435124')).toEqual({
      label: 'Chưa nhận diện được AWB',
      shortRef: '#435124',
      isTemporary: true,
    });
    expect(formatAwbDisplayVi('NEEDS_CHECK-')).toEqual({
      label: 'Chưa nhận diện được AWB',
      shortRef: null,
      isTemporary: true,
    });
  });

  it('formats raw infrastructure/Firestore/Zalo errors for Settings tabs in clean Vietnamese', () => {
    const rawIndexErr =
      '9 FAILED_PRECONDITION: The query requires an index. You can create it here: https://console.firebase.google.com/v1/r/project/lssagent/firestore/indexes?create_composite=abc';
    expect(isInfraBotCommandError(rawIndexErr)).toBe(true);
    expect(formatBotCommandErrorVi(rawIndexErr)).toContain('chỉ mục');
    expect(formatBotCommandErrorVi(rawIndexErr)).not.toContain('console.firebase.google.com');
    expect(formatBotCommandErrorVi(rawIndexErr)).not.toContain('FAILED_PRECONDITION');

    expect(formatBotCommandErrorVi('7 PERMISSION_DENIED: missing perms')).toContain('quyền');
    expect(formatBotCommandErrorVi('ZALO_SEND_CIRCUIT_OPEN')).toContain('Zalo');
    expect(formatBotCommandErrorVi('GDRIVE invalid_grant')).toContain('Google Drive');
    expect(formatBotCommandErrorVi('ETIMEDOUT while fetching')).toContain('mạng');
    expect(formatBotCommandErrorVi('13 INTERNAL: https://internal.local/err')).toContain(
      'sự cố kỹ thuật',
    );
    expect(formatBotCommandErrorVi('')).toContain('Chưa thực hiện được');
    expect(isInfraBotCommandError('Chưa chọn nhóm nhận báo cáo tự động.')).toBe(false);
    expect(formatBotCommandErrorVi('Chưa chọn nhóm nhận báo cáo tự động.')).toBe(
      'Chưa chọn nhóm nhận báo cáo tự động.',
    );
  });
});
