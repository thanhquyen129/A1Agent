import { DEFAULT_LSS_TEMPLATES } from '@a1agent/shared';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TemplateManager } from './TemplateManager.js';

const NETPOST_SAMPLE = `Báo hàng ngày 11/12/2026
Bill : Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-2012 5081
Loại hàng: HTT
Số kiện bay: 09 kiện= 106kg
(200k an ninh)`;

vi.mock('../services/shipmentService.js', async () => {
  const actual = await vi.importActual('../services/shipmentService.js');
  return {
    ...(actual as Record<string, unknown>),
    listMessageTemplates: vi.fn(async () => [...DEFAULT_LSS_TEMPLATES]),
    saveMessageTemplate: vi.fn(async (tpl: unknown) => tpl),
  };
});

describe('TemplateManager CR-01 Wizard UAT — Bước 3 Netpost', () => {
  afterEach(() => {
    cleanup();
  });

  it('parses real Netpost sample on wizard step 3 preview', async () => {
    const user = userEvent.setup();
    render(<TemplateManager actorEmail="admin@lsslogistics.vn" canEdit />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Thêm mẫu mới/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Thêm mẫu mới/i }));
    expect(screen.getByText(/Thêm mẫu — bước 1\/3/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Tên mẫu/i), {
      target: { value: 'UAT Netpost chuẩn' },
    });
    fireEvent.change(screen.getByLabelText(/Dán tin mẫu từ Zalo/i), {
      target: { value: NETPOST_SAMPLE },
    });

    await user.click(screen.getByRole('button', { name: /^Tiếp$/i }));
    expect(screen.getByText(/Thêm mẫu — bước 2\/3/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Tiếp$/i }));
    expect(screen.getByText(/Thêm mẫu — bước 3\/3/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/AWB 809-20125081/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/9 kiện/i)).toBeInTheDocument();
    expect(screen.getByText(/106 kg/i)).toBeInTheDocument();
    expect(screen.getByText(/HAN-DAD/i)).toBeInTheDocument();
    expect(screen.getByText(/9G905/i)).toBeInTheDocument();
    // vi-VN locale may use NBSP / dots; assert fee digits appear in preview card.
    expect(screen.getByText(/200/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu mẫu/i })).toBeEnabled();
  });
});
