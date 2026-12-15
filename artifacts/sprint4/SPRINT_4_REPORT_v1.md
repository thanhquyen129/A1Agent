# BÁO CÁO NGHIỆM THU SPRINT — DỰ ÁN A1Agent

> **Quy tắc sắt từ Kiến trúc sư trưởng:** KHÔNG CÓ BẰNG CHỨNG = CHƯA LÀM. Dán log thực tế (stdout/exit code). Nộp báo cáo này lên Google Drive `A1/A1Agent/Report/` và DỪNG CHỜ KÝ DUYỆT trước khi gắn tag `v1.0.0` / Go-Live.

## PHẦN A — THÔNG TIN ĐỊNH DANH

- **Dự án:** A1Agent (A1 Logistics Platform × LSS Logistics)
- **Sprint số:** `4` (FINAL — Production Hardening / Oracle Deploy / Go-Live prep)
- **Phiên bản báo cáo:** `v1`
- **Thời gian hoàn thành:** `2026-12-15 ~18:10 +07`
- **Git Branch:** `feat/sprint-4-production-hardening`
- **Commit SHA cuối cùng:** `cb4e8bc3a0162fe2171a0c67f30d09dcabce7312d87addbe62fc6f1bacac0552` (implementation tip — gates xanh trên tree này; docs pin commit có thể theo sau)
- **Pull Request / Tag:** PR chưa mở · **KHÔNG** gắn `v1.0.0` (chờ CA PASS)
- **Điều kiện tiên quyết:** Sprint 3 `SPRINT_3_REPORT_v2` APPROVED (PASS); `feat/sprint-3-excel-and-web-portal` fast-forward merge vào `main` (tip docs `74515a0` / code tip `a9ff927` / report tip `109c95b`); nhánh Sprint 4 tạo từ `main`.

## PHẦN B — MA TRẬN PHẠM VI HOÀN THÀNH (TASK MATRIX)

| Mã Task | Yêu cầu trong Prompt | Trạng thái | File chính đã tạo/sửa | Sai lệch / Ghi chú |
| --- | --- | --- | --- | --- |
| Merge gate | Merge Sprint 3 → `main` + branch Sprint 4 | DONE | `main` @ `74515a0`, `feat/sprint-4-production-hardening` | Fast-forward |
| P2 Rules | `hasOnly` audit + `email_verified` self-read `allowed_users` | DONE | `firestore.rules`, `firestore-rules.check.test.ts`, `scripts/firestore-rules-check.mjs` | |
| P2 Portal | `manualChunks` firebase/react, lazy `AdminBotPage`, KPI NEEDS_CHECK+UPDATED, UAT Wizard B3 Netpost | DONE | `vite.config.ts`, `App.tsx`, `shipmentService.ts`, `TemplateManager.wizard-uat.test.tsx` | Entry `index-*.js` ~95KB; `AdminBotPage-*.js` tách riêng |
| P2 Bot | `ZaloMessagingGateway.sendFile` (.xlsx via zca attachments + fallback + tests) | DONE | `zalo-client.ts`, `zalo-client.test.ts`, `types.ts` | |
| Task 4.1 | Oracle setup / PM2 / deploy / backup | DONE | `infra/oracle/setup-ubuntu.sh`, `ecosystem.config.cjs`, `deploy.sh`, `backup-firestore.ts`, `apps/bot-worker/src/ops/backup-firestore*.ts` | Live Oracle SSH = MANUAL |
| Task 4.2 | CI/CD + knip/deps | DONE | `.github/workflows/ci.yml`, `deploy-web.yml`, `knip.json`, `scripts/knip-check.mjs` | Tag deploy chờ CA |
| Task 4.3 | Chaos + security matrix + zero-cost + audit | DONE (sim) | `chaos/chaos-drill.test.ts`, `firestore-security-matrix.test.ts`, `scripts/zero-cost-check.mjs` | Live kill -9 / QR revoke / Spark console = MANUAL |
| Task 4.4 | Handover docs + `#` command aliases | DONE | `docs/HUONG_DAN_LSS_LOGISTICS.md`, `docs/RUNBOOK_VAN_HANH_A1.md`, `commandParser.ts`, `commandHandler.ts` | |

## PHẦN C — BẰNG CHỨNG KIỂM CHỨNG TỰ ĐỘNG (RAW LOGS)

Raw logs đầy đủ: Google Drive `A1/A1Agent/Report/sprint4_evidence/` (+ local `artifacts/sprint4/`).

### Tổng hợp EXIT_CODE (tip working tree / commit cuối)

| Gate | EXIT_CODE | Artifact |
| --- | --- | --- |
| `pnpm typecheck` | **0** | `typecheck.txt` |
| `pnpm lint` | **0** | `lint.txt` |
| `pnpm test` | **0** | `test.txt` |
| `pnpm test:coverage` | **0** | `test-coverage.txt` |
| `pnpm build` | **0** | `build.txt` |
| `pnpm audit:high` / `pnpm audit` | **0** | `audit.txt` |
| `pnpm secret:scan` | **0** | `secret-scan.txt` |
| `pnpm deps:check` (+ knip) | **0** | `deps-check.txt` |
| `pnpm firestore:rules-check` | **0** | `firestore-rules-check.txt` |
| `pnpm zero-cost:check` | **0** | `zero-cost-check.txt` |
| `pnpm chaos:drill` | **0** | `chaos-drill.txt` |

### Test counts (khớp log `test.txt`)

| Workspace | Test Files | Tests |
| --- | --- | --- |
| `packages/shared` | 11 passed | 53 passed |
| `apps/bot-worker` | 55 passed | 215 passed |
| `apps/web-portal` | 8 passed | 21 passed |
| **Tổng** | **74** | **289** |
| Skipped / `.only` | **0** | **0** |

### Coverage gates (`test-coverage.txt` — All coverage gates PASS)

| Module | Statements | Branches | Functions | Lines |
| --- | --- | --- | --- | --- |
| `packages/shared` | 99.00 | 91.63 | 100.00 | 99.00 |
| `excel/` | 99.17 | 89.06 | 100.00 | 99.17 |
| `parsers/` | 97.85 | 96.23 | 100.00 | 97.85 |
| `pipeline/` | 92.81 | 85.71 | 97.78 | 92.81 |
| `ai/` | 95.21 | 89.09 | 97.83 | 95.21 |
| `db/` | 96.23 | 86.92 | 96.47 | 96.23 |
| `security/` | 96.23 | 91.18 | 100.00 | 96.23 |
| `storage/` | 98.33 | 94.87 | 100.00 | 98.33 |
| `zalo/` | 96.24 | 85.44 | 94.12 | 96.24 |
| `ops/` | 100.00 | 87.18 | 100.00 | 100.00 |
| `commands/` | 99.73 | 89.63 | 100.00 | 99.73 |
| `scheduler/` | 91.30 | 100.00 | 85.71 | 91.30 |

### Build chunk evidence (P2)

```text
dist/assets/index-BW6m2BBw.js          94.54 kB
dist/assets/AdminBotPage-Clyg8l4p.js   19.15 kB
dist/assets/react-sZSMLy8D.js         143.02 kB
dist/assets/firebase-89FP6y0z.js      721.38 kB
```

## PHẦN D — KIỂM CHỨNG NGHIỆP VỤ LSS LOGISTICS & QUOTA 0Đ

- Mẫu chuẩn Netpost `809-20125081` + `(200k an ninh)`: **PASS** (UAT Wizard CR-01 Bước 3 + chaos burst regex).
- KPI Dashboard cộng đủ `NEEDS_CHECK` + `UPDATED`: **PASS**.
- Zero-cost guard (no Functions/Storage, UFW SSH-only, health 127.0.0.1, limit 500): **PASS** (`zero-cost-check`).
- `#tongket` / `#kiemtra` / `#xuatbanle` / `#danhsachnhom` / `#trangthai`: **PASS** (parser + handler tests).

## PHẦN E — RỦI RO, QUYẾT ĐỊNH KỸ THUẬT & VIỆC CẦN CON NGƯỜI THAO TÁC

### Quyết định kỹ thuật

- Chaos Scenario 1 dùng mô phỏng text cho “ảnh mờ / excel” trong CI (tránh sharp buffer giả); preprocessor ảnh/Excel vẫn có unit/integration riêng.
- Backup production chạy `node apps/bot-worker/dist/ops/backup-firestore-cli.js`; `infra/oracle/backup-firestore.ts` là entry tài liệu.
- Deploy health chấp nhận `"status":"UP"|"healthy"` (worker hiện trả `UP`).

### MANUAL_ACTION_REQUIRED (trước Go-Live / tag `v1.0.0`)

1. Provision Oracle Always Free + chạy `setup-ubuntu.sh` + deploy tag (sau CA PASS).
2. Soak test 24–48h PM2 logs thật.
3. Zalo QR revoke drill + `kill -9` PM2 recovery trên VM.
4. Xác nhận Firebase **Spark** (không Blaze/thẻ) + Gemini Free Tier trên console.
5. UAT thực địa ≥1 nhân viên LSS trên Portal production.
6. Gắn tag `v1.0.0` + kích hoạt `deploy-web.yml` **chỉ sau** CA Final Sign-Off.

### Rủi ro tồn đọng

- **P2:** Entrypoint `index.ts` vẫn mặc định Mock gateway/repo cho local/dev — production wiring cần `USE_LIVE` / env production khi go-live (ghi trong Runbook).
- **P2:** Firebase rules matrix là static string audit (không emulator CI).

---

## PHẦN F — KIỂM TRA CHÉO CỦA KIẾN TRÚC SƯ TRƯỞNG (CHIEF ARCHITECT AUDIT GATE — CHỈ GEMINI ĐIỀN)

- [ ] 1. Tuân thủ Kiến trúc 0đ (Không Cloud Functions / Firebase Storage / dịch vụ trả phí)
- [ ] 2. Code Clean & Type Safety (0 `any`, 0 `@ts-ignore`, 0 silent catch, 0 hardcode secret/model)
- [ ] 3. Chuẩn nghiệp vụ Air Cargo (AWB key, Flight Date, 200k->200000, Edit/Cancel transaction)
- [ ] 4. Test & Bằng chứng trung thực (Coverage đạt chuẩn, 0 skipped, khớp Commit SHA)
- [ ] 5. An toàn vận hành & Anti-ban (AES-256-GCM session, jitter, 429 queue, fallback `NEEDS_CHECK`)
- [ ] 6. Bảo mật Firestore Rules & Oracle VM UFW
- [ ] 7. Trải nghiệm Non-Tech & Excel công thức `SUMIF` thật
- [ ] 8. Commercial Readiness (Pino JSON logs, graceful shutdown, tài liệu vận hành)

- **VERDICT:** `[ ] APPROVED (PASS)` | `[ ] REJECTED (REWORK REQUIRED)`
- **Ghi chú / Yêu cầu sửa (P0/P1):** ...

### Evidence links

- Local: `artifacts/sprint4/`
- Drive: `A1/A1Agent/Report/sprint4_evidence/` + `SPRINT_4_REPORT_v1`
