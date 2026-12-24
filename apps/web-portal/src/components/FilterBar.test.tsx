import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { FilterBar, type FilterState } from './FilterBar.js';

const groups = [
  {
    groupId: 'g1',
    groupName: 'Nhóm A',
    active: true,
    enabled: true,
    timezone: 'Asia/Ho_Chi_Minh',
    dailyReportEnabled: true,
    excelSheetName: '',
    cutoffTime: '18:00',
    reportRecipientGroupId: '',
  },
];

const baseFilter: FilterState = {
  groupId: '',
  dateRange: { start: '2026-12-15', end: '2026-12-15', preset: 'today' },
  awbQuery: '',
  needsCheckOnly: false,
};

describe('FilterBar', () => {
  it('fires preset Hôm qua', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FilterBar groups={groups} value={baseFilter} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Hôm qua' }));
    expect(onChange).toHaveBeenCalled();
    const next = onChange.mock.calls[0]?.[0] as FilterState;
    expect(next.dateRange.preset).toBe('yesterday');
  });

  it('toggles needs-check filter', async () => {
    cleanup();
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FilterBar groups={groups} value={baseFilter} onChange={onChange} />);
    await user.click(screen.getByLabelText(/Chỉ xem dòng cần kiểm tra/i));
    expect(onChange).toHaveBeenCalled();
  });
});
