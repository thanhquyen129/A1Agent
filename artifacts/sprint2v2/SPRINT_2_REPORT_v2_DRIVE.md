# BÁO CÁO NGHIỆM THU SPRINT — DỰ ÁN A1Agent

> **Quy tắc sắt:** KHÔNG CÓ BẰNG CHỨNG = CHƯA LÀM. Raw logs trong `artifacts/sprint2v2/`. Nộp `SPRINT_2_REPORT_v2` lên Google Drive `A1/A1Agent/Report/` và DỪNG CHỜ KÝ DUYỆT.

## PHẦN A — THÔNG TIN ĐỊNH DANH
- **Dự án:** A1Agent (A1 Logistics Platform × LSS Logistics)
- **Sprint số:** `2`
- **Phiên bản báo cáo:** `v2` (rework sau REJECTED v1)
- **Thời gian hoàn thành:** `2026-12-15 15:35 +07`
- **Git Branch:** `feat/sprint-2-zalo-firestore-drive`
- **Commit SHA cuối cùng:** `c9d104c319e5067a5f62414dd7075292a7271f1b533d7834a4fb530f594b3ded`
- **Commit base (REJECTED tip):** `0c04971bbab6fe153d7bc37c5d78419ee0db06bcefa5648c7ce35868af865736`
- **Mã nhiệm vụ:** `SPRINT-02-REWORK`
- **Prompt:** `02_SPRINT_2_PROMPT_ZALO_BOT_FIRESTORE_DRIVE` + P1.1–P1.4 từ Phần F v1

## PHẦN B — MA TRẬN PHẠM VI / REWORK
| Mã | Yêu cầu | Trạng thái | Ghi chú |
|---|---|---|---|
| P1.1 | Un-exclude core files + coverage gates storage/zalo/ops ≥85% | DONE | Chỉ exclude thin adapters: `zca-sdk-adapter`, `drive-apis`, `firebase-admin`, `genai-sdk-adapter` |
| P1.1 | DI `IFirestoreAdapter` cho `shipmentRepository` | DONE | `MemoryFirestoreAdapter` + unit tests transaction |
| P1.2 | `alertService.test.ts` 3 sự kiện Telegram | DONE | QR / 429 storm / unhandledRejection+uncaughtException |
| P1.2 | CR-02 80% budget Telegram alert | DONE | `circuit-breaker.test.ts` |
| P1.2 | IMPLICIT_OVERWRITE / AWB suffix 7d / Drive fail / parallel 4–20MB | DONE | `messageProcessor.integration.test.ts` |
| P1.2 | graceful-shutdown ≥85% + `monitored-group` schema | DONE | |
| P1.3 | firestore.rules/indexes evidence | DONE | `firestore-rules.check.test.ts` + `pnpm firestore:rules-check` + Phụ lục nguyên văn |
| P1.4 | Raw logs đồng bộ tip commit | DONE | `artifacts/sprint2v2/` — test.txt ≡ test-coverage.txt (48 files / 177 tests bot-worker; 9/45 shared) |

## PHẦN C — BẰNG CHỨNG KIỂM CHỨNG (RAW LOGS)

### 1. `pnpm typecheck` — PASS
```text
> a1agent@0.1.0 typecheck F:\code\A1Agent
> pnpm --filter @a1agent/shared build && pnpm -r --if-present run typecheck


> @a1agent/shared@0.1.0 build F:\code\A1Agent\packages\shared
> tsc -p tsconfig.json

Scope: 3 of 4 workspace projects
packages/shared typecheck$ tsc -p tsconfig.json --noEmit
packages/shared typecheck: Done
apps/bot-worker typecheck$ tsc -p tsconfig.json --noEmit
apps/web-portal typecheck$ tsc -p tsconfig.json --noEmit
apps/web-portal typecheck: Done
apps/bot-worker typecheck: Done
EXIT_CODE=0
```

### 2. `pnpm lint` — PASS
```text
> a1agent@0.1.0 lint F:\code\A1Agent
> eslint . --max-warnings 0

EXIT_CODE=0
```

### 3. `pnpm test` — PASS (shared 45 + bot-worker 177 = 222 tests; Test Files 9 + 48)
```text
packages/shared: Test Files 9 passed | Tests 45 passed
apps/bot-worker: Test Files 48 passed | Tests 177 passed
EXIT_CODE=0
```
(Full: `artifacts/sprint2v2/test.txt`)

### 4. `pnpm test:coverage` — PASS (counts khớp test.txt: 48 files / 177 tests)
| Module | Stmts | Branches | Funcs | Lines |
|---|---|---|---|---|
| packages/shared | 98.87% | 92.52% | 100% | 98.87% |
| parsers/ | 97.85% | 91.72% | 100% | 97.85% |
| pipeline/ | 92.63% | 85.23% | 97.78% | 92.63% |
| ai/ | 94.40% | 86.36% | 97.37% | 94.40% |
| db/ | 98.91% | 86.79% | 98.67% | 98.91% |
| security/ | 96.23% | 91.18% | 100% | 96.23% |
| storage/ | 98.33% | 94.87% | 100% | 98.33% |
| zalo/ | 95.86% | 85.61% | 93.75% | 95.86% |
| ops/ | 100% | 89.66% | 100% | 100% |

```text
All coverage gates PASS
EXIT_CODE=0
```

### 5. `pnpm build` — PASS
```text
apps/web-portal build: rendering chunks...
apps/web-portal build: computing gzip size...
apps/web-portal build: dist/index.html                  0.34 kB │ gzip:  0.25 kB
apps/web-portal build: dist/assets/index-BQMXBjqM.js  143.83 kB │ gzip: 46.23 kB
apps/web-portal build: ✓ built in 728ms
apps/web-portal build: Done
apps/bot-worker build: Done
EXIT_CODE=0
```

### 6. Security / Audit / Secrets / Deps / Rules — PASS
```text
(node:10168) [DEP0169] DeprecationWarning: `url.parse()` behavior is not standardized and prone to errors that have security implications. Use the WHATWG URL API instead. CVEs are not issued for `url.parse()` vulnerabilities.
(Use `node --trace-deprecation ...` to show where the warning was created)
12 vulnerabilities found
Severity: 11 moderate | 1 high (1 ignored)
EXIT_CODE=0
> a1agent@0.1.0 secret:scan F:\code\A1Agent
> node scripts/secret-scan.mjs

SECRET SCAN PASS — 0 leaked secrets in tracked files
EXIT_CODE=0
> a1agent@0.1.0 deps:check F:\code\A1Agent
> node scripts/deps-check.mjs

a1agent: 0 runtime deps
@a1agent/shared: 1 runtime deps
@a1agent/bot-worker: 11 runtime deps
@a1agent/web-portal: 3 runtime deps
DEPS CHECK PASS — dependency manifests look sane (full knip deferred to Sprint 4 CI)
EXIT_CODE=0
> a1agent@0.1.0 firestore:rules-check F:\code\A1Agent
> node scripts/firestore-rules-check.mjs

FIRESTORE_RULES_CHECK PASS
- default deny: OK
- no allow read, write: if true: OK
- system_status / processed_messages / audit_logs client write locked: OK
- message_templates CR-01 admin+schema: OK
- indexes composites: 3
EXIT_CODE=0
```

## PHẦN D — NGHIỆP VỤ LSS
- IMPLICIT_OVERWRITE_NEW_MESSAGE + revisionHistory: PASS
- UPDATE/CANCEL AWB 4 số cuối 7 ngày → `UPDATE_TARGET_AMBIGUOUS_OR_NOT_FOUND`: PASS
- Drive fail 3× → NEEDS_CHECK `ATTACHMENT_UPLOAD_FAILED` + `GDRIVE_TIMEOUT`: PASS
- 4–20MB parallel Drive + Gemini Files API + delete finally: PASS
- NEEDS_CHECK docId = `${groupId}_`: PASS
- ShipmentStatus giữ `OK` (không đổi CONFIRMED): PASS

## PHẦN E — RỦI RO / MANUAL
- Live Zalo QR / Drive OAuth / Firestore deploy: `MANUAL_ACTION_REQUIRED` (Gate 2B operator)
- Oracle UFW: Sprint 4

## PHẦN F — KIỂM TRA CHÉO (CHỈ GEMINI ĐIỀN)
- [ ] 1. Tuân thủ Kiến trúc 0đ
- [ ] 2. Code Clean & Type Safety
- [ ] 3. Chuẩn nghiệp vụ Air Cargo
- [ ] 4. Test & Bằng chứng trung thực
- [ ] 5. An toàn vận hành & Anti-ban
- [ ] 6. Bảo mật Firestore Rules & Oracle VM UFW
- [ ] 7. Trải nghiệm Non-Tech & Excel SUMIF
- [ ] 8. Commercial Readiness

- **VERDICT:** `[ ] APPROVED (PASS)` | `[ ] REJECTED (REWORK REQUIRED)`
- **Ghi chú / Yêu cầu sửa (P0/P1):** ...

**STOP:** Kỹ sư dừng tại đây, chờ APPROVED (PASS) trước khi mở Sprint 3.

---

## PHỤ LỤC A — NGUYÊN VĂN `firestore.rules`
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAuthenticated() {
      return request.auth != null;
    }

    function allowedUserPath() {
      return /databases/$(database)/documents/allowed_users/$(request.auth.token.email);
    }

    function isAllowedUser() {
      return isAuthenticated() && exists(allowedUserPath());
    }

    function userRole() {
      return get(allowedUserPath()).data.role;
    }

    function isAdmin() {
      return isAllowedUser() && userRole() == 'admin';
    }

    function isStaff() {
      return isAllowedUser() && (userRole() == 'staff' || userRole() == 'admin');
    }

    // Default deny — only explicit matches below.
    match /{document=**} {
      allow read, write: if false;
    }

    match /system_status/{doc} {
      allow read: if isStaff();
      allow write: if false; // Admin SDK (bot-worker) only
    }

    match /monitored_groups/{groupId} {
      allow read: if isStaff();
      allow write: if isAdmin();
    }

    match /allowed_users/{email} {
      allow read: if isAdmin() || (isAuthenticated() && request.auth.token.email == email);
      allow write: if isAdmin();
    }

    match /shipments/{shipmentId} {
      allow read: if isStaff();
      allow update: if isStaff();
      allow create, delete: if isAdmin();
    }

    match /processed_messages/{msgId} {
      allow read, write: if false; // Bot Admin SDK only
    }

    match /message_templates/{templateId} {
      allow read: if isStaff();
      allow create, update: if isAdmin()
        && request.resource.data.keys().hasAll(['id', 'name', 'sampleMessage', 'fieldAliases', 'enabled', 'priority'])
        && request.resource.data.name is string
        && request.resource.data.sampleMessage is string
        && request.resource.data.enabled is bool;
      allow delete: if isAdmin();
    }

    match /audit_logs/{logId} {
      allow read: if isStaff();
      allow write: if false; // Bot / privileged Admin SDK only
    }
  }
}

```

## PHỤ LỤC B — NGUYÊN VĂN `firestore.indexes.json`
```
{
  "indexes": [
    {
      "collectionGroup": "shipments",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "groupId", "order": "ASCENDING" },
        { "fieldPath": "flightDate", "order": "ASCENDING" },
        { "fieldPath": "awbNumber", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "shipments",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "groupId", "order": "ASCENDING" },
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "updatedAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "shipments",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "groupId", "order": "ASCENDING" },
        { "fieldPath": "flightDate", "order": "ASCENDING" },
        { "fieldPath": "updatedAt", "order": "DESCENDING" }
      ]
    }
  ],
  "fieldOverrides": []
}

```

## PHỤ LỤC C — RAW LOGS ĐẦY ĐỦ

### artifacts/sprint2v2/typecheck.txt
```text

> a1agent@0.1.0 typecheck F:\code\A1Agent
> pnpm --filter @a1agent/shared build && pnpm -r --if-present run typecheck


> @a1agent/shared@0.1.0 build F:\code\A1Agent\packages\shared
> tsc -p tsconfig.json

Scope: 3 of 4 workspace projects
packages/shared typecheck$ tsc -p tsconfig.json --noEmit
packages/shared typecheck: Done
apps/bot-worker typecheck$ tsc -p tsconfig.json --noEmit
apps/web-portal typecheck$ tsc -p tsconfig.json --noEmit
apps/web-portal typecheck: Done
apps/bot-worker typecheck: Done
EXIT_CODE=0
```

### artifacts/sprint2v2/lint.txt
```text

> a1agent@0.1.0 lint F:\code\A1Agent
> eslint . --max-warnings 0

EXIT_CODE=0
```

### artifacts/sprint2v2/test.txt
```text

> a1agent@0.1.0 test F:\code\A1Agent
> pnpm --filter @a1agent/shared build && pnpm -r --if-present run test


> @a1agent/shared@0.1.0 build F:\code\A1Agent\packages\shared
> tsc -p tsconfig.json

Scope: 3 of 4 workspace projects
packages/shared test$ vitest run
packages/shared test:  RUN  v3.2.7 F:/code/A1Agent/packages/shared
packages/shared test:  ✓ |shared| src/normalizers/route.test.ts (4 tests) 7ms
packages/shared test:  ✓ |shared| src/normalizers/pieces-weight.test.ts (6 tests) 9ms
packages/shared test:  ✓ |shared| src/normalizers/vnd.test.ts (5 tests) 9ms
packages/shared test:  ✓ |shared| src/normalizers/date-vn.test.ts (9 tests) 50ms
packages/shared test:  ✓ |shared| src/schemas/monitored-group.test.ts (2 tests) 9ms
packages/shared test:  ✓ |shared| src/templates/preview-template-parse.test.ts (7 tests) 29ms
packages/shared test:  ✓ |shared| src/schemas/template.test.ts (4 tests) 19ms
packages/shared test:  ✓ |shared| src/normalizers/awb.test.ts (6 tests) 5ms
packages/shared test:  ✓ |shared| src/schemas/schemas.test.ts (2 tests) 4ms
packages/shared test:  Test Files  9 passed (9)
packages/shared test:       Tests  45 passed (45)
packages/shared test:    Start at  15:31:51
packages/shared test:    Duration  1.65s (transform 596ms, setup 0ms, collect 1.52s, tests 141ms, environment 3ms, prepare 2.46s)
packages/shared test: Done
apps/bot-worker test$ vitest run
apps/web-portal test$ vitest run --passWithNoTests
apps/bot-worker test:  RUN  v3.2.7 F:/code/A1Agent/apps/bot-worker
apps/web-portal test:  RUN  v3.2.7 F:/code/A1Agent/apps/web-portal
apps/web-portal test: No test files found, exiting with code 0
apps/web-portal test: include: **/*.{test,spec}.?(c|m)[jt]s?(x)
apps/web-portal test: exclude:  **/node_modules/**, **/dist/**, **/cypress/**, **/.{idea,git,cache,output,temp}/**, **/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build,eslint,prettier}.config.*
apps/web-portal test: Done
apps/bot-worker test: {"level":40,"time":1797323515892,"pid":20756,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:27:17)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:48:32","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":30,"time":1797323516269,"pid":8812,"hostname":"KHOA","name":"image-preprocessor","sourceMessageId":"msg_23","originalBytes":16402,"optimizedBytes":15266,"msg":"image_optimized"}
apps/bot-worker test: {"level":40,"time":1797323516413,"pid":20756,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:24","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":30,"time":1797323516581,"pid":8812,"hostname":"KHOA","name":"image-preprocessor","sourceMessageId":"img2","originalBytes":147,"optimizedBytes":279,"msg":"image_optimized"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/image.test.ts (3 tests) 507ms
apps/bot-worker test: {"level":40,"time":1797323516929,"pid":20756,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":1,"consecutive429":2,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/excel-branches.test.ts (2 tests) 235ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/excel.test.ts (1 test) 259ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/excel-header.test.ts (2 tests) 244ms
apps/bot-worker test: {"level":40,"time":1797323517500,"pid":11656,"hostname":"KHOA","name":"excel-preprocessor","sourceMessageId":"blank-wb","msg":"excel_empty"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/excel-empty.test.ts (3 tests) 191ms
apps/bot-worker test: {"level":40,"time":1797323517970,"pid":20756,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":2,"consecutive429":3,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:  ✓ |bot-worker| src/ai/gemini-queue.test.ts (4 tests) 2094ms
apps/bot-worker test:    ✓ gemini queue > retries transient 429 then succeeds  525ms
apps/bot-worker test:    ✓ gemini queue > throws GeminiQuotaExceededError after max retries  1561ms
apps/bot-worker test: {"level":40,"time":1797323518315,"pid":9072,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":40,"time":1797323518415,"pid":1920,"hostname":"KHOA","name":"graceful-shutdown","signal":"SIGTERM","msg":"graceful_shutdown_begin"}
apps/bot-worker test: {"level":30,"time":1797323518418,"pid":1920,"hostname":"KHOA","name":"graceful-shutdown","msg":"graceful_shutdown_complete"}
apps/bot-worker test: {"level":40,"time":1797323518480,"pid":1920,"hostname":"KHOA","name":"graceful-shutdown","signal":"SIGINT","msg":"graceful_shutdown_begin"}
apps/bot-worker test: {"level":50,"time":1797323518480,"pid":1920,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"stop failed","stack":"Error: stop failed\n    at Object.stopAccepting (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:40:17)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:30:21\n    at handler (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:41:5)\n    at process.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:44:30)\n    at process.emit (node:events:520:35)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:45:13\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)"},"msg":"graceful_shutdown_failed"}
apps/bot-worker test: {"level":50,"time":1797323518523,"pid":1920,"hostname":"KHOA","name":"graceful-shutdown","err":"string-reason","msg":"unhandled_rejection"}
apps/bot-worker test: {"level":50,"time":1797323518524,"pid":1920,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"fatal","stack":"Error: fatal\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:56:39\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runFiles (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1787:3)"},"msg":"uncaught_exception"}
apps/bot-worker test:  ✓ |bot-worker| src/ops/graceful-shutdown.test.ts (3 tests) 149ms
apps/bot-worker test: {"level":30,"time":1797323518597,"pid":20912,"hostname":"KHOA","name":"health-server","host":"127.0.0.1","port":3101,"msg":"health_server_listening"}
apps/bot-worker test: {"level":30,"time":1797323518673,"pid":20912,"hostname":"KHOA","name":"health-server","host":"127.0.0.1","port":3102,"msg":"health_server_listening"}
apps/bot-worker test: {"level":50,"time":1797323518694,"pid":20912,"hostname":"KHOA","name":"health-server","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at handle.host (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.test.ts:25:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.ts:39:28\n    at Server.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.ts:47:5)\n    at Server.emit (node:events:508:28)\n    at parserOnIncoming (node:_http_server:1210:12)\n    at HTTPParser.parserOnHeadersComplete (node:_http_common:125:17)"},"msg":"health_payload_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/ops/healthServer.test.ts (3 tests) 135ms
apps/bot-worker test: {"level":40,"time":1797323518847,"pid":9072,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":1,"consecutive429":2,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":50,"time":1797323518879,"pid":25232,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at Object.generateContent (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:110:15)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:123:15)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:225:32)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:117:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"gemini_vision_parse_failed"}
apps/bot-worker test: {"level":50,"time":1797323518955,"pid":25232,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTimeoutError","message":"generateContent(fast) exceeded 50ms","stack":"GeminiTimeoutError: generateContent(fast) exceeded 50ms\n    at AbortSignal.onAbort (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:63:14)\n    at AbortSignal.[nodejs.internal.kHybridDispatch] (node:internal/event_target:843:20)\n    at AbortSignal.dispatchEvent (node:internal/event_target:776:26)\n    at runAbort (node:internal/abort_controller:488:10)\n    at abortSignal (node:internal/abort_controller:459:3)\n    at AbortController.abort (node:internal/abort_controller:507:5)\n    at Timeout.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:59:45)\n    at listOnTimeout (node:internal/timers:605:17)\n    at processTimers (node:internal/timers:541:7)","name":"GeminiTimeoutError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test: {"level":40,"time":1797323518961,"pid":25232,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTransientError","message":"Gemini HTTP 503","stack":"GeminiTransientError: Gemini HTTP 503\n    at Object.generateContent (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:144:17)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:123:15)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:32)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:168:33\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)","statusCode":503,"name":"GeminiTransientError"},"model":"fast","msg":"gemini_model_503_try_fallback"}
apps/bot-worker test: {"level":50,"time":1797323518980,"pid":25232,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at mapHttpError (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:52:11)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:147:9)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:225:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test: {"level":50,"time":1797323518982,"pid":25232,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"Gemini file processing failed: files/f","stack":"Error: Gemini file processing failed: files/f\n    at waitUntilActive (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:94:13)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:213:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:238:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"gemini_vision_parse_failed"}
apps/bot-worker test: {"level":50,"time":1797323518983,"pid":25232,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"delete boom","stack":"Error: delete boom\n    at Object.deleteFile (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:235:15)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:237:23)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:238:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"uploadedName":"files/f","msg":"gemini_file_delete_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/ai/gemini-client.test.ts (9 tests) 124ms
apps/bot-worker test: {"level":50,"time":1797323519112,"pid":15328,"hostname":"KHOA","name":"zalo-outbound-cb","reason":"e3","failures":3,"msg":"zalo_outbound_circuit_open"}
apps/bot-worker test: {"level":50,"time":1797323519123,"pid":15328,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"listener","stack":"Error: listener\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:170:23\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_listener_error"}
apps/bot-worker test: {"level":50,"time":1797323519134,"pid":15328,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"handler fail","stack":"Error: handler fail\n    at ZaloMessagingGateway.handler (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:146:47)\n    at ZaloMessagingGateway.handleRawMessage (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:178:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:161:17\n    at Object.emit (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:31:52)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:165:9\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_message_handler_failed"}
apps/bot-worker test: {"level":50,"time":1797323519215,"pid":15328,"hostname":"KHOA","name":"zalo-send-queue","err":{"type":"Error","message":"zalo send fail","stack":"Error: zalo send fail\n    at Object.sendMessage (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:190:15)\n    at Object.job (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:119:19)\n    at SendQueue.pump (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.ts:73:33)"},"msg":"zalo_send_job_failed"}
apps/bot-worker test: {"level":40,"time":1797323519216,"pid":15328,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"stop fail","stack":"Error: stop fail\n    at Object.stop (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:199:17)\n    at ZaloMessagingGateway.disconnect (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:142:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:223:14\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_listener_stop_failed"}
apps/bot-worker test: {"level":50,"time":1797323519220,"pid":15328,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"qr fail","stack":"Error: qr fail\n    at Object.loginQR (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:232:17)\n    at ZaloMessagingGateway.initialize (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:78:34)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:236:21\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"zalo_initialize_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/zalo/zalo-client.test.ts (9 tests) 159ms
apps/bot-worker test: {"level":30,"time":1797323519811,"pid":14416,"hostname":"KHOA","name":"word-preprocessor","sourceMessageId":"att_word","chars":28,"msg":"word_html_extracted"}
apps/bot-worker test: {"level":30,"time":1797323519820,"pid":14416,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"att_pdf","bytes":19,"pageCount":0,"attachmentUrl":"https://drive.example/a.pdf","msg":"pdf_validated"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/attachments-pipeline.test.ts (3 tests) 165ms
apps/bot-worker test: {"level":40,"time":1797323519863,"pid":9072,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":2,"consecutive429":3,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":50,"time":1797323519864,"pid":9072,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"GeminiQuotaExceededError","message":"Gemini retries exhausted for parseFreeText after HTTP 429","stack":"GeminiQuotaExceededError: Gemini retries exhausted for parseFreeText after HTTP 429\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:81:17)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","code":"AI_QUOTA_EXCEEDED_MANUAL_REVIEW","name":"GeminiQuotaExceededError"},"groupId":"g1","sourceMessageId":"msg_25","msg":"parse_pipeline_error"}
apps/bot-worker test:  ✓ |bot-worker| src/parsers/edge-coverage.test.ts (5 tests) 76ms
apps/bot-worker test: {"level":50,"time":1797323519877,"pid":9072,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"Error","message":"unexpected_pipeline_boom","stack":"Error: unexpected_pipeline_boom\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:264:19)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:254:24\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"groupId":"g1","sourceMessageId":"boom","msg":"parse_pipeline_error"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/parse-pipeline.test.ts (10 tests) 1659ms
apps/bot-worker test:    ✓ parse pipeline — Samples 11, 13-16, 25 > Sample 25 — Gemini 429 storm -> NEEDS_CHECK + telegram alert  1555ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/word-regex.test.ts (1 test) 101ms
apps/bot-worker test:  ✓ |bot-worker| src/parsers/regex-parser.test.ts (6 tests) 75ms
apps/bot-worker test: {"level":30,"time":1797323520720,"pid":18624,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_001","msg":"message_deduped"}
apps/bot-worker test: {"level":30,"time":1797323520736,"pid":18624,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_img","attachments":1,"msg":"attachment_buffered_awaiting_caption"}
apps/bot-worker test: {"level":30,"time":1797323520817,"pid":18624,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_drive_img","attachments":1,"msg":"attachment_buffered_awaiting_caption"}
apps/bot-worker test: {"level":50,"time":1797323520835,"pid":23564,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"boom-rej","stack":"Error: boom-rej\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:51:40\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"unhandled_rejection"}
apps/bot-worker test: {"level":50,"time":1797323520846,"pid":23564,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"boom-exc","stack":"Error: boom-exc\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:52:39\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"uncaught_exception"}
apps/bot-worker test: {"level":50,"time":1797323520846,"pid":18624,"hostname":"KHOA","name":"drive-vault","err":{"type":"Error","message":"timeout","stack":"Error: timeout\n    at Object.ensureFolderPath (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.integration.test.ts:263:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:119:24\n    at withRetries (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:81:20)\n    at GoogleDriveVault.uploadAttachment (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:118:24)\n    at MessageProcessor.process (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.ts:205:24)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.integration.test.ts:299:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"fileName":"2026-12-11_809-20125081_2026-12-15T08-32-00-818Z.jpg","msg":"drive_upload_failed"}
apps/bot-worker test: {"level":50,"time":1797323520846,"pid":16608,"hostname":"KHOA","name":"drive-vault","err":{"type":"Error","message":"network","stack":"Error: network\n    at Object.ensureFolderPath (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.test.ts:104:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:119:24\n    at withRetries (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:81:20)\n    at GoogleDriveVault.uploadAttachment (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:118:24)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.test.ts:111:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"fileName":"2026-12-11_a_2026-12-15T08-32-00-806Z.jpg","msg":"drive_upload_failed"}
apps/bot-worker test: {"level":40,"time":1797323520865,"pid":16608,"hostname":"KHOA","name":"drive-vault","size":22020096,"max":20971520,"msg":"drive_upload_rejected_too_large"}
apps/bot-worker test: {"level":30,"time":1797323520869,"pid":18624,"hostname":"KHOA","name":"message-processor","count":1,"bytes":[4196352],"msg":"parallel_drive_and_gemini_files_api"}
apps/bot-worker test:  ✓ |bot-worker| src/storage/driveVault.test.ts (4 tests) 85ms
apps/bot-worker test: {"level":30,"time":1797323520872,"pid":18624,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_large_fail","bytes":4196352,"pageCount":0,"attachmentUrl":"https://cdn/big.pdf","msg":"pdf_validated"}
apps/bot-worker test: {"level":40,"time":1797323520878,"pid":23564,"hostname":"KHOA","name":"alert-service","message":"probe","msg":"telegram_alert_skipped_missing_config"}
apps/bot-worker test: {"level":50,"time":1797323520884,"pid":23564,"hostname":"KHOA","name":"telegram-alert","err":{"type":"Error","message":"Telegram HTTP 500: fail","stack":"Error: Telegram HTTP 500: fail\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.ts:34:13\n    at emitTelegramAlert (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.ts:30:5)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:84:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"message":"fail-me","msg":"telegram_alert_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/ops/alertService.test.ts (6 tests) 62ms
apps/bot-worker test: {"level":30,"time":1797323520881,"pid":18624,"hostname":"KHOA","name":"message-processor","count":1,"bytes":[4195328],"msg":"parallel_drive_and_gemini_files_api"}
apps/bot-worker test: {"level":30,"time":1797323520884,"pid":18624,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_large","bytes":4195328,"pageCount":0,"attachmentUrl":"https://cdn.example/big.pdf","msg":"pdf_validated"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/messageProcessor.integration.test.ts (14 tests) 223ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/needs-check.test.ts (2 tests) 53ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/gemini-draft-mapper.test.ts (2 tests) 52ms
apps/bot-worker test: {"level":50,"time":1797323521785,"pid":26024,"hostname":"KHOA","name":"gemini-budget-cb","calls":2,"tokens":2,"maxCalls":2,"maxTokens":10000,"msg":"gemini_daily_budget_open"}
apps/bot-worker test: {"level":50,"time":1797323521793,"pid":26024,"hostname":"KHOA","name":"gemini-client","err":{"type":"DailyBudgetExceededError","message":"Daily Gemini budget exceeded (calls=1/100, tokens=11/10)","stack":"DailyBudgetExceededError: Daily Gemini budget exceeded (calls=1/100, tokens=11/10)\n    at DailyBudgetCircuitBreaker.assertCanCall (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.ts:53:13)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:115:12)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:32)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:47:25\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runFiles (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1787:3)\n    at startTests (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1820:3)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/vitest@3.2.7_@types+node@22.20.8/node_modules/vitest/dist/chunks/runBaseTests.9Ij9_de-.js:117:26","code":"AI_DAILY_BUDGET_EXCEEDED","name":"DailyBudgetExceededError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test: {"level":50,"time":1797323521815,"pid":26024,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"DailyBudgetExceededError","message":"budget","stack":"DailyBudgetExceededError: budget\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:62:19)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:56:26\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","code":"AI_DAILY_BUDGET_EXCEEDED","name":"DailyBudgetExceededError"},"groupId":"g1","sourceMessageId":"b1","msg":"parse_pipeline_error"}
apps/bot-worker test: {"level":50,"time":1797323521804,"pid":14776,"hostname":"KHOA","name":"session-store","err":{"type":"SessionCryptoError","message":"Cipher authentication failure — session key mismatch or corrupted file (Unsupported state or unable to authenticate data)","stack":"SessionCryptoError: Cipher authentication failure — session key mismatch or corrupted file (Unsupported state or unable to authenticate data)\n    at decryptSessionPayload (F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\sessionCrypto.ts:69:11)\n    at loadEncryptedSession (F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\session-store.ts:19:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\session-store.test.ts:45:18\n    at Proxy.assertThrows (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:2767:5)\n    at Proxy.methodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1686:25)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1088:12)\n    at Proxy.overwritingMethodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1735:33)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1420:16)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1029:14)\n    at Proxy.methodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1686:25)","code":"DECRYPT_FAILED","name":"SessionCryptoError"},"path":"C:\\Users\\NGUYEN~1\\AppData\\Local\\Temp\\a1-sess-kjXGy8\\session.enc","msg":"session_decrypt_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/security/session-store.test.ts (2 tests) 40ms
apps/bot-worker test: {"level":50,"time":1797323521791,"pid":26024,"hostname":"KHOA","name":"gemini-budget-cb","calls":1,"tokens":11,"maxCalls":100,"maxTokens":10,"msg":"gemini_daily_budget_open"}
apps/bot-worker test: {"level":50,"time":1797323521823,"pid":26024,"hostname":"KHOA","name":"gemini-budget-cb","calls":1,"tokens":5,"maxCalls":0,"maxTokens":0,"msg":"gemini_daily_budget_open"}
apps/bot-worker test:  ✓ |bot-worker| src/ai/circuit-breaker.test.ts (6 tests) 97ms
apps/bot-worker test: {"level":30,"time":1797323521886,"pid":22648,"hostname":"KHOA","name":"message-templates-cache","msg":"message_templates_empty_seeding_defaults"}
apps/bot-worker test: {"level":30,"time":1797323521888,"pid":22648,"hostname":"KHOA","name":"message-templates-cache","count":2,"msg":"message_templates_cache_synced"}
apps/bot-worker test: {"level":30,"time":1797323521893,"pid":22648,"hostname":"KHOA","name":"message-templates-cache","count":1,"msg":"message_templates_cache_synced"}
apps/bot-worker test: {"level":30,"time":1797323521894,"pid":22648,"hostname":"KHOA","name":"message-templates-cache","count":2,"msg":"message_templates_cache_synced"}
apps/bot-worker test: {"level":50,"time":1797323521894,"pid":22648,"hostname":"KHOA","name":"message-templates-cache","err":{"type":"Error","message":"snap err","stack":"Error: snap err\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\db\\message-templates-cache.test.ts:59:13\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"message_templates_snapshot_error"}
apps/bot-worker test:  ✓ |bot-worker| src/db/message-templates-cache.test.ts (3 tests) 28ms
apps/bot-worker test: {"level":50,"time":1797323521929,"pid":23580,"hostname":"KHOA","name":"zalo-send-queue","err":{"type":"Error","message":"send boom","stack":"Error: send boom\n    at Object.job (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.test.ts:68:15)\n    at SendQueue.pump (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.ts:73:33)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"},"msg":"zalo_send_job_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/zalo/send-queue.test.ts (3 tests) 23ms
apps/bot-worker test: {"level":30,"time":1797323521975,"pid":25096,"hostname":"KHOA","name":"monitored-groups-cache","count":2,"msg":"monitored_groups_cache_synced"}
apps/bot-worker test: {"level":40,"time":1797323521987,"pid":25096,"hostname":"KHOA","name":"monitored-groups-cache","issues":[{"code":"too_small","minimum":1,"type":"string","inclusive":true,"exact":false,"message":"String must contain at least 1 character(s)","path":["groupId"]},{"code":"invalid_type","expected":"string","received":"undefined","path":["groupName"],"message":"Required"}],"msg":"monitored_group_invalid"}
apps/bot-worker test: {"level":30,"time":1797323521987,"pid":25096,"hostname":"KHOA","name":"monitored-groups-cache","count":0,"msg":"monitored_groups_cache_synced"}
apps/bot-worker test: {"level":50,"time":1797323521987,"pid":25096,"hostname":"KHOA","name":"monitored-groups-cache","err":{"type":"Error","message":"snap fail","stack":"Error: snap fail\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\db\\monitored-groups-cache.test.ts:77:13\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"monitored_groups_snapshot_error"}
apps/bot-worker test:  ✓ |bot-worker| src/db/monitored-groups-cache.test.ts (3 tests) 31ms
apps/bot-worker test: {"level":40,"time":1797323522001,"pid":17596,"hostname":"KHOA","name":"shipment-repository","docId":"g1_msg-nc","reasons":["OCR_BLURRY"],"msg":"shipment_saved_needs_check"}
apps/bot-worker test:  ✓ |bot-worker| src/db/shipmentRepository.test.ts (8 tests) 31ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/excel-csv.test.ts (2 tests) 63ms
apps/bot-worker test: {"level":50,"time":1797323522765,"pid":20208,"hostname":"KHOA","name":"telegram-alert","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.test.ts:25:13\n    at emitTelegramAlert (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.ts:30:11)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.test.ts:27:18\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"},"message":"x","msg":"telegram_alert_failed"}
apps/bot-worker test: {"level":40,"time":1797323522785,"pid":20208,"hostname":"KHOA","name":"telegram-alert","message":"noop","msg":"telegram_alert_skipped_missing_config"}
apps/bot-worker test: {"level":50,"time":1797323522786,"pid":20208,"hostname":"KHOA","name":"telegram-alert","message":"configured","msg":"telegram_alert_emitted"}
apps/bot-worker test:  ✓ |bot-worker| src/ops/telegram-alert.test.ts (4 tests) 38ms
apps/bot-worker test:  ✓ |bot-worker| src/parsers/template-parser.test.ts (5 tests) 26ms
apps/bot-worker test: {"level":50,"time":1797323522850,"pid":11588,"hostname":"KHOA","name":"zalo-outbound-cb","reason":"e3","failures":3,"msg":"zalo_outbound_circuit_open"}
apps/bot-worker test: {"level":30,"time":1797323522859,"pid":11588,"hostname":"KHOA","name":"zalo-outbound-cb","msg":"zalo_outbound_circuit_closed"}
apps/bot-worker test:  ✓ |bot-worker| src/zalo/outbound-circuit-breaker.test.ts (2 tests) 22ms
apps/bot-worker test: {"level":30,"time":1797323523339,"pid":8560,"hostname":"KHOA","name":"word-preprocessor","sourceMessageId":"msg_22","chars":494,"msg":"word_html_extracted"}
apps/bot-worker test: {"level":30,"time":1797323523352,"pid":14208,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"p2","bytes":309,"pageCount":25,"attachmentUrl":null,"msg":"pdf_validated"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/word.test.ts (1 test) 29ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/pdf-guards.test.ts (2 tests) 21ms
apps/bot-worker test: {"level":30,"time":1797323523398,"pid":25500,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_24","bytes":47,"pageCount":1,"attachmentUrl":"https://drive.example/vault/file24.pdf","msg":"pdf_validated"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/pdf.test.ts (1 test) 16ms
apps/bot-worker test:  ✓ |bot-worker| src/config/env.test.ts (2 tests) 17ms
apps/bot-worker test:  ✓ |bot-worker| src/security/sessionCrypto.test.ts (3 tests) 15ms
apps/bot-worker test:  ✓ |bot-worker| src/db/memory-shipment-repository.test.ts (3 tests) 21ms
apps/bot-worker test:  ✓ |bot-worker| src/ai/genai-sdk-adapter.test.ts (6 tests) 26ms
apps/bot-worker test:  ✓ |bot-worker| src/parsers/noise-filter.test.ts (5 tests) 9ms
apps/bot-worker test:  ✓ |bot-worker| src/domain/shipment-revision.test.ts (3 tests) 11ms
apps/bot-worker test:  ✓ |bot-worker| src/db/system-status-writer.test.ts (2 tests) 11ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/context-window.test.ts (2 tests) 10ms
apps/bot-worker test:  ✓ |bot-worker| src/db/firestore-adapter.test.ts (1 test) 11ms
apps/bot-worker test:  ✓ |bot-worker| src/db/firestore-rules.check.test.ts (4 tests) 9ms
apps/bot-worker test:  ✓ |bot-worker| src/zalo/map-message.test.ts (4 tests) 10ms
apps/bot-worker test:  ✓ |bot-worker| src/db/doc-id.test.ts (3 tests) 8ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/metrics.test.ts (1 test) 6ms
apps/bot-worker test:  ✓ |bot-worker| src/parsers/cargo-type.test.ts (2 tests) 7ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/word-table.test.ts (2 tests) 4ms
apps/bot-worker test:  Test Files  48 passed (48)
apps/bot-worker test:       Tests  177 passed (177)
apps/bot-worker test:    Start at  15:31:54
apps/bot-worker test:    Duration  11.41s (transform 1.77s, setup 0ms, collect 31.57s, tests 7.28s, environment 19ms, prepare 13.91s)
apps/bot-worker test: Done
EXIT_CODE=0
```

### artifacts/sprint2v2/test-coverage.txt
```text

> a1agent@0.1.0 test:coverage F:\code\A1Agent
> pnpm --filter @a1agent/shared build && pnpm -r --if-present run test:coverage && node scripts/check-coverage-gates.mjs


> @a1agent/shared@0.1.0 build F:\code\A1Agent\packages\shared
> tsc -p tsconfig.json

Scope: 3 of 4 workspace projects
packages/shared test:coverage$ vitest run --coverage
packages/shared test:coverage:  RUN  v3.2.7 F:/code/A1Agent/packages/shared
packages/shared test:coverage:       Coverage enabled with v8
packages/shared test:coverage:  ✓ |shared| src/normalizers/route.test.ts (4 tests) 8ms
packages/shared test:coverage:  ✓ |shared| src/normalizers/pieces-weight.test.ts (6 tests) 11ms
packages/shared test:coverage:  ✓ |shared| src/normalizers/vnd.test.ts (5 tests) 10ms
packages/shared test:coverage:  ✓ |shared| src/normalizers/date-vn.test.ts (9 tests) 57ms
packages/shared test:coverage:  ✓ |shared| src/schemas/monitored-group.test.ts (2 tests) 12ms
packages/shared test:coverage:  ✓ |shared| src/templates/preview-template-parse.test.ts (7 tests) 31ms
packages/shared test:coverage:  ✓ |shared| src/schemas/template.test.ts (4 tests) 21ms
packages/shared test:coverage:  ✓ |shared| src/normalizers/awb.test.ts (6 tests) 7ms
packages/shared test:coverage:  ✓ |shared| src/schemas/schemas.test.ts (2 tests) 5ms
packages/shared test:coverage:  Test Files  9 passed (9)
packages/shared test:coverage:       Tests  45 passed (45)
packages/shared test:coverage:    Start at  15:32:11
packages/shared test:coverage:    Duration  1.88s (transform 670ms, setup 0ms, collect 1.56s, tests 163ms, environment 5ms, prepare 2.67s)
packages/shared test:coverage:  % Coverage report from v8
packages/shared test:coverage: -------------------|---------|----------|---------|---------|-------------------
packages/shared test:coverage: File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
packages/shared test:coverage: -------------------|---------|----------|---------|---------|-------------------
packages/shared test:coverage: All files          |   98.87 |    92.52 |     100 |   98.87 |                   
packages/shared test:coverage:  normalizers       |   96.75 |    94.44 |     100 |   96.75 |                   
packages/shared test:coverage:   awb.ts           |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   date-vn.ts       |   96.96 |    94.87 |     100 |   96.96 | 29-30             
packages/shared test:coverage:   pieces-weight.ts |    90.9 |    95.23 |     100 |    90.9 | 38-39             
packages/shared test:coverage:   route.ts         |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   vnd.ts           |      96 |    89.28 |     100 |      96 | 61-62             
packages/shared test:coverage:  schemas           |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   allowed-user.ts  |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   enums.ts         |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   ...ored-group.ts |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   parse-result.ts  |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   shipment.ts      |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   system-status.ts |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   template.ts      |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:  templates         |     100 |    89.06 |     100 |     100 |                   
packages/shared test:coverage:   escape-regex.ts  |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   index.ts         |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   ...late-parse.ts |     100 |    88.88 |     100 |     100 | 65,81-86,101-106  
packages/shared test:coverage: -------------------|---------|----------|---------|---------|-------------------
packages/shared test:coverage: Done
apps/bot-worker test:coverage$ vitest run --coverage
apps/web-portal test:coverage$ vitest run --passWithNoTests --coverage
apps/bot-worker test:coverage:  RUN  v3.2.7 F:/code/A1Agent/apps/bot-worker
apps/bot-worker test:coverage:       Coverage enabled with v8
apps/web-portal test:coverage:  RUN  v3.2.7 F:/code/A1Agent/apps/web-portal
apps/web-portal test:coverage:       Coverage enabled with v8
apps/web-portal test:coverage: No test files found, exiting with code 0
apps/web-portal test:coverage: include: **/*.{test,spec}.?(c|m)[jt]s?(x)
apps/web-portal test:coverage: exclude:  **/node_modules/**, **/dist/**, **/cypress/**, **/.{idea,git,cache,output,temp}/**, **/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build,eslint,prettier}.config.*
apps/web-portal test:coverage:  % Coverage report from v8
apps/web-portal test:coverage: ----------|---------|----------|---------|---------|-------------------
apps/web-portal test:coverage: File      | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
apps/web-portal test:coverage: ----------|---------|----------|---------|---------|-------------------
apps/web-portal test:coverage: All files |       0 |       50 |      50 |       0 |                   
apps/web-portal test:coverage:  App.tsx  |       0 |      100 |     100 |       0 | 4-11              
apps/web-portal test:coverage:  main.tsx |       0 |        0 |       0 |       0 | 1-14              
apps/web-portal test:coverage: ----------|---------|----------|---------|---------|-------------------
apps/web-portal test:coverage: Done
apps/bot-worker test:coverage: {"level":40,"time":1797323536669,"pid":10860,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:27:17)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:48:32","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":30,"time":1797323537195,"pid":20456,"hostname":"KHOA","name":"image-preprocessor","sourceMessageId":"msg_23","originalBytes":16402,"optimizedBytes":15266,"msg":"image_optimized"}
apps/bot-worker test:coverage: {"level":40,"time":1797323537208,"pid":10860,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:24","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":40,"time":1797323537712,"pid":10860,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":1,"consecutive429":2,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/excel-branches.test.ts (2 tests) 241ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/excel.test.ts (1 test) 299ms
apps/bot-worker test:coverage: {"level":30,"time":1797323538232,"pid":20456,"hostname":"KHOA","name":"image-preprocessor","sourceMessageId":"img2","originalBytes":147,"optimizedBytes":279,"msg":"image_optimized"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/image.test.ts (3 tests) 1227ms
apps/bot-worker test:coverage:    ✓ image preprocessor — Sample 23 > reduces jpeg quality when optimized buffer still exceeds 1.5MB  1001ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/excel-header.test.ts (2 tests) 363ms
apps/bot-worker test:coverage: {"level":40,"time":1797323538719,"pid":10860,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":2,"consecutive429":3,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":30,"time":1797323538726,"pid":26436,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_001","msg":"message_deduped"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ai/gemini-queue.test.ts (4 tests) 2072ms
apps/bot-worker test:coverage:    ✓ gemini queue > retries transient 429 then succeeds  543ms
apps/bot-worker test:coverage:    ✓ gemini queue > throws GeminiQuotaExceededError after max retries  1518ms
apps/bot-worker test:coverage: {"level":40,"time":1797323538792,"pid":26172,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":30,"time":1797323538757,"pid":26436,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_img","attachments":1,"msg":"attachment_buffered_awaiting_caption"}
apps/bot-worker test:coverage: {"level":30,"time":1797323538839,"pid":26436,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_drive_img","attachments":1,"msg":"attachment_buffered_awaiting_caption"}
apps/bot-worker test:coverage: {"level":50,"time":1797323538875,"pid":26436,"hostname":"KHOA","name":"drive-vault","err":{"type":"Error","message":"timeout","stack":"Error: timeout\n    at Object.ensureFolderPath (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.integration.test.ts:263:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:119:24\n    at withRetries (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:81:20)\n    at GoogleDriveVault.uploadAttachment (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:118:24)\n    at MessageProcessor.process (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.ts:205:24)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.integration.test.ts:299:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"fileName":"2026-12-11_809-20125081_2026-12-15T08-32-18-841Z.jpg","msg":"drive_upload_failed"}
apps/bot-worker test:coverage: {"level":30,"time":1797323538908,"pid":26436,"hostname":"KHOA","name":"message-processor","count":1,"bytes":[4196352],"msg":"parallel_drive_and_gemini_files_api"}
apps/bot-worker test:coverage: {"level":30,"time":1797323538912,"pid":26436,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_large_fail","bytes":4196352,"pageCount":0,"attachmentUrl":"https://cdn/big.pdf","msg":"pdf_validated"}
apps/bot-worker test:coverage: {"level":30,"time":1797323538925,"pid":26436,"hostname":"KHOA","name":"message-processor","count":1,"bytes":[4195328],"msg":"parallel_drive_and_gemini_files_api"}
apps/bot-worker test:coverage: {"level":30,"time":1797323538928,"pid":26436,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_large","bytes":4195328,"pageCount":0,"attachmentUrl":"https://cdn.example/big.pdf","msg":"pdf_validated"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/messageProcessor.integration.test.ts (14 tests) 283ms
apps/bot-worker test:coverage: {"level":40,"time":1797323539343,"pid":26172,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":1,"consecutive429":2,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":40,"time":1797323539362,"pid":19604,"hostname":"KHOA","name":"graceful-shutdown","signal":"SIGTERM","msg":"graceful_shutdown_begin"}
apps/bot-worker test:coverage: {"level":30,"time":1797323539379,"pid":19604,"hostname":"KHOA","name":"graceful-shutdown","msg":"graceful_shutdown_complete"}
apps/bot-worker test:coverage: {"level":40,"time":1797323539448,"pid":19604,"hostname":"KHOA","name":"graceful-shutdown","signal":"SIGINT","msg":"graceful_shutdown_begin"}
apps/bot-worker test:coverage: {"level":50,"time":1797323539448,"pid":19604,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"stop failed","stack":"Error: stop failed\n    at Object.stopAccepting (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:40:17)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:30:21\n    at handler (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:41:5)\n    at process.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:44:30)\n    at process.emit (node:events:520:35)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:45:13\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)"},"msg":"graceful_shutdown_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797323539463,"pid":20224,"hostname":"KHOA","name":"zalo-outbound-cb","reason":"e3","failures":3,"msg":"zalo_outbound_circuit_open"}
apps/bot-worker test:coverage: {"level":50,"time":1797323539472,"pid":20224,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"listener","stack":"Error: listener\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:170:23\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_listener_error"}
apps/bot-worker test:coverage: {"level":50,"time":1797323539482,"pid":20224,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"handler fail","stack":"Error: handler fail\n    at ZaloMessagingGateway.handler (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:146:47)\n    at ZaloMessagingGateway.handleRawMessage (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:178:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:161:17\n    at Object.emit (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:31:52)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:165:9\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_message_handler_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797323539503,"pid":19604,"hostname":"KHOA","name":"graceful-shutdown","err":"string-reason","msg":"unhandled_rejection"}
apps/bot-worker test:coverage: {"level":50,"time":1797323539503,"pid":19604,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"fatal","stack":"Error: fatal\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:56:39\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runFiles (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1787:3)"},"msg":"uncaught_exception"}
apps/bot-worker test:coverage: {"level":50,"time":1797323539548,"pid":20224,"hostname":"KHOA","name":"zalo-send-queue","err":{"type":"Error","message":"zalo send fail","stack":"Error: zalo send fail\n    at Object.sendMessage (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:190:15)\n    at Object.job (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:119:19)\n    at SendQueue.pump (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.ts:73:33)"},"msg":"zalo_send_job_failed"}
apps/bot-worker test:coverage: {"level":40,"time":1797323539552,"pid":20224,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"stop fail","stack":"Error: stop fail\n    at Object.stop (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:199:17)\n    at ZaloMessagingGateway.disconnect (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:142:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:223:14\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_listener_stop_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ops/graceful-shutdown.test.ts (3 tests) 182ms
apps/bot-worker test:coverage: {"level":50,"time":1797323539556,"pid":20224,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"qr fail","stack":"Error: qr fail\n    at Object.loginQR (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:232:17)\n    at ZaloMessagingGateway.initialize (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:78:34)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:236:21\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"zalo_initialize_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/zalo/zalo-client.test.ts (9 tests) 140ms
apps/bot-worker test:coverage: {"level":30,"time":1797323539853,"pid":26616,"hostname":"KHOA","name":"health-server","host":"127.0.0.1","port":3101,"msg":"health_server_listening"}
apps/bot-worker test:coverage: {"level":30,"time":1797323539945,"pid":26616,"hostname":"KHOA","name":"health-server","host":"127.0.0.1","port":3102,"msg":"health_server_listening"}
apps/bot-worker test:coverage: {"level":50,"time":1797323539971,"pid":26616,"hostname":"KHOA","name":"health-server","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at handle.host (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.test.ts:25:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.ts:39:28\n    at Server.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.ts:47:5)\n    at Server.emit (node:events:508:28)\n    at parserOnIncoming (node:_http_server:1210:12)\n    at HTTPParser.parserOnHeadersComplete (node:_http_common:125:17)"},"msg":"health_payload_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ops/healthServer.test.ts (3 tests) 160ms
apps/bot-worker test:coverage: {"level":40,"time":1797323540355,"pid":26172,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":2,"consecutive429":3,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":50,"time":1797323540357,"pid":26172,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"GeminiQuotaExceededError","message":"Gemini retries exhausted for parseFreeText after HTTP 429","stack":"GeminiQuotaExceededError: Gemini retries exhausted for parseFreeText after HTTP 429\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:81:17)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","code":"AI_QUOTA_EXCEEDED_MANUAL_REVIEW","name":"GeminiQuotaExceededError"},"groupId":"g1","sourceMessageId":"msg_25","msg":"parse_pipeline_error"}
apps/bot-worker test:coverage: {"level":50,"time":1797323540374,"pid":26172,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"Error","message":"unexpected_pipeline_boom","stack":"Error: unexpected_pipeline_boom\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:264:19)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:254:24\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"groupId":"g1","sourceMessageId":"boom","msg":"parse_pipeline_error"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/parse-pipeline.test.ts (10 tests) 1681ms
apps/bot-worker test:coverage:    ✓ parse pipeline — Samples 11, 13-16, 25 > Sample 25 — Gemini 429 storm -> NEEDS_CHECK + telegram alert  1574ms
apps/bot-worker test:coverage: {"level":50,"time":1797323540548,"pid":20040,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at Object.generateContent (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:110:15)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:123:15)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:225:32)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:117:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"gemini_vision_parse_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797323540631,"pid":20040,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTimeoutError","message":"generateContent(fast) exceeded 50ms","stack":"GeminiTimeoutError: generateContent(fast) exceeded 50ms\n    at AbortSignal.onAbort (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:63:14)\n    at AbortSignal.[nodejs.internal.kHybridDispatch] (node:internal/event_target:843:20)\n    at AbortSignal.dispatchEvent (node:internal/event_target:776:26)\n    at runAbort (node:internal/abort_controller:488:10)\n    at abortSignal (node:internal/abort_controller:459:3)\n    at AbortController.abort (node:internal/abort_controller:507:5)\n    at Timeout.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:59:45)\n    at listOnTimeout (node:internal/timers:605:17)\n    at processTimers (node:internal/timers:541:7)","name":"GeminiTimeoutError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test:coverage: {"level":40,"time":1797323540638,"pid":20040,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTransientError","message":"Gemini HTTP 503","stack":"GeminiTransientError: Gemini HTTP 503\n    at Object.generateContent (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:144:17)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:123:15)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:32)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:168:33\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)","statusCode":503,"name":"GeminiTransientError"},"model":"fast","msg":"gemini_model_503_try_fallback"}
apps/bot-worker test:coverage: {"level":50,"time":1797323540657,"pid":20040,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at mapHttpError (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:52:11)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:147:9)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:225:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797323540659,"pid":20040,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"Gemini file processing failed: files/f","stack":"Error: Gemini file processing failed: files/f\n    at waitUntilActive (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:94:13)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:213:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:238:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"gemini_vision_parse_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797323540660,"pid":20040,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"delete boom","stack":"Error: delete boom\n    at Object.deleteFile (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:235:15)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:237:23)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:238:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"uploadedName":"files/f","msg":"gemini_file_delete_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ai/gemini-client.test.ts (9 tests) 134ms
apps/bot-worker test:coverage: {"level":50,"time":1797323540968,"pid":7316,"hostname":"KHOA","name":"drive-vault","err":{"type":"Error","message":"network","stack":"Error: network\n    at Object.ensureFolderPath (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.test.ts:104:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:119:24\n    at withRetries (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:81:20)\n    at GoogleDriveVault.uploadAttachment (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:118:24)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.test.ts:111:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"fileName":"2026-12-11_a_2026-12-15T08-32-20-937Z.jpg","msg":"drive_upload_failed"}
apps/bot-worker test:coverage: {"level":40,"time":1797323540988,"pid":7316,"hostname":"KHOA","name":"drive-vault","size":22020096,"max":20971520,"msg":"drive_upload_rejected_too_large"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/word-regex.test.ts (1 test) 114ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/storage/driveVault.test.ts (4 tests) 72ms
apps/bot-worker test:coverage: {"level":40,"time":1797323541089,"pid":24632,"hostname":"KHOA","name":"excel-preprocessor","sourceMessageId":"blank-wb","msg":"excel_empty"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/excel-empty.test.ts (3 tests) 246ms
apps/bot-worker test:coverage: {"level":30,"time":1797323541524,"pid":8380,"hostname":"KHOA","name":"word-preprocessor","sourceMessageId":"att_word","chars":28,"msg":"word_html_extracted"}
apps/bot-worker test:coverage: {"level":30,"time":1797323541537,"pid":8380,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"att_pdf","bytes":19,"pageCount":0,"attachmentUrl":"https://drive.example/a.pdf","msg":"pdf_validated"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/parsers/edge-coverage.test.ts (5 tests) 93ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/attachments-pipeline.test.ts (3 tests) 245ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/parsers/regex-parser.test.ts (6 tests) 83ms
apps/bot-worker test:coverage: {"level":50,"time":1797323542017,"pid":13024,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"boom-rej","stack":"Error: boom-rej\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:51:40\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"unhandled_rejection"}
apps/bot-worker test:coverage: {"level":50,"time":1797323542031,"pid":13024,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"boom-exc","stack":"Error: boom-exc\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:52:39\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"uncaught_exception"}
apps/bot-worker test:coverage: {"level":40,"time":1797323542066,"pid":13024,"hostname":"KHOA","name":"alert-service","message":"probe","msg":"telegram_alert_skipped_missing_config"}
apps/bot-worker test:coverage: {"level":50,"time":1797323542075,"pid":13024,"hostname":"KHOA","name":"telegram-alert","err":{"type":"Error","message":"Telegram HTTP 500: fail","stack":"Error: Telegram HTTP 500: fail\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.ts:34:13\n    at emitTelegramAlert (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.ts:30:5)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:84:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"message":"fail-me","msg":"telegram_alert_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ops/alertService.test.ts (6 tests) 74ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/needs-check.test.ts (2 tests) 68ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/gemini-draft-mapper.test.ts (2 tests) 58ms
apps/bot-worker test:coverage: {"level":50,"time":1797323542700,"pid":11368,"hostname":"KHOA","name":"session-store","err":{"type":"SessionCryptoError","message":"Cipher authentication failure — session key mismatch or corrupted file (Unsupported state or unable to authenticate data)","stack":"SessionCryptoError: Cipher authentication failure — session key mismatch or corrupted file (Unsupported state or unable to authenticate data)\n    at decryptSessionPayload (F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\sessionCrypto.ts:69:11)\n    at loadEncryptedSession (F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\session-store.ts:19:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\session-store.test.ts:45:18\n    at Proxy.assertThrows (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:2767:5)\n    at Proxy.methodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1686:25)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1088:12)\n    at Proxy.overwritingMethodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1735:33)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1420:16)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1029:14)\n    at Proxy.methodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1686:25)","code":"DECRYPT_FAILED","name":"SessionCryptoError"},"path":"C:\\Users\\NGUYEN~1\\AppData\\Local\\Temp\\a1-sess-lTOwVs\\session.enc","msg":"session_decrypt_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/security/session-store.test.ts (2 tests) 55ms
apps/bot-worker test:coverage: {"level":50,"time":1797323542874,"pid":2240,"hostname":"KHOA","name":"telegram-alert","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.test.ts:25:13\n    at emitTelegramAlert (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.ts:30:11)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.test.ts:27:18\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"},"message":"x","msg":"telegram_alert_failed"}
apps/bot-worker test:coverage: {"level":40,"time":1797323542891,"pid":2240,"hostname":"KHOA","name":"telegram-alert","message":"noop","msg":"telegram_alert_skipped_missing_config"}
apps/bot-worker test:coverage: {"level":50,"time":1797323542892,"pid":2240,"hostname":"KHOA","name":"telegram-alert","message":"configured","msg":"telegram_alert_emitted"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ops/telegram-alert.test.ts (4 tests) 29ms
apps/bot-worker test:coverage: {"level":50,"time":1797323543093,"pid":17044,"hostname":"KHOA","name":"gemini-budget-cb","calls":2,"tokens":2,"maxCalls":2,"maxTokens":10000,"msg":"gemini_daily_budget_open"}
apps/bot-worker test:coverage: {"level":50,"time":1797323543109,"pid":17044,"hostname":"KHOA","name":"gemini-client","err":{"type":"DailyBudgetExceededError","message":"Daily Gemini budget exceeded (calls=1/100, tokens=11/10)","stack":"DailyBudgetExceededError: Daily Gemini budget exceeded (calls=1/100, tokens=11/10)\n    at DailyBudgetCircuitBreaker.assertCanCall (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.ts:53:13)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:115:12)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:32)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:47:25\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runFiles (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1787:3)\n    at startTests (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1820:3)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/vitest@3.2.7_@types+node@22.20.8/node_modules/vitest/dist/chunks/runBaseTests.9Ij9_de-.js:117:26","code":"AI_DAILY_BUDGET_EXCEEDED","name":"DailyBudgetExceededError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797323543136,"pid":17044,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"DailyBudgetExceededError","message":"budget","stack":"DailyBudgetExceededError: budget\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:62:19)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:56:26\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","code":"AI_DAILY_BUDGET_EXCEEDED","name":"DailyBudgetExceededError"},"groupId":"g1","sourceMessageId":"b1","msg":"parse_pipeline_error"}
apps/bot-worker test:coverage: {"level":50,"time":1797323543106,"pid":17044,"hostname":"KHOA","name":"gemini-budget-cb","calls":1,"tokens":11,"maxCalls":100,"maxTokens":10,"msg":"gemini_daily_budget_open"}
apps/bot-worker test:coverage: {"level":50,"time":1797323543151,"pid":17044,"hostname":"KHOA","name":"gemini-budget-cb","calls":1,"tokens":5,"maxCalls":0,"maxTokens":0,"msg":"gemini_daily_budget_open"}
apps/bot-worker test:coverage: {"level":30,"time":1797323543278,"pid":21316,"hostname":"KHOA","name":"monitored-groups-cache","count":2,"msg":"monitored_groups_cache_synced"}
apps/bot-worker test:coverage: {"level":40,"time":1797323543290,"pid":21316,"hostname":"KHOA","name":"monitored-groups-cache","issues":[{"code":"too_small","minimum":1,"type":"string","inclusive":true,"exact":false,"message":"String must contain at least 1 character(s)","path":["groupId"]},{"code":"invalid_type","expected":"string","received":"undefined","path":["groupName"],"message":"Required"}],"msg":"monitored_group_invalid"}
apps/bot-worker test:coverage: {"level":30,"time":1797323543290,"pid":21316,"hostname":"KHOA","name":"monitored-groups-cache","count":0,"msg":"monitored_groups_cache_synced"}
apps/bot-worker test:coverage: {"level":50,"time":1797323543290,"pid":21316,"hostname":"KHOA","name":"monitored-groups-cache","err":{"type":"Error","message":"snap fail","stack":"Error: snap fail\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\db\\monitored-groups-cache.test.ts:77:13\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"monitored_groups_snapshot_error"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/monitored-groups-cache.test.ts (3 tests) 37ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ai/circuit-breaker.test.ts (6 tests) 129ms
apps/bot-worker test:coverage: {"level":40,"time":1797323543477,"pid":15160,"hostname":"KHOA","name":"shipment-repository","docId":"g1_msg-nc","reasons":["OCR_BLURRY"],"msg":"shipment_saved_needs_check"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/shipmentRepository.test.ts (8 tests) 30ms
apps/bot-worker test:coverage: {"level":30,"time":1797323543907,"pid":7672,"hostname":"KHOA","name":"message-templates-cache","msg":"message_templates_empty_seeding_defaults"}
apps/bot-worker test:coverage: {"level":30,"time":1797323543910,"pid":7672,"hostname":"KHOA","name":"message-templates-cache","count":2,"msg":"message_templates_cache_synced"}
apps/bot-worker test:coverage: {"level":30,"time":1797323543915,"pid":7672,"hostname":"KHOA","name":"message-templates-cache","count":1,"msg":"message_templates_cache_synced"}
apps/bot-worker test:coverage: {"level":30,"time":1797323543916,"pid":7672,"hostname":"KHOA","name":"message-templates-cache","count":2,"msg":"message_templates_cache_synced"}
apps/bot-worker test:coverage: {"level":50,"time":1797323543916,"pid":7672,"hostname":"KHOA","name":"message-templates-cache","err":{"type":"Error","message":"snap err","stack":"Error: snap err\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\db\\message-templates-cache.test.ts:59:13\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"message_templates_snapshot_error"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/message-templates-cache.test.ts (3 tests) 34ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/parsers/template-parser.test.ts (5 tests) 26ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/excel-csv.test.ts (2 tests) 65ms
apps/bot-worker test:coverage: {"level":30,"time":1797323544304,"pid":11560,"hostname":"KHOA","name":"word-preprocessor","sourceMessageId":"msg_22","chars":494,"msg":"word_html_extracted"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/word.test.ts (1 test) 33ms
apps/bot-worker test:coverage: {"level":50,"time":1797323544423,"pid":26252,"hostname":"KHOA","name":"zalo-send-queue","err":{"type":"Error","message":"send boom","stack":"Error: send boom\n    at Object.job (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.test.ts:68:15)\n    at SendQueue.pump (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.ts:73:33)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"},"msg":"zalo_send_job_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/zalo/send-queue.test.ts (3 tests) 36ms
apps/bot-worker test:coverage: {"level":50,"time":1797323544587,"pid":22592,"hostname":"KHOA","name":"zalo-outbound-cb","reason":"e3","failures":3,"msg":"zalo_outbound_circuit_open"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ai/genai-sdk-adapter.test.ts (6 tests) 21ms
apps/bot-worker test:coverage: {"level":30,"time":1797323544601,"pid":22592,"hostname":"KHOA","name":"zalo-outbound-cb","msg":"zalo_outbound_circuit_closed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/zalo/outbound-circuit-breaker.test.ts (2 tests) 31ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/memory-shipment-repository.test.ts (3 tests) 23ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/config/env.test.ts (2 tests) 31ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/security/sessionCrypto.test.ts (3 tests) 18ms
apps/bot-worker test:coverage: {"level":30,"time":1797323545613,"pid":13044,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"p2","bytes":309,"pageCount":25,"attachmentUrl":null,"msg":"pdf_validated"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/domain/shipment-revision.test.ts (3 tests) 14ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/system-status-writer.test.ts (2 tests) 13ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/pdf-guards.test.ts (2 tests) 34ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/firestore-adapter.test.ts (1 test) 15ms
apps/bot-worker test:coverage: {"level":30,"time":1797323545913,"pid":17868,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_24","bytes":47,"pageCount":1,"attachmentUrl":"https://drive.example/vault/file24.pdf","msg":"pdf_validated"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/pdf.test.ts (1 test) 21ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/context-window.test.ts (2 tests) 11ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/zalo/map-message.test.ts (4 tests) 9ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/firestore-rules.check.test.ts (4 tests) 11ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/doc-id.test.ts (3 tests) 9ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/parsers/noise-filter.test.ts (5 tests) 9ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/metrics.test.ts (1 test) 7ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/parsers/cargo-type.test.ts (2 tests) 10ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/word-table.test.ts (2 tests) 5ms
apps/bot-worker test:coverage:  Test Files  48 passed (48)
apps/bot-worker test:coverage:       Tests  177 passed (177)
apps/bot-worker test:coverage:    Start at  15:32:14
apps/bot-worker test:coverage:    Duration  13.21s (transform 1.93s, setup 0ms, collect 33.83s, tests 8.60s, environment 26ms, prepare 15.71s)
apps/bot-worker test:coverage:  % Coverage report from v8
apps/bot-worker test:coverage: -------------------|---------|----------|---------|---------|-------------------
apps/bot-worker test:coverage: File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
apps/bot-worker test:coverage: -------------------|---------|----------|---------|---------|-------------------
apps/bot-worker test:coverage: All files          |   95.81 |    87.61 |   97.91 |   95.81 |                   
apps/bot-worker test:coverage:  ai                |    94.4 |    86.36 |   97.36 |    94.4 |                   
apps/bot-worker test:coverage:   ...it-breaker.ts |     100 |     93.1 |     100 |     100 | 67                
apps/bot-worker test:coverage:   gemini-client.ts |   91.03 |    84.72 |   91.66 |   91.03 | ...59-261,267-268 
apps/bot-worker test:coverage:   gemini-queue.ts  |   90.58 |    81.48 |     100 |   90.58 | 57-58,73-76,85-86 
apps/bot-worker test:coverage:   gemini-types.ts  |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:  config            |   94.38 |    93.75 |     100 |   94.38 |                   
apps/bot-worker test:coverage:   env.ts           |   94.38 |    93.75 |     100 |   94.38 | 60-64             
apps/bot-worker test:coverage:  db                |   98.91 |    86.79 |   98.66 |   98.91 |                   
apps/bot-worker test:coverage:   doc-id.ts        |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   ...re-adapter.ts |     100 |    96.96 |    90.9 |     100 | 40                
apps/bot-worker test:coverage:   ...repository.ts |   97.57 |    87.27 |     100 |   97.57 | 87-90,156-157     
apps/bot-worker test:coverage:   ...ates-cache.ts |   98.52 |     91.3 |     100 |   98.52 | 89                
apps/bot-worker test:coverage:   ...oups-cache.ts |     100 |    86.36 |     100 |     100 | 63,90-98          
apps/bot-worker test:coverage:   ...Repository.ts |   99.19 |    76.36 |     100 |   99.19 | 29,32             
apps/bot-worker test:coverage:   ...tus-writer.ts |     100 |    90.47 |     100 |     100 | 110,117           
apps/bot-worker test:coverage:  domain            |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   ...t-revision.ts |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:  ops               |     100 |    89.65 |     100 |     100 |                   
apps/bot-worker test:coverage:   alertService.ts  |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   ...l-shutdown.ts |     100 |    85.71 |     100 |     100 | 20-21             
apps/bot-worker test:coverage:   healthServer.ts  |     100 |    83.33 |     100 |     100 | 24-25,58          
apps/bot-worker test:coverage:   logger.ts        |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   ...gram-alert.ts |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:  parsers           |   97.84 |    91.71 |     100 |   97.84 |                   
apps/bot-worker test:coverage:   cargo-type.ts    |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   ...t-detector.ts |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   noise-filter.ts  |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   regex-parser.ts  |   96.02 |    81.25 |     100 |   96.02 | ...,93-94,178-179 
apps/bot-worker test:coverage:   ...ate-parser.ts |   97.18 |       96 |     100 |   97.18 | 85-86             
apps/bot-worker test:coverage:  pipeline          |   90.02 |    86.41 |   96.55 |   90.02 |                   
apps/bot-worker test:coverage:   ...ext-window.ts |   95.74 |    93.75 |    87.5 |   95.74 | 78-79             
apps/bot-worker test:coverage:   ...aft-mapper.ts |     100 |    92.85 |     100 |     100 | 54                
apps/bot-worker test:coverage:   ...eProcessor.ts |   81.62 |    80.72 |     100 |   81.62 | ...65-279,294-301 
apps/bot-worker test:coverage:   metrics.ts       |     100 |     87.5 |     100 |     100 | 40                
apps/bot-worker test:coverage:   needs-check.ts   |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   optional.ts      |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   ...e-pipeline.ts |   92.07 |    89.47 |     100 |   92.07 | ...16-225,288-289 
apps/bot-worker test:coverage:  .../preprocessors |   96.76 |    83.57 |     100 |   96.76 |                   
apps/bot-worker test:coverage:   excel.ts         |   97.83 |     83.9 |     100 |   97.83 | 114-116,121-122   
apps/bot-worker test:coverage:   image.ts         |   88.15 |       80 |     100 |   88.15 | 41-49             
apps/bot-worker test:coverage:   pdf.ts           |   97.22 |    88.88 |     100 |   97.22 | 40-41             
apps/bot-worker test:coverage:   word.ts          |     100 |       80 |     100 |     100 | 36-37,41,53-56    
apps/bot-worker test:coverage:  security          |   96.22 |    91.17 |     100 |   96.22 |                   
apps/bot-worker test:coverage:   session-store.ts |   94.28 |    91.66 |     100 |   94.28 | 36-37             
apps/bot-worker test:coverage:   sessionCrypto.ts |   97.18 |     90.9 |     100 |   97.18 | 26-27             
apps/bot-worker test:coverage:  storage           |   98.33 |    94.87 |     100 |   98.33 |                   
apps/bot-worker test:coverage:   driveVault.ts    |   98.33 |    94.87 |     100 |   98.33 | 67,73             
apps/bot-worker test:coverage:  zalo              |   95.85 |    85.61 |   93.75 |   95.85 |                   
apps/bot-worker test:coverage:   map-message.ts   |     100 |    90.47 |     100 |     100 | 13,20,25-29       
apps/bot-worker test:coverage:   ...it-breaker.ts |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   send-queue.ts    |   97.46 |    85.29 |     100 |   97.46 | 49-50             
apps/bot-worker test:coverage:   zalo-client.ts   |   92.45 |    77.55 |   86.66 |   92.45 | ...09-110,192-195 
apps/bot-worker test:coverage: -------------------|---------|----------|---------|---------|-------------------
apps/bot-worker test:coverage: Done
packages/shared: stmts=98.87 branches=92.52 funcs=100.00 lines=98.87 (need stmts/funcs/lines>=90, branches>=90)
parsers/: stmts=97.85 branches=91.72 funcs=100.00 lines=97.85 (need stmts/funcs/lines>=90, branches>=90)
pipeline/: stmts=92.63 branches=85.19 funcs=97.78 lines=92.63 (need stmts/funcs/lines>=85, branches>=85)
ai/: stmts=94.40 branches=86.36 funcs=97.37 lines=94.40 (need stmts/funcs/lines>=85, branches>=85)
db/: stmts=98.91 branches=86.79 funcs=98.67 lines=98.91 (need stmts/funcs/lines>=85, branches>=85)
security/: stmts=96.23 branches=91.18 funcs=100.00 lines=96.23 (need stmts/funcs/lines>=85, branches>=85)
storage/: stmts=98.33 branches=94.87 funcs=100.00 lines=98.33 (need stmts/funcs/lines>=85, branches>=85)
zalo/: stmts=95.86 branches=85.61 funcs=93.75 lines=95.86 (need stmts/funcs/lines>=85, branches>=85)
ops/: stmts=100.00 branches=89.66 funcs=100.00 lines=100.00 (need stmts/funcs/lines>=85, branches>=85)
All coverage gates PASS
EXIT_CODE=0
```

### artifacts/sprint2v2/build.txt
```text

> a1agent@0.1.0 build F:\code\A1Agent
> pnpm --filter @a1agent/shared build && pnpm -r --if-present run build


> @a1agent/shared@0.1.0 build F:\code\A1Agent\packages\shared
> tsc -p tsconfig.json

Scope: 3 of 4 workspace projects
packages/shared build$ tsc -p tsconfig.json
packages/shared build: Done
apps/bot-worker build$ tsc -p tsconfig.json
apps/web-portal build$ tsc -p tsconfig.json && vite build
apps/web-portal build: vite v6.4.6 building for production...
apps/web-portal build: transforming...
apps/web-portal build: ✓ 26 modules transformed.
apps/web-portal build: rendering chunks...
apps/web-portal build: computing gzip size...
apps/web-portal build: dist/index.html                  0.34 kB │ gzip:  0.25 kB
apps/web-portal build: dist/assets/index-BQMXBjqM.js  143.83 kB │ gzip: 46.23 kB
apps/web-portal build: ✓ built in 728ms
apps/web-portal build: Done
apps/bot-worker build: Done
EXIT_CODE=0
```

### artifacts/sprint2v2/audit.txt
```text
(node:10168) [DEP0169] DeprecationWarning: `url.parse()` behavior is not standardized and prone to errors that have security implications. Use the WHATWG URL API instead. CVEs are not issued for `url.parse()` vulnerabilities.
(Use `node --trace-deprecation ...` to show where the warning was created)
12 vulnerabilities found
Severity: 11 moderate | 1 high (1 ignored)
EXIT_CODE=0
```

### artifacts/sprint2v2/secret-scan.txt
```text

> a1agent@0.1.0 secret:scan F:\code\A1Agent
> node scripts/secret-scan.mjs

SECRET SCAN PASS — 0 leaked secrets in tracked files
EXIT_CODE=0
```

### artifacts/sprint2v2/deps-check.txt
```text

> a1agent@0.1.0 deps:check F:\code\A1Agent
> node scripts/deps-check.mjs

a1agent: 0 runtime deps
@a1agent/shared: 1 runtime deps
@a1agent/bot-worker: 11 runtime deps
@a1agent/web-portal: 3 runtime deps
DEPS CHECK PASS — dependency manifests look sane (full knip deferred to Sprint 4 CI)
EXIT_CODE=0
```

### artifacts/sprint2v2/firestore-rules-check.txt
```text

> a1agent@0.1.0 firestore:rules-check F:\code\A1Agent
> node scripts/firestore-rules-check.mjs

FIRESTORE_RULES_CHECK PASS
- default deny: OK
- no allow read, write: if true: OK
- system_status / processed_messages / audit_logs client write locked: OK
- message_templates CR-01 admin+schema: OK
- indexes composites: 3
EXIT_CODE=0
```
