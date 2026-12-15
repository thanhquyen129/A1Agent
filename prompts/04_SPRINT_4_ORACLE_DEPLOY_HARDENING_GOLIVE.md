# SPRINT 4 PROMPT (FINAL) — Oracle Cloud Always Free Deploy, Hardening, UAT & Go-Live

> Điều kiện tiên quyết: Sprint 3 đã được Chief Architect duyệt PASS và merge vào `main`.
> Branch bắt buộc: `feat/sprint-4-production-hardening`

## Nhiệm vụ bắt buộc

1. **Task 4.1 (Oracle Cloud Always Free Infra):** Tạo `infra/oracle/setup-ubuntu.sh` (swap 2GB, Node 22 LTS, pnpm, PM2, UFW chỉ mở port 22, fail2ban, TZ `Asia/Ho_Chi_Minh`), `ecosystem.config.cjs` (`max_memory_restart: '450M'`, `pm2-logrotate` 14 ngày), `deploy.sh` (kéo tag release, build, reload, kiểm tra `/health`, tự rollback nếu lỗi), và `backup-firestore.ts` (cron 02:00 nén JSON `.gz` đẩy lên Drive `A1Agent_Vault/_Backups/`, giữ 30 ngày).
2. **Task 4.2 (GitHub Actions CI/CD):** `.github/workflows/ci.yml` (typecheck, lint, test, build, secret scan) và `deploy-web.yml` (deploy Firebase Hosting + Firestore rules/indexes theo tag `v*.*.*`). Quét dọn code chết/thư viện thừa trước khi tag `v1.0.0`.
3. **Task 4.3 (Hardening, Chaos & Security Audit):** Chạy và ghi nhận bằng chứng 6 bài kiểm tra: Burst Load 40 tin/2 phút, Quota 429 Exhaustion, Zalo Disconnect & QR Recovery Drill, `kill -9` PM2 Crash Recovery, Firebase Rules Unit Tests (unauth/non-whitelist/staff/admin) + `pnpm audit`, và Zero-Cost Billing Guard Check.
4. **Task 4.4 (Commercial Handover Docs):** Viết `docs/HUONG_DAN_LSS_LOGISTICS.md` (1 trang A4 thuần tiếng Việt cho nhân viên non-tech) và `docs/RUNBOOK_VAN_HANH_A1.md` (cho team kỹ thuật A1).

## Definition of Done (Final Go-Live Gate)

- CI xanh 100%, release `v1.0.0`, soak test thực tế 24–48h ổn định trên Oracle Cloud + Firebase Hosting, hoàn tất UAT với nhân viên LSS Logistics, 0 lỗi P0/P1.
- Nộp `SPRINT_4_FINAL_GO_LIVE_REPORT_v1` lên `A1/A1Agent/Report/` chờ Kiến trúc sư trưởng ký Final Sign-Off kết thúc dự án.
