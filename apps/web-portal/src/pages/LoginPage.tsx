import { useState } from 'react';

import { isDemoModeActive } from '../services/firebase.js';
import { signInWithGoogle, type PortalUser } from '../services/authService.js';

interface LoginPageProps {
  onLoggedIn: (user: PortalUser) => void;
}

export function LoginPage({ onLoggedIn }: LoginPageProps) {
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const result = await signInWithGoogle();
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      onLoggedIn(result.user);
    } catch (err) {
      console.error('[login]', err);
      setMessage('Không đăng nhập được. Kiểm tra mạng và thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-sky-900 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-sky-800">
          A1 Logistics Platform
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Cổng bảng kê hàng không</h1>
        <p className="mt-2 text-base text-slate-600">
          Dành cho đội điều phối &amp; kế toán LSS Logistics
        </p>

        {isDemoModeActive() ? (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            Đang chạy chế độ demo (chỉ DEV hoặc khi bật VITE_ALLOW_DEMO_MODE). Nhấn đăng nhập để vào
            với tài khoản mẫu.
          </p>
        ) : null}

        <button
          type="button"
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-base font-semibold text-white disabled:opacity-60"
          onClick={() => void handleLogin()}
          disabled={loading}
        >
          Đăng nhập bằng Google
        </button>

        {message ? <p className="mt-4 text-sm text-rose-700">{message}</p> : null}
      </div>
    </div>
  );
}
