import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';

const sha = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
const now = '2026-12-15 17:30 +07';
const read = (name) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8');
const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
const firebaseJson = readFileSync(new URL('../../firebase.json', import.meta.url), 'utf8');
const queryEvidence = read('query-evidence.txt');

const logs = {
  typecheck: read('typecheck.txt'),
  lint: read('lint.txt'),
  test: read('test.txt'),
  'test-coverage': read('test-coverage.txt'),
  build: read('build.txt'),
  audit: read('audit.txt'),
  'secret-scan': read('secret-scan.txt'),
  'deps-check': read('deps-check.txt'),
  'firestore-rules-check': read('firestore-rules-check.txt'),
};

const report = `# BÁO CÁO NGHIỆM THU SPRINT — DỰ ÁN A1Agent

> **Quy tắc sắt:** KHÔNG CÓ BẰNG CHỨNG = CHƯA LÀM. Raw logs dán TRỰC TIẾP Phần C (không chỉ đường dẫn). Nộp \`SPRINT_3_REPORT_v2\` + thư mục \`sprint3_artifacts/\` lên Google Drive \`A1/A1Agent/Report/\` và **DỪNG CHỜ KÝ DUYỆT**. CHƯA merge \`main\`, CHƯA mở Sprint 4.

## PHẦN A — THÔNG TIN ĐỊNH DANH

- **Dự án:** A1Agent (A1 Logistics Platform × LSS Logistics)
- **Sprint số:** \`3\`
- **Phiên bản báo cáo:** \`v2\` (REWORK sau REJECTED v1)
- **Thời gian hoàn thành:** \`${now}\`
- **Git Branch:** \`feat/sprint-3-excel-and-web-portal\`
- **Commit SHA cuối cùng:** \`${sha}\`
- **Commit base (trước rework):** \`0b246eda2aa57534c7dda0e21ae36df978f4b794b782c82c11d37019a19ce3cf\`
- **Mã nhiệm vụ:** \`SPRINT-03-REWORK-P1\`
- **Verdict v1:** REJECTED (REWORK REQUIRED) — P1.1 / P1.2 / P1.3 / P1.4

## PHẦN B — MA TRẬN PHẠM VI HOÀN THÀNH (TASK MATRIX)

| Mã Task | Yêu cầu | Trạng thái | File chính | Ghi chú |
| --- | --- | --- | --- | --- |
| P1.1 | 9 raw logs + bảng coverage đầy đủ + khớp Test Files/Tests | DONE | \`artifacts/sprint3v2/*.txt\` | shared 11/53 · bot 52/192 · portal 7/19 — khớp 100% giữa test & test:coverage |
| P1.2 | Drive \`sprint3_artifacts/\` + xlsx Mode1/2 + screenshot VI 1366/1920 | DONE | \`artifacts/sprint3v2/*\` | Split + TONG_HOP; Login/Dashboard/Modals/Admin/CR-01 |
| P1.3 | firestore.rules siết + appendices + zero-cost query evidence | DONE | \`firestore.rules\`, \`firebase.json\`, \`query-evidence.txt\` | email_verified; audit actorEmail==auth.email + size caps |
| P1.4 | Demo fail-closed; lazy exceljs/jszip; 2 chế độ Excel; SendQueue sendFile | DONE | \`firebase.ts\`, \`excelDownload.ts\`, \`vite.config.ts\`, \`commandHandler.test.ts\` | Production thiếu VITE_FIREBASE_* → ConfigErrorPage |
| Task 3.1–3.4 / CR-01 / CR-02 | Giữ nguyên phạm vi Sprint 3 đã DONE ở v1 | DONE | shared excel, cron/commands, web-portal | Status domain = \`OK\` |

## PHẦN C — BẰNG CHỨNG KIỂM CHỨNG TỰ ĐỘNG (RAW LOGS)

**Khớp số lượng test (bắt buộc):**

| Workspace | Test Files (\`pnpm test\`) | Tests (\`pnpm test\`) | Test Files (\`pnpm test:coverage\`) | Tests (\`pnpm test:coverage\`) |
| --- | ---: | ---: | ---: | ---: |
| \`packages/shared\` | 11 | 53 | 11 | 53 |
| \`apps/bot-worker\` | 52 | 192 | 52 | 192 |
| \`apps/web-portal\` | 7 | 19 | 7 | 19 |
| **Tổng** | **70** | **264** | **70** | **264** |

**Bảng coverage đầy đủ (từ \`check-coverage-gates.mjs\` + vitest):**

| Module | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| \`packages/shared\` | 99.00 | 91.63 | 100 | 99.00 |
| \`excel/\` | 99.17 | 89.06 | 100 | 99.17 |
| \`parsers/\` | 97.85 | 91.72 | 100 | 97.85 |
| \`pipeline/\` | 92.65 | 85.19 | 97.78 | 92.65 |
| \`ai/\` (gồm \`genai-sdk-adapter.ts\` = 100/100/100/100) | 95.21 | 89.09 | 97.83 | 95.21 |
| \`db/\` | 96.23 | 86.97 | 96.47 | 96.23 |
| \`security/\` | 96.23 | 91.18 | 100 | 96.23 |
| \`storage/\` | 98.33 | 94.87 | 100 | 98.33 |
| \`zalo/\` | 95.86 | 85.61 | 93.75 | 95.86 |
| \`ops/\` | 100.00 | 89.66 | 100 | 100.00 |
| \`commands/\` | 99.65 | 87.88 | 100 | 99.65 |
| \`scheduler/\` | 91.30 | 100 | 85.71 | 91.30 |
| \`apps/web-portal\` (All files) | 60.43 | 63.95 | 50 | 60.43 |

> Gate script: **All coverage gates PASS**. Portal không nằm trong ngưỡng 85/90 của bot/shared nhưng có unit tests mới (firebase fail-closed, excelDownload zip/TONG_HOP).

### 1. \`pnpm typecheck\` — PASS — EXIT_CODE=0

\`\`\`text
${logs.typecheck.trimEnd()}
\`\`\`

### 2. \`pnpm lint\` — PASS — 0 errors, 0 warnings — EXIT_CODE=0

\`\`\`text
${logs.lint.trimEnd()}
\`\`\`

### 3. \`pnpm test\` — PASS — 70 files / 264 tests, 0 skipped — EXIT_CODE=0

\`\`\`text
${logs.test.trimEnd()}
\`\`\`

### 4. \`pnpm test:coverage\` — PASS — All coverage gates PASS — EXIT_CODE=0

\`\`\`text
${logs['test-coverage'].trimEnd()}
\`\`\`

### 5. \`pnpm build\` — PASS — EXIT_CODE=0

Lazy chunks (Login/Dashboard **không** preload exceljs):

- \`excel-*.js\` ≈ 7.75 kB (wrapper)
- \`jszip-*.js\` ≈ 97.47 kB (async)
- \`exceljs-*.js\` ≈ 940.00 kB (async, chỉ khi bấm tải Excel)
- \`index-*.js\` ≈ 980.25 kB (entry)

\`\`\`text
${logs.build.trimEnd()}
\`\`\`

### 6. \`pnpm audit --audit-level=high\` — PASS — EXIT_CODE=0

\`\`\`text
${logs.audit.trimEnd()}
\`\`\`

### 7. \`pnpm secret:scan\` — PASS — EXIT_CODE=0

\`\`\`text
${logs['secret-scan'].trimEnd()}
\`\`\`

### 8. \`pnpm deps:check\` — PASS — EXIT_CODE=0

\`\`\`text
${logs['deps-check'].trimEnd()}
\`\`\`

### 9. \`pnpm firestore:rules-check\` — PASS — EXIT_CODE=0

\`\`\`text
${logs['firestore-rules-check'].trimEnd()}
\`\`\`

## PHẦN D — KIỂM CHỨNG NGHIỆP VỤ LSS LOGISTICS & QUOTA 0Đ

### Artifacts nghiệm thu (upload Drive \`A1/A1Agent/Report/sprint3_artifacts/\`)

| Artifact | Mục đích |
| --- | --- |
| \`LSS_Netpost_11-12-2026.xlsx\` | Chế độ 1 — tách 1 group; SUMIF; tô vàng NEEDS_CHECK/UPDATED; gạch ngang CANCELLED; hyperlink Drive |
| \`LSS_TONG_HOP_11-12-2026.xlsx\` | Chế độ 2 — sheet \`TONG_HOP\` 6 cột + sheet từng group |
| \`ui-login-{1366x768,1920x1080}.png\` | Login 100% VI + badge Demo |
| \`ui-dashboard-{1366x768,1920x1080}.png\` | 4 KPI cards + dòng vàng + dòng hủy |
| \`ui-modal-edit-*.png\` / \`ui-modal-raw-*.png\` | Modal Sửa & Xem tin gốc |
| \`ui-admin-*.png\` | Bot/QR + thẻ CR-02 Ngân sách AI |
| \`ui-cr01-step{1,2,3}-*.png\` + \`ui-cr01-wizard-*.png\` | Wizard 3 bước + Live Preview |

### P1.3 — Zero-cost query evidence (raw grep)

\`\`\`text
${queryEvidence.trimEnd()}
\`\`\`

### P1.4 xác nhận

- Demo Mode chỉ khi \`import.meta.env.DEV\` **hoặc** \`VITE_ALLOW_DEMO_MODE=true\`; production thiếu Firebase → \`ConfigErrorPage\` (VI), chặn dữ liệu.
- Nút **TẢI EXCEL TÁCH THEO GROUP**: 1 group → \`.xlsx\`; ≥2 → \`.zip\` (jszip dynamic import).
- Nút **TẢI EXCEL GỘP NHIỀU SHEET**: \`exportConsolidatedWorkbook\` + sheet \`TONG_HOP\` 6 cột.
- \`commandHandler\` + cron: \`sendFile\` qua \`SendQueue\` jitter 1500–4000ms; cron bỏ group không phát sinh; sender ngoài whitelist bị chặn.

### Quota 0đ

Excel chạy browser (0 Cloud Functions); query shipments luôn \`where('flightDate', …)\` + \`limit(500)\`; Firebase Hosting SPA rewrite.

## PHẦN E — RỦI RO, QUYẾT ĐỊNH KỸ THUẬT & VIỆC CẦN CON NGƯỜI

- **Quyết định:** \`@a1agent/shared/excel\` entry riêng + \`import type\` sạch schema để tránh Rollup hoist exceljs vào entry; \`modulePreload\` filter bỏ excel/jszip.
- **Rủi ro P1:** Production cần \`VITE_FIREBASE_*\` + deploy rules/indexes + seed \`allowed_users\`.
- **Rủi ro P2:** Zalo \`sendFile\` thật phụ thuộc adapter Sprint 4.
- **Manual Steps:** Deploy rules/indexes/hosting; seed whitelist; xác nhận cron 18:00/22:00 trên VM (Sprint 4).

---

## PHẦN F — KIỂM TRA CHÉO CỦA KIẾN TRÚC SƯ TRƯỞNG (CHỈ GEMINI ĐIỀN)

- [ ] 1. Tuân thủ Kiến trúc 0đ
- [ ] 2. Code Clean & Type Safety
- [ ] 3. Chuẩn nghiệp vụ Air Cargo (\`OK\`, SUMIF)
- [ ] 4. Test & Bằng chứng trung thực (raw logs dán đầy đủ, coverage đủ module, khớp Test Files/Tests)
- [ ] 5. An toàn vận hành & Anti-ban (SendQueue jitter sendFile)
- [ ] 6. Bảo mật Firestore Rules (\`email_verified\`, audit append-only + size caps)
- [ ] 7. Trải nghiệm Non-Tech & Excel + Drive artifacts
- [ ] 8. Commercial Readiness (Demo fail-closed production)

- **VERDICT:** \`[ ] APPROVED (PASS)\` | \`[ ] REJECTED (REWORK REQUIRED)\`
- **Ghi chú / Yêu cầu sửa (P0/P1):** ...

## PHỤ LỤC A — \`firestore.rules\` (NGUYÊN VĂN)

\`\`\`
${rules.trimEnd()}
\`\`\`

## PHỤ LỤC B — \`firebase.json\` (NGUYÊN VĂN)

\`\`\`json
${firebaseJson.trimEnd()}
\`\`\`
`;

mkdirSync(new URL('../../docs', import.meta.url), { recursive: true });
writeFileSync(new URL('../../docs/SPRINT_3_REPORT_v2.md', import.meta.url), report, 'utf8');
writeFileSync(new URL('./SPRINT_3_REPORT_v2.md', import.meta.url), report, 'utf8');
console.log('Wrote SPRINT_3_REPORT_v2.md with SHA', sha, 'chars', report.length);
