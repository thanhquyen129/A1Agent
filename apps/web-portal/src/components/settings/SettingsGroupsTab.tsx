import {
  suggestExcelShortName,
  type BotCommandSlot,
  type BotRuntimeSettings,
  type MonitoredGroup,
  type SystemStatus,
  type ZaloGroupsCatalog,
} from '@a1agent/shared';
import { useEffect, useMemo, useState } from 'react';

import { todayIsoInHcm } from '../../lib/dates.js';

interface SettingsGroupsTabProps {
  botStatus: SystemStatus | null;
  catalog: ZaloGroupsCatalog | null;
  monitoredGroups: MonitoredGroup[];
  settings: BotRuntimeSettings;
  syncCommandSlot?: BotCommandSlot | undefined;
  testReportCommandSlot?: BotCommandSlot | undefined;
  syncCooldownSec: number;
  testReportCooldownSec: number;
  onSyncGroups: () => Promise<void>;
  onSendTestReport: () => Promise<void>;
  onSaveSettings: (input: {
    defaultReportGroupId: string | null;
    defaultReportGroupName: string | null;
    autoReportEnabled: boolean;
    reportSchedules: string[];
  }) => Promise<void>;
  onToggleGroup: (
    group: { groupId: string; name: string },
    enabled: boolean,
    shortName: string,
  ) => Promise<void>;
  onSaveGroupShortName: (group: MonitoredGroup, shortName: string) => Promise<void>;
  onOpenQrTab: () => void;
}

type GroupFilter = 'all' | 'active' | 'inactive';

function formatPreviewDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return d && m && y ? `${d}-${m}-${y}` : iso;
}

export function SettingsGroupsTab(props: SettingsGroupsTabProps) {
  const [reportGroupId, setReportGroupId] = useState(props.settings.defaultReportGroupId ?? '');
  const [autoEnabled, setAutoEnabled] = useState(props.settings.autoReportEnabled);
  const [schedules, setSchedules] = useState<string[]>(
    props.settings.reportSchedules.length > 0 ? props.settings.reportSchedules : ['18:00', '22:00'],
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);
  const [settingsErr, setSettingsErr] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<GroupFilter>('all');
  const [shortNames, setShortNames] = useState<Record<string, string>>({});
  const [busyGroupId, setBusyGroupId] = useState<string | null>(null);

  useEffect(() => {
    setReportGroupId(props.settings.defaultReportGroupId ?? '');
    setAutoEnabled(props.settings.autoReportEnabled);
    if (props.settings.reportSchedules.length > 0) {
      setSchedules(props.settings.reportSchedules);
    }
  }, [props.settings]);

  const monitoredMap = useMemo(() => {
    const map = new Map<string, MonitoredGroup>();
    for (const g of props.monitoredGroups) map.set(g.groupId, g);
    return map;
  }, [props.monitoredGroups]);

  const mergedGroups = useMemo(() => {
    const byId = new Map<
      string,
      { groupId: string; name: string; avatarUrl: string | null; memberCount: number }
    >();
    for (const g of props.catalog?.groups ?? []) {
      byId.set(g.groupId, {
        groupId: g.groupId,
        name: g.name,
        avatarUrl: g.avatarUrl ?? null,
        memberCount: g.memberCount,
      });
    }
    for (const mg of props.monitoredGroups) {
      if (!byId.has(mg.groupId)) {
        byId.set(mg.groupId, {
          groupId: mg.groupId,
          name: mg.groupName,
          avatarUrl: null,
          memberCount: 0,
        });
      }
    }
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [props.catalog, props.monitoredGroups]);

  const visibleGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedGroups.filter((g) => {
      const mg = monitoredMap.get(g.groupId);
      const isActive = Boolean(mg && mg.active && mg.enabled);
      if (filterMode === 'active' && !isActive) return false;
      if (filterMode === 'inactive' && isActive) return false;
      if (q && !g.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [mergedGroups, monitoredMap, filterMode, search]);

  const todayPreview = formatPreviewDate(todayIsoInHcm());
  const botOnline = props.botStatus?.status === 'ONLINE' && props.botStatus?.zaloConnected;

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setSettingsMsg(null);
    setSettingsErr(null);
    const cleaned = [...new Set(schedules.map((s) => s.trim()).filter(Boolean))].slice(0, 3);
    if (cleaned.length === 0) {
      setSettingsErr('Cần chọn ít nhất 1 khung giờ gửi báo cáo.');
      setSavingSettings(false);
      return;
    }
    const chosenGroup = mergedGroups.find((g) => g.groupId === reportGroupId);
    try {
      await props.onSaveSettings({
        defaultReportGroupId: reportGroupId || null,
        defaultReportGroupName:
          chosenGroup?.name ?? (reportGroupId ? props.settings.defaultReportGroupName : null),
        autoReportEnabled: autoEnabled,
        reportSchedules: cleaned,
      });
      setSettingsMsg('Đã lưu cấu hình lịch báo cáo tự động.');
    } catch (err) {
      console.error('[save-bot-settings]', err);
      setSettingsErr('Không lưu được cấu hình. Vui lòng thử lại.');
    } finally {
      setSavingSettings(false);
    }
  };

  const getShortNameValue = (groupId: string, groupName: string): string => {
    if (shortNames[groupId] !== undefined) return shortNames[groupId];
    const existing = monitoredMap.get(groupId)?.excelSheetName;
    if (existing && existing.trim().length > 0) return existing;
    return suggestExcelShortName(groupName);
  };

  return (
    <div className="space-y-6 text-sm">
      {!botOnline ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <div>
            <p className="font-semibold">Bot Zalo chưa sẵn sàng kết nối</p>
            <p className="mt-1 text-sm">
              Vui lòng quét mã QR bằng tài khoản Zalo phụ để bot tự động tải danh sách nhóm và gửi
              bảng kê.
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white"
            onClick={props.onOpenQrTab}
          >
            Mở màn hình quét QR
          </button>
        </div>
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Lịch gửi bảng kê tự động</h2>
        <p className="mt-1 text-sm text-slate-600">
          Chọn nhóm Zalo nhận file Excel tổng hợp hằng ngày và khung giờ bot tự động gửi.
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1.5 font-medium text-slate-800">
            Nhóm nhận bảng kê tự động
            <select
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              value={reportGroupId}
              onChange={(e) => setReportGroupId(e.target.value)}
            >
              <option value="">— Chưa chọn nhóm nhận báo cáo —</option>
              {mergedGroups.map((g) => (
                <option key={g.groupId} value={g.groupId}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center pt-5">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={autoEnabled}
                onChange={(e) => setAutoEnabled(e.target.checked)}
              />
              Bật gửi bảng kê tự động mỗi ngày
            </label>
          </div>
        </div>

        <div className="mt-4">
          <p className="font-medium text-slate-800">Khung giờ gửi hằng ngày (giờ Việt Nam)</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {schedules.map((timeVal, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="time"
                  aria-label={`Khung giờ ${idx + 1}`}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={timeVal}
                  onChange={(e) =>
                    setSchedules((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                />
                {schedules.length > 1 ? (
                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-700"
                    onClick={() => setSchedules((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Bỏ
                  </button>
                ) : null}
              </div>
            ))}
            {schedules.length < 2 ? (
              <button
                type="button"
                className="rounded-lg border border-dashed border-slate-400 px-3 py-2 text-sm font-medium text-slate-700"
                onClick={() => setSchedules((prev) => [...prev, '22:00'])}
              >
                + Thêm khung giờ thứ 2
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={savingSettings}
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void handleSaveSettings()}
          >
            {savingSettings ? 'Đang lưu...' : 'Lưu cấu hình'}
          </button>
          <button
            type="button"
            disabled={props.testReportCooldownSec > 0 || !reportGroupId}
            className="rounded-lg border border-emerald-700 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 disabled:opacity-50"
            onClick={() => void props.onSendTestReport()}
          >
            {props.testReportCooldownSec > 0
              ? `Gửi thử bảng kê hôm nay (${props.testReportCooldownSec}s)`
              : 'Gửi thử bảng kê hôm nay ngay'}
          </button>
        </div>

        {settingsMsg ? <p className="mt-3 text-sm text-emerald-700">{settingsMsg}</p> : null}
        {settingsErr ? <p className="mt-3 text-sm text-rose-700">{settingsErr}</p> : null}
        <CommandSlotBanner slot={props.testReportCommandSlot} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Danh sách nhóm Zalo</h2>
            <p className="mt-1 text-sm text-slate-600">
              Bật theo dõi những nhóm báo hàng cần bot đọc tin nhắn và gom vào bảng kê.
              {props.catalog?.lastSyncedAt
                ? ` Cập nhật gần nhất: ${new Date(props.catalog.lastSyncedAt).toLocaleString('vi-VN')}.`
                : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={props.syncCooldownSec > 0 || props.catalog?.syncStatus === 'SYNCING'}
            className="rounded-lg bg-sky-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void props.onSyncGroups()}
          >
            {props.catalog?.syncStatus === 'SYNCING'
              ? 'Đang cập nhật danh sách nhóm...'
              : props.syncCooldownSec > 0
                ? `Cập nhật danh sách nhóm (${props.syncCooldownSec}s)`
                : 'Cập nhật danh sách nhóm'}
          </button>
        </div>

        <CommandSlotBanner slot={props.syncCommandSlot} />

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="search"
            placeholder="Tìm theo tên nhóm Zalo..."
            className="min-w-[14rem] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['all', 'Tất cả'],
                ['active', 'Đang theo dõi'],
                ['inactive', 'Chưa theo dõi'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                  filterMode === key
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-300 bg-slate-50 text-slate-800'
                }`}
                onClick={() => setFilterMode(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {visibleGroups.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
            Chưa có nhóm phù hợp. Mời tài khoản Zalo phụ vào nhóm rồi bấm &ldquo;Cập nhật danh sách
            nhóm&rdquo;.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {visibleGroups.map((g) => {
              const mg = monitoredMap.get(g.groupId);
              const active = Boolean(mg && mg.active && mg.enabled);
              const shortVal = getShortNameValue(g.groupId, g.name);
              const previewFile = `LSS_${suggestExcelShortName(shortVal)}_${todayPreview}.xlsx`;

              return (
                <li key={g.groupId} className="space-y-3 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <GroupAvatar name={g.name} avatarUrl={g.avatarUrl} />
                      <div>
                        <p className="font-semibold text-slate-900">{g.name}</p>
                        <p className="text-sm text-slate-500">
                          {g.memberCount > 0
                            ? `${g.memberCount} thành viên`
                            : active
                              ? 'Đang bật theo dõi'
                              : 'Chưa theo dõi'}
                        </p>
                      </div>
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        className="h-5 w-5"
                        disabled={busyGroupId === g.groupId}
                        checked={active}
                        onChange={(e) => {
                          setBusyGroupId(g.groupId);
                          void props
                            .onToggleGroup(g, e.target.checked, shortVal)
                            .finally(() => setBusyGroupId(null));
                        }}
                      />
                      {active ? 'Đang theo dõi' : 'Theo dõi nhóm này'}
                    </label>
                  </div>

                  {active && mg ? (
                    <div className="ml-12 flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-3">
                      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                        Tên gọn trên file Excel
                        <input
                          className="w-56 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                          value={shortVal}
                          onChange={(e) =>
                            setShortNames((prev) => ({ ...prev, [g.groupId]: e.target.value }))
                          }
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busyGroupId === g.groupId}
                        className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        onClick={() => {
                          setBusyGroupId(g.groupId);
                          const normalized = suggestExcelShortName(shortVal);
                          setShortNames((prev) => ({ ...prev, [g.groupId]: normalized }));
                          void props
                            .onSaveGroupShortName(mg, normalized)
                            .finally(() => setBusyGroupId(null));
                        }}
                      >
                        Lưu tên gọn
                      </button>
                      <span className="text-sm text-slate-600">
                        Tên file xem trước:{' '}
                        <strong className="text-slate-900">{previewFile}</strong>
                      </span>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function GroupAvatar({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className="h-10 w-10 rounded-full border border-slate-200 object-cover"
      />
    );
  }
  const letter = (name.trim()[0] ?? 'N').toUpperCase();
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-sky-900">
      {letter}
    </div>
  );
}

function CommandSlotBanner({ slot }: { slot?: BotCommandSlot | undefined }) {
  if (!slot || !slot.lastResult) return null;
  if (slot.lastResult === 'PENDING') {
    return (
      <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">
        Đã gửi yêu cầu tới bot — vui lòng đợi vài giây...
      </p>
    );
  }
  if (slot.lastResult === 'OK') {
    return (
      <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
        {slot.lastMessage ?? 'Thực hiện thành công.'}
      </p>
    );
  }
  return (
    <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
      {slot.lastError ?? 'Chưa thực hiện được yêu cầu. Vui lòng thử lại.'}
    </p>
  );
}
