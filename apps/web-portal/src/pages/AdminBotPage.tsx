import { type MonitoredGroup, type SystemStatus } from '@a1agent/shared';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { QrCodeDisplay } from '../components/QrCodeDisplay.js';
import { TemplateManager } from '../components/TemplateManager.js';
import { type PortalUser } from '../services/authService.js';
import { demoAllowedUsers } from '../services/demoStore.js';
import { isFirebaseConfigured } from '../services/firebase.js';
import {
  listMonitoredGroups,
  subscribeSystemStatus,
  upsertAllowedUser,
  upsertMonitoredGroup,
} from '../services/shipmentService.js';

interface AdminBotPageProps {
  user: PortalUser;
  onBack: () => void;
}

export function AdminBotPage({ user, onBack }: AdminBotPageProps) {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [groups, setGroups] = useState<MonitoredGroup[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [newEmailRole, setNewEmailRole] = useState<'staff' | 'admin'>('staff');

  useEffect(() => {
    return subscribeSystemStatus(setStatus, (msg) => setError(msg));
  }, []);

  useEffect(() => {
    void listMonitoredGroups()
      .then(setGroups)
      .catch((err) => console.error(err));
  }, []);

  const callPct = useMemo(() => {
    if (!status) return 0;
    return status.geminiDailyCallLimit > 0
      ? (status.geminiCallsToday / status.geminiDailyCallLimit) * 100
      : 0;
  }, [status]);

  const tokenPct = useMemo(() => {
    if (!status) return 0;
    return status.geminiDailyTokenLimit > 0
      ? (status.geminiTokensToday / status.geminiDailyTokenLimit) * 100
      : 0;
  }, [status]);

  const budgetPct = Math.max(callPct, tokenPct);

  const budgetBarClass =
    budgetPct >= 100 ? 'bg-rose-600' : budgetPct >= 80 ? 'bg-orange-500' : 'bg-emerald-600';

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <AdminHeaderBlock />
        <button
          type="button"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
          onClick={onBack}
        >
          ← Về bảng kê
        </button>
      </header>

      {error ? <p className="text-sm text-rose-700">{error}</p> : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-bold text-slate-900">Trạng thái bot Zalo</h2>
          <StatusLights status={status} />
          <p className="mt-3 text-sm text-slate-600">
            Phiên bản worker: {status?.workerVersion ?? '—'}
          </p>
        </article>

        <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-bold text-slate-900">Quét mã QR Zalo</h2>
          <QrCodeDisplay
            qrBase64={status?.qrBase64 ?? null}
            updatedAt={status?.qrUpdatedAt ?? null}
          />
        </article>
      </section>

      <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="font-bold text-slate-900">Ngân sách AI (CR-02)</h2>
        <p className="text-sm text-slate-600">
          Gói: {status?.geminiBillingTier === 'paid_tier1' ? 'Trả phí' : 'Miễn phí'}
        </p>
        <div className="mt-3">
          <div className="flex justify-between text-sm">
            <span>Lượt gọi hôm nay</span>
            <span>
              {status?.geminiCallsToday ?? 0} / {status?.geminiDailyCallLimit ?? 0}
            </span>
          </div>
          <ProgressBar pct={callPct} className={budgetBarClass} />
          <div className="mt-2 flex justify-between text-sm">
            <span>Token hôm nay</span>
            <span>
              {status?.geminiTokensToday ?? 0} / {status?.geminiDailyTokenLimit ?? 0}
            </span>
          </div>
          <ProgressBar pct={tokenPct} className={budgetBarClass} />
        </div>
        {status?.budgetCircuitOpen ? (
          <p className="mt-2 text-sm font-semibold text-rose-700">
            Đã tạm dừng gọi AI — đạt giới hạn ngày.
          </p>
        ) : null}
        <p className="mt-3 text-sm text-slate-600">
          Tiết kiệm token: phần lớn tin chuẩn được đọc bằng bộ lọc &amp; mẫu có sẵn (regex/mẫu
          CR-01) — chỉ tin khó mới gửi sang AI. Chi tiết sẽ hiển thị khi bot đồng bộ thống kê.
        </p>
      </article>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="font-bold text-slate-900">Nhóm Zalo theo dõi</h2>
        <ul className="mt-3 divide-y divide-slate-100">
          {groups.map((g) => (
            <li key={g.groupId} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="font-medium">{g.groupName}</p>
                <p className="text-xs text-slate-500">{g.groupId}</p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={g.active && g.enabled}
                  onChange={(e) => {
                    const next = { ...g, active: e.target.checked, enabled: e.target.checked };
                    void upsertMonitoredGroup(next, user.email).then(() =>
                      setGroups((prev) => prev.map((x) => (x.groupId === g.groupId ? next : x))),
                    );
                  }}
                />
                Đang bật
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="font-bold text-slate-900">Email được phép</h2>
        {!isFirebaseConfigured() ? (
          <p className="mt-2 text-sm text-slate-600">
            Demo: {demoAllowedUsers.map((u) => u.email).join(', ')}
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              type="email"
              className="rounded-lg border border-slate-300 px-3 py-2"
              placeholder="email@congty.vn"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
            <select
              className="rounded-lg border border-slate-300 px-3 py-2"
              value={newEmailRole}
              onChange={(e) => setNewEmailRole(e.target.value as 'staff' | 'admin')}
            >
              <option value="staff">Nhân viên</option>
              <option value="admin">Quản trị</option>
            </select>
            <button
              type="button"
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white"
              onClick={() => {
                if (!newEmail.trim()) return;
                void upsertAllowedUser(
                  { email: newEmail.trim(), role: newEmailRole, active: true },
                  user.email,
                );
                setNewEmail('');
              }}
            >
              Thêm email
            </button>
          </div>
        )}
      </section>

      <TemplateManager actorEmail={user.email} canEdit={user.role === 'admin'} />
    </div>
  );
}

function AdminHeaderBlock() {
  return (
    <div>
      <h1 className="text-xl font-bold">Quản trị bot &amp; mẫu tin</h1>
      <p className="text-sm text-slate-600">Chỉ quản trị viên</p>
    </div>
  );
}

function StatusLights({ status }: { status: SystemStatus | null }) {
  const items = [
    { label: 'Kết nối Zalo', on: status?.zaloConnected },
    { label: 'Bot sẵn sàng', on: status?.status === 'ONLINE' },
    { label: 'Chặn gửi tin', on: status?.outboundCircuitOpen },
    { label: 'Cần quét QR', on: status?.status === 'AWAITING_QR' },
  ];
  return (
    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2 text-sm">
          <span className={`h-3 w-3 rounded-full ${item.on ? 'bg-emerald-500' : 'bg-slate-300'}`} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function ProgressBar({ pct, className }: { pct: number; className: string }) {
  return (
    <BarTrack>
      <div className={`h-full ${className}`} style={{ width: `${Math.min(100, pct)}%` }} />
    </BarTrack>
  );
}

function BarTrack({ children }: { children: ReactNode }) {
  return (
    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">{children}</div>
  );
}
