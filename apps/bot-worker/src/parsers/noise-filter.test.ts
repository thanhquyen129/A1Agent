import { describe, expect, it } from 'vitest';
import { isNoiseMessage } from './noise-filter.js';

describe('noise filter — Samples 17-20', () => {
  it('Sample 17 — Ok anh', () => {
    expect(isNoiseMessage('Ok anh')).toBe(true);
  });

  it('Sample 18 — thanks chatter', () => {
    expect(isNoiseMessage('Đã nhận thông tin, cảm ơn em nhé')).toBe(true);
  });

  it('Sample 19 — emoji / sticker', () => {
    expect(isNoiseMessage('👍')).toBe(true);
  });

  it('Sample 20 — soft chatter without cargo', () => {
    expect(isNoiseMessage('Chị ơi lát em gửi bill nhé')).toBe(true);
  });

  it('does not treat cargo report as noise', () => {
    expect(
      isNoiseMessage('Báo hàng ngày 11/12/2026\nSố vận đơn: 809-2012 5081\n09 kiện= 106kg'),
    ).toBe(false);
  });
});
