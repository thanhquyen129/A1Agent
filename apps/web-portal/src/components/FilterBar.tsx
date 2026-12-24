import { type MonitoredGroup } from '@a1agent/shared';

import { type DatePreset, type DateRange, resolvePresetRange } from '../lib/dates.js';

export interface FilterState {
  groupId: string;
  dateRange: DateRange;
  awbQuery: string;
  needsCheckOnly: boolean;
}

interface FilterBarProps {
  groups: MonitoredGroup[];
  value: FilterState;
  onChange: (next: FilterState) => void;
}

const PRESETS: { key: Exclude<DatePreset, 'custom'>; label: string }[] = [
  { key: 'today', label: 'Hôm nay' },
  { key: 'yesterday', label: 'Hôm qua' },
  { key: 'last7', label: '7 ngày' },
  { key: 'thisMonth', label: 'Tháng này' },
];

export function FilterBar({ groups, value, onChange }: FilterBarProps) {
  const setPreset = (preset: Exclude<DatePreset, 'custom'>) => {
    const { start, end } = resolvePresetRange(preset);
    onChange({ ...value, dateRange: { start, end, preset } });
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[12rem] flex-col gap-1 text-sm font-medium text-slate-700">
          Nhóm Zalo
          <select
            className="rounded-lg border border-slate-300 px-3 py-2 text-base"
            value={value.groupId}
            onChange={(e) => onChange({ ...value, groupId: e.target.value })}
          >
            <option value="">Tất cả nhóm</option>
            {groups.map((g) => (
              <option key={g.groupId} value={g.groupId}>
                {g.groupName}
              </option>
            ))}
          </select>
        </label>

        <DatePresetButtons active={value.dateRange.preset} onSelect={setPreset} />

        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Từ ngày
          <input
            type="date"
            className="rounded-lg border border-slate-300 px-3 py-2 text-base"
            value={value.dateRange.start}
            onChange={(e) =>
              onChange({
                ...value,
                dateRange: {
                  start: e.target.value,
                  end: value.dateRange.end < e.target.value ? e.target.value : value.dateRange.end,
                  preset: 'custom',
                },
              })
            }
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Đến ngày
          <input
            type="date"
            className="rounded-lg border border-slate-300 px-3 py-2 text-base"
            value={value.dateRange.end}
            onChange={(e) =>
              onChange({
                ...value,
                dateRange: {
                  start:
                    value.dateRange.start > e.target.value ? e.target.value : value.dateRange.start,
                  end: e.target.value,
                  preset: 'custom',
                },
              })
            }
          />
        </label>

        <label className="min-w-[14rem] flex-1 flex-col gap-1 text-sm font-medium text-slate-700 md:flex">
          Tìm nhanh (AWB / Chuyến bay / Chặng / Khách)
          <input
            type="search"
            placeholder="Nhập AWB, chuyến bay, chặng hoặc tên khách..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-base"
            value={value.awbQuery}
            onChange={(e) => onChange({ ...value, awbQuery: e.target.value })}
          />
        </label>

        <label className="flex items-center gap-2 pb-2 text-sm font-medium text-slate-800">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={value.needsCheckOnly}
            onChange={(e) => onChange({ ...value, needsCheckOnly: e.target.checked })}
          />
          Chỉ xem dòng cần kiểm tra
        </label>
      </div>
    </section>
  );
}

function DatePresetButtons({
  active,
  onSelect,
}: {
  active: DatePreset;
  onSelect: (p: Exclude<DatePreset, 'custom'>) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {PRESETS.map((p) => (
        <button
          key={p.key}
          type="button"
          className={`rounded-lg px-3 py-2 text-sm font-semibold ${
            active === p.key
              ? 'bg-slate-900 text-white'
              : 'border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100'
          }`}
          onClick={() => onSelect(p.key)}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
