# BÁO CÁO NGHIỆM THU SPRINT — DỰ ÁN A1Agent

> **Quy tắc sắt:** KHÔNG CÓ BẰNG CHỨNG = CHƯA LÀM. Raw logs trong `artifacts/sprint3/`. Nộp `SPRINT_3_REPORT_v1` lên Google Drive `A1/A1Agent/Report/` và DỪNG CHỜ KÝ DUYỆT trước khi Sprint 4.

## PHẦN A — THÔNG TIN ĐỊNH DANH

- **Dự án:** A1Agent (A1 Logistics Platform × LSS Logistics)
- **Sprint số:** `3`
- **Phiên bản báo cáo:** `v1`
- **Thời gian hoàn thành:** `2026-12-15 17:00 +07`
- **Git Branch:** `feat/sprint-3-excel-and-web-portal`
- **Commit SHA cuối cùng:** `3d02459ce23ce48a93fbebf1421fc8d97a9cdcf45a1e6c809dfc9bcbba5876ca`
- **Commit base (main sau merge Sprint 2 APPROVED):** `733ab8f92eb8a2133f4b282f0297ae403ddf66aa4ad4983015490fc47012cc4e`
- **Mã nhiệm vụ:** `SPRINT-03`
- **Prompt:** `03_SPRINT_3_PROMPT_EXCEL_ENGINE_AND_WEB_PORTAL` + Audit Gate Sprint 2 (OK status, email_verified, audit_logs, coverage)

## PHẦN B — MA TRẬN PHẠM VI HOÀN THÀNH (TASK MATRIX)

| Mã Task | Yêu cầu trong Prompt | Trạng thái | File chính | Ghi chú |
| --- | --- | --- | --- | --- |
| Task 3.1 | Shared ExcelJS isomorphic exporter (14 cột, SUMIF, màu cảnh báo, 2 chế độ) | DONE | `packages/shared/src/excel/*` | SUMIF loại trừ `ĐÃ HỦY`; status domain = `OK` (không `CONFIRMED`) |
| Task 3.2 | Cron 18:00/22:00 + lệnh chat VN + SendQueue | DONE | `apps/bot-worker/src/scheduler/*`, `commands/*` | Whitelist `allowed_command_senders` |
| Task 3.3 | Web Portal Firebase non-tech (VI UI, KPI, sửa+audit, Excel browser, Admin QR) | DONE | `apps/web-portal/src/**` | Demo mode khi thiếu `VITE_FIREBASE_*` |
| Task 3.4 | Tests Excel + commandParser + build portal + firebase.json SPA | DONE | `*.test.ts(x)`, `firebase.json` | Sample xlsx + UI screenshots trong artifacts |
| CR-01 | Quản lý mẫu tin (previewTemplateParse trên browser) | DONE | `TemplateManager.tsx` | Wizard 3 bước, duplicate |
| CR-02 | Ngân sách AI trên Admin | DONE | `AdminBotPage.tsx` | Free / ≥80% cam / trần đỏ |
| Audit Gate | `email_verified` + audit_logs append-only | DONE | `firestore.rules`, `firestore-rules.check.test.ts` | `allow create: if isStaff(); update/delete: false` |
| Audit Gate | Un-exclude `genai-sdk-adapter` + excel coverage ≥85% | DONE | `vitest.config.ts`, `check-coverage-gates.mjs` | `genai-sdk-adapter` trong coverage + mock live adapter |

## PHẦN C — BẰNG CHỨNG KIỂM CHỨNG TỰ ĐỘNG (RAW LOGS)

Raw logs: `artifacts/sprint3/{typecheck,lint,test,test-coverage,build,audit,secret-scan,deps-check,firestore-rules-check}.txt`

1. **`pnpm typecheck`:** PASS — shared + bot-worker + web-portal
2. **`pnpm lint`:** PASS — 0 errors, 0 warnings
3. **`pnpm test`:** PASS — shared **53**, bot-worker **191**, web-portal **12** (tổng **256**), 0 skipped
4. **`pnpm test:coverage`:** PASS — All coverage gates PASS
   | Module | Statements | Branches | Functions | Lines |
   | --- | --- | --- | --- | --- |
   | `packages/shared` | 99.00 | 91.63 | 100 | 99.00 |
   | `excel/` | 99.17 | 89.06 | 100 | 99.17 |
   | `parsers/` | 97.85 | 91.77 | 100 | 97.85 |
   | `pipeline/` | 92.65 | 85.19 | 97.78 | 92.65 |
   | `ai/` (gồm genai-sdk-adapter) | 95.21 | 89.09 | 97.83 | 95.21 |
   | `db/` | 96.23 | 86.97 | 96.47 | 96.23 |
   | `commands/` | 99.65 | 87.76 | 100 | 99.65 |
   | `scheduler/` | 91.30 | 100 | 85.71 | 91.30 |
5. **`pnpm build`:** PASS — exceljs chunk tách riêng trên web-portal
6. **`pnpm audit --audit-level=high`:** PASS (1 high ignored theo `pnpm.auditConfig` sẵn có — GHSA tinypool)
7. **`pnpm secret:scan`:** PASS — 0 leaked secrets
8. **`pnpm deps:check`:** PASS
9. **`pnpm firestore:rules-check`:** PASS — email_verified + audit_logs append-only

## PHẦN D — KIỂM CHỨNG NGHIỆP VỤ LSS LOGISTICS & QUOTA 0Đ

- Mẫu Netpost `809-20125081` + phí an ninh trong Excel sample: PASS — `artifacts/sprint3/LSS_Netpost_11-12-2026.xlsx`
- SUMIF live loại trừ `ĐÃ HỦY`; tô vàng NEEDS_CHECK/UPDATED; gạch ngang CANCELLED: PASS (unit test mở lại file bằng exceljs)
- Web Portal KPI loại trừ CANCELLED; nút “Đã kiểm tra & Lưu” → `status: 'OK'`: PASS
- UI 100% tiếng Việt (demo): PASS — screenshots
  - `artifacts/sprint3/ui-login.png`
  - `artifacts/sprint3/ui-dashboard-1366x768.png`
  - `artifacts/sprint3/ui-dashboard-1920x1080.png`
  - `artifacts/sprint3/ui-admin-1366x768.png`
- `firebase.json` hosting rewrite SPA → `/index.html`: PASS
- Ước tính quota 0đ: Excel chạy client-side (0 Cloud Functions); query shipments `flightDate` + `limit(500)`; cron chỉ gửi group có phát sinh

## PHẦN E — RỦI RO, QUYẾT ĐỊNH KỸ THUẬT & VIỆC CẦN CON NGƯỜI

- **Quyết định kỹ thuật:**
  - `audit_logs`: client append-only (`create if isStaff()` + schema `isValidAuditLog()`), khóa `update/delete` — phù hợp Spark (không Cloud Functions).
  - `isAllowedUser()` yêu cầu `request.auth.token.email_verified == true`.
  - Gateway `sendFile` optional; fallback text nếu SDK chưa gắn file send.
- **Rủi ro / hạn chế:**
  - `P1` — Production cần cấu hình `VITE_FIREBASE_*` + whitelist `allowed_users` + deploy rules/indexes.
  - `P1` — Zalo file send thật phụ thuộc zca-js adapter (Sprint 4 harden).
  - `P2` — Bundle portal lớn (exceljs ~940kB) đã code-split; có thể lazy-load thêm ở Sprint 4.
- **Manual Steps (Chủ dự án):**
  1. Deploy `firestore.rules` + `firestore.indexes.json`
  2. Seed `allowed_users` / `allowed_command_senders` / `monitored_groups`
  3. Set `VITE_FIREBASE_*` và Hosting deploy
  4. Xác nhận cron 18:00/22:00 trên VM (Sprint 4)

---

## PHẦN F — KIỂM TRA CHÉO CỦA KIẾN TRÚC SƯ TRƯỞNG (CHỈ GEMINI ĐIỀN)

- [ ] 1. Tuân thủ Kiến trúc 0đ
- [ ] 2. Code Clean & Type Safety
- [ ] 3. Chuẩn nghiệp vụ Air Cargo (`OK` không `CONFIRMED`, SUMIF)
- [ ] 4. Test & Bằng chứng trung thực
- [ ] 5. An toàn vận hành & Anti-ban
- [ ] 6. Bảo mật Firestore Rules (`email_verified`, audit_logs append-only)
- [ ] 7. Trải nghiệm Non-Tech & Excel công thức `SUMIF` thật
- [ ] 8. Commercial Readiness

- **VERDICT:** `[ ] APPROVED (PASS)` | `[ ] REJECTED (REWORK REQUIRED)`
- **Ghi chú / Yêu cầu sửa (P0/P1):** ...
