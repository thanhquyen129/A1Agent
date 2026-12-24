import {
  formatBotCommandErrorVi,
  type AuditLog,
  type BotCommandSlot,
  type SystemStatus,
} from '@a1agent/shared';
import { type ReactNode, useMemo } from 'react';

import { QrCodeDisplay } from '../QrCodeDisplay.js';

interface SettingsSystemTabProps {
  status: SystemStatus | null;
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
  'bot_settings.update': 'Lưu lịch báo cáo tự động',
  'message_template.create': 'Tạo mẫu tin báo hàng',
  'message_template.update': 'Sửa mẫu tin báo hàng',
  'message_template.toggle': 'Bật/tắt mẫu tin báo hàng',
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
