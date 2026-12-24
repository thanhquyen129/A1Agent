import {
  formatBotCommandErrorVi,
  type AllowedCommandSender,
  type BotCommandSlot,
  type MonitoredGroup,
  type ZaloContactsCatalog,
  type ZaloGroupsCatalog,
} from '@a1agent/shared';
import { useMemo, useState } from 'react';

interface SettingsSendersTabProps {
  catalog: ZaloContactsCatalog | null;
  groupsCatalog: ZaloGroupsCatalog | null;
  monitoredGroups: MonitoredGroup[];
  allowedSenders: AllowedCommandSender[];
  syncCommandSlot?: BotCommandSlot | undefined;
  syncCooldownSec: number;
  onSyncContacts: () => Promise<void>;
  onEnableSender: (sender: {
    senderId: string;
    displayName: string;
    avatarUrl?: string | null;
  }) => Promise<void>;
  onDisableSender: (senderId: string) => Promise<void>;
}

const QUICK_COMMANDS = [
  { cmd: '#tongket', desc: 'Xem nhanh tổng số kiện và tổng trọng lượng trong ngày hôm nay.' },
  { cmd: '#kiemtra [Số vận đơn]', desc: 'Tra cứu nhanh trạng thái và phí của một vận đơn.' },
  { cmd: '#xuatbanle [Tên khách]', desc: 'Xuất file Excel riêng cho một khách hàng hôm nay.' },
  { cmd: '#danhsachnhom', desc: 'Xem danh sách các nhóm Zalo bot đang theo dõi.' },
  { cmd: '#trangthai', desc: 'Kiểm tra bot đang hoạt động ổn định hay không.' },
];

export function SettingsSendersTab(props: SettingsSendersTabProps) {
  const [search, setSearch] = useState('');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [manualId, setManualId] = useState('');
  const [manualName, setManualName] = useState('');
  const [copied, setCopied] = useState(false);

  const allowedSet = useMemo(
    () => new Set(props.allowedSenders.map((s) => s.senderId)),
    [props.allowedSenders],
  );

  const groupNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of props.groupsCatalog?.groups ?? []) map.set(g.groupId, g.name);
    for (const mg of props.monitoredGroups) map.set(mg.groupId, mg.groupName);
    return map;
  }, [props.groupsCatalog, props.monitoredGroups]);

  const mergedContacts = useMemo(() => {
    const byUid = new Map<
      string,
      {
        uid: string;
        displayName: string;
        avatarUrl: string | null;
        sourceLabel: string;
      }
    >();
    for (const c of props.catalog?.contacts ?? []) {
      const names = c.groupIds
        .map((gid) => groupNameMap.get(gid))
        .filter((n): n is string => Boolean(n));
      const sourceLabel =
        names.length > 0
          ? `Nhóm: ${names.join(', ')}`
          : c.source === 'FRIEND'
            ? 'Bạn bè của tài khoản bot'
            : 'Thành viên nhóm đang theo dõi';
      byUid.set(c.uid, {
        uid: c.uid,
        displayName: c.displayName,
        avatarUrl: c.avatarUrl ?? null,
        sourceLabel,
      });
    }
    for (const s of props.allowedSenders) {
      if (!byUid.has(s.senderId)) {
        byUid.set(s.senderId, {
          uid: s.senderId,
          displayName: s.displayName || 'Người dùng đã cấp quyền',
          avatarUrl: s.avatarUrl ?? null,
          sourceLabel: 'Đã cấp quyền thủ công',
        });
      }
    }
    const q = search.trim().toLowerCase();
    return [...byUid.values()]
      .filter((c) => !q || c.displayName.toLowerCase().includes(q))
      .sort((a, b) => {
        const aOn = allowedSet.has(a.uid) ? 0 : 1;
        const bOn = allowedSet.has(b.uid) ? 0 : 1;
        if (aOn !== bOn) return aOn - bOn;
        return a.displayName.localeCompare(b.displayName, 'vi');
      });
  }, [props.catalog, props.allowedSenders, groupNameMap, allowedSet, search]);

  const copyGuide = async () => {
    const text =
      'Hướng dẫn 5 lệnh chat nhanh với Bot A1Agent:\n' +
      QUICK_COMMANDS.map((x) => `• ${x.cmd} — ${x.desc}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      console.warn('[copy-guide]', err);
    }
  };

  return (
    <div className="space-y-6 text-sm">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Chọn người được gõ lệnh trên Zalo
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Chỉ những người được tích chọn bên dưới mới có thể yêu cầu bot xuất Excel hoặc xem
              tổng kết trong nhóm Zalo.
            </p>
          </div>
          <button
            type="button"
            disabled={props.syncCooldownSec > 0 || props.catalog?.syncStatus === 'SYNCING'}
            className="rounded-lg bg-sky-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void props.onSyncContacts()}
          >
            {props.catalog?.syncStatus === 'SYNCING'
              ? 'Đang tải danh sách thành viên...'
              : props.syncCooldownSec > 0
                ? `Tải danh sách thành viên (${props.syncCooldownSec}s)`
                : 'Tải danh sách thành viên từ các nhóm đang theo dõi'}
          </button>
        </div>

        {props.syncCommandSlot?.lastResult === 'OK' ? (
          <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            {props.syncCommandSlot.lastMessage ?? 'Đã cập nhật danh sách thành viên.'}
          </p>
        ) : props.syncCommandSlot?.lastResult === 'ERROR' ||
          props.syncCommandSlot?.lastResult === 'COOLDOWN' ? (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {formatBotCommandErrorVi(props.syncCommandSlot.lastError)}
          </p>
        ) : null}

        <div className="mt-4">
          <input
            type="search"
            placeholder="Tìm theo tên Zalo..."
            className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {mergedContacts.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
            Chưa có danh sách thành viên. Hãy bật ít nhất 1 nhóm theo dõi rồi bấm &ldquo;Tải danh
            sách thành viên từ các nhóm đang theo dõi&rdquo;.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {mergedContacts.map((c) => {
              const allowed = allowedSet.has(c.uid);
              return (
                <li key={c.uid} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    {c.avatarUrl ? (
                      <img
                        src={c.avatarUrl}
                        alt={c.displayName}
                        className="h-10 w-10 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-900">
                        {(c.displayName.trim()[0] ?? 'U').toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-slate-900">{c.displayName}</p>
                      <p className="text-sm text-slate-500">{c.sourceLabel}</p>
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      className="h-5 w-5"
                      disabled={busyUid === c.uid}
                      checked={allowed}
                      onChange={(e) => {
                        setBusyUid(c.uid);
                        const action = e.target.checked
                          ? props.onEnableSender({
                              senderId: c.uid,
                              displayName: c.displayName,
                              avatarUrl: c.avatarUrl,
                            })
                          : props.onDisableSender(c.uid);
                        void action.finally(() => setBusyUid(null));
                      }}
                    />
                    {allowed ? 'Được phép gõ lệnh' : 'Cho phép gõ lệnh'}
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        <details className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <summary className="cursor-pointer font-semibold text-slate-700">
            Nhập thủ công mã người dùng (nâng cao)
          </summary>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Mã người dùng Zalo
              <input
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                placeholder="Nhập mã số người dùng..."
                value={manualId}
                onChange={(e) => setManualId(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
              Tên gợi nhớ
              <input
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                placeholder="Ví dụ: Anh Hùng điều phối"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
              />
            </label>
            <button
              type="button"
              disabled={!manualId.trim() || busyUid !== null}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              onClick={() => {
                const id = manualId.trim();
                if (!id) return;
                setBusyUid(id);
                void props
                  .onEnableSender({
                    senderId: id,
                    displayName: manualName.trim() || id,
                    avatarUrl: null,
                  })
                  .then(() => {
                    setManualId('');
                    setManualName('');
                  })
                  .finally(() => setBusyUid(null));
              }}
            >
              Thêm người gõ lệnh
            </button>
          </div>
        </details>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">5 lệnh chat nhanh trên Zalo</h2>
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            onClick={() => void copyGuide()}
          >
            {copied ? 'Đã sao chép hướng dẫn ✓' : 'Sao chép hướng dẫn'}
          </button>
        </div>
        <ul className="mt-3 space-y-2">
          {QUICK_COMMANDS.map((item) => (
            <li
              key={item.cmd}
              className="flex flex-wrap items-baseline gap-2 rounded-lg bg-slate-50 px-3 py-2"
            >
              <span className="font-mono font-bold text-slate-900">{item.cmd}</span>
              <span className="text-slate-700">— {item.desc}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
