import { describe, expect, it } from 'vitest';
import { isCommandLike, parseCommand } from './commandParser.js';

describe('commandParser', () => {
  const now = new Date('2026-12-15T10:00:00+07:00');

  it('parses xuất hôm nay / hôm qua / ngày DD/MM', () => {
    expect(parseCommand('xuất hôm nay', now)).toEqual({
      kind: 'export_day',
      dateIso: '2026-12-15',
      groupHint: undefined,
    });
    expect(parseCommand('XUẤT HÔM QUA', now)).toEqual({
      kind: 'export_day',
      dateIso: '2026-12-14',
      groupHint: undefined,
    });
    expect(parseCommand('xuất ngày 11/12', now)).toEqual({
      kind: 'export_day',
      dateIso: '2026-12-11',
      groupHint: undefined,
    });
  });

  it('parses tuần này / tháng MM / trạng thái bot / group hint', () => {
    const week = parseCommand('bảng kê tuần này', now);
    expect(week.kind).toBe('export_range');
    if (week.kind === 'export_range') {
      expect(week.fromIso).toBe('2026-12-14');
      expect(week.toIso).toBe('2026-12-15');
    }
    const month = parseCommand('bảng kê tháng 12', now);
    expect(month.kind).toBe('export_range');
    if (month.kind === 'export_range') {
      expect(month.fromIso).toBe('2026-12-01');
      expect(month.toIso).toBe('2026-12-31');
    }
    expect(parseCommand('trạng thái bot', now)).toEqual({ kind: 'bot_status' });
    const withGroup = parseCommand('xuất Netpost hôm nay', now);
    expect(withGroup.kind).toBe('export_day');
    if (withGroup.kind === 'export_day') {
      expect(withGroup.groupHint?.toLowerCase()).toContain('netpost');
    }
  });

  it('unknown + isCommandLike', () => {
    expect(parseCommand('xin chào', now).kind).toBe('unknown');
    expect(isCommandLike('xuất hôm nay')).toBe(true);
    expect(isCommandLike('hello')).toBe(false);
  });

  it('parses Sprint 4 # handover aliases', () => {
    expect(parseCommand('#tongket', now)).toEqual({ kind: 'summary_day', dateIso: '2026-12-15' });
    expect(parseCommand('#trangthai', now)).toEqual({ kind: 'bot_status' });
    expect(parseCommand('#danhsachnhom', now)).toEqual({ kind: 'list_groups' });
    expect(parseCommand('#kiemtra 809-2012 5081', now)).toEqual({
      kind: 'lookup_awb',
      awbQuery: '809-2012 5081',
    });
    const retail = parseCommand('#xuatbanle Netpost', now);
    expect(retail.kind).toBe('export_day');
    if (retail.kind === 'export_day') {
      expect(retail.groupHint?.toLowerCase()).toContain('netpost');
    }
    expect(isCommandLike('#tongket')).toBe(true);
  });
});
