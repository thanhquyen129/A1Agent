import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/firebase.js', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    isDemoModeActive: () => true,
  };
});

import { DashboardPage } from './DashboardPage.js';

const adminUser = {
  email: 'demo@lsslogistics.vn',
  displayName: 'Điều phối Demo',
  role: 'admin' as const,
};

const otherStaffUser = {
  email: 'other-staff@lsslogistics.vn',
  displayName: 'Nhân viên Khác',
  role: 'staff' as const,
};

describe('CR-04 Dashboard Action Hub, Role Scope & Quick Reply', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders Action Hub 4 cards, opens dormant group list, filters by partner tag, and sends Quick Reply', async () => {
    const user = userEvent.setup();
    render(<DashboardPage user={adminUser} onOpenAdmin={vi.fn()} />);

    expect(await screen.findByText('Việc cần xử lý ngay')).toBeTruthy();
    expect(screen.getByText('Cần rà soát gấp')).toBeTruthy();
    expect(screen.getByText('Sắp bay chưa xác nhận')).toBeTruthy();
    expect(screen.getByText('Nhóm im ắng bất thường')).toBeTruthy();
    expect(screen.getByText('Sức khỏe Bot & Hạn mức hôm nay')).toBeTruthy();

    // Expand dormant group list (Kho Nội Bài is 72h dormant in demoStore)
    await user.click(screen.getByRole('button', { name: /Nhóm im ắng bất thường/i }));
    expect(await screen.findByText(/Danh sách nhóm lâu chưa có tin nhắn/i)).toBeTruthy();

    // Admin Partner Tag filter
    await user.click(screen.getByRole('button', { name: 'Ưu tiên' }));
    expect(await screen.findByText('738-44551122')).toBeTruthy();
    expect(screen.queryByText('999-00001234')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Tất cả' }));

    // Quick Reply modal
    const replyBtns = await screen.findAllByRole('button', { name: 'Nhắn nhóm' });
    await user.click(replyBtns[0]!);
    expect(await screen.findByText('Nhắn nhanh vào nhóm Zalo')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Gửi vào nhóm Zalo' }));
    expect(await screen.findByText(/Đã gửi tin nhắn thành công vào nhóm/i)).toBeTruthy();
  });

  it('enforces Role Scope for staff users (hides groups assigned exclusively to other staff)', async () => {
    render(<DashboardPage user={otherStaffUser} />);

    // LSS HAN has assignedStaffEmails=[] -> visible
    expect(await screen.findByText('738-44551122')).toBeTruthy();
    // Kho NB is assigned only to staff@lsslogistics.vn -> hidden from other-staff@lsslogistics.vn
    expect(screen.queryByText('999-00001234')).toBeNull();
  });
});
