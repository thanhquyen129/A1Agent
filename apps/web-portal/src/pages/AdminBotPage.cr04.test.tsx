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

describe('CR-04 Settings: Partner Metadata, Account Health & Partner Broadcast', () => {
  afterEach(() => {
    cleanup();
  });

  it('saves group tags/notes/assignees, updates dailySendLimit, and runs test + confirmed Partner Broadcast', async () => {
    const user = userEvent.setup();
    render(<AdminBotPage user={adminUser} onBack={vi.fn()} />);

    // Tab 1: shows lastMessageAt & saves group partner metadata
    expect(await screen.findByText(/Tin nhắn gần nhất:/i)).toBeTruthy();
    const saveMetaBtns = await screen.findAllByRole('button', { name: 'Lưu thông tin nhóm' });
    await user.click(saveMetaBtns[0]!);
    expect(await screen.findByText(/Đã lưu phân loại & nhân sự phụ trách/i)).toBeTruthy();

    // Tab 5: Account health & daily limit save
    await user.click(screen.getByRole('tab', { name: /5\. Hệ thống & An toàn dữ liệu/i }));
    expect(await screen.findByText(/Sức khỏe tài khoản & Hạn mức an toàn/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Lưu hạn mức & mẫu câu' }));
    expect(
      await screen.findByText(/Đã lưu hạn mức an toàn và mẫu câu trả lời nhanh/i),
    ).toBeTruthy();

    // Tab 6: Partner Broadcast — preset, test send, select by tag, confirm real send
    await user.click(screen.getByRole('tab', { name: /6\. Thông báo đối tác/i }));
    expect(await screen.findByText(/Gửi thông báo có kiểm soát tới đối tác/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Đổi giờ cut-off' }));

    // Test send to report group
    await user.click(screen.getByRole('button', { name: 'Gửi thử vào nhóm điều hành' }));
    expect(await screen.findByText(/Đã đưa tin gửi thử vào hàng đợi/i)).toBeTruthy();

    // Select by tag & open confirmation dialog
    await user.click(screen.getByRole('button', { name: '+ Ưu tiên' }));
    await user.click(screen.getByRole('button', { name: /Gửi tới 1 nhóm đã chọn/i }));
    expect(await screen.findByText('Xác nhận gửi thông báo')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Xác nhận gửi tới 1 nhóm/i }));
    expect(await screen.findByText(/Đã tạo đợt gửi thông báo tới 1 nhóm/i)).toBeTruthy();
  });
});
