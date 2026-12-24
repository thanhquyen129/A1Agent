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

describe('CR-03 Dashboard quick utilities', () => {
  afterEach(() => {
    cleanup();
  });

  it('filters by customer/flight/route client-side, confirms yellow row OK in 1 click, and creates manual shipment', async () => {
    const user = userEvent.setup();
    render(<DashboardPage user={adminUser} onOpenAdmin={vi.fn()} />);

    // Search by flightNumber / route / customer name
    const searchInput = screen.getByPlaceholderText(/Nhập AWB, chuyến bay, chặng/i);
    await user.type(searchInput, 'VN215');
    expect(await screen.findByText('738-44551122')).toBeTruthy();
    expect(screen.queryByText('809-20125081')).toBeNull();
    await user.clear(searchInput);

    // 1-click "Xác nhận OK" on yellow row
    const confirmBtns = await screen.findAllByRole('button', { name: 'Xác nhận OK' });
    expect(confirmBtns.length).toBeGreaterThan(0);
    await user.click(confirmBtns[0]!);

    // Manual shipment modal
    await user.click(screen.getByRole('button', { name: '+ Thêm vận đơn thủ công' }));
    expect(await screen.findByText('Thêm vận đơn thủ công')).toBeTruthy();
    await user.type(screen.getByPlaceholderText(/809-20125081/i), '777 8889 9900');
    await user.type(screen.getByPlaceholderText(/Netpost/i), 'Khách Thủ Công');
    await user.click(screen.getByRole('button', { name: 'Lưu vận đơn' }));

    expect(await screen.findByText('77788899900')).toBeTruthy();
  });
});
