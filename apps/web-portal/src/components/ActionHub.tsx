import {
  formatRelativeTimeVi,
  isGroupDormant,
  isUpcomingUnconfirmedFlight,
  type MonitoredGroup,
  type ShipmentRecord,
  type SystemStatus,
} from '@a1agent/shared';
import { useMemo, useState } from 'react';

interface ActionHubProps {
  rows: ShipmentRecord[];
  groups: MonitoredGroup[];
  botStatus: SystemStatus | null;
  defaultDormantHours: number;
  needsCheckOnly: boolean;
  upcomingOnly: boolean;
  onToggleNeedsCheck: () => void;
  onToggleUpcoming: () => void;
}

function resolveHealthPresentation(status: SystemStatus | null): {
  label: string;
  dotClass: string;
  barClass: string;
  sent: number;
  limit: number;
} {
  const health = status?.health;
  const sent = health?.dailySentCount ?? 0;
  const limit = health?.dailySendLimit ?? 150;
  const state =
    health?.state ??
    (status?.status === 'ONLINE' && status.zaloConnected ? 'HEALTHY' : 'DISCONNECTED');

  if (state === 'OVER_LIMIT') {
    return {
      label: 'Đạt giới hạn ngày',
      dotClass: 'bg-rose-600',
      barClass: 'bg-rose-600',
      sent,
      limit,
    };
  }
  if (state === 'NEAR_LIMIT') {
    return {
      label: 'Gần hết hạn mức',
      dotClass: 'bg-amber-500',
      barClass: 'bg-amber-500',
      sent,
      limit,
    };
  }
  if (state === 'DISCONNECTED') {
    return {
      label: 'Mất kết nối',
      dotClass: 'bg-slate-400',
      barClass: 'bg-slate-400',
      sent,
      limit,
    };
  }
  return {
    label: 'Khỏe',
    dotClass: 'bg-emerald-500',
    barClass: 'bg-emerald-600',
    sent,
    limit,
  };
}

export function ActionHub(props: ActionHubProps) {
  const [showDormantList, setShowDormantList] = useState(false);

  const needsCheckCount = useMemo(
    () => props.rows.filter((r) => r.status === 'NEEDS_CHECK' || r.status === 'UPDATED').length,
    [props.rows],
  );

  const upcomingCount = useMemo(
    () => props.rows.filter((r) => isUpcomingUnconfirmedFlight(r)).length,
    [props.rows],
  );

  const dormantGroups = useMemo(
    () =>
      props.groups.filter(
        (g) => g.active && g.enabled && isGroupDormant(g, props.defaultDormantHours),
      ),
    [props.groups, props.defaultDormantHours],
  );

  const healthUi = resolveHealthPresentation(props.botStatus);
  const quotaPct = healthUi.limit > 0 ? Math.min(100, (healthUi.sent / healthUi.limit) * 100) : 0;

  return (
    <section aria-label="Việc cần xử lý ngay" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">Việc cần xử lý ngay</h2>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={props.onToggleNeedsCheck}
          className={`rounded-xl border p-4 text-left shadow-sm transition ${
            props.needsCheckOnly
              ? 'border-amber-600 bg-amber-50 ring-2 ring-amber-300'
              : 'border-slate-200 bg-white hover:border-amber-400'
          }`}
        >
          <p className="text-sm font-medium text-slate-600">Cần rà soát gấp</p>
          <p className="mt-1 text-2xl font-bold text-amber-800">{needsCheckCount}</p>
          <p className="mt-1 text-sm text-slate-600">
            {props.needsCheckOnly ? 'Đang lọc dòng cần kiểm tra' : 'Bấm để lọc nhanh'}
          </p>
        </button>

        <button
          type="button"
          onClick={props.onToggleUpcoming}
          className={`rounded-xl border p-4 text-left shadow-sm transition ${
            props.upcomingOnly
              ? 'border-rose-600 bg-rose-50 ring-2 ring-rose-300'
              : 'border-slate-200 bg-white hover:border-rose-400'
          }`}
        >
          <p className="text-sm font-medium text-slate-600">Sắp bay chưa xác nhận</p>
          <p className="mt-1 text-2xl font-bold text-rose-700">{upcomingCount}</p>
          <p className="mt-1 text-sm text-slate-600">
            {props.upcomingOnly ? 'Đang lọc chuyến trong 3 giờ tới' : 'Chuyến bay trong 3 giờ tới'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setShowDormantList((v) => !v)}
          className={`rounded-xl border p-4 text-left shadow-sm transition ${
            showDormantList
              ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-200'
              : 'border-slate-200 bg-white hover:border-sky-400'
          }`}
        >
          <p className="text-sm font-medium text-slate-600">Nhóm im ắng bất thường</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{dormantGroups.length}</p>
          <p className="mt-1 text-sm text-slate-600">
            Quá {props.defaultDormantHours} giờ chưa có tin mới
          </p>
        </button>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-sm font-medium text-slate-600">Sức khỏe Bot &amp; Hạn mức hôm nay</p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className={`inline-block h-3 w-3 rounded-full ${healthUi.dotClass}`} />
            <span className="text-base font-bold text-slate-900">{healthUi.label}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-sm text-slate-700">
            <span>Tin nhắn đã gửi</span>
            <span className="font-semibold">
              {healthUi.sent} / {healthUi.limit}
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div className={`h-full ${healthUi.barClass}`} style={{ width: `${quotaPct}%` }} />
          </div>
        </div>
      </div>

      {showDormantList ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold">Danh sách nhóm lâu chưa có tin nhắn</p>
            <button
              type="button"
              className="rounded-lg border border-amber-400 bg-white px-3 py-1 text-sm font-semibold text-amber-900"
              onClick={() => setShowDormantList(false)}
            >
              Đóng
            </button>
          </div>
          {dormantGroups.length === 0 ? (
            <p className="mt-2 text-emerald-900">
              Tất cả nhóm đang theo dõi đều hoạt động bình thường.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {dormantGroups.map((g) => (
                <li key={g.groupId} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{g.groupName}</span>
                  <span className="text-amber-900">
                    Tin nhắn gần nhất: {formatRelativeTimeVi(g.lastMessageAt)} — kiểm tra xem bot có
                    còn trong nhóm không.
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}
