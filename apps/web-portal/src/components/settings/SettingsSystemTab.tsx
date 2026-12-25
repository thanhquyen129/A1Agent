import {
  DEFAULT_QUICK_REPLY_TEMPLATES,
  formatBotCommandErrorVi,
  formatRelativeTimeVi,
  type AuditLog,
  type BotCommandSlot,
  type BotRuntimeSettings,
  type QuickReplyTemplate,
  type SystemStatus,
} from '@a1agent/shared';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { QrCodeDisplay } from '../QrCodeDisplay.js';

interface SettingsSystemTabProps {
  status: SystemStatus | null;
  settings?: BotRuntimeSettings | undefined;
  backupCommandSlot?: BotCommandSlot | undefined;
  telegramCommandSlot?: BotCommandSlot | undefined;
  backupCooldownSec: number;
  telegramCooldownSec: number;
  auditDate: string;
  auditLogs: AuditLog[];
  auditLoading: boolean;
  onChangeAuditDate: (dateIso: string) => void;
  onReloadAuditLogs: () => void;
  onRunBackupNow: () => Promise<void>;
  onSendTestTelegram: () => Promise<void>;
  onSaveSystemSettings?: (patch: {
    dailySendLimit: number;
    defaultDormantHours: number;
    quickReplyTemplates: QuickReplyTemplate[];
  }) => Promise<void>;
}

const ACTION_LABELS: Record<string, string> = {
  'shipment.create_manual': 'Thêm vận đơn thủ công',
  'shipment.confirm_ok': 'Xác nhận OK nhanh',
  'shipment.review_save': 'Kiểm tra & lưu vận đơn',
  'shipment.update': 'Chỉnh sửa vận đơn',
  'monitored_group.upsert': 'Cập nhật nhóm theo dõi',
  'allowed_user.save': 'Cập nhật nhân sự Web',
  'allowed_user.delete': 'Thu hồi quyền nhân sự',
  'command_sender.enable': 'Bật quyền gõ lệnh Zalo',
  'command_sender.disable': 'Tắt quyền gõ lệnh Zalo',
  'bot_settings.update': 'Cập nhật cấu hình vận hành',
  'message_template.create': 'Tạo mẫu tin báo hàng',
  'message_template.update': 'Sửa mẫu tin báo hàng',
  'message_template.toggle': 'Bật/tắt mẫu tin báo hàng',
  'broadcast_job.create': 'Gửi thông báo tới đối tác',
  'broadcast_job.test_send': 'Gửi thử thông báo nội bộ',
  'quick_reply.send': 'Nhắn nhanh vào nhóm Zalo',
};

function summarizeDiff(log: AuditLog): string {
  const parts: string[] = [];
  const before = log.before ?? {};
  const after = log.after ?? {};
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  for (const k of keys) {
    const bv = before[k];
    const av = after[k];
    if (JSON.stringify(bv) === JSON.stringify(av)) continue;
    if (bv !== undefined && av !== undefined) {
      parts.push(`${k}: ${String(bv)} → ${String(av)}`);
    } else if (av !== undefined) {
      parts.push(`${k}: ${Array.isArray(av) ? av.join(', ') : String(av)}`);
    }
  }
  if (parts.length > 0) return parts.join(' · ');
  return log.note ?? '—';
}

export function SettingsSystemTab(props: SettingsSystemTabProps) {
  const { status } = props;
  const [dailySendLimit, setDailySendLimit] = useState(props.settings?.dailySendLimit ?? 150);
  const [defaultDormantHours, setDefaultDormantHours] = useState(
    props.settings?.defaultDormantHours ?? 48,
  );
  const [templates, setTemplates] = useState<QuickReplyTemplate[]>(
    props.settings?.quickReplyTemplates?.length
      ? props.settings.quickReplyTemplates
      : DEFAULT_QUICK_REPLY_TEMPLATES,
  );
  const [savingSafety, setSavingSafety] = useState(false);
  const [safetyMsg, setSafetyMsg] = useState<string | null>(null);
  const [safetyErr, setSafetyErr] = useState<string | null>(null);

  useEffect(() => {
    if (!props.settings) return;
    setDailySendLimit(props.settings.dailySendLimit ?? 150);
    setDefaultDormantHours(props.settings.defaultDormantHours ?? 48);
    if (props.settings.quickReplyTemplates?.length) {
      setTemplates(props.settings.quickReplyTemplates);
    }
  }, [props.settings]);

  const callPct = useMemo(() => {
    if (!status || status.geminiDailyCallLimit <= 0) return 0;
    return (status.geminiCallsToday / status.geminiDailyCallLimit) * 100;
  }, [status]);

  const tokenPct = useMemo(() => {
    if (!status || status.geminiDailyTokenLimit <= 0) return 0;
    return (status.geminiTokensToday / status.geminiDailyTokenLimit) * 100;
  }, [status]);

  const budgetPct = Math.max(callPct, tokenPct);
  const budgetBarClass =
    budgetPct >= 100 ? 'bg-rose-600' : budgetPct >= 80 ? 'bg-orange-500' : 'bg-emerald-600';

  const health = status?.health;
  const sentToday = health?.dailySentCount ?? 0;
  const limitToday = health?.dailySendLimit ?? dailySendLimit;
  const healthPct = limitToday > 0 ? (sentToday / limitToday) * 100 : 0;
  const healthBarClass =
    healthPct >= 100 ? 'bg-rose-600' : healthPct >= 80 ? 'bg-amber-500' : 'bg-emerald-600';
  const healthStateLabel =
    health?.state === 'OVER_LIMIT'
      ? 'Đạt giới hạn ngày'
      : health?.state === 'NEAR_LIMIT'
        ? 'Gần hết hạn mức'
        : health?.state === 'HEALTHY' || (status?.status === 'ONLINE' && status.zaloConnected)
          ? 'Khỏe'
          : 'Mất kết nối';

  const handleSaveSafety = async () => {
    if (!props.onSaveSystemSettings) return;
    setSafetyMsg(null);
    setSafetyErr(null);
    const clampedLimit = Math.min(300, Math.max(20, Math.round(dailySendLimit)));
    const clampedDormant = Math.min(720, Math.max(1, Math.round(defaultDormantHours)));
    const cleanedTemplates = templates
      .map((t, idx) => ({
        id: t.id.trim() || `qr-${idx + 1}`,
        label: t.label.trim(),
        body: t.body.trim(),
      }))
      .filter((t) => t.label.length > 0 && t.body.length > 0)
      .slice(0, 10);

    setSavingSafety(true);
    try {
      await props.onSaveSystemSettings({
        dailySendLimit: clampedLimit,
        defaultDormantHours: clampedDormant,
        quickReplyTemplates:
          cleanedTemplates.length > 0 ? cleanedTemplates : DEFAULT_QUICK_REPLY_TEMPLATES,
      });
      setDailySendLimit(clampedLimit);
      setDefaultDormantHours(clampedDormant);
      setSafetyMsg('Đã lưu hạn mức an toàn và mẫu câu trả lời nhanh.');
    } catch (err) {
      console.error('[save-safety-settings]', err);
      setSafetyErr('Không lưu được cấu hình an toàn. Vui lòng thử lại.');
    } finally {
      setSavingSafety(false);
    }
  };

  return (
    <div className="space-y-6 text-sm">
      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Trạng thái bot Zalo</h2>
          <StatusLights status={status} />
          <p className="mt-3 text-sm text-slate-600">
            Phiên bản chương trình: {status?.workerVersion ?? '—'}
          </p>
        </article>

        <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Quét mã QR Zalo</h2>
          <QrCodeDisplay
            qrBase64={status?.qrBase64 ?? null}
            updatedAt={status?.qrUpdatedAt ?? null}
          />
        </article>
      </section>

      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Sức khỏe tài khoản &amp; Hạn mức an toàn
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Kiểm soát số tin gửi ra mỗi ngày để bảo vệ tài khoản Zalo phụ, tự đặt lại lúc 00:00
              giờ Việt Nam.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-900">
            Trạng thái: {healthStateLabel}
          </span>
        </div>

        <div className="mt-4">
          <div className="flex justify-between text-sm font-medium text-slate-800">
            <span>Số tin nhắn đã gửi hôm nay</span>
            <span>
              {sentToday} / {limitToday} tin
            </span>
          </div>
          <ProgressBar pct={healthPct} className={healthBarClass} />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Gửi thành công hôm nay</p>
            <p className="mt-1 text-lg font-bold text-emerald-700">
              {health?.sendSuccessToday ?? 0}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Gửi thất bại hôm nay</p>
            <p className="mt-1 text-lg font-bold text-rose-700">{health?.sendFailedToday ?? 0}</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Số lần mất kết nối hôm nay</p>
            <p className="mt-1 text-lg font-bold text-amber-800">{health?.disconnectsToday ?? 0}</p>
          </div>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Tin đến gần nhất: {formatRelativeTimeVi(health?.lastInboundAt ?? null)} · Tin đi gần nhất:{' '}
          {formatRelativeTimeVi(health?.lastOutboundAt ?? null)}
        </p>

        {props.onSaveSystemSettings ? (
          <div className="mt-5 space-y-4 border-t border-slate-200 pt-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
                Giới hạn gửi tin mỗi ngày (20 – 300 tin)
                <input
                  type="number"
                  min={20}
                  max={300}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={dailySendLimit}
                  onChange={(e) => setDailySendLimit(Number(e.target.value) || 20)}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium text-slate-800">
                Ngưỡng cảnh báo nhóm im ắng (giờ)
                <input
                  type="number"
                  min={1}
                  max={720}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  value={defaultDormantHours}
                  onChange={(e) => setDefaultDormantHours(Number(e.target.value) || 48)}
                />
              </label>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-800">
                  Mẫu câu trả lời nhanh (biến hỗ trợ: {'{awb}'}, {'{flightNumber}'}, {'{pieces}'})
                </p>
                {templates.length < 10 ? (
                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700"
                    onClick={() =>
                      setTemplates((prev) => [
                        ...prev,
                        { id: `qr-${Date.now()}`, label: 'Mẫu mới', body: '' },
                      ])
                    }
                  >
                    + Thêm mẫu câu
                  </button>
                ) : null}
              </div>
              <div className="mt-2 space-y-2.5">
                {templates.map((tpl, idx) => (
                  <div
                    key={tpl.id}
                    className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 md:grid-cols-[12rem_1fr_auto]"
                  >
                    <input
                      aria-label={`Tên mẫu câu ${idx + 1}`}
                      maxLength={80}
                      placeholder="Tên nút mẫu"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      value={tpl.label}
                      onChange={(e) =>
                        setTemplates((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item,
                          ),
                        )
                      }
                    />
                    <input
                      aria-label={`Nội dung mẫu câu ${idx + 1}`}
                      maxLength={500}
                      placeholder="Nội dung gửi vào nhóm..."
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      value={tpl.body}
                      onChange={(e) =>
                        setTemplates((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, body: e.target.value } : item,
                          ),
                        )
                      }
                    />
                    {templates.length > 1 ? (
                      <button
                        type="button"
                        className="rounded-lg border border-rose-300 px-2.5 py-1.5 text-xs font-semibold text-rose-700"
                        onClick={() => setTemplates((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        Xóa
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={savingSafety}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                onClick={() => void handleSaveSafety()}
              >
                {savingSafety ? 'Đang lưu...' : 'Lưu hạn mức & mẫu câu'}
              </button>
              {safetyMsg ? <span className="text-sm text-emerald-700">{safetyMsg}</span> : null}
              {safetyErr ? <span className="text-sm text-rose-700">{safetyErr}</span> : null}
            </div>
          </div>
        ) : null}
      </article>

      <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Hạn mức đọc tin thông minh hằng ngày</h2>
        <p className="mt-1 text-sm text-slate-600">
          Gói đang dùng: {status?.geminiBillingTier === 'paid_tier1' ? 'Trả phí' : 'Miễn phí (0đ)'}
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
            <span>Dung lượng xử lý hôm nay</span>
            <span>
              {status?.geminiTokensToday ?? 0} / {status?.geminiDailyTokenLimit ?? 0}
            </span>
          </div>
          <ProgressBar pct={tokenPct} className={budgetBarClass} />
        </div>
        {status?.budgetCircuitOpen ? (
          <p className="mt-2 text-sm font-semibold text-rose-700">
            Đã tạm dừng xử lý tự động nâng cao — đạt giới hạn ngày.
          </p>
        ) : null}
      </article>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Sao lưu dữ liệu &amp; Cảnh báo</h2>
        <p className="mt-1 text-sm text-slate-600">
          Dữ liệu vận đơn được tự động sao lưu lên Google Drive mỗi đêm lúc 02:00. Bạn cũng có thể
          chủ động sao lưu hoặc kiểm tra kết nối cảnh báo Telegram ngay tại đây.
        </p>

        <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
          <p>
            Bản sao lưu gần nhất:{' '}
            <strong>
              {status?.lastBackupAt
                ? new Date(status.lastBackupAt).toLocaleString('vi-VN')
                : 'Chưa có thông tin'}
            </strong>
          </p>
          {status?.lastBackupFileName ? (
            <p className="mt-1 text-slate-600">Tên tệp: {status.lastBackupFileName}</p>
          ) : null}
          {status?.lastBackupFolderUrl ? (
            <a
              className="mt-1 inline-block font-semibold text-sky-800 underline"
              href={status.lastBackupFolderUrl}
              target="_blank"
              rel="noreferrer"
            >
              Mở thư mục sao lưu trên Google Drive
            </a>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={props.backupCooldownSec > 0}
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => void props.onRunBackupNow()}
          >
            {props.backupCooldownSec > 0
              ? `Sao lưu dữ liệu ngay (${props.backupCooldownSec}s)`
              : 'Sao lưu dữ liệu ngay'}
          </button>
          <button
            type="button"
            disabled={props.telegramCooldownSec > 0}
            className="rounded-lg border border-sky-700 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-900 disabled:opacity-50"
            onClick={() => void props.onSendTestTelegram()}
          >
            {props.telegramCooldownSec > 0
              ? `Gửi tin kiểm tra Telegram (${props.telegramCooldownSec}s)`
              : 'Gửi tin kiểm tra Telegram'}
          </button>
        </div>

        <SlotMessage label="Sao lưu" slot={props.backupCommandSlot} />
        <SlotMessage label="Telegram" slot={props.telegramCommandSlot} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Nhật ký chỉnh sửa gần đây</h2>
            <p className="mt-1 text-sm text-slate-600">
              Hiển thị tối đa 100 thao tác chỉnh sửa trong ngày đã chọn.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              Chọn ngày
              <input
                type="date"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                value={props.auditDate}
                onChange={(e) => props.onChangeAuditDate(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-800"
              onClick={props.onReloadAuditLogs}
            >
              Tải lại
            </button>
          </div>
        </div>

        {props.auditLoading ? (
          <p className="mt-4 text-sm text-slate-600">Đang tải nhật ký...</p>
        ) : props.auditLogs.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
            Chưa có thao tác chỉnh sửa nào trong ngày này.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-600">
                  <th className="py-2 pr-4 font-semibold">Thời gian</th>
                  <th className="py-2 pr-4 font-semibold">Người thực hiện</th>
                  <th className="py-2 pr-4 font-semibold">Thao tác</th>
                  <th className="py-2 pr-4 font-semibold">Đối tượng / Vận đơn</th>
                  <th className="py-2 font-semibold">Thay đổi (cũ → mới)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {props.auditLogs.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap text-slate-600">
                      {new Date(item.at).toLocaleTimeString('vi-VN')}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-800">{item.actorEmail}</td>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {ACTION_LABELS[item.action] ?? item.action}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">{item.entityId}</td>
                    <td className="py-2.5 text-slate-700">{summarizeDiff(item)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function SlotMessage({ label, slot }: { label: string; slot?: BotCommandSlot | undefined }) {
  if (!slot || !slot.lastResult) return null;
  if (slot.lastResult === 'PENDING') {
    return (
      <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">
        {label}: Đang gửi lệnh tới bot...
      </p>
    );
  }
  if (slot.lastResult === 'OK') {
    return (
      <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
        {label}: {slot.lastMessage ?? 'Thành công.'}
      </p>
    );
  }
  return (
    <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
      {label}: {formatBotCommandErrorVi(slot.lastError)}
    </p>
  );
}

function StatusLights({ status }: { status: SystemStatus | null }) {
  const items = [
    { label: 'Kết nối Zalo', on: status?.zaloConnected },
    { label: 'Bot sẵn sàng', on: status?.status === 'ONLINE' },
    { label: 'Tạm dừng gửi tin', on: status?.outboundCircuitOpen },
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
