import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LoginPage } from './LoginPage.js';

describe('LoginPage', () => {
  it('shows brand and Google button', () => {
    render(<LoginPage onLoggedIn={vi.fn()} />);
    expect(screen.getByText(/A1 Logistics Platform/i)).toBeInTheDocument();
    expect(screen.getByText(/LSS Logistics/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đăng nhập bằng Google/i })).toBeInTheDocument();
  });
});
