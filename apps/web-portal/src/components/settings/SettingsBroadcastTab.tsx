import {
  type BotRuntimeSettings,
  type BroadcastJob,
  type BroadcastJobStatus,
  type MonitoredGroup,
  type SystemStatus,
} from '@a1agent/shared';
import { useMemo, useState } from 'react';

interface SettingsBroadcastTabProps {
  monitoredGroups: MonitoredGroup[];
  settings: BotRuntimeSettings;
  botStatus: SystemStatus | null;
  jobs: BroadcastJob[];
  onCreateBroadcast: (input: {
    title: string;
    message: string;
    targetGroupIds: string[];
    isTestSend: boolean;
  }) => Promise<void>;
}

const BROADCAST_PRESETS = [
  {
    id: 'cutoff',
    label: 'Đổi giờ cut-off',
    title: 'Thông báo điều chỉnh giờ chốt hàng (cut-off)',
    message:
      'Kính gửi quý đối tác, hôm nay lịch chốt hàng chuyến bay có điều chỉnh sớm hơn 30 phút. Nhờ anh/chị gửi thông tin báo hàng sớm để LSS Logistics sắp xếp kịp chuyến ạ.',
  },
  {
    id: 'holiday',
    label: 'Lịch nghỉ lễ',
    title: 'Thông báo lịch làm việc dịp nghỉ lễ',
    message:
      'Kính gửi quý đối tác, LSS Logistics xin thông báo lịch tiếp nhận hàng dịp nghỉ lễ sắp tới. Mọi lô hàng gấp vui lòng nhắn trực tiếp trong nhóm để bộ phận điều phối hỗ trợ kịp thời ạ.',
  },
  {
    id: 'flight-incident',
    label: 'Thông báo sự cố chuyến bay',
    title: 'Thông báo cập nhật tình hình chuyến bay',
    message:
      'Kính gửi quý đối tác, do điều chỉnh khai thác từ hãng bay nên giờ khởi hành có thay đổi. LSS Logistics đang theo dõi sát và sẽ cập nhật lịch bay mới ngay khi có thông báo chính thức.',
  },
];

function broadcastStatusVi(status: BroadcastJobStatus): { label: string; cls: string } {
  switch (status) {
    case 'QUEUED':
      return { label: 'Đang chờ gửi', cls: 'bg-sky-100 text-sky-900' };
    case 'RUNNING':
      return { label: 'Đang gửi...', cls: 'bg-indigo-100 text-indigo-900' };
    case 'COMPLETED':
      return { label: 'Hoàn tất', cls: 'bg-emerald-100 text-emerald-900' };
    case 'PARTIAL_FAILED':
      return { label: 'Gửi được một phần', cls: 'bg-amber-100 text-amber-900' };
    case 'FAILED':
      return { label: 'Thất bại', cls: 'bg-rose-100 text-rose-900' };
    case 'CANCELLED':
      return { label: 'Đã hủy', cls: 'bg-slate-200 text-slate-700' };
  }
}

export function SettingsBroadcastTab(props: SettingsBroadcastTabProps) {
  const activeGroups = useMemo(
    () => props.monitoredGroups.filter((g) => g.active && g.enabled),
    [props.monitoredGroups],
  );

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const g of activeGroups) {
      for (const t of g.tags ?? []) {
        if (t.trim()) set.add(t.trim());
      }
    }
    return [...set].sort((a, b) => a.localeCompare(b, 'vi'));
  }, [activeGroups]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  const health = props.botStatus?.health;
  const dailySent = health?.dailySentCount ?? 0;
  const dailyLimit = health?.dailySendLimit ?? props.settings.dailySendLimit ?? 150;
  const hasReportGroup = Boolean(props.settings.defaultReportGroupId);

  const toggleGroup = (groupId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(groupId)) return prev.filter((id) => id !== groupId);
      if (prev.length >= 30) return prev;
      return [...prev, groupId];
    });
  };

  const selectByTag = (tag: string) => {
    const matching = activeGroups
      .filter((g) => g.tags?.includes(tag))
      .map((g) => g.groupId)
      .slice(0, 30);
    setSelectedIds(matching);
  };

  const handleTestSend = async () => {
    setError(null);
    setFeedback(null);
    if (!hasReportGroup) {
      setError('Vui lòng chọn "Nhóm nhận bảng kê tự động" ở mục 1 trước khi gửi thử.');
      return;
    }
    if (!message.trim()) {
      setError('Vui lòng nhập nội dung thông báo trước khi gửi thử.');
      return;
    }
    setBusy(true);
    try {
      await props.onCreateBroadcast({
        title: title.trim() || 'Gửi thử thông báo đối tác',
        message: message.trim(),
        targetGroupIds: [props.settings.defaultReportGroupId!],
        isTestSend: true,
      });
      setFeedback(
        `Đã đưa tin gửi thử vào hàng đợi tới nhóm điều hành (${props.settings.defaultReportGroupName ?? 'Nhóm mặc định'}).`,
      );
    } catch (err) {
      console.error('[broadcast-test]', err);
      setError('Không gửi được tin thử nghiệm. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRealSend = async () => {
    setError(null);
    setFeedback(null);
    if (!title.trim() || !message.trim()) {
      setError('Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.');
      setShowConfirmModal(false);
      return;
    }
    if (selectedIds.length === 0) {
      setError('Vui lòng chọn ít nhất 1 nhóm nhận thông báo.');
      setShowConfirmModal(false);
      return;
    }
    setBusy(true);
    try {
      await props.onCreateBroadcast({
        title: title.trim(),
        message: message.trim(),
        targetGroupIds: selectedIds.slice(0, 30),
        isTestSend: false,
      });
      setShowConfirmModal(false);
      setFeedback(
        `Đã tạo đợt gửi thông báo tới ${selectedIds.length} nhóm. Theo dõi tiến độ trực tiếp ở bảng lịch sử bên dưới.`,
      );
    } catch (err) {
      console.error('[broadcast-send]', err);
      setError('Không tạo được đợt gửi thông báo. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 text-sm">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Gửi thông báo có kiểm soát tới đối tác
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Chỉ gửi tới các nhóm Zalo đang bật theo dõi (tối đa 30 nhóm/đợt). Bot tự động giãn
              cách 3–6 giây mỗi nhóm để giữ an toàn tài khoản Zalo.
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-800">
            Hạn mức gửi hôm nay:{' '}
            <strong>
              {dailySent} / {dailyLimit} tin
            </strong>
          </div>
        </div>

        <div className="mt-4">
          <p className="font-semibold text-slate-800">Mẫu thông báo soạn sẵn:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {BROADCAST_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-sm font-medium text-sky-900 hover:bg-sky-100"
                onClick={() => {
                  setTitle(p.title);
                  setMessage(p.message);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-4">
          <label className="flex flex-col gap-1 font-semibold text-slate-800">
            Tiêu đề đợt thông báo
            <input
              maxLength={160}
              placeholder="Ví dụ: Thông báo đổi giờ cut-off chuyến tối 25/12"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <label className="flex flex-col gap-1 font-semibold text-slate-800">
            Nội dung gửi vào nhóm Zalo
            <textarea
              rows={4}
              maxLength={2000}
              placeholder="Nhập nội dung thông báo rõ ràng, ngắn gọn cho đối tác..."
              className="rounded-lg border border-slate-300 p-3 text-sm font-normal"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <span className="text-right text-xs font-normal text-slate-500">
              {message.length} / 2000 ký tự
            </span>
          </label>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-slate-900">
              Chọn nhóm nhận thông báo ({selectedIds.length} / tối đa 30 nhóm)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm font-medium text-slate-700"
                onClick={() => setSelectedIds(activeGroups.slice(0, 30).map((g) => g.groupId))}
              >
                Chọn tất cả đang theo dõi
              </button>
              <button
                type="button"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-sm font-medium text-slate-700"
                onClick={() => setSelectedIds([])}
              >
                Bỏ chọn
              </button>
            </div>
          </div>

          {availableTags.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm text-slate-600">Chọn nhanh theo nhãn:</span>
              {availableTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="rounded-full border border-sky-300 bg-white px-3 py-1 text-sm font-semibold text-sky-900 hover:bg-sky-50"
                  onClick={() => selectByTag(tag)}
                >
                  + {tag}
                </button>
              ))}
            </div>
          ) : null}

          {activeGroups.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">
              Chưa có nhóm Zalo nào đang bật theo dõi. Vui lòng bật theo dõi nhóm ở mục 1 trước.
            </p>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {activeGroups.map((g) => {
                const checked = selectedIds.includes(g.groupId);
                return (
                  <label
                    key={g.groupId}
                    className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm ${
                      checked
                        ? 'border-sky-600 bg-sky-50 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4"
                      checked={checked}
                      onChange={() => toggleGroup(g.groupId)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{g.groupName}</span>
                      {g.tags && g.tags.length > 0 ? (
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {g.tags.join(' · ')}
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={busy || !hasReportGroup || !message.trim()}
            className="rounded-lg border border-emerald-700 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 disabled:opacity-50"
            onClick={() => void handleTestSend()}
          >
            Gửi thử vào nhóm điều hành
          </button>
          <button
            type="button"
            disabled={busy || selectedIds.length === 0 || !title.trim() || !message.trim()}
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => setShowConfirmModal(true)}
          >
            Gửi tới {selectedIds.length} nhóm đã chọn
          </button>
        </div>

        {!hasReportGroup ? (
          <p className="mt-2 text-sm text-amber-800">
            Mẹo: Hãy chọn &ldquo;Nhóm nhận bảng kê tự động&rdquo; ở mục 1 để bật nút gửi thử kiểm
            tra nội dung trước khi gửi diện rộng.
          </p>
        ) : null}
        {feedback ? (
          <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            {feedback}
          </p>
        ) : null}
        {error ? (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>
        ) : null}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Lịch sử 20 đợt thông báo gần nhất</h2>
        {props.jobs.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
            Chưa có đợt gửi thông báo nào.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-600">
                  <th className="py-2 pr-4 font-semibold">Thời gian</th>
                  <th className="py-2 pr-4 font-semibold">Tiêu đề</th>
                  <th className="py-2 pr-4 font-semibold">Tiến độ</th>
                  <th className="py-2 pr-4 font-semibold">Trạng thái</th>
                  <th className="py-2 font-semibold">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {props.jobs.map((job) => {
                  const st = broadcastStatusVi(job.status);
                  const expanded = expandedJobId === job.id;
                  return (
                    <tr key={job.id} className="align-top">
                      <td className="py-3 pr-4 whitespace-nowrap text-slate-600">
                        {new Date(job.createdAt).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">
                          {job.isTestSend ? '[Gửi thử] ' : ''}
                          {job.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">Tạo bởi: {job.createdBy}</p>
                        {expanded && job.results.length > 0 ? (
                          <ul className="mt-2 space-y-1 rounded-lg bg-slate-50 p-2.5 text-xs">
                            {job.results.map((r, idx) => (
                              <li
                                key={`${r.groupId}-${idx}`}
                                className="flex justify-between gap-2"
                              >
                                <span className="font-medium text-slate-800">{r.groupName}</span>
                                <span className={r.ok ? 'text-emerald-700' : 'text-rose-700'}>
                                  {r.ok ? 'Đã gửi' : (r.error ?? 'Lỗi gửi')}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap font-medium text-slate-800">
                        Đã gửi {job.sentCount}/{job.totalTargets} nhóm
                        {job.failedCount > 0 ? (
                          <span className="ml-1 text-rose-700">({job.failedCount} lỗi)</span>
                        ) : null}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 whitespace-nowrap">
                        <button
                          type="button"
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700"
                          onClick={() => setExpandedJobId(expanded ? null : job.id)}
                        >
                          {expanded ? 'Thu gọn' : 'Xem kết quả'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showConfirmModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận gửi thông báo tới đối tác"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 text-sm shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Xác nhận gửi thông báo</h3>
            <p className="mt-2 text-slate-700">
              Bạn sắp gửi thông báo <strong>&ldquo;{title}&rdquo;</strong> tới{' '}
              <strong>{selectedIds.length} nhóm Zalo</strong>.
            </p>
            <p className="mt-2 rounded-lg bg-amber-50 p-3 text-amber-950">
              Bot sẽ gửi tuần tự với độ trễ an toàn từ <strong>3–6 giây giữa mỗi nhóm</strong> (dự
              kiến khoảng {selectedIds.length * 4} giây) và tự dừng nếu chạm hạn mức ngày (
              {dailySent}/{dailyLimit}). Khuyên bạn bấm &ldquo;Gửi thử vào nhóm điều hành&rdquo;
              trước nếu chưa kiểm tra nội dung.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                onClick={() => setShowConfirmModal(false)}
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={busy}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                onClick={() => void handleConfirmRealSend()}
              >
                {busy ? 'Đang gửi...' : `Xác nhận gửi tới ${selectedIds.length} nhóm`}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
