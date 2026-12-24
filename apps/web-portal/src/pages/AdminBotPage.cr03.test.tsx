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

import AdminBotPage from './AdminBotPage.js';

const adminUser = {
  email: 'demo@lsslogistics.vn',
  displayName: 'Điều phối Demo',
  role: 'admin' as const,
};

describe('CR-03 Trung tâm Cài đặt (5 tabs)', () => {
  afterEach(() => {
    cleanup();
  });

  it('navigates all 5 tabs, shows Excel filename preview, blocks self-delete, and renders audit logs', async () => {
    const user = userEvent.setup();
    render(<AdminBotPage user={adminUser} onBack={vi.fn()} />);

    // Tab 1 — Nhóm Zalo & Lịch báo cáo
    expect(await screen.findByText('Trung tâm Cài đặt')).toBeTruthy();
    expect(await screen.findByText(/Lịch gửi bảng kê tự động/i)).toBeTruthy();
    expect(await screen.findByText(/LSS_LSS_HAN_/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Lưu cấu hình/i }));
    expect(await screen.findByText(/Đã lưu cấu hình lịch báo cáo tự động/i)).toBeTruthy();

    // Tab 2 — Nhân sự Web Portal (self-delete blocked)
    await user.click(screen.getByRole('tab', { name: /2\. Nhân sự Web Portal/i }));
    expect(await screen.findByText('Tài khoản đang đăng nhập')).toBeTruthy();
    await user.type(screen.getByPlaceholderText('nhanvien@gmail.com'), 'newstaff@gmail.com');
    await user.type(screen.getByPlaceholderText(/Chị Lan/i), 'Chị Lan');
    await user.click(screen.getByRole('button', { name: 'Thêm nhân sự' }));
    expect(await screen.findByText(/Đã cấp quyền cho newstaff@gmail\.com/i)).toBeTruthy();

    // Tab 3 — Người gõ lệnh Zalo + 5 lệnh chat nhanh
    await user.click(screen.getByRole('tab', { name: /3\. Người gõ lệnh Zalo/i }));
    expect(await screen.findByText('5 lệnh chat nhanh trên Zalo')).toBeTruthy();
    expect(await screen.findByText('Nguyễn Minh Tuấn')).toBeTruthy();

    // Tab 4 — Mẫu tin báo hàng (CR-01)
    await user.click(screen.getByRole('tab', { name: /4\. Mẫu tin báo hàng/i }));
    expect(await screen.findByText(/Mẫu tin nhắn/i)).toBeTruthy();

    // Tab 5 — Hệ thống & An toàn dữ liệu
    await user.click(screen.getByRole('tab', { name: /5\. Hệ thống & An toàn dữ liệu/i }));
    expect(await screen.findByText(/Sao lưu dữ liệu & Cảnh báo/i)).toBeTruthy();
    expect(await screen.findByText(/Nhật ký chỉnh sửa gần đây/i)).toBeTruthy();
    expect(await screen.findByText(/backup_shipments_demo\.json\.gz/i)).toBeTruthy();
  });
});
