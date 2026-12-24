import type { AllowedUser, UserRole } from '@a1agent/shared';
import { useState } from 'react';

interface SettingsUsersTabProps {
  currentUserEmail: string;
  users: AllowedUser[];
  onSaveUser: (input: { email: string; role: UserRole; displayName: string }) => Promise<void>;
  onDeleteUser: (email: string) => Promise<void>;
}

export function SettingsUsersTab({
  currentUserEmail,
  users,
  onSaveUser,
  onDeleteUser,
}: SettingsUsersTabProps) {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const normalizedMe = currentUserEmail.trim().toLowerCase();

  const handleAdd = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Vui lòng nhập địa chỉ Gmail hợp lệ.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await onSaveUser({ email: cleanEmail, role, displayName: displayName.trim() });
      setEmail('');
      setDisplayName('');
      setRole('staff');
      setNotice(`Đã cấp quyền cho ${cleanEmail}.`);
    } catch (err) {
      console.error('[add-user]', err);
      setError('Không lưu được nhân sự. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-sm">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Thêm nhân sự vào cổng Web</h2>
        <p className="mt-1 text-sm text-slate-600">
          Nhập địa chỉ Gmail Google của nhân viên để cho phép đăng nhập xem bảng kê và xuất Excel.
        </p>

        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <label className="flex flex-col gap-1 font-medium text-slate-800 md:col-span-2">
            Địa chỉ Gmail
            <input
              type="email"
              placeholder="nhanvien@gmail.com"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Tên gợi nhớ
            <input
              type="text"
              placeholder="Ví dụ: Chị Lan kế toán"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium text-slate-800">
            Vai trò
            <select
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
            >
              <option value="staff">Nhân viên</option>
              <option value="admin">Quản trị viên</option>
            </select>
          </label>
        </div>

        <div className="mt-4">
          <button
            type="button"
            disabled={busy}
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void handleAdd()}
          >
            {busy ? 'Đang lưu...' : 'Thêm nhân sự'}
          </button>
        </div>

        {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
        {notice ? <p className="mt-3 text-sm text-emerald-700">{notice}</p> : null}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Danh sách tài khoản được phép ({users.length})
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-600">
                <th className="py-2 pr-4 font-semibold">Tên gợi nhớ</th>
                <th className="py-2 pr-4 font-semibold">Gmail</th>
                <th className="py-2 pr-4 font-semibold">Vai trò</th>
                <th className="py-2 font-semibold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isSelf = u.email.trim().toLowerCase() === normalizedMe;
                return (
                  <tr key={u.email}>
                    <td className="py-3 pr-4 font-medium text-slate-900">{u.displayName || '—'}</td>
                    <td className="py-3 pr-4 text-slate-700">{u.email}</td>
                    <td className="py-3 pr-4">
                      <select
                        aria-label={`Vai trò của ${u.email}`}
                        disabled={isSelf || busy}
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm disabled:bg-slate-100"
                        value={u.role}
                        onChange={(e) => {
                          setBusy(true);
                          setError(null);
                          void onSaveUser({
                            email: u.email,
                            role: e.target.value as UserRole,
                            displayName: u.displayName ?? '',
                          })
                            .catch((err) => {
                              console.error('[change-role]', err);
                              setError('Không đổi được vai trò.');
                            })
                            .finally(() => setBusy(false));
                        }}
                      >
                        <option value="staff">Nhân viên</option>
                        <option value="admin">Quản trị viên</option>
                      </select>
                    </td>
                    <td className="py-3">
                      {isSelf ? (
                        <span className="text-sm text-slate-500">Tài khoản đang đăng nhập</span>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          className="rounded-lg border border-rose-300 px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          onClick={() => {
                            setBusy(true);
                            setError(null);
                            void onDeleteUser(u.email)
                              .then(() => setNotice(`Đã thu hồi quyền của ${u.email}.`))
                              .catch((err) => {
                                console.error('[delete-user]', err);
                                setError('Không xóa được tài khoản này.');
                              })
                              .finally(() => setBusy(false));
                          }}
                        >
                          Xóa
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
