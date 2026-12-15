# SPRINT 3 PROMPT — Động Cơ Xuất Excel Kế Toán, Cron/Lệnh Chat Zalo & Web Portal Non-Tech

> Điều kiện tiên quyết: Sprint 2 đã được Chief Architect duyệt PASS và merge vào `main`.
> Branch bắt buộc: `feat/sprint-3-excel-and-web-portal`

## Nhiệm vụ bắt buộc

1. **Task 3.1 (Shared ExcelJS Engine):** Xây dựng `packages/shared/src/excel/excelExporter.ts` chạy được trên cả Node.js và Browser. Hỗ trợ xuất tách file theo từng group (`LSS_<GroupSlug>_<DD-MM-YYYY>.xlsx`) và xuất gộp nhiều sheet (`TONG_HOP` + từng group). Đủ 14 cột chuẩn, header thương hiệu `CÔNG TY LSS LOGISTICS` & `Powered by A1 Logistics Platform`, Freeze Panes, AutoFilter, format số `#,##0`, hyperlink chứng từ Drive, tô vàng `#FFF3CD` (`NEEDS_CHECK`/`UPDATED`), tô đỏ gạch ngang `#F8D7DA` (`CANCELLED`), và công thức thật `=SUMIF(...)` loại trừ dòng `ĐÃ HỦY`.
2. **Task 3.2 (Cron Auto-Send & Chat Commands):** `node-cron` (múi giờ `Asia/Ho_Chi_Minh`, mặc định 18:00 & 22:00) tự gửi file Excel từng group có phát sinh + tóm tắt tổng. Lệnh chat tiếng Việt từ `allowed_command_senders`: `"xuất hôm nay"`, `"xuất hôm qua"`, `"xuất ngày DD/MM"`, `"bảng kê tuần này"`, `"bảng kê tháng MM"`, `"trạng thái bot"`.
3. **Task 3.3 (Firebase Web Portal cho Non-Tech):** React + Vite + TailwindCSS + Firebase Auth (Google Sign-In + whitelist) + Firestore (bắt buộc query theo `flightDate` + `limit(500)`). 100% tiếng Việt, chữ >= 14px, không jargon kỹ thuật:
   - Màn hình Bảng Kê: lọc group/ngày nhanh, 4 thẻ KPI, bảng tô vàng dòng cần kiểm tra, sửa nhanh inline + lưu `audit_logs`, xem tin gốc & lịch sử sửa, mở chứng từ Drive, tải Excel trực tiếp trên trình duyệt.
   - Màn hình Admin: trạng thái Bot realtime, hiển thị mã QR quét lại Zalo, quản lý group & whitelist email.
4. **Task 3.4 (Tests):** Unit test mở lại file `.xlsx` kiểm tra công thức `SUMIF`, màu tô, đủ 14 cột, không lỗi font tiếng Việt; unit test command parser; build production Web Portal + cấu hình `firebase.json`.

## Definition of Done (Hard Gate)

- Full checks PASS 100%, đính kèm file Excel mẫu thật & ảnh chụp UI Web Portal trong `SPRINT_3_REPORT_v1` nộp lên `A1/A1Agent/Report/` và DỪNG CHỜ DUYỆT.
