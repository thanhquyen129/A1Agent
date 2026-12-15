# SPRINT 2 PROMPT — Zalo Bot Worker 24/7, Firestore Idempotency, Drive Vault & Alerting

> Điều kiện tiên quyết: Sprint 1 đã được Chief Architect duyệt PASS và merge vào `main`.
> Branch bắt buộc: `feat/sprint-2-zalo-firestore-drive`

## Nhiệm vụ bắt buộc

1. **Task 2.1 (Zalo Adapter & Security):** Tích hợp `zca-js` sau interface `IMessagingGateway`. Mã hóa session trên đĩa bằng AES-256-GCM (`SESSION_ENCRYPTION_KEY`). Đồng bộ mã QR Base64 lên `system_status/zalo_bot` khi cần quét lại và xóa ngay sau khi login thành công. Bọc gửi tin bằng `SendQueue` (jitter 1.5–4s, max 10/phút) + Circuit Breaker. Cache `monitored_groups` trong RAM với `onSnapshot`.
2. **Task 2.2 (Google Drive Vault):** OAuth2 Refresh Token lưu chứng từ gốc vào `A1Agent_Vault/YYYY-MM-DD/<GroupName>/` (giới hạn <= 20MB, retry 3 lần, trả `webViewLink`). Nếu lỗi upload vẫn lưu DB kèm cờ `NEEDS_CHECK`.
3. **Task 2.3 (Firestore Repository & Rules):** Dùng `firebase-admin`. Dedupe 100% qua `processed_messages/{sourceMessageId}`. Dùng Firestore Transaction xử lý trùng AWB / reply sửa đơn (lưu `revisionHistory[]`, đổi `status = 'UPDATED'`) và hủy đơn (`status = 'CANCELLED'`, không xóa cứng). Tạo `firestore.rules` (default deny, whitelist `allowed_users`, phân quyền `staff`/`admin`) và `firestore.indexes.json`.
4. **Task 2.4 (Pipeline & Context Window):** Bộ đệm trượt trong RAM lưu 5 tin gần nhất theo `(groupId, senderId)` trong 3 phút để nối ảnh chụp bill với tin nhắn chú thích liền kề. Pino JSON logging có redact trường nhạy cảm.
5. **Task 2.5 (Health & Telegram Alerting):** HTTP health chỉ bind `127.0.0.1:3099/health`. Cảnh báo Telegram khi văng phiên Zalo/yêu cầu QR, 5+ lỗi 429 liên tiếp, hoặc crash. Graceful shutdown (`SIGINT`/`SIGTERM`).
6. **Task 2.6 (Integration Tests):** Kiểm thử idempotency, edit/cancel transaction, context window ảnh + text, và AES-256-GCM session crypto (coverage >= 85%).

## Definition of Done (Hard Gate)

- Full checks PASS 100%, demo thực tế với group Zalo test, nộp `SPRINT_2_REPORT_v1` lên `A1/A1Agent/Report/` và DỪNG CHỜ DUYỆT.
