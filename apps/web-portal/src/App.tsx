import { lazy, Suspense, useEffect, useState } from 'react';

import type { SettingsTabKey } from './pages/AdminBotPage.js';
import { ConfigErrorPage } from './pages/ConfigErrorPage.js';
import { LoginPage } from './pages/LoginPage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { signOutPortal, watchAuth, type PortalUser } from './services/authService.js';
import {
  getFirebaseConfigState,
  isDemoModeActive,
  isFirebaseMisconfigured,
} from './services/firebase.js';

// CR-03: lazy-load Settings Center (5 tabs + TemplateManager) out of entry chunk.
const AdminBotPage = lazy(async () => import('./pages/AdminBotPage.js'));

type View = 'dashboard' | 'admin';

function resolveInitialRoute(): { view: View; tab: SettingsTabKey } {
  const hash = (window.location.hash || '').toLowerCase();
  const path = (window.location.pathname || '').toLowerCase();
  if (hash.includes('template') || path.includes('template')) {
    return { view: 'admin', tab: 'templates' };
  }
  if (hash.includes('admin') || hash.includes('settings') || path.includes('admin')) {
    return { view: 'admin', tab: 'groups' };
  }
  return { view: 'dashboard', tab: 'groups' };
}

export function App() {
  const config = getFirebaseConfigState();
  const initialRoute = resolveInitialRoute();
  const [user, setUser] = useState<PortalUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [view, setView] = useState<View>(initialRoute.view);
  const [initialTab, setInitialTab] = useState<SettingsTabKey>(initialRoute.tab);

  useEffect(() => {
    if (isFirebaseMisconfigured()) {
      setAuthReady(true);
      return;
    }
    const unsub = watchAuth(
      (u) => {
        setUser(u);
        setAuthReady(true);
      },
      (msg) => setBanner(msg),
    );
    return unsub;
  }, []);

  if (config.kind === 'misconfigured') {
    return <ConfigErrorPage reason={config.reason} />;
  }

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
          {isDemoModeActive() ? <span className="ml-2 text-amber-700">(Demo)</span> : null}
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
        <Suspense
          fallback={
            <div className="flex min-h-[40vh] items-center justify-center text-slate-600">
              Đang tải trang quản trị...
            </div>
          }
        >
          <AdminBotPage user={user} initialTab={initialTab} onBack={() => setView('dashboard')} />
        </Suspense>
      ) : (
        <DashboardPage
          user={user}
          {...(user.role === 'admin'
            ? {
                onOpenAdmin: () => {
                  setInitialTab('groups');
                  setView('admin');
                },
              }
            : {})}
        />
      )}
    </div>
  );
}
