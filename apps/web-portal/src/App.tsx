import { useEffect, useState } from 'react';

import { signOutPortal, watchAuth, type PortalUser } from './services/authService.js';
import { LoginPage } from './pages/LoginPage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { AdminBotPage } from './pages/AdminBotPage.js';
import { isFirebaseConfigured } from './services/firebase.js';

type View = 'dashboard' | 'admin';

export function App() {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [view, setView] = useState<View>('dashboard');

  useEffect(() => {
    const unsub = watchAuth(
      (u) => {
        setUser(u);
        setAuthReady(true);
      },
      (msg) => setBanner(msg),
    );
    return unsub;
  }, []);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-600">
        Đang kiểm tra đăng nhập...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        onLoggedIn={(u) => {
          setUser(u);
          setBanner(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen">
      <nav className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <p className="text-sm font-semibold text-slate-800">
          A1 Logistics Platform × LSS Logistics
          {!isFirebaseConfigured() ? <span className="ml-2 text-amber-700">(Demo)</span> : null}
        </p>
        <div className="flex items-center gap-3">
          {banner ? <span className="text-sm text-rose-700">{banner}</span> : null}
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold"
            onClick={() => void signOutPortal().then(() => setUser(null))}
          >
            Đăng xuất
          </button>
        </div>
      </nav>

      {view === 'admin' && user.role === 'admin' ? (
        <AdminBotPage user={user} onBack={() => setView('dashboard')} />
      ) : (
        <DashboardPage
          user={user}
          {...(user.role === 'admin' ? { onOpenAdmin: () => setView('admin') } : {})}
        />
      )}
    </div>
  );
}
