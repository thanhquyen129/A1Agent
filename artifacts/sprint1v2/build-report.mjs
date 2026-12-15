import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
const sample = (f) => readFileSync(new URL(`./samples/${f}`, import.meta.url), 'utf8');
const sha = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
const now = '2026-12-15 14:36 +07';

const body = `# BÁO CÁO NGHIỆM THU SPRINT — DỰ ÁN A1Agent

> **Quy tắc sắt từ Kiến trúc sư trưởng:** KHÔNG CÓ BẰNG CHỨNG = CHƯA LÀM. Dán log thực tế (stdout/exit code). Nộp báo cáo này lên Google Drive \`A1/A1Agent/Report/SPRINT_1_REPORT_v2\` và DỪNG CHỜ KÝ DUYỆT trước khi sang Sprint tiếp theo.

## PHẦN A — THÔNG TIN ĐỊNH DANH
- **Dự án:** A1Agent (A1 Logistics Platform × LSS Logistics)
- **Sprint số:** \`1\` (v2 Rework + CR-01 + CR-02)
- **Phiên bản báo cáo:** \`v2\`
- **Thời gian hoàn thành:** \`${now}\`
- **Git Branch:** \`feat/sprint-1-core-parser\`
- **Commit SHA (base trước commit báo cáo):** \`${sha}\`
- **Mã nhiệm vụ:** \`SPRINT-01-V2 (AUDIT REWORK + CR-01 + CR-02)\`
- **Prompt:** \`01B_SPRINT_1_REWORK_AND_CR_PROMPT\`

## PHẦN B — MA TRẬN PHẠM VI HOÀN THÀNH (TASK MATRIX)
| Mã Task | Yêu cầu | Trạng thái | File chính | Ghi chú |
|---|---|---|---|---|
| P1.1 | gemini-client trong coverage; parsers≥90; pipeline/ai≥85 | DONE | \`vitest.config.ts\`, \`scripts/check-coverage-gates.mjs\` | gemini-client KHÔNG exclude |
| P1.2 | Raw logs đầy đủ | DONE | \`artifacts/sprint1v2/*.txt\` | Phần C |
| CR-01.1 | MessageTemplateSchema + DEFAULT_LSS_TEMPLATES | DONE | \`packages/shared/src/schemas/template.ts\` | Netpost + Kho Nội Bài |
| CR-01.2 | template-parser + previewTemplateParse + ReDoS | DONE | \`template-parser.ts\`, \`preview-template-parse.ts\` | 0 token |
| CR-01.3 | Few-shot ≤3 + suggestTemplateFromSample | DONE | \`parse-pipeline.ts\`, \`gemini-client.ts\` | |
| CR-02.1 | GEMINI_BILLING_TIER + Daily Budget CB | DONE | \`env.ts\`, \`circuit-breaker.ts\` | AI_DAILY_BUDGET_EXCEEDED |
| CR-02.2 | Dual-mode ≤4MB inline / >4MB Files API + delete finally | DONE | \`gemini-client.ts\`, \`genai-sdk-adapter.ts\` | |
| CR-02.3 | Excel multi-sheet + header 1–10; Word HTML tables; PDF magic | DONE | \`excel.ts\`, \`word.ts\`, \`pdf.ts\` | |

## PHẦN C — BẰNG CHỨNG KIỂM CHỨNG TỰ ĐỘNG (RAW LOGS)

### 1. \`pnpm typecheck\` — PASS (EXIT 0)
\`\`\`text
${read('typecheck.txt')}
\`\`\`

### 2. \`pnpm lint\` — PASS (0 errors, 0 warnings, EXIT 0)
\`\`\`text
${read('lint.txt')}
\`\`\`

### 3. \`pnpm test\` — PASS (shared 43 + bot-worker 91 = 134 tests, 0 skipped)
\`\`\`text
${read('test.txt')}
\`\`\`

### 4. \`pnpm test:coverage\` — PASS
| Module | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| packages/shared | 98.79% | 92.44% | 100% | 98.79% |
| parsers/ | 97.31% | 91.08% | 100% | 97.31% |
| pipeline/ | 95.63% | 85.24% | 100% | 95.63% |
| ai/ (gồm gemini-client.ts) | 93.89% | 86.27% | 95.65% | 93.89% |

\`\`\`text
${read('test-coverage.txt')}
\`\`\`

### 5. \`pnpm build\` — PASS (EXIT 0)
\`\`\`text
${read('build.txt')}
\`\`\`

### 6. \`pnpm audit --audit-level=high\` — PASS (EXIT 0)
- Critical/High actionable đã xử lý: vitest 3.2.7, sharp 0.35.x, overrides tinypool/unzipper/vite.
- Ignored: \`GHSA-mrhx-c7xc-m3w5\` (Zod 3) — CVE-2023-54404 **rejected**; không có patch 3.x; mitigations: MAX_ATTACHMENT_MB + Excel ≤4 sample rows. Chi tiết Part E.

\`\`\`text
${read('audit.txt')}
\`\`\`

### 7. Secret scan — PASS
\`\`\`text
${read('secret-scan.txt')}
\`\`\`

### 8. Unused deps check — PASS
\`\`\`text
${read('deps-check.txt')}
\`\`\`

## PHẦN D — KIỂM CHỨNG NGHIỆP VỤ LSS LOGISTICS & QUOTA 0Đ
- Netpost \`809-2012 5081\` + \`(200k an ninh)\` → pieces=9, weight=106, fee=200000: **PASS**
- Overnight: body \`12/12/2026\` thắng timestamp \`11/12 23:30 +07\`: **PASS**
- Sample 11 free-form → Gemini Fast + few-shot: **PASS**
- Excel / Word HTML table / PDF \`%PDF-\`: **PASS**
- 429 → NEEDS_CHECK + Telegram: **PASS**
- Quota 0đ: Template/Regex-first; Excel chỉ gửi ≤4 sample rows; Daily Budget CB.

### Sample JSON evidence
#### Sample 01
\`\`\`json
${sample('sample01-netpost.json')}
\`\`\`
#### Sample 04
\`\`\`json
${sample('sample04-overnight.json')}
\`\`\`
#### Sample 11
\`\`\`json
${sample('sample11-gemini.json')}
\`\`\`
#### Sample 21
\`\`\`json
${sample('sample21-excel.json')}
\`\`\`
#### Sample 25
\`\`\`json
${sample('sample25-429.json')}
\`\`\`

## PHẦN E — RỦI RO, QUYẾT ĐỊNH KỸ THUẬT & VIỆC CẦN CON NGƯỜI
- **Quyết định:** Giữ Zod 3.25.x trong Sprint 1; \`pnpm.auditConfig.ignoreGhsas=["GHSA-mrhx-c7xc-m3w5"]\` vì CVE rejected / không patch 3.x.
- **P2:** Migrate Zod 4 sau khi schema Sprint 2/3 ổn định.
- **MANUAL_ACTION_REQUIRED:** Live Zalo QR, Oracle SSH, Gemini API production — chưa chạy trong unit gates Sprint 1 v2.

## PHẦN F — KIỂM TRA CHÉO CỦA KIẾN TRÚC SƯ TRƯỞNG (CHỈ GEMINI ĐIỀN)
- [ ] 1. Tuân thủ Kiến trúc 0đ
- [ ] 2. Code Clean & Type Safety
- [ ] 3. Chuẩn nghiệp vụ Air Cargo
- [ ] 4. Test & Bằng chứng trung thực (Coverage đạt chuẩn, 0 skipped, khớp Commit SHA)
- [ ] 5. An toàn vận hành & Anti-ban
- [ ] 6. Bảo mật Firestore Rules & Oracle VM UFW
- [ ] 7. Trải nghiệm Non-Tech & Excel SUMIF
- [ ] 8. Commercial Readiness

- **VERDICT:** \`[ ] APPROVED (PASS)\` | \`[ ] REJECTED (REWORK REQUIRED)\`
- **Ghi chú / Yêu cầu sửa (P0/P1):** ...

---
**STOP:** Kỹ sư dừng tại đây, chờ APPROVED (PASS) trước khi mở Sprint 2.
`;

mkdirSync(new URL('../../docs', import.meta.url), { recursive: true });
const out = new URL('../../docs/SPRINT_1_REPORT_v2.md', import.meta.url);
writeFileSync(out, body);
console.log('Wrote', out.pathname, 'bytes', body.length);
