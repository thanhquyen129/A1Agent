# Runbook vận hành A1Agent — A1 Logistics Platform

Dành cho kỹ sư A1. Môi trường production: **Oracle Cloud Always Free** + **Firebase Spark** + **Google Drive Vault** + **Gemini Free Tier** (0đ).

## 1) Khởi tạo Oracle Cloud Always Free

1. Tạo VM Ubuntu 22.04/24.04 (khuyến nghị region **Singapore** hoặc **Tokyo**).
   - AMD Micro 1 OCPU / 1GB RAM **hoặc** Ampere A1 (Always Free).
2. SSH bằng key; `sudo bash infra/oracle/setup-ubuntu.sh`.
3. Clone repo vào `~/a1agent`, tạo `.env.production` từ `.env.example`, `chmod 600 .env.production`.
4. Bắt buộc có: `SESSION_ENCRYPTION_KEY` (64 hex), Telegram alert, Firebase SA, Drive OAuth, Gemini key, `DEFAULT_REPORT_GROUP_ID`.
5. Deploy: `bash infra/oracle/deploy.sh vX.Y.Z` (sau khi Chief Architect duyệt tag).
6. Xác nhận health: `curl -s http://127.0.0.1:3099/health` → `"status":"UP"`.
7. PM2: `pm2 status` · process `a1agent-worker` · `max_memory_restart=450M` · logrotate 14 ngày.

## 2) Biến môi trường & bảo mật

| Hạng mục                        | Quy tắc                                                         |
| ------------------------------- | --------------------------------------------------------------- |
| `.env` / SA JSON / Zalo session | Không commit; `chmod 600`                                       |
| Session Zalo                    | AES-256-GCM tại `ZALO_SESSION_FILE`; chỉ user chạy bot đọc được |
| Health                          | Chỉ `127.0.0.1:3099` — UFW không mở 3099/3000                   |
| UFW                             | Chỉ SSH 22 inbound                                              |
| Outbound Zalo                   | Jitter 1500–4000ms, max 10 msg/phút, circuit breaker            |

## 3) Phục hồi phiên Zalo (QR)

1. Telegram nhận `CRITICAL` / `AWAITING_QR`.
2. Mở Web Portal → trang Quản trị bot → hiển thị QR.
3. Quét bằng **tài khoản Zalo phụ** (không dùng số chính công ty).
4. Sau khi ONLINE, xác nhận không reprocess tin cũ (`processed_messages` idempotency).
5. Nếu QR không lên Portal: `pm2 logs a1agent-worker --lines 200` và kiểm tra `system_status`.

## 4) Thêm/xóa nhóm & user

- `monitored_groups/{groupId}` — chỉ **admin** ghi (Portal hoặc Firebase Console).
- `allowed_users/{email}` — role `staff` | `admin`; email Google phải **verified**.
- `allowed_command_senders/{senderId}` — whitelist lệnh chat Zalo.

## 5) Backup & restore Firestore

- Cron 02:00 `Asia/Ho_Chi_Minh`: `node apps/bot-worker/dist/ops/backup-firestore-cli.js`
- File: `A1Agent_Vault/_Backups/backup_shipments_YYYYMMDD_HHmmss.json.gz` (giữ 30 ngày).
- Restore (thủ công):
  1. Tải `.json.gz` từ Drive, giải nén JSONL.
  2. Import từng dòng vào collection `shipments` bằng script Admin SDK (không ghi đè lịch sử nếu không chắc).
  3. Đối chiếu `awbNumber + groupId + flightDate`.

## 6) Deploy Web Portal / Rules

- Tag `v*.*.*` kích hoạt `.github/workflows/deploy-web.yml`.
- Deploy: Firestore rules + indexes + Hosting project `a1-logistics-prod`.
- Secret: `FIREBASE_SERVICE_ACCOUNT`, `VITE_FIREBASE_*`.

## 7) Sự cố thường gặp

| Triệu chứng           | Hành động                                                |
| --------------------- | -------------------------------------------------------- |
| OOM / restart vòng    | Kiểm tra swap 2GB, `pm2 logs`, giảm concurrency Gemini   |
| Gemini 429 storm      | Telegram alert; tin mới → `NEEDS_CHECK`; chờ quota reset |
| Excel font / tổng sai | Portal xuất lại; kiểm tra dòng HỦY không bị cộng         |
| Deploy fail health    | `deploy.sh` tự rollback tag trước + Telegram P0          |
| `kill -9` worker      | PM2 tự restart <5s; session AES được nạp lại             |

## 8) Checklist Go-Live (sau khi CA ký PASS)

- [ ] CI xanh trên tip commit
- [ ] Tag `v1.0.0` (chỉ sau chữ ký Chief Architect)
- [ ] Soak 24–48h trên Oracle
- [ ] UAT 1 nhân viên LSS tự đối soát Portal
- [ ] 0 P0/P1 mở
