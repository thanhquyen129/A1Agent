import {
  DEFAULT_QUICK_REPLY_TEMPLATES,
  formatAwbDisplayVi,
  renderQuickReplyTemplate,
  type QuickReplyRequest,
  type QuickReplyTemplate,
  type ShipmentRecord,
} from '@a1agent/shared';
import { useEffect, useState } from 'react';

import { createQuickReplyRequest, subscribeQuickReplyRequest } from '../services/cr04Service.js';

interface QuickReplyModalProps {
  shipment: ShipmentRecord;
  groupName: string;
  actorEmail: string;
  templates?: QuickReplyTemplate[] | undefined;
  onClose: () => void;
}

export function QuickReplyModal(props: QuickReplyModalProps) {
  const templates =
    props.templates && props.templates.length > 0 ? props.templates : DEFAULT_QUICK_REPLY_TEMPLATES;
  const awbDisplay = formatAwbDisplayVi(props.shipment.awbNumber);

  const fillTemplate = (body: string) =>
    renderQuickReplyTemplate(body, {
      awbNumber: props.shipment.awbNumber,
      flightNumber: props.shipment.flightNumber,
      pieces: props.shipment.pieces,
    });

  const [message, setMessage] = useState(() => fillTemplate(templates[0]?.body ?? ''));
  const [submitting, setSubmitting] = useState(false);
  const [activeReqId, setActiveReqId] = useState<string | null>(null);
  const [reqState, setReqState] = useState<QuickReplyRequest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeReqId) return;
    return subscribeQuickReplyRequest(activeReqId, setReqState, setError);
  }, [activeReqId]);

  const handleSend = async () => {
    const trimmed = message.trim();
    if (!trimmed) {
      setError('Vui lòng nhập nội dung tin nhắn cần gửi.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const created = await createQuickReplyRequest(
        {
          shipmentId: props.shipment.id ?? props.shipment.awbNumber,
          groupId: props.shipment.groupId,
          groupName: props.groupName,
          awbNumber: props.shipment.awbNumber,
          message: trimmed,
        },
        props.actorEmail,
      );
      setReqState(created);
      setActiveReqId(created.id);
    } catch (err) {
      console.error('[quick-reply]', err);
      setError('Không gửi được yêu cầu nhắn tin. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nhắn nhanh vào nhóm Zalo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white p-6 text-sm shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Nhắn nhanh vào nhóm Zalo</h2>
            <p className="mt-1 text-sm text-slate-600">
              Nhóm nhận tin: <strong className="text-slate-900">{props.groupName}</strong> · Vận
              đơn: <strong className="text-slate-900">{awbDisplay.label}</strong>
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700"
            onClick={props.onClose}
          >
            Đóng
          </button>
        </div>

        <div className="mt-4">
          <p className="font-semibold text-slate-800">Chọn nhanh mẫu câu điều phối:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {templates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-sm font-medium text-sky-900 hover:bg-sky-100"
                onClick={() => setMessage(fillTemplate(tpl.body))}
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <label className="mt-4 block font-semibold text-slate-800">
          Nội dung gửi vào nhóm Zalo
          <textarea
            rows={4}
            maxLength={500}
            className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-sm font-normal text-slate-900"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <span className="mt-1 block text-right text-xs text-slate-500">
            {message.length} / 500 ký tự
          </span>
        </label>

        {error ? (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>
        ) : null}

        {reqState?.status === 'QUEUED' ? (
          <p className="mt-3 rounded-lg bg-sky-50 px-3 py-2 text-sm font-medium text-sky-900">
            Đang gửi tin nhắn vào nhóm Zalo...
          </p>
        ) : null}
        {reqState?.status === 'SENT' ? (
          <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900">
            Đã gửi tin nhắn thành công vào nhóm {props.groupName}!
          </p>
        ) : null}
        {reqState?.status === 'FAILED' ? (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {reqState.error ?? 'Gửi tin nhắn thất bại. Vui lòng thử lại sau.'}
          </p>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
            onClick={props.onClose}
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={submitting || reqState?.status === 'QUEUED'}
            className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
            onClick={() => void handleSend()}
          >
            {submitting || reqState?.status === 'QUEUED' ? 'Đang gửi...' : 'Gửi vào nhóm Zalo'}
          </button>
        </div>
      </div>
    </div>
  );
}
