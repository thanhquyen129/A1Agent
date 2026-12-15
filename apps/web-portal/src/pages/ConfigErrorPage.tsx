interface ConfigErrorPageProps {
  reason: string;
}

/** Production fail-closed screen when Firebase env is missing/invalid. */
export function ConfigErrorPage({ reason }: ConfigErrorPageProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-lg rounded-2xl border border-rose-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-rose-800">
          A1 Logistics Platform × LSS Logistics
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Cổng chưa sẵn sàng</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-700">
          Không thể mở cổng bảng kê vì thiếu cấu hình kết nối an toàn. Chế độ demo đã bị khóa trên
          bản production để tránh lộ dữ liệu mẫu.
        </p>
        <p className="mt-4 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-950">
          {reason}
        </p>
        <p className="mt-4 text-sm text-slate-600">
          Vui lòng liên hệ quản trị viên A1 Logistics Platform để cấu hình lại biến môi trường
          Firebase trước khi sử dụng.
        </p>
      </div>
    </div>
  );
}
