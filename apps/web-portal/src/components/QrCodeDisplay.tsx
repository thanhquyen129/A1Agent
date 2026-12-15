interface QrCodeDisplayProps {
  qrBase64: string | null | undefined;
  updatedAt?: string | null | undefined;
}

export function QrCodeDisplay({ qrBase64, updatedAt }: QrCodeDisplayProps) {
  if (!qrBase64) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-slate-600">
        Chưa có mã QR. Khi bot cần quét lại Zalo, mã sẽ hiện tại đây.
      </div>
    );
  }

  const src = qrBase64.startsWith('data:') ? qrBase64 : `data:image/png;base64,${qrBase64}`;

  return <QrPanel src={src} {...(updatedAt !== undefined ? { updatedAt } : {})} />;
}

function QrPanel({ src, updatedAt }: { src: string; updatedAt?: string | null | undefined }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <img
        src={src}
        alt="Mã QR đăng nhập Zalo cho bot"
        className="h-56 w-56 rounded-lg border border-slate-200"
      />
      {updatedAt ? (
        <span className="text-sm text-slate-600">
          Cập nhật lúc {new Date(updatedAt).toLocaleString('vi-VN')}
        </span>
      ) : null}
      <span className="text-sm text-amber-900">
        Quét bằng Zalo trên điện thoại phụ (tài khoản bot).
      </span>
    </div>
  );
}
