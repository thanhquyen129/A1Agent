import {
  MessageTemplateSchema,
  previewTemplateParse,
  type MessageTemplate,
  type MessageTemplateFieldAliases,
} from '@a1agent/shared';
import { useEffect, useMemo, useState } from 'react';

import { listMessageTemplates, saveMessageTemplate } from '../services/shipmentService.js';

interface TemplateManagerProps {
  actorEmail: string;
  canEdit: boolean;
}

const EMPTY_ALIASES: MessageTemplateFieldAliases = {
  flightDate: ['Báo hàng ngày'],
  billName: ['Bill'],
  route: ['Chặng'],
  flightNumber: ['Chuyến bay'],
  flightTime: ['Giờ bay'],
  awbNumber: ['Số vận đơn'],
  cargoType: ['Loại hàng'],
  piecesAndWeight: ['Số kiện bay'],
  piecesOnly: [],
  weightOnly: [],
  securityFeeKeywords: ['an ninh'],
  note: ['Ghi chú'],
};

function splitAliases(text: string): string[] {
  return text
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function TemplateManager({ actorEmail, canEdit }: TemplateManagerProps) {
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [sampleMessage, setSampleMessage] = useState('');
  const [aliasDraft, setAliasDraft] = useState<MessageTemplateFieldAliases>(EMPTY_ALIASES);
  const [error, setError] = useState<string | null>(null);

  const reload = async () => {
    setLoading(true);
    try {
      const rows = await listMessageTemplates();
      setTemplates(rows);
    } catch (err) {
      console.error('[templates]', err);
      setError('Không tải được danh sách mẫu tin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const previewTemplate = useMemo(() => {
    const now = new Date().toISOString();
    return MessageTemplateSchema.parse({
      id: crypto.randomUUID(),
      name: name || 'Mẫu mới',
      sampleMessage: sampleMessage || ' ',
      fieldAliases: aliasDraft,
      defaults: {},
      groupIds: [],
      priority: 100,
      enabled: true,
      createdAt: now,
      updatedAt: now,
      updatedBy: actorEmail,
    });
  }, [actorEmail, aliasDraft, name, sampleMessage]);

  const previewResult = useMemo(() => {
    if (!sampleMessage.trim()) return null;
    try {
      return previewTemplateParse(previewTemplate, sampleMessage);
    } catch (err) {
      console.error('[template-preview]', err);
      return null;
    }
  }, [previewTemplate, sampleMessage]);

  const toggleEnabled = async (tpl: MessageTemplate) => {
    if (!canEdit) return;
    const next = {
      ...tpl,
      enabled: !tpl.enabled,
      updatedAt: new Date().toISOString(),
      updatedBy: actorEmail,
    };
    await saveMessageTemplate(next, actorEmail, 'toggle');
    await reload();
  };

  const duplicateTemplate = async (tpl: MessageTemplate) => {
    if (!canEdit) return;
    const now = new Date().toISOString();
    const copy = MessageTemplateSchema.parse({
      ...tpl,
      id: crypto.randomUUID(),
      name: `${tpl.name} (bản sao)`,
      createdAt: now,
      updatedAt: now,
      updatedBy: actorEmail,
    });
    await saveMessageTemplate(copy, actorEmail, 'duplicate');
    await reload();
  };

  const saveWizard = async () => {
    if (!canEdit) return;
    const now = new Date().toISOString();
    const tpl = MessageTemplateSchema.parse({
      id: crypto.randomUUID(),
      name: name.trim(),
      sampleMessage: sampleMessage.trim(),
      fieldAliases: aliasDraft,
      defaults: {},
      groupIds: [],
      priority: 100,
      enabled: true,
      createdAt: now,
      updatedAt: now,
      updatedBy: actorEmail,
    });
    await saveMessageTemplate(tpl, actorEmail, 'create');
    setWizardOpen(false);
    setStep(1);
    setName('');
    setSampleMessage('');
    setAliasDraft(EMPTY_ALIASES);
    await reload();
  };

  if (loading) {
    return <p className="text-slate-600">Đang tải mẫu tin nhắn...</p>;
  }

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <TemplateSectionTitle />
        {canEdit ? (
          <button
            type="button"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
            onClick={() => setWizardOpen(true)}
          >
            Thêm mẫu mới
          </button>
        ) : null}
      </header>

      {error ? <p className="text-sm text-rose-700">{error}</p> : null}

      <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {templates.map((tpl) => (
          <li key={tpl.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="font-semibold text-slate-900">{tpl.name}</p>
              <p className="text-sm text-slate-600">{tpl.description ?? 'Không mô tả'}</p>
            </div>
            <TemplateRowActions
              tpl={tpl}
              canEdit={canEdit}
              onToggle={() => void toggleEnabled(tpl)}
              onDuplicate={() => void duplicateTemplate(tpl)}
            />
          </li>
        ))}
      </ul>

      {wizardOpen ? (
        <WizardModal
          step={step}
          name={name}
          sampleMessage={sampleMessage}
          aliasDraft={aliasDraft}
          previewResult={previewResult}
          onClose={() => setWizardOpen(false)}
          onNext={() => setStep((s) => Math.min(3, s + 1))}
          onBack={() => setStep((s) => Math.max(1, s - 1))}
          onName={setName}
          onSample={setSampleMessage}
          onAliasChange={(key, value) =>
            setAliasDraft((prev) => ({ ...prev, [key]: splitAliases(value) }))
          }
          onSave={() => void saveWizard()}
        />
      ) : null}
    </section>
  );
}

function TemplateSectionTitle() {
  return (
    <div>
      <h2 className="text-lg font-bold text-slate-900">Mẫu tin nhắn (CR-01)</h2>
      <p className="text-sm text-slate-600">
        Khai báo từ khóa tiếng Việt — không cần nhập biểu thức phức tạp.
      </p>
    </div>
  );
}

function TemplateRowActions({
  tpl,
  canEdit,
  onToggle,
  onDuplicate,
}: {
  tpl: MessageTemplate;
  canEdit: boolean;
  onToggle: () => void;
  onDuplicate: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={tpl.enabled} disabled={!canEdit} onChange={onToggle} />
        Đang bật
      </label>
      {canEdit ? (
        <button
          type="button"
          className="rounded-lg border border-slate-300 px-3 py-1 text-sm font-semibold"
          onClick={onDuplicate}
        >
          Nhân bản
        </button>
      ) : null}
    </div>
  );
}

function WizardModal(props: {
  step: number;
  name: string;
  sampleMessage: string;
  aliasDraft: MessageTemplateFieldAliases;
  previewResult: ReturnType<typeof previewTemplateParse> | null;
  onClose: () => void;
  onNext: () => void;
  onBack: () => void;
  onName: (v: string) => void;
  onSample: (v: string) => void;
  onAliasChange: (key: keyof MessageTemplateFieldAliases, value: string) => void;
  onSave: () => void;
}) {
  const aliasFields: { key: keyof MessageTemplateFieldAliases; label: string }[] = [
    { key: 'flightDate', label: 'Ngày bay' },
    { key: 'billName', label: 'Tên bill' },
    { key: 'route', label: 'Chặng' },
    { key: 'flightNumber', label: 'Chuyến bay' },
    { key: 'flightTime', label: 'Giờ bay' },
    { key: 'awbNumber', label: 'Số vận đơn' },
    { key: 'cargoType', label: 'Loại hàng' },
    { key: 'piecesAndWeight', label: 'Kiện & kg (cùng dòng)' },
    { key: 'piecesOnly', label: 'Số kiện' },
    { key: 'weightOnly', label: 'Trọng lượng' },
    { key: 'securityFeeKeywords', label: 'Từ khóa phí an ninh' },
    { key: 'note', label: 'Ghi chú' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold">Thêm mẫu — bước {props.step}/3</h3>

        {props.step === 1 ? (
          <div className="mt-4 space-y-3">
            <label className="block text-sm font-medium">
              Tên mẫu
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                value={props.name}
                onChange={(e) => props.onName(e.target.value)}
              />
            </label>
            <label className="block text-sm font-medium">
              Dán tin mẫu từ Zalo
              <textarea
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                rows={10}
                value={props.sampleMessage}
                onChange={(e) => props.onSample(e.target.value)}
              />
            </label>
          </div>
        ) : null}

        {props.step === 2 ? (
          <AliasFieldGrid
            aliasFields={aliasFields}
            aliasDraft={props.aliasDraft}
            onAliasChange={props.onAliasChange}
          />
        ) : null}

        {props.step === 3 ? <TemplatePreviewPanel preview={props.previewResult} /> : null}

        <WizardFooter
          {...props}
          step={props.step}
          canSave={props.name.trim().length > 0 && props.sampleMessage.trim().length > 0}
        />
      </div>
    </div>
  );
}

function AliasFieldGrid({
  aliasFields,
  aliasDraft,
  onAliasChange,
}: {
  aliasFields: { key: keyof MessageTemplateFieldAliases; label: string }[];
  aliasDraft: MessageTemplateFieldAliases;
  onAliasChange: (key: keyof MessageTemplateFieldAliases, value: string) => void;
}) {
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      {aliasFields.map((f) => (
        <label key={f.key} className="text-sm font-medium">
          {f.label} (cách nhau bằng dấu phẩy)
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={aliasDraft[f.key].join(', ')}
            onChange={(e) => onAliasChange(f.key, e.target.value)}
          />
        </label>
      ))}
    </div>
  );
}

function WizardFooter({
  onClose,
  onBack,
  onNext,
  onSave,
  step,
  canSave,
}: {
  onClose: () => void;
  onBack: () => void;
  onNext: () => void;
  onSave: () => void;
  step: number;
  canSave: boolean;
}) {
  return (
    <div className="mt-6 flex flex-wrap justify-between gap-2">
      <button
        type="button"
        className="rounded-lg border border-slate-300 px-4 py-2 font-semibold"
        onClick={onClose}
      >
        Hủy
      </button>
      <WizardNav onBack={onBack} onNext={onNext} onSave={onSave} step={step} canSave={canSave} />
    </div>
  );
}

function TemplatePreviewPanel({
  preview,
}: {
  preview: ReturnType<typeof previewTemplateParse> | null;
}) {
  if (!preview || preview.shipments.length === 0) {
    return (
      <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
        Chưa đọc được vận đơn từ tin mẫu — kiểm tra lại từ khóa ở bước 2.
      </p>
    );
  }
  return (
    <ul className="mt-4 space-y-2">
      {preview.shipments.map((s, idx) => (
        <li
          key={`${s.awbNumber}-${idx}`}
          className="rounded-lg border border-slate-200 p-3 text-sm"
        >
          <p className="font-semibold">AWB {s.awbNumber}</p>
          <p>
            {s.pieces} kiện · {s.weightKg} kg · phí an ninh{' '}
            {s.securityFeeVnd.toLocaleString('vi-VN')} đ
          </p>
          <p className="text-slate-600">
            {s.route} · {s.flightNumber} · {s.flightTime}
          </p>
        </li>
      ))}
    </ul>
  );
}

function WizardNav({
  onBack,
  onNext,
  onSave,
  step,
  canSave,
}: {
  onBack: () => void;
  onNext: () => void;
  onSave: () => void;
  step: number;
  canSave: boolean;
}) {
  return (
    <div className="flex gap-2">
      {step > 1 ? (
        <button
          type="button"
          className="rounded-lg border border-slate-300 px-4 py-2 font-semibold"
          onClick={onBack}
        >
          Quay lại
        </button>
      ) : null}
      {step < 3 ? (
        <button
          type="button"
          className="rounded-lg bg-slate-800 px-4 py-2 font-semibold text-white"
          onClick={onNext}
        >
          Tiếp
        </button>
      ) : (
        <button
          type="button"
          className="rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
          disabled={!canSave}
          onClick={onSave}
        >
          Lưu mẫu
        </button>
      )}
    </div>
  );
}
