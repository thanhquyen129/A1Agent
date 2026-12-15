# BÁO CÁO NGHIỆM THU SPRINT — DỰ ÁN A1Agent

> **Quy tắc sắt:** KHÔNG CÓ BẰNG CHỨNG = CHƯA LÀM. Raw logs dán TRỰC TIẾP Phần C (không chỉ đường dẫn). Nộp `SPRINT_3_REPORT_v2` + thư mục `sprint3_artifacts/` lên Google Drive `A1/A1Agent/Report/` và **DỪNG CHỜ KÝ DUYỆT**. CHƯA merge `main`, CHƯA mở Sprint 4.

## PHẦN A — THÔNG TIN ĐỊNH DANH

- **Dự án:** A1Agent (A1 Logistics Platform × LSS Logistics)
- **Sprint số:** `3`
- **Phiên bản báo cáo:** `v2` (REWORK sau REJECTED v1)
- **Thời gian hoàn thành:** `2026-12-15 17:30 +07`
- **Git Branch:** `feat/sprint-3-excel-and-web-portal`
- **Commit SHA cuối cùng:** `a9ff92733429f220f50daebad7028b16595c9e1827ac8d4444bad1af7f669083` (code + 9 gates + artifacts; docs tip `109c95b6d4cb531fe12c778ae5057fcc037881023a3cb73a52d23aee64466e93`)
- **Commit base (trước rework):** `0b246eda2aa57534c7dda0e21ae36df978f4b794b782c82c11d37019a19ce3cf`
- **Mã nhiệm vụ:** `SPRINT-03-REWORK-P1`
- **Verdict v1:** REJECTED (REWORK REQUIRED) — P1.1 / P1.2 / P1.3 / P1.4

## PHẦN B — MA TRẬN PHẠM VI HOÀN THÀNH (TASK MATRIX)

| Mã Task | Yêu cầu | Trạng thái | File chính | Ghi chú |
| --- | --- | --- | --- | --- |
| P1.1 | 9 raw logs + bảng coverage đầy đủ + khớp Test Files/Tests | DONE | `artifacts/sprint3v2/*.txt` | shared 11/53 · bot 52/192 · portal 7/19 — khớp 100% giữa test & test:coverage |
| P1.2 | Drive `sprint3_artifacts/` + xlsx Mode1/2 + screenshot VI 1366/1920 | DONE | `artifacts/sprint3v2/*` | Split + TONG_HOP; Login/Dashboard/Modals/Admin/CR-01 |
| P1.3 | firestore.rules siết + appendices + zero-cost query evidence | DONE | `firestore.rules`, `firebase.json`, `query-evidence.txt` | email_verified; audit actorEmail==auth.email + size caps |
| P1.4 | Demo fail-closed; lazy exceljs/jszip; 2 chế độ Excel; SendQueue sendFile | DONE | `firebase.ts`, `excelDownload.ts`, `vite.config.ts`, `commandHandler.test.ts` | Production thiếu VITE_FIREBASE_* → ConfigErrorPage |
| Task 3.1–3.4 / CR-01 / CR-02 | Giữ nguyên phạm vi Sprint 3 đã DONE ở v1 | DONE | shared excel, cron/commands, web-portal | Status domain = `OK` |

## PHẦN C — BẰNG CHỨNG KIỂM CHỨNG TỰ ĐỘNG (RAW LOGS)

**Khớp số lượng test (bắt buộc):**

| Workspace | Test Files (`pnpm test`) | Tests (`pnpm test`) | Test Files (`pnpm test:coverage`) | Tests (`pnpm test:coverage`) |
| --- | ---: | ---: | ---: | ---: |
| `packages/shared` | 11 | 53 | 11 | 53 |
| `apps/bot-worker` | 52 | 192 | 52 | 192 |
| `apps/web-portal` | 7 | 19 | 7 | 19 |
| **Tổng** | **70** | **264** | **70** | **264** |

**Bảng coverage đầy đủ (từ `check-coverage-gates.mjs` + vitest):**

| Module | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| `packages/shared` | 99.00 | 91.63 | 100 | 99.00 |
| `excel/` | 99.17 | 89.06 | 100 | 99.17 |
| `parsers/` | 97.85 | 91.72 | 100 | 97.85 |
| `pipeline/` | 92.65 | 85.19 | 97.78 | 92.65 |
| `ai/` (gồm `genai-sdk-adapter.ts` = 100/100/100/100) | 95.21 | 89.09 | 97.83 | 95.21 |
| `db/` | 96.23 | 86.97 | 96.47 | 96.23 |
| `security/` | 96.23 | 91.18 | 100 | 96.23 |
| `storage/` | 98.33 | 94.87 | 100 | 98.33 |
| `zalo/` | 95.86 | 85.61 | 93.75 | 95.86 |
| `ops/` | 100.00 | 89.66 | 100 | 100.00 |
| `commands/` | 99.65 | 87.88 | 100 | 99.65 |
| `scheduler/` | 91.30 | 100 | 85.71 | 91.30 |
| `apps/web-portal` (All files) | 60.43 | 63.95 | 50 | 60.43 |

> Gate script: **All coverage gates PASS**. Portal không nằm trong ngưỡng 85/90 của bot/shared nhưng có unit tests mới (firebase fail-closed, excelDownload zip/TONG_HOP).

### 1. `pnpm typecheck` — PASS — EXIT_CODE=0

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

### 2. `pnpm lint` — PASS — 0 errors, 0 warnings — EXIT_CODE=0

```text

> a1agent@0.1.0 lint F:\code\A1Agent
> eslint . --max-warnings 0


EXIT_CODE=0
```

### 3. `pnpm test` — PASS — 70 files / 264 tests, 0 skipped — EXIT_CODE=0

```text

> a1agent@0.1.0 test F:\code\A1Agent
> pnpm --filter @a1agent/shared build && pnpm -r --if-present run test


> @a1agent/shared@0.1.0 build F:\code\A1Agent\packages\shared
> tsc -p tsconfig.json

Scope: 3 of 4 workspace projects
packages/shared test$ vitest run
packages/shared test:  RUN  v3.2.7 F:/code/A1Agent/packages/shared
packages/shared test:  ✓ |shared| src/excel/filename.test.ts (3 tests) 11ms
packages/shared test:  ✓ |shared| src/normalizers/vnd.test.ts (5 tests) 8ms
packages/shared test:  ✓ |shared| src/normalizers/pieces-weight.test.ts (6 tests) 8ms
packages/shared test:  ✓ |shared| src/normalizers/date-vn.test.ts (9 tests) 45ms
packages/shared test:  ✓ |shared| src/templates/preview-template-parse.test.ts (7 tests) 24ms
packages/shared test:  ✓ |shared| src/schemas/template.test.ts (4 tests) 15ms
packages/shared test:  ✓ |shared| src/normalizers/route.test.ts (4 tests) 7ms
packages/shared test:  ✓ |shared| src/schemas/monitored-group.test.ts (2 tests) 7ms
packages/shared test:  ✓ |shared| src/normalizers/awb.test.ts (6 tests) 6ms
packages/shared test:  ✓ |shared| src/schemas/schemas.test.ts (2 tests) 6ms
packages/shared test:  ✓ |shared| src/excel/excelExporter.test.ts (5 tests) 89ms
packages/shared test:  Test Files  11 passed (11)
packages/shared test:       Tests  53 passed (53)
packages/shared test:    Start at  17:22:34
packages/shared test:    Duration  1.87s (transform 576ms, setup 0ms, collect 2.36s, tests 225ms, environment 3ms, prepare 2.56s)
packages/shared test: Done
apps/bot-worker test$ vitest run
apps/web-portal test$ vitest run
apps/bot-worker test:  RUN  v3.2.7 F:/code/A1Agent/apps/bot-worker
apps/web-portal test:  RUN  v3.2.7 F:/code/A1Agent/apps/web-portal
apps/bot-worker test: {"level":40,"time":1797330159707,"pid":18236,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:27:17)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:48:32","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":30,"time":1797330160180,"pid":3296,"hostname":"KHOA","name":"image-preprocessor","sourceMessageId":"msg_23","originalBytes":16402,"optimizedBytes":15266,"msg":"image_optimized"}
apps/bot-worker test: {"level":40,"time":1797330160234,"pid":18236,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:24","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":30,"time":1797330160456,"pid":3296,"hostname":"KHOA","name":"image-preprocessor","sourceMessageId":"img2","originalBytes":147,"optimizedBytes":279,"msg":"image_optimized"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/image.test.ts (3 tests) 441ms
apps/bot-worker test: {"level":40,"time":1797330160750,"pid":18236,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":1,"consecutive429":2,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":40,"time":1797330161609,"pid":21584,"hostname":"KHOA","name":"command-handler","senderId":"stranger","msg":"command_rejected_not_whitelisted"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/excel.test.ts (1 test) 227ms
apps/bot-worker test: {"level":40,"time":1797330161773,"pid":18236,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":2,"consecutive429":3,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:  ✓ |bot-worker| src/ai/gemini-queue.test.ts (4 tests) 2081ms
apps/bot-worker test:    ✓ gemini queue > retries transient 429 then succeeds  531ms
apps/bot-worker test:    ✓ gemini queue > throws GeminiQuotaExceededError after max retries  1542ms
apps/bot-worker test: {"level":30,"time":1797330161878,"pid":22396,"hostname":"KHOA","name":"word-preprocessor","sourceMessageId":"att_word","chars":28,"msg":"word_html_extracted"}
apps/bot-worker test: {"level":40,"time":1797330161894,"pid":21584,"hostname":"KHOA","name":"command-handler","groupId":"g1","filename":"LSS_Netpost_15-12-2026.xlsx","msg":"gateway_sendFile_unavailable_text_fallback"}
apps/bot-worker test: {"level":30,"time":1797330161899,"pid":22396,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"att_pdf","bytes":19,"pageCount":0,"attachmentUrl":"https://drive.example/a.pdf","msg":"pdf_validated"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/attachments-pipeline.test.ts (3 tests) 178ms
apps/bot-worker test:  ✓ |bot-worker| src/commands/commandHandler.test.ts (4 tests) 327ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/excel-header.test.ts (2 tests) 233ms
apps/bot-worker test: {"level":30,"time":1797330162973,"pid":1668,"hostname":"KHOA","name":"health-server","host":"127.0.0.1","port":3101,"msg":"health_server_listening"}
apps/bot-worker test: {"level":40,"time":1797330163017,"pid":14672,"hostname":"KHOA","name":"graceful-shutdown","signal":"SIGTERM","msg":"graceful_shutdown_begin"}
apps/bot-worker test: {"level":30,"time":1797330163029,"pid":14672,"hostname":"KHOA","name":"graceful-shutdown","msg":"graceful_shutdown_complete"}
apps/bot-worker test: {"level":40,"time":1797330162973,"pid":24552,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":30,"time":1797330163066,"pid":1668,"hostname":"KHOA","name":"health-server","host":"127.0.0.1","port":3102,"msg":"health_server_listening"}
apps/bot-worker test: {"level":40,"time":1797330163093,"pid":14672,"hostname":"KHOA","name":"graceful-shutdown","signal":"SIGINT","msg":"graceful_shutdown_begin"}
apps/bot-worker test: {"level":50,"time":1797330163092,"pid":1668,"hostname":"KHOA","name":"health-server","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at handle.host (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.test.ts:25:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.ts:39:28\n    at Server.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.ts:47:5)\n    at Server.emit (node:events:508:28)\n    at parserOnIncoming (node:_http_server:1210:12)\n    at HTTPParser.parserOnHeadersComplete (node:_http_common:125:17)"},"msg":"health_payload_failed"}
apps/bot-worker test: {"level":50,"time":1797330163093,"pid":14672,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"stop failed","stack":"Error: stop failed\n    at Object.stopAccepting (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:40:17)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:30:21\n    at handler (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:41:5)\n    at process.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:44:30)\n    at process.emit (node:events:520:35)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:45:13\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)"},"msg":"graceful_shutdown_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/ops/healthServer.test.ts (3 tests) 172ms
apps/bot-worker test: {"level":50,"time":1797330163135,"pid":14672,"hostname":"KHOA","name":"graceful-shutdown","err":"string-reason","msg":"unhandled_rejection"}
apps/bot-worker test: {"level":50,"time":1797330163135,"pid":14672,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"fatal","stack":"Error: fatal\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:56:39\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runFiles (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1787:3)"},"msg":"uncaught_exception"}
apps/bot-worker test:  ✓ |bot-worker| src/ops/graceful-shutdown.test.ts (3 tests) 157ms
apps/bot-worker test: {"level":50,"time":1797330163509,"pid":26264,"hostname":"KHOA","name":"zalo-outbound-cb","reason":"e3","failures":3,"msg":"zalo_outbound_circuit_open"}
apps/bot-worker test: {"level":50,"time":1797330163532,"pid":26264,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"listener","stack":"Error: listener\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:169:23\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_listener_error"}
apps/bot-worker test: {"level":40,"time":1797330163538,"pid":24552,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":1,"consecutive429":2,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":50,"time":1797330163540,"pid":26264,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"handler fail","stack":"Error: handler fail\n    at ZaloMessagingGateway.handler (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:145:47)\n    at ZaloMessagingGateway.handleRawMessage (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:178:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:161:17\n    at Object.emit (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:31:52)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:164:9\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_message_handler_failed"}
apps/bot-worker test: {"level":50,"time":1797330163610,"pid":26264,"hostname":"KHOA","name":"zalo-send-queue","err":{"type":"Error","message":"zalo send fail","stack":"Error: zalo send fail\n    at Object.sendMessage (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:189:15)\n    at Object.job (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:119:19)\n    at SendQueue.pump (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.ts:73:33)"},"msg":"zalo_send_job_failed"}
apps/bot-worker test: {"level":40,"time":1797330163611,"pid":26264,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"stop fail","stack":"Error: stop fail\n    at Object.stop (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:198:17)\n    at ZaloMessagingGateway.disconnect (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:142:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:222:14\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_listener_stop_failed"}
apps/bot-worker test: {"level":50,"time":1797330163614,"pid":26264,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"qr fail","stack":"Error: qr fail\n    at Object.loginQR (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:231:17)\n    at ZaloMessagingGateway.initialize (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:78:34)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:235:21\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"zalo_initialize_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/zalo/zalo-client.test.ts (9 tests) 156ms
apps/bot-worker test: {"level":40,"time":1797330164571,"pid":24552,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":2,"consecutive429":3,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test: {"level":50,"time":1797330164574,"pid":24552,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"GeminiQuotaExceededError","message":"Gemini retries exhausted for parseFreeText after HTTP 429","stack":"GeminiQuotaExceededError: Gemini retries exhausted for parseFreeText after HTTP 429\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:81:17)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","code":"AI_QUOTA_EXCEEDED_MANUAL_REVIEW","name":"GeminiQuotaExceededError"},"groupId":"g1","sourceMessageId":"msg_25","msg":"parse_pipeline_error"}
apps/bot-worker test: {"level":50,"time":1797330164584,"pid":24552,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"Error","message":"unexpected_pipeline_boom","stack":"Error: unexpected_pipeline_boom\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:264:19)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:254:24\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"groupId":"g1","sourceMessageId":"boom","msg":"parse_pipeline_error"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/parse-pipeline.test.ts (10 tests) 1700ms
apps/bot-worker test:    ✓ parse pipeline — Samples 11, 13-16, 25 > Sample 25 — Gemini 429 storm -> NEEDS_CHECK + telegram alert  1609ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/excel-branches.test.ts (2 tests) 186ms
apps/bot-worker test: {"level":50,"time":1797330164780,"pid":18252,"hostname":"KHOA","name":"session-store","err":{"type":"SessionCryptoError","message":"Cipher authentication failure — session key mismatch or corrupted file (Unsupported state or unable to authenticate data)","stack":"SessionCryptoError: Cipher authentication failure — session key mismatch or corrupted file (Unsupported state or unable to authenticate data)\n    at decryptSessionPayload (F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\sessionCrypto.ts:69:11)\n    at loadEncryptedSession (F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\session-store.ts:19:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\session-store.test.ts:45:18\n    at Proxy.assertThrows (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:2767:5)\n    at Proxy.methodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1686:25)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1088:12)\n    at Proxy.overwritingMethodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1735:33)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1420:16)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1029:14)\n    at Proxy.methodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1686:25)","code":"DECRYPT_FAILED","name":"SessionCryptoError"},"path":"C:\\Users\\NGUYEN~1\\AppData\\Local\\Temp\\a1-sess-7Gyf8o\\session.enc","msg":"session_decrypt_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/security/session-store.test.ts (2 tests) 63ms
apps/bot-worker test: {"level":50,"time":1797330164832,"pid":18016,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at Object.generateContent (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:110:15)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:123:15)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:225:32)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:117:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"gemini_vision_parse_failed"}
apps/bot-worker test: {"level":50,"time":1797330164934,"pid":18016,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTimeoutError","message":"generateContent(fast) exceeded 50ms","stack":"GeminiTimeoutError: generateContent(fast) exceeded 50ms\n    at AbortSignal.onAbort (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:63:14)\n    at AbortSignal.[nodejs.internal.kHybridDispatch] (node:internal/event_target:843:20)\n    at AbortSignal.dispatchEvent (node:internal/event_target:776:26)\n    at runAbort (node:internal/abort_controller:488:10)\n    at abortSignal (node:internal/abort_controller:459:3)\n    at AbortController.abort (node:internal/abort_controller:507:5)\n    at Timeout.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:59:45)\n    at listOnTimeout (node:internal/timers:605:17)\n    at processTimers (node:internal/timers:541:7)","name":"GeminiTimeoutError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test: {"level":40,"time":1797330164940,"pid":18016,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTransientError","message":"Gemini HTTP 503","stack":"GeminiTransientError: Gemini HTTP 503\n    at Object.generateContent (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:144:17)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:123:15)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:32)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:168:33\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)","statusCode":503,"name":"GeminiTransientError"},"model":"fast","msg":"gemini_model_503_try_fallback"}
apps/bot-worker test: {"level":50,"time":1797330164956,"pid":18016,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at mapHttpError (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:52:11)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:147:9)\n    at runNextTicks (node:internal/process/task_queues:65:5)\n    at processTimers (node:internal/timers:538:9)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:225:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test: {"level":50,"time":1797330164958,"pid":18016,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"Gemini file processing failed: files/f","stack":"Error: Gemini file processing failed: files/f\n    at waitUntilActive (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:94:13)\n    at runNextTicks (node:internal/process/task_queues:65:5)\n    at processTimers (node:internal/timers:538:9)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:213:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:238:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"gemini_vision_parse_failed"}
apps/bot-worker test: {"level":50,"time":1797330164959,"pid":18016,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"delete boom","stack":"Error: delete boom\n    at Object.deleteFile (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:235:15)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:237:23)\n    at runNextTicks (node:internal/process/task_queues:65:5)\n    at processTimers (node:internal/timers:538:9)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:238:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"uploadedName":"files/f","msg":"gemini_file_delete_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/ai/gemini-client.test.ts (9 tests) 147ms
apps/bot-worker test: {"level":40,"time":1797330165642,"pid":10072,"hostname":"KHOA","name":"excel-preprocessor","sourceMessageId":"blank-wb","msg":"excel_empty"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/excel-empty.test.ts (3 tests) 195ms
apps/bot-worker test: {"level":50,"time":1797330165688,"pid":26440,"hostname":"KHOA","name":"drive-vault","err":{"type":"Error","message":"network","stack":"Error: network\n    at Object.ensureFolderPath (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.test.ts:104:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:119:24\n    at withRetries (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:81:20)\n    at GoogleDriveVault.uploadAttachment (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:118:24)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.test.ts:111:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"fileName":"2026-12-11_a_2026-12-15T10-22-45-681Z.jpg","msg":"drive_upload_failed"}
apps/bot-worker test: {"level":40,"time":1797330165714,"pid":26440,"hostname":"KHOA","name":"drive-vault","size":22020096,"max":20971520,"msg":"drive_upload_rejected_too_large"}
apps/bot-worker test:  ✓ |bot-worker| src/storage/driveVault.test.ts (4 tests) 47ms
apps/bot-worker test: {"level":50,"time":1797330165757,"pid":25052,"hostname":"KHOA","name":"cron-scheduler","expr":"not-a-cron","msg":"invalid_cron_expression"}
apps/bot-worker test: {"level":30,"time":1797330165836,"pid":25052,"hostname":"KHOA","name":"cron-scheduler","expr":"0 18 * * *","timezone":"Asia/Ho_Chi_Minh","msg":"cron_schedule_registered"}
apps/bot-worker test:  ✓ |bot-worker| src/scheduler/cronScheduler.test.ts (2 tests) 89ms
apps/bot-worker test: {"level":50,"time":1797330166019,"pid":8816,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"boom-rej","stack":"Error: boom-rej\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:51:40\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"unhandled_rejection"}
apps/bot-worker test: {"level":50,"time":1797330166082,"pid":8816,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"boom-exc","stack":"Error: boom-exc\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:52:39\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"uncaught_exception"}
apps/bot-worker test: {"level":40,"time":1797330166118,"pid":8816,"hostname":"KHOA","name":"alert-service","message":"probe","msg":"telegram_alert_skipped_missing_config"}
apps/bot-worker test: {"level":50,"time":1797330166123,"pid":8816,"hostname":"KHOA","name":"telegram-alert","err":{"type":"Error","message":"Telegram HTTP 500: fail","stack":"Error: Telegram HTTP 500: fail\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.ts:34:13\n    at runNextTicks (node:internal/process/task_queues:65:5)\n    at processTimers (node:internal/timers:538:9)\n    at emitTelegramAlert (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.ts:30:5)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:84:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"message":"fail-me","msg":"telegram_alert_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/ops/alertService.test.ts (6 tests) 115ms
apps/web-portal test:  ✓ |web-portal| src/services/excelDownload.test.ts (2 tests) 310ms
apps/web-portal test:  ✓ |web-portal| src/lib/dates.test.ts (4 tests) 8ms
apps/web-portal test:  ✓ |web-portal| src/lib/status.test.ts (3 tests) 6ms
apps/bot-worker test: {"level":30,"time":1797330166732,"pid":12376,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_001","msg":"message_deduped"}
apps/bot-worker test: {"level":30,"time":1797330166762,"pid":12376,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_img","attachments":1,"msg":"attachment_buffered_awaiting_caption"}
apps/bot-worker test: {"level":30,"time":1797330166818,"pid":12376,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_drive_img","attachments":1,"msg":"attachment_buffered_awaiting_caption"}
apps/bot-worker test: {"level":50,"time":1797330166813,"pid":23160,"hostname":"KHOA","name":"telegram-alert","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.test.ts:25:13\n    at emitTelegramAlert (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.ts:30:11)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.test.ts:27:18\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"},"message":"x","msg":"telegram_alert_failed"}
apps/bot-worker test: {"level":50,"time":1797330166835,"pid":12376,"hostname":"KHOA","name":"drive-vault","err":{"type":"Error","message":"timeout","stack":"Error: timeout\n    at Object.ensureFolderPath (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.integration.test.ts:260:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:119:24\n    at withRetries (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:81:20)\n    at GoogleDriveVault.uploadAttachment (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:118:24)\n    at MessageProcessor.process (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.ts:208:24)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.integration.test.ts:296:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"fileName":"2026-12-11_809-20125081_2026-12-15T10-22-46-819Z.jpg","msg":"drive_upload_failed"}
apps/bot-worker test: {"level":40,"time":1797330166869,"pid":23160,"hostname":"KHOA","name":"telegram-alert","message":"noop","msg":"telegram_alert_skipped_missing_config"}
apps/bot-worker test: {"level":50,"time":1797330166870,"pid":23160,"hostname":"KHOA","name":"telegram-alert","message":"configured","msg":"telegram_alert_emitted"}
apps/bot-worker test:  ✓ |bot-worker| src/ops/telegram-alert.test.ts (4 tests) 65ms
apps/bot-worker test: {"level":30,"time":1797330166875,"pid":12376,"hostname":"KHOA","name":"message-processor","count":1,"bytes":[4196352],"msg":"parallel_drive_and_gemini_files_api"}
apps/bot-worker test: {"level":30,"time":1797330166878,"pid":12376,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_large_fail","bytes":4196352,"pageCount":0,"attachmentUrl":"https://cdn/big.pdf","msg":"pdf_validated"}
apps/bot-worker test: {"level":30,"time":1797330166894,"pid":12376,"hostname":"KHOA","name":"message-processor","count":1,"bytes":[4195328],"msg":"parallel_drive_and_gemini_files_api"}
apps/bot-worker test: {"level":30,"time":1797330166897,"pid":12376,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_large","bytes":4195328,"pageCount":0,"attachmentUrl":"https://cdn.example/big.pdf","msg":"pdf_validated"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/messageProcessor.integration.test.ts (14 tests) 222ms
apps/bot-worker test:  ✓ |bot-worker| src/commands/commandParser.test.ts (3 tests) 51ms
apps/bot-worker test:  ✓ |bot-worker| src/parsers/regex-parser.test.ts (6 tests) 61ms
apps/web-portal test:  ✓ |web-portal| src/services/shipmentService.test.ts (2 tests) 8ms
apps/web-portal test:  ✓ |web-portal| src/components/FilterBar.test.tsx (2 tests) 405ms
apps/web-portal test:    ✓ FilterBar > fires preset Hôm qua  319ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/word-regex.test.ts (1 test) 75ms
apps/bot-worker test:  ✓ |bot-worker| src/parsers/edge-coverage.test.ts (5 tests) 79ms
apps/bot-worker test: {"level":50,"time":1797330168048,"pid":11948,"hostname":"KHOA","name":"gemini-budget-cb","calls":2,"tokens":2,"maxCalls":2,"maxTokens":10000,"msg":"gemini_daily_budget_open"}
apps/bot-worker test: {"level":50,"time":1797330168060,"pid":11948,"hostname":"KHOA","name":"gemini-client","err":{"type":"DailyBudgetExceededError","message":"Daily Gemini budget exceeded (calls=1/100, tokens=11/10)","stack":"DailyBudgetExceededError: Daily Gemini budget exceeded (calls=1/100, tokens=11/10)\n    at DailyBudgetCircuitBreaker.assertCanCall (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.ts:53:13)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:115:12)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:32)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:47:25\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runFiles (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1787:3)\n    at startTests (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1820:3)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/vitest@3.2.7_@types+node@22.20.8_jiti@2.7.0_jsdom@31.3.0_lightningcss@1.33.0/node_modules/vitest/dist/chunks/runBaseTests.9Ij9_de-.js:117:26","code":"AI_DAILY_BUDGET_EXCEEDED","name":"DailyBudgetExceededError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test: {"level":50,"time":1797330168082,"pid":11948,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"DailyBudgetExceededError","message":"budget","stack":"DailyBudgetExceededError: budget\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:62:19)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:56:26\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","code":"AI_DAILY_BUDGET_EXCEEDED","name":"DailyBudgetExceededError"},"groupId":"g1","sourceMessageId":"b1","msg":"parse_pipeline_error"}
apps/bot-worker test: {"level":50,"time":1797330168058,"pid":11948,"hostname":"KHOA","name":"gemini-budget-cb","calls":1,"tokens":11,"maxCalls":100,"maxTokens":10,"msg":"gemini_daily_budget_open"}
apps/bot-worker test: {"level":50,"time":1797330168092,"pid":11948,"hostname":"KHOA","name":"gemini-budget-cb","calls":1,"tokens":5,"maxCalls":0,"maxTokens":0,"msg":"gemini_daily_budget_open"}
apps/bot-worker test:  ✓ |bot-worker| src/ai/circuit-breaker.test.ts (6 tests) 117ms
apps/web-portal test:  ✓ |web-portal| src/services/firebase.test.ts (5 tests) 9ms
apps/bot-worker test: {"level":30,"time":1797330168293,"pid":21636,"hostname":"KHOA","name":"message-templates-cache","msg":"message_templates_empty_seeding_defaults"}
apps/bot-worker test: {"level":30,"time":1797330168304,"pid":21636,"hostname":"KHOA","name":"message-templates-cache","count":2,"msg":"message_templates_cache_synced"}
apps/bot-worker test: {"level":30,"time":1797330168308,"pid":21636,"hostname":"KHOA","name":"message-templates-cache","count":1,"msg":"message_templates_cache_synced"}
apps/bot-worker test: {"level":30,"time":1797330168308,"pid":21636,"hostname":"KHOA","name":"message-templates-cache","count":2,"msg":"message_templates_cache_synced"}
apps/bot-worker test: {"level":50,"time":1797330168308,"pid":21636,"hostname":"KHOA","name":"message-templates-cache","err":{"type":"Error","message":"snap err","stack":"Error: snap err\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\db\\message-templates-cache.test.ts:59:13\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"message_templates_snapshot_error"}
apps/bot-worker test:  ✓ |bot-worker| src/db/message-templates-cache.test.ts (3 tests) 31ms
apps/web-portal test:  ✓ |web-portal| src/pages/LoginPage.test.tsx (1 test) 189ms
apps/web-portal test:  Test Files  7 passed (7)
apps/web-portal test:       Tests  19 passed (19)
apps/web-portal test:    Start at  17:22:37
apps/web-portal test:    Duration  11.01s (transform 783ms, setup 15.58s, collect 7.47s, tests 934ms, environment 37.23s, prepare 3.23s)
apps/bot-worker test: {"level":30,"time":1797330168427,"pid":9456,"hostname":"KHOA","name":"monitored-groups-cache","count":2,"msg":"monitored_groups_cache_synced"}
apps/bot-worker test: {"level":40,"time":1797330168452,"pid":9456,"hostname":"KHOA","name":"monitored-groups-cache","issues":[{"code":"too_small","minimum":1,"type":"string","inclusive":true,"exact":false,"message":"String must contain at least 1 character(s)","path":["groupId"]},{"code":"invalid_type","expected":"string","received":"undefined","path":["groupName"],"message":"Required"}],"msg":"monitored_group_invalid"}
apps/bot-worker test: {"level":30,"time":1797330168452,"pid":9456,"hostname":"KHOA","name":"monitored-groups-cache","count":0,"msg":"monitored_groups_cache_synced"}
apps/bot-worker test: {"level":50,"time":1797330168452,"pid":9456,"hostname":"KHOA","name":"monitored-groups-cache","err":{"type":"Error","message":"snap fail","stack":"Error: snap fail\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\db\\monitored-groups-cache.test.ts:77:13\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"monitored_groups_snapshot_error"}
apps/bot-worker test:  ✓ |bot-worker| src/db/monitored-groups-cache.test.ts (3 tests) 45ms
apps/bot-worker test: {"level":40,"time":1797330168671,"pid":1084,"hostname":"KHOA","name":"shipment-repository","docId":"g1_msg-nc","reasons":["OCR_BLURRY"],"msg":"shipment_saved_needs_check"}
apps/bot-worker test:  ✓ |bot-worker| src/db/shipmentRepository.test.ts (8 tests) 27ms
apps/web-portal test: Done
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/gemini-draft-mapper.test.ts (2 tests) 44ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/needs-check.test.ts (2 tests) 49ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/excel-csv.test.ts (2 tests) 49ms
apps/bot-worker test: {"level":50,"time":1797330169292,"pid":20992,"hostname":"KHOA","name":"zalo-send-queue","err":{"type":"Error","message":"send boom","stack":"Error: send boom\n    at Object.job (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.test.ts:68:15)\n    at SendQueue.pump (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.ts:73:33)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"},"msg":"zalo_send_job_failed"}
apps/bot-worker test:  ✓ |bot-worker| src/zalo/send-queue.test.ts (3 tests) 27ms
apps/bot-worker test:  ✓ |bot-worker| src/db/memory-shipment-repository.test.ts (4 tests) 32ms
apps/bot-worker test: {"level":30,"time":1797330169774,"pid":20100,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"p2","bytes":309,"pageCount":25,"attachmentUrl":null,"msg":"pdf_validated"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/pdf-guards.test.ts (2 tests) 22ms
apps/bot-worker test: {"level":50,"time":1797330169852,"pid":22356,"hostname":"KHOA","name":"zalo-outbound-cb","reason":"e3","failures":3,"msg":"zalo_outbound_circuit_open"}
apps/bot-worker test: {"level":30,"time":1797330169860,"pid":22356,"hostname":"KHOA","name":"zalo-outbound-cb","msg":"zalo_outbound_circuit_closed"}
apps/bot-worker test:  ✓ |bot-worker| src/zalo/outbound-circuit-breaker.test.ts (2 tests) 18ms
apps/bot-worker test:  ✓ |bot-worker| src/parsers/template-parser.test.ts (5 tests) 23ms
apps/bot-worker test:  ✓ |bot-worker| src/ai/genai-sdk-adapter.test.ts (7 tests) 16ms
apps/bot-worker test: {"level":30,"time":1797330170193,"pid":25548,"hostname":"KHOA","name":"word-preprocessor","sourceMessageId":"msg_22","chars":494,"msg":"word_html_extracted"}
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/word.test.ts (1 test) 32ms
apps/bot-worker test:  ✓ |bot-worker| src/config/env.test.ts (2 tests) 12ms
apps/bot-worker test: {"level":30,"time":1797330170530,"pid":25492,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_24","bytes":47,"pageCount":1,"attachmentUrl":"https://drive.example/vault/file24.pdf","msg":"pdf_validated"}
apps/bot-worker test:  ✓ |bot-worker| src/db/firestore-adapter.test.ts (1 test) 8ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/pdf.test.ts (1 test) 15ms
apps/bot-worker test: {"level":30,"time":1797330170734,"pid":12032,"hostname":"KHOA","name":"allowed-command-senders-cache","count":1,"msg":"allowed_command_senders_synced"}
apps/bot-worker test:  ✓ |bot-worker| src/db/allowed-command-senders-cache.test.ts (2 tests) 11ms
apps/bot-worker test:  ✓ |bot-worker| src/security/sessionCrypto.test.ts (3 tests) 12ms
apps/bot-worker test:  ✓ |bot-worker| src/db/system-status-writer.test.ts (2 tests) 10ms
apps/bot-worker test:  ✓ |bot-worker| src/domain/shipment-revision.test.ts (3 tests) 9ms
apps/bot-worker test:  ✓ |bot-worker| src/db/firestore-rules.check.test.ts (6 tests) 10ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/context-window.test.ts (2 tests) 8ms
apps/bot-worker test:  ✓ |bot-worker| src/zalo/map-message.test.ts (4 tests) 7ms
apps/bot-worker test:  ✓ |bot-worker| src/parsers/noise-filter.test.ts (5 tests) 8ms
apps/bot-worker test:  ✓ |bot-worker| src/db/doc-id.test.ts (3 tests) 6ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/metrics.test.ts (1 test) 3ms
apps/bot-worker test:  ✓ |bot-worker| src/pipeline/preprocessors/word-table.test.ts (2 tests) 8ms
apps/bot-worker test:  ✓ |bot-worker| src/parsers/cargo-type.test.ts (2 tests) 6ms
apps/bot-worker test:  Test Files  52 passed (52)
apps/bot-worker test:       Tests  192 passed (192)
apps/bot-worker test:    Start at  17:22:37
apps/bot-worker test:    Duration  14.68s (transform 3.40s, setup 0ms, collect 45.93s, tests 7.73s, environment 18ms, prepare 17.39s)
apps/bot-worker test: Done

EXIT_CODE=0
```

### 4. `pnpm test:coverage` — PASS — All coverage gates PASS — EXIT_CODE=0

```text

> a1agent@0.1.0 test:coverage F:\code\A1Agent
> pnpm --filter @a1agent/shared build && pnpm -r --if-present run test:coverage && node scripts/check-coverage-gates.mjs


> @a1agent/shared@0.1.0 build F:\code\A1Agent\packages\shared
> tsc -p tsconfig.json

Scope: 3 of 4 workspace projects
packages/shared test:coverage$ vitest run --coverage
packages/shared test:coverage:  RUN  v3.2.7 F:/code/A1Agent/packages/shared
packages/shared test:coverage:       Coverage enabled with v8
packages/shared test:coverage:  ✓ |shared| src/normalizers/date-vn.test.ts (9 tests) 43ms
packages/shared test:coverage:  ✓ |shared| src/normalizers/pieces-weight.test.ts (6 tests) 10ms
packages/shared test:coverage:  ✓ |shared| src/normalizers/vnd.test.ts (5 tests) 10ms
packages/shared test:coverage:  ✓ |shared| src/excel/filename.test.ts (3 tests) 8ms
packages/shared test:coverage:  ✓ |shared| src/templates/preview-template-parse.test.ts (7 tests) 26ms
packages/shared test:coverage:  ✓ |shared| src/schemas/template.test.ts (4 tests) 19ms
packages/shared test:coverage:  ✓ |shared| src/normalizers/route.test.ts (4 tests) 6ms
packages/shared test:coverage:  ✓ |shared| src/schemas/monitored-group.test.ts (2 tests) 9ms
packages/shared test:coverage:  ✓ |shared| src/normalizers/awb.test.ts (6 tests) 7ms
packages/shared test:coverage:  ✓ |shared| src/schemas/schemas.test.ts (2 tests) 10ms
packages/shared test:coverage:  ✓ |shared| src/excel/excelExporter.test.ts (5 tests) 141ms
packages/shared test:coverage:  Test Files  11 passed (11)
packages/shared test:coverage:       Tests  53 passed (53)
packages/shared test:coverage:    Start at  17:22:55
packages/shared test:coverage:    Duration  2.77s (transform 625ms, setup 0ms, collect 3.40s, tests 290ms, environment 5ms, prepare 3.41s)
packages/shared test:coverage:  % Coverage report from v8
packages/shared test:coverage: -------------------|---------|----------|---------|---------|-------------------
packages/shared test:coverage: File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
packages/shared test:coverage: -------------------|---------|----------|---------|---------|-------------------
packages/shared test:coverage: All files          |      99 |    91.63 |     100 |      99 |                   
packages/shared test:coverage:  excel             |   99.16 |    89.06 |     100 |   99.16 |                   
packages/shared test:coverage:   excelExporter.ts |     100 |    89.13 |     100 |     100 | 87,270,284,360    
packages/shared test:coverage:   filename.ts      |     100 |    91.66 |     100 |     100 | 8                 
packages/shared test:coverage:   status-label.ts  |   82.35 |    83.33 |     100 |   82.35 | 15-17             
packages/shared test:coverage:  normalizers       |   96.75 |    94.44 |     100 |   96.75 |                   
packages/shared test:coverage:   awb.ts           |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   date-vn.ts       |   96.96 |    94.87 |     100 |   96.96 | 29-30             
packages/shared test:coverage:   pieces-weight.ts |    90.9 |    95.23 |     100 |    90.9 | 38-39             
packages/shared test:coverage:   route.ts         |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   vnd.ts           |      96 |    89.28 |     100 |      96 | 61-62             
packages/shared test:coverage:  schemas           |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   allowed-user.ts  |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   audit-log.ts     |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   enums.ts         |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   ...ored-group.ts |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   parse-result.ts  |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   shipment.ts      |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   system-status.ts |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   template.ts      |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:  templates         |     100 |    89.23 |     100 |     100 |                   
packages/shared test:coverage:   escape-regex.ts  |     100 |      100 |     100 |     100 |                   
packages/shared test:coverage:   ...late-parse.ts |     100 |    89.06 |     100 |     100 | 65,81-86,101-106  
packages/shared test:coverage: -------------------|---------|----------|---------|---------|-------------------
packages/shared test:coverage: Done
apps/bot-worker test:coverage$ vitest run --coverage
apps/web-portal test:coverage$ vitest run --coverage
apps/bot-worker test:coverage:  RUN  v3.2.7 F:/code/A1Agent/apps/bot-worker
apps/bot-worker test:coverage:       Coverage enabled with v8
apps/web-portal test:coverage:  RUN  v3.2.7 F:/code/A1Agent/apps/web-portal
apps/web-portal test:coverage:       Coverage enabled with v8
apps/bot-worker test:coverage: {"level":40,"time":1797330182436,"pid":12268,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:27:17)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:48:32","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":30,"time":1797330182603,"pid":18864,"hostname":"KHOA","name":"image-preprocessor","sourceMessageId":"msg_23","originalBytes":16402,"optimizedBytes":15266,"msg":"image_optimized"}
apps/bot-worker test:coverage: {"level":40,"time":1797330182978,"pid":12268,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:24","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":40,"time":1797330183496,"pid":12268,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":1,"consecutive429":2,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":30,"time":1797330183690,"pid":18864,"hostname":"KHOA","name":"image-preprocessor","sourceMessageId":"img2","originalBytes":147,"optimizedBytes":279,"msg":"image_optimized"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/image.test.ts (3 tests) 1274ms
apps/bot-worker test:coverage:    ✓ image preprocessor — Sample 23 > reduces jpeg quality when optimized buffer still exceeds 1.5MB  1050ms
apps/bot-worker test:coverage: {"level":40,"time":1797330184422,"pid":9852,"hostname":"KHOA","name":"command-handler","senderId":"stranger","msg":"command_rejected_not_whitelisted"}
apps/bot-worker test:coverage: {"level":40,"time":1797330184506,"pid":12268,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.test.ts:61:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":2,"consecutive429":3,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ai/gemini-queue.test.ts (4 tests) 2093ms
apps/bot-worker test:coverage:    ✓ gemini queue > retries transient 429 then succeeds  547ms
apps/bot-worker test:coverage:    ✓ gemini queue > throws GeminiQuotaExceededError after max retries  1533ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/excel-header.test.ts (2 tests) 365ms
apps/bot-worker test:coverage: {"level":40,"time":1797330185094,"pid":9852,"hostname":"KHOA","name":"command-handler","groupId":"g1","filename":"LSS_Netpost_15-12-2026.xlsx","msg":"gateway_sendFile_unavailable_text_fallback"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/commands/commandHandler.test.ts (4 tests) 784ms
apps/bot-worker test:coverage:    ✓ CommandHandler > handles unknown command, empty groups, empty day, range + cron  360ms
apps/bot-worker test:coverage: {"level":40,"time":1797330185459,"pid":26132,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:14)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)","statusCode":429,"name":"GeminiTransientError"},"attempt":0,"consecutive429":1,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/excel.test.ts (1 test) 320ms
apps/bot-worker test:coverage:    ✓ excel preprocessor — Sample 21 > reads all 50 rows while Gemini only sees <=4 sample rows  316ms
apps/bot-worker test:coverage: {"level":30,"time":1797330185646,"pid":20264,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_001","msg":"message_deduped"}
apps/bot-worker test:coverage: {"level":30,"time":1797330185684,"pid":20264,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_img","attachments":1,"msg":"attachment_buffered_awaiting_caption"}
apps/bot-worker test:coverage: {"level":30,"time":1797330185745,"pid":20264,"hostname":"KHOA","name":"message-processor","sourceMessageId":"msg_drive_img","attachments":1,"msg":"attachment_buffered_awaiting_caption"}
apps/bot-worker test:coverage: {"level":50,"time":1797330185783,"pid":20264,"hostname":"KHOA","name":"drive-vault","err":{"type":"Error","message":"timeout","stack":"Error: timeout\n    at Object.ensureFolderPath (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.integration.test.ts:260:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:119:24\n    at withRetries (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:81:20)\n    at GoogleDriveVault.uploadAttachment (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:118:24)\n    at MessageProcessor.process (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.ts:208:24)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\messageProcessor.integration.test.ts:296:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"fileName":"2026-12-11_809-20125081_2026-12-15T10-23-05-746Z.jpg","msg":"drive_upload_failed"}
apps/bot-worker test:coverage: {"level":30,"time":1797330185809,"pid":20264,"hostname":"KHOA","name":"message-processor","count":1,"bytes":[4196352],"msg":"parallel_drive_and_gemini_files_api"}
apps/bot-worker test:coverage: {"level":30,"time":1797330185815,"pid":20264,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_large_fail","bytes":4196352,"pageCount":0,"attachmentUrl":"https://cdn/big.pdf","msg":"pdf_validated"}
apps/bot-worker test:coverage: {"level":30,"time":1797330185825,"pid":20264,"hostname":"KHOA","name":"message-processor","count":1,"bytes":[4195328],"msg":"parallel_drive_and_gemini_files_api"}
apps/bot-worker test:coverage: {"level":30,"time":1797330185828,"pid":20264,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_large","bytes":4195328,"pageCount":0,"attachmentUrl":"https://cdn.example/big.pdf","msg":"pdf_validated"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/messageProcessor.integration.test.ts (14 tests) 250ms
apps/bot-worker test:coverage: {"level":40,"time":1797330186017,"pid":26132,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":1,"consecutive429":2,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":30,"time":1797330186716,"pid":19484,"hostname":"KHOA","name":"health-server","host":"127.0.0.1","port":3101,"msg":"health_server_listening"}
apps/bot-worker test:coverage: {"level":30,"time":1797330186812,"pid":19484,"hostname":"KHOA","name":"health-server","host":"127.0.0.1","port":3102,"msg":"health_server_listening"}
apps/bot-worker test:coverage: {"level":50,"time":1797330186824,"pid":19484,"hostname":"KHOA","name":"health-server","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at handle.host (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.test.ts:25:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.ts:39:28\n    at Server.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\healthServer.ts:47:5)\n    at Server.emit (node:events:508:28)\n    at parserOnIncoming (node:_http_server:1210:12)\n    at HTTPParser.parserOnHeadersComplete (node:_http_common:125:17)"},"msg":"health_payload_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ops/healthServer.test.ts (3 tests) 156ms
apps/bot-worker test:coverage: {"level":40,"time":1797330187030,"pid":26132,"hostname":"KHOA","name":"gemini-queue","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\test-utils\\mock-gemini.ts:83:13)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:96:54\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:223:37\n    at PQueue.#tryToStartAnother (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:120:17)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:247:36\n    at new Promise (<anonymous>)\n    at PQueue.add (file:///F:/code/A1Agent/node_modules/.pnpm/p-queue@8.1.1/node_modules/p-queue/dist/index.js:217:16)\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:55:36)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"attempt":2,"consecutive429":3,"label":"parseFreeText","statusCode":429,"msg":"gemini_transient_retry"}
apps/bot-worker test:coverage: {"level":50,"time":1797330187035,"pid":26132,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"GeminiQuotaExceededError","message":"Gemini retries exhausted for parseFreeText after HTTP 429","stack":"GeminiQuotaExceededError: Gemini retries exhausted for parseFreeText after HTTP 429\n    at withRetry (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-queue.ts:81:17)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:20)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:176:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","code":"AI_QUOTA_EXCEEDED_MANUAL_REVIEW","name":"GeminiQuotaExceededError"},"groupId":"g1","sourceMessageId":"msg_25","msg":"parse_pipeline_error"}
apps/bot-worker test:coverage: {"level":50,"time":1797330187052,"pid":26132,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"Error","message":"unexpected_pipeline_boom","stack":"Error: unexpected_pipeline_boom\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:264:19)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.test.ts:254:24\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"groupId":"g1","sourceMessageId":"boom","msg":"parse_pipeline_error"}
apps/bot-worker test:coverage: {"level":40,"time":1797330187042,"pid":1304,"hostname":"KHOA","name":"graceful-shutdown","signal":"SIGTERM","msg":"graceful_shutdown_begin"}
apps/bot-worker test:coverage: {"level":30,"time":1797330187065,"pid":1304,"hostname":"KHOA","name":"graceful-shutdown","msg":"graceful_shutdown_complete"}
apps/bot-worker test:coverage: {"level":40,"time":1797330187133,"pid":1304,"hostname":"KHOA","name":"graceful-shutdown","signal":"SIGINT","msg":"graceful_shutdown_begin"}
apps/bot-worker test:coverage: {"level":50,"time":1797330187133,"pid":1304,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"stop failed","stack":"Error: stop failed\n    at Object.stopAccepting (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:40:17)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:30:21\n    at handler (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:41:5)\n    at process.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.ts:44:30)\n    at process.emit (node:events:520:35)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:45:13\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)"},"msg":"graceful_shutdown_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/parse-pipeline.test.ts (10 tests) 1686ms
apps/bot-worker test:coverage:    ✓ parse pipeline — Samples 11, 13-16, 25 > Sample 25 — Gemini 429 storm -> NEEDS_CHECK + telegram alert  1588ms
apps/bot-worker test:coverage: {"level":50,"time":1797330187195,"pid":1304,"hostname":"KHOA","name":"graceful-shutdown","err":"string-reason","msg":"unhandled_rejection"}
apps/bot-worker test:coverage: {"level":50,"time":1797330187196,"pid":1304,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"fatal","stack":"Error: fatal\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\graceful-shutdown.test.ts:56:39\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runFiles (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1787:3)"},"msg":"uncaught_exception"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ops/graceful-shutdown.test.ts (3 tests) 191ms
apps/bot-worker test:coverage: {"level":50,"time":1797330187703,"pid":18908,"hostname":"KHOA","name":"zalo-outbound-cb","reason":"e3","failures":3,"msg":"zalo_outbound_circuit_open"}
apps/bot-worker test:coverage: {"level":50,"time":1797330187735,"pid":18908,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"listener","stack":"Error: listener\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:169:23\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_listener_error"}
apps/bot-worker test:coverage: {"level":50,"time":1797330187745,"pid":18908,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"handler fail","stack":"Error: handler fail\n    at ZaloMessagingGateway.handler (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:145:47)\n    at ZaloMessagingGateway.handleRawMessage (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:178:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:161:17\n    at Object.emit (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:31:52)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:164:9\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_message_handler_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797330187837,"pid":18908,"hostname":"KHOA","name":"zalo-send-queue","err":{"type":"Error","message":"zalo send fail","stack":"Error: zalo send fail\n    at Object.sendMessage (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:189:15)\n    at Object.job (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:119:19)\n    at SendQueue.pump (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.ts:73:33)"},"msg":"zalo_send_job_failed"}
apps/bot-worker test:coverage: {"level":40,"time":1797330187838,"pid":18908,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"stop fail","stack":"Error: stop fail\n    at Object.stop (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:198:17)\n    at ZaloMessagingGateway.disconnect (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:142:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:222:14\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"zalo_listener_stop_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797330187842,"pid":18908,"hostname":"KHOA","name":"zalo-client","err":{"type":"Error","message":"qr fail","stack":"Error: qr fail\n    at Object.loginQR (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:231:17)\n    at ZaloMessagingGateway.initialize (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.ts:78:34)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\zalo-client.test.ts:235:21\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"zalo_initialize_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/zalo/zalo-client.test.ts (9 tests) 215ms
apps/bot-worker test:coverage: {"level":40,"time":1797330188079,"pid":4804,"hostname":"KHOA","name":"excel-preprocessor","sourceMessageId":"blank-wb","msg":"excel_empty"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/excel-empty.test.ts (3 tests) 263ms
apps/bot-worker test:coverage: {"level":50,"time":1797330189025,"pid":18488,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at Object.generateContent (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:110:15)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:123:15)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:225:32)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:117:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"gemini_vision_parse_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797330189148,"pid":18488,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTimeoutError","message":"generateContent(fast) exceeded 50ms","stack":"GeminiTimeoutError: generateContent(fast) exceeded 50ms\n    at AbortSignal.onAbort (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:63:14)\n    at AbortSignal.[nodejs.internal.kHybridDispatch] (node:internal/event_target:843:20)\n    at AbortSignal.dispatchEvent (node:internal/event_target:776:26)\n    at runAbort (node:internal/abort_controller:488:10)\n    at abortSignal (node:internal/abort_controller:459:3)\n    at AbortController.abort (node:internal/abort_controller:507:5)\n    at Timeout.<anonymous> (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:59:45)\n    at listOnTimeout (node:internal/timers:605:17)\n    at processTimers (node:internal/timers:541:7)","name":"GeminiTimeoutError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test:coverage: {"level":40,"time":1797330189153,"pid":18488,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTransientError","message":"Gemini HTTP 503","stack":"GeminiTransientError: Gemini HTTP 503\n    at Object.generateContent (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:144:17)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:123:15)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:32)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:168:33\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)","statusCode":503,"name":"GeminiTransientError"},"model":"fast","msg":"gemini_model_503_try_fallback"}
apps/bot-worker test:coverage: {"level":50,"time":1797330189169,"pid":18488,"hostname":"KHOA","name":"gemini-client","err":{"type":"GeminiTransientError","message":"Gemini HTTP 429","stack":"GeminiTransientError: Gemini HTTP 429\n    at mapHttpError (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:52:11)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:147:9)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:225:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","statusCode":429,"name":"GeminiTransientError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797330189171,"pid":18488,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"Gemini file processing failed: files/f","stack":"Error: Gemini file processing failed: files/f\n    at waitUntilActive (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:94:13)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:213:26)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:238:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"gemini_vision_parse_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797330189171,"pid":18488,"hostname":"KHOA","name":"gemini-client","err":{"type":"Error","message":"delete boom","stack":"Error: delete boom\n    at Object.deleteFile (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:235:15)\n    at Object.parseVision (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:237:23)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.test.ts:238:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"uploadedName":"files/f","msg":"gemini_file_delete_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ai/gemini-client.test.ts (9 tests) 166ms
apps/bot-worker test:coverage: {"level":50,"time":1797330189386,"pid":24108,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"boom-rej","stack":"Error: boom-rej\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:51:40\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"unhandled_rejection"}
apps/bot-worker test:coverage: {"level":50,"time":1797330189415,"pid":24108,"hostname":"KHOA","name":"graceful-shutdown","err":{"type":"Error","message":"boom-exc","stack":"Error: boom-exc\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:52:39\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"uncaught_exception"}
apps/bot-worker test:coverage: {"level":40,"time":1797330189439,"pid":24108,"hostname":"KHOA","name":"alert-service","message":"probe","msg":"telegram_alert_skipped_missing_config"}
apps/bot-worker test:coverage: {"level":50,"time":1797330189446,"pid":24108,"hostname":"KHOA","name":"telegram-alert","err":{"type":"Error","message":"Telegram HTTP 500: fail","stack":"Error: Telegram HTTP 500: fail\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.ts:34:13\n    at emitTelegramAlert (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.ts:30:5)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\alertService.test.ts:84:5\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"message":"fail-me","msg":"telegram_alert_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797330189462,"pid":18532,"hostname":"KHOA","name":"cron-scheduler","expr":"not-a-cron","msg":"invalid_cron_expression"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ops/alertService.test.ts (6 tests) 75ms
apps/bot-worker test:coverage: {"level":30,"time":1797330189539,"pid":18532,"hostname":"KHOA","name":"cron-scheduler","expr":"0 18 * * *","timezone":"Asia/Ho_Chi_Minh","msg":"cron_schedule_registered"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/scheduler/cronScheduler.test.ts (2 tests) 91ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/parsers/edge-coverage.test.ts (5 tests) 64ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/excel-branches.test.ts (2 tests) 241ms
apps/bot-worker test:coverage: {"level":30,"time":1797330190802,"pid":19856,"hostname":"KHOA","name":"word-preprocessor","sourceMessageId":"att_word","chars":28,"msg":"word_html_extracted"}
apps/bot-worker test:coverage: {"level":30,"time":1797330190828,"pid":19856,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"att_pdf","bytes":19,"pageCount":0,"attachmentUrl":"https://drive.example/a.pdf","msg":"pdf_validated"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/attachments-pipeline.test.ts (3 tests) 275ms
apps/bot-worker test:coverage: {"level":50,"time":1797330190895,"pid":24132,"hostname":"KHOA","name":"telegram-alert","err":{"type":"Error","message":"boom","stack":"Error: boom\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.test.ts:25:13\n    at emitTelegramAlert (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.ts:30:11)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ops\\telegram-alert.test.ts:27:18\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"},"message":"x","msg":"telegram_alert_failed"}
apps/bot-worker test:coverage: {"level":40,"time":1797330190940,"pid":24132,"hostname":"KHOA","name":"telegram-alert","message":"noop","msg":"telegram_alert_skipped_missing_config"}
apps/bot-worker test:coverage: {"level":50,"time":1797330190941,"pid":24132,"hostname":"KHOA","name":"telegram-alert","message":"configured","msg":"telegram_alert_emitted"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ops/telegram-alert.test.ts (4 tests) 56ms
apps/bot-worker test:coverage: {"level":50,"time":1797330191343,"pid":16856,"hostname":"KHOA","name":"session-store","err":{"type":"SessionCryptoError","message":"Cipher authentication failure — session key mismatch or corrupted file (Unsupported state or unable to authenticate data)","stack":"SessionCryptoError: Cipher authentication failure — session key mismatch or corrupted file (Unsupported state or unable to authenticate data)\n    at decryptSessionPayload (F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\sessionCrypto.ts:69:11)\n    at loadEncryptedSession (F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\session-store.ts:19:12)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\security\\session-store.test.ts:45:18\n    at Proxy.assertThrows (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:2767:5)\n    at Proxy.methodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1686:25)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1088:12)\n    at Proxy.overwritingMethodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1735:33)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1420:16)\n    at Proxy.<anonymous> (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+expect@3.2.7/node_modules/@vitest/expect/dist/index.js:1029:14)\n    at Proxy.methodWrapper (file:///F:/code/A1Agent/node_modules/.pnpm/chai@5.3.3/node_modules/chai/index.js:1686:25)","code":"DECRYPT_FAILED","name":"SessionCryptoError"},"path":"C:\\Users\\NGUYEN~1\\AppData\\Local\\Temp\\a1-sess-HuYAyd\\session.enc","msg":"session_decrypt_failed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/security/session-store.test.ts (2 tests) 80ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/parsers/regex-parser.test.ts (6 tests) 90ms
apps/web-portal test:coverage:  ✓ |web-portal| src/services/excelDownload.test.ts (2 tests) 540ms
apps/web-portal test:coverage:    ✓ excelDownload (lazy exceljs / jszip) > 1 group → single .xlsx; ≥2 groups → .zip via jszip  340ms
apps/web-portal test:coverage:  ✓ |web-portal| src/services/shipmentService.test.ts (2 tests) 13ms
apps/web-portal test:coverage:  ✓ |web-portal| src/lib/dates.test.ts (4 tests) 10ms
apps/web-portal test:coverage:  ✓ |web-portal| src/lib/status.test.ts (3 tests) 7ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/word-regex.test.ts (1 test) 82ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/commands/commandParser.test.ts (3 tests) 51ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/needs-check.test.ts (2 tests) 45ms
apps/bot-worker test:coverage: {"level":50,"time":1797330193063,"pid":17144,"hostname":"KHOA","name":"drive-vault","err":{"type":"Error","message":"network","stack":"Error: network\n    at Object.ensureFolderPath (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.test.ts:104:15)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:119:24\n    at withRetries (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:81:20)\n    at GoogleDriveVault.uploadAttachment (F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.ts:118:24)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\storage\\driveVault.test.ts:111:20\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"fileName":"2026-12-11_a_2026-12-15T10-23-13-058Z.jpg","msg":"drive_upload_failed"}
apps/bot-worker test:coverage: {"level":40,"time":1797330193089,"pid":17144,"hostname":"KHOA","name":"drive-vault","size":22020096,"max":20971520,"msg":"drive_upload_rejected_too_large"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/storage/driveVault.test.ts (4 tests) 50ms
apps/web-portal test:coverage:  ✓ |web-portal| src/services/firebase.test.ts (5 tests) 12ms
apps/bot-worker test:coverage: {"level":30,"time":1797330193382,"pid":23184,"hostname":"KHOA","name":"monitored-groups-cache","count":2,"msg":"monitored_groups_cache_synced"}
apps/bot-worker test:coverage: {"level":40,"time":1797330193401,"pid":23184,"hostname":"KHOA","name":"monitored-groups-cache","issues":[{"code":"too_small","minimum":1,"type":"string","inclusive":true,"exact":false,"message":"String must contain at least 1 character(s)","path":["groupId"]},{"code":"invalid_type","expected":"string","received":"undefined","path":["groupName"],"message":"Required"}],"msg":"monitored_group_invalid"}
apps/bot-worker test:coverage: {"level":30,"time":1797330193402,"pid":23184,"hostname":"KHOA","name":"monitored-groups-cache","count":0,"msg":"monitored_groups_cache_synced"}
apps/bot-worker test:coverage: {"level":50,"time":1797330193402,"pid":23184,"hostname":"KHOA","name":"monitored-groups-cache","err":{"type":"Error","message":"snap fail","stack":"Error: snap fail\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\db\\monitored-groups-cache.test.ts:77:13\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)"},"msg":"monitored_groups_snapshot_error"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/monitored-groups-cache.test.ts (3 tests) 43ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/gemini-draft-mapper.test.ts (2 tests) 50ms
apps/bot-worker test:coverage: {"level":50,"time":1797330193828,"pid":24852,"hostname":"KHOA","name":"gemini-budget-cb","calls":2,"tokens":2,"maxCalls":2,"maxTokens":10000,"msg":"gemini_daily_budget_open"}
apps/bot-worker test:coverage: {"level":50,"time":1797330193841,"pid":24852,"hostname":"KHOA","name":"gemini-client","err":{"type":"DailyBudgetExceededError","message":"Daily Gemini budget exceeded (calls=1/100, tokens=11/10)","stack":"DailyBudgetExceededError: Daily Gemini budget exceeded (calls=1/100, tokens=11/10)\n    at DailyBudgetCircuitBreaker.assertCanCall (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.ts:53:13)\n    at generateWithFallback (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:115:12)\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\gemini-client.ts:156:32)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:47:25\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:155:11\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:26\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1897:20\n    at new Promise (<anonymous>)\n    at runWithTimeout (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1863:10)\n    at runTest (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1574:12)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runSuite (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1729:8)\n    at runFiles (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1787:3)\n    at startTests (file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:1820:3)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/vitest@3.2.7_@types+node@22.20.8_jiti@2.7.0_jsdom@31.3.0_lightningcss@1.33.0/node_modules/vitest/dist/chunks/runBaseTests.9Ij9_de-.js:117:26","code":"AI_DAILY_BUDGET_EXCEEDED","name":"DailyBudgetExceededError"},"msg":"gemini_fast_parse_failed"}
apps/bot-worker test:coverage: {"level":50,"time":1797330193864,"pid":24852,"hostname":"KHOA","name":"parse-pipeline","err":{"type":"DailyBudgetExceededError","message":"budget","stack":"DailyBudgetExceededError: budget\n    at Object.parseFreeText (F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:62:19)\n    at parseFreeFormWithGemini (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:69:33)\n    at runParsePipeline (F:\\code\\A1Agent\\apps\\bot-worker\\src\\pipeline\\parse-pipeline.ts:291:18)\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\ai\\circuit-breaker.test.ts:56:26\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20","code":"AI_DAILY_BUDGET_EXCEEDED","name":"DailyBudgetExceededError"},"groupId":"g1","sourceMessageId":"b1","msg":"parse_pipeline_error"}
apps/bot-worker test:coverage: {"level":50,"time":1797330193838,"pid":24852,"hostname":"KHOA","name":"gemini-budget-cb","calls":1,"tokens":11,"maxCalls":100,"maxTokens":10,"msg":"gemini_daily_budget_open"}
apps/bot-worker test:coverage: {"level":50,"time":1797330193871,"pid":24852,"hostname":"KHOA","name":"gemini-budget-cb","calls":1,"tokens":5,"maxCalls":0,"maxTokens":0,"msg":"gemini_daily_budget_open"}
apps/web-portal test:coverage:  ✓ |web-portal| src/pages/LoginPage.test.tsx (1 test) 301ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ai/circuit-breaker.test.ts (6 tests) 117ms
apps/web-portal test:coverage:  ✓ |web-portal| src/components/FilterBar.test.tsx (2 tests) 613ms
apps/web-portal test:coverage:    ✓ FilterBar > fires preset Hôm qua  510ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/memory-shipment-repository.test.ts (4 tests) 39ms
apps/bot-worker test:coverage: {"level":30,"time":1797330194583,"pid":11984,"hostname":"KHOA","name":"word-preprocessor","sourceMessageId":"msg_22","chars":494,"msg":"word_html_extracted"}
apps/bot-worker test:coverage: {"level":30,"time":1797330194623,"pid":13904,"hostname":"KHOA","name":"message-templates-cache","msg":"message_templates_empty_seeding_defaults"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/word.test.ts (1 test) 24ms
apps/bot-worker test:coverage: {"level":50,"time":1797330194637,"pid":18388,"hostname":"KHOA","name":"zalo-send-queue","err":{"type":"Error","message":"send boom","stack":"Error: send boom\n    at Object.job (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.test.ts:68:15)\n    at SendQueue.pump (F:\\code\\A1Agent\\apps\\bot-worker\\src\\zalo\\send-queue.ts:73:33)\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)"},"msg":"zalo_send_job_failed"}
apps/bot-worker test:coverage: {"level":30,"time":1797330194638,"pid":13904,"hostname":"KHOA","name":"message-templates-cache","count":2,"msg":"message_templates_cache_synced"}
apps/bot-worker test:coverage: {"level":30,"time":1797330194643,"pid":13904,"hostname":"KHOA","name":"message-templates-cache","count":1,"msg":"message_templates_cache_synced"}
apps/bot-worker test:coverage: {"level":30,"time":1797330194643,"pid":13904,"hostname":"KHOA","name":"message-templates-cache","count":2,"msg":"message_templates_cache_synced"}
apps/bot-worker test:coverage: {"level":50,"time":1797330194646,"pid":13904,"hostname":"KHOA","name":"message-templates-cache","err":{"type":"Error","message":"snap err","stack":"Error: snap err\n    at F:\\code\\A1Agent\\apps\\bot-worker\\src\\db\\message-templates-cache.test.ts:59:13\n    at processTicksAndRejections (node:internal/process/task_queues:104:5)\n    at file:///F:/code/A1Agent/node_modules/.pnpm/@vitest+runner@3.2.7/node_modules/@vitest/runner/dist/chunk-hooks.js:752:20"},"msg":"message_templates_snapshot_error"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/zalo/send-queue.test.ts (3 tests) 43ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/message-templates-cache.test.ts (3 tests) 57ms
apps/web-portal test:coverage:  Test Files  7 passed (7)
apps/web-portal test:coverage:       Tests  19 passed (19)
apps/web-portal test:coverage:    Start at  17:22:59
apps/web-portal test:coverage:    Duration  15.38s (transform 1.33s, setup 18.84s, collect 10.34s, tests 1.50s, environment 49.15s, prepare 4.53s)
apps/web-portal test:coverage:  % Coverage report from v8
apps/web-portal test:coverage: -------------------|---------|----------|---------|---------|-------------------
apps/web-portal test:coverage: File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
apps/web-portal test:coverage: -------------------|---------|----------|---------|---------|-------------------
apps/web-portal test:coverage: All files          |   60.43 |    63.95 |      50 |   60.43 |                   
apps/web-portal test:coverage:  components        |    83.8 |      100 |   55.55 |    83.8 |                   
apps/web-portal test:coverage:   FilterBar.tsx    |    83.8 |      100 |   55.55 |    83.8 | 59-66,77-85       
apps/web-portal test:coverage:  lib               |   55.85 |    60.71 |   72.72 |   55.85 |                   
apps/web-portal test:coverage:   dates.ts         |      75 |       60 |   83.33 |      75 | 44-47,49-51,62-66 
apps/web-portal test:coverage:   format.ts        |       0 |        0 |       0 |       0 | 1-23              
apps/web-portal test:coverage:   status.ts        |   59.09 |    66.66 |      75 |   59.09 | ...18-20,32,37-48 
apps/web-portal test:coverage:  pages             |   46.03 |       50 |      50 |   46.03 |                   
apps/web-portal test:coverage:   ...ErrorPage.tsx |       0 |      100 |     100 |       0 | 6-28              
apps/web-portal test:coverage:   LoginPage.tsx    |   63.04 |    33.33 |   33.33 |   63.04 | 15-30,48          
apps/web-portal test:coverage:  services          |   58.68 |       60 |   39.28 |   58.68 |                   
apps/web-portal test:coverage:   auditService.ts  |   77.77 |       20 |     100 |   77.77 | 36-42             
apps/web-portal test:coverage:   demoStore.ts     |    97.1 |      100 |   33.33 |    97.1 | 159-160,163-164   
apps/web-portal test:coverage:   excelDownload.ts |   96.87 |    66.66 |     100 |   96.87 | 50-51             
apps/web-portal test:coverage:   firebase.ts      |   60.22 |    83.33 |    37.5 |   60.22 | ...01-105,108-112 
apps/web-portal test:coverage:   ...entService.ts |   28.26 |    47.05 |   23.07 |   28.26 | ...22-223,226-346 
apps/web-portal test:coverage: -------------------|---------|----------|---------|---------|-------------------
apps/bot-worker test:coverage: {"level":40,"time":1797330194988,"pid":21692,"hostname":"KHOA","name":"shipment-repository","docId":"g1_msg-nc","reasons":["OCR_BLURRY"],"msg":"shipment_saved_needs_check"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/shipmentRepository.test.ts (8 tests) 31ms
apps/web-portal test:coverage: Done
apps/bot-worker test:coverage:  ✓ |bot-worker| src/parsers/template-parser.test.ts (5 tests) 23ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/ai/genai-sdk-adapter.test.ts (7 tests) 19ms
apps/bot-worker test:coverage: {"level":50,"time":1797330195698,"pid":23748,"hostname":"KHOA","name":"zalo-outbound-cb","reason":"e3","failures":3,"msg":"zalo_outbound_circuit_open"}
apps/bot-worker test:coverage: {"level":30,"time":1797330195700,"pid":23748,"hostname":"KHOA","name":"zalo-outbound-cb","msg":"zalo_outbound_circuit_closed"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/zalo/outbound-circuit-breaker.test.ts (2 tests) 15ms
apps/bot-worker test:coverage: {"level":30,"time":1797330195803,"pid":2720,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"p2","bytes":309,"pageCount":25,"attachmentUrl":null,"msg":"pdf_validated"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/security/sessionCrypto.test.ts (3 tests) 16ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/pdf-guards.test.ts (2 tests) 23ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/excel-csv.test.ts (2 tests) 54ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/config/env.test.ts (2 tests) 15ms
apps/bot-worker test:coverage: {"level":30,"time":1797330196251,"pid":13360,"hostname":"KHOA","name":"pdf-preprocessor","sourceMessageId":"msg_24","bytes":47,"pageCount":1,"attachmentUrl":"https://drive.example/vault/file24.pdf","msg":"pdf_validated"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/pdf.test.ts (1 test) 34ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/firestore-rules.check.test.ts (6 tests) 11ms
apps/bot-worker test:coverage: {"level":30,"time":1797330196668,"pid":23644,"hostname":"KHOA","name":"allowed-command-senders-cache","count":1,"msg":"allowed_command_senders_synced"}
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/allowed-command-senders-cache.test.ts (2 tests) 10ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/domain/shipment-revision.test.ts (3 tests) 11ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/system-status-writer.test.ts (2 tests) 10ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/firestore-adapter.test.ts (1 test) 12ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/context-window.test.ts (2 tests) 9ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/parsers/noise-filter.test.ts (5 tests) 10ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/zalo/map-message.test.ts (4 tests) 8ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/db/doc-id.test.ts (3 tests) 8ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/parsers/cargo-type.test.ts (2 tests) 8ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/metrics.test.ts (1 test) 8ms
apps/bot-worker test:coverage:  ✓ |bot-worker| src/pipeline/preprocessors/word-table.test.ts (2 tests) 10ms
apps/bot-worker test:coverage:  Test Files  52 passed (52)
apps/bot-worker test:coverage:       Tests  192 passed (192)
apps/bot-worker test:coverage:    Start at  17:22:59
apps/bot-worker test:coverage:    Duration  19.46s (transform 5.94s, setup 0ms, collect 56.00s, tests 9.68s, environment 25ms, prepare 22.14s)
apps/bot-worker test:coverage:  % Coverage report from v8
apps/bot-worker test:coverage: -------------------|---------|----------|---------|---------|-------------------
apps/bot-worker test:coverage: File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
apps/bot-worker test:coverage: -------------------|---------|----------|---------|---------|-------------------
apps/bot-worker test:coverage: All files          |    95.6 |    88.08 |   97.16 |    95.6 |                   
apps/bot-worker test:coverage:  ai                |   95.21 |    89.09 |   97.82 |   95.21 |                   
apps/bot-worker test:coverage:   ...it-breaker.ts |     100 |     93.1 |     100 |     100 | 67                
apps/bot-worker test:coverage:   gemini-client.ts |   91.03 |    84.72 |   91.66 |   91.03 | ...59-261,267-268 
apps/bot-worker test:coverage:   gemini-queue.ts  |   90.58 |    81.48 |     100 |   90.58 | 57-58,73-76,85-86 
apps/bot-worker test:coverage:   gemini-types.ts  |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   ...dk-adapter.ts |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:  commands          |   99.65 |    87.87 |     100 |   99.65 |                   
apps/bot-worker test:coverage:   ...andHandler.ts |   99.47 |    88.05 |     100 |   99.47 | 215               
apps/bot-worker test:coverage:   commandParser.ts |     100 |     87.5 |     100 |     100 | 26,34-37,54       
apps/bot-worker test:coverage:  config            |    94.5 |    93.75 |     100 |    94.5 |                   
apps/bot-worker test:coverage:   env.ts           |    94.5 |    93.75 |     100 |    94.5 | 63-67             
apps/bot-worker test:coverage:  db                |   96.22 |    86.97 |   96.47 |   96.22 |                   
apps/bot-worker test:coverage:   ...ders-cache.ts |   72.34 |     90.9 |    87.5 |   72.34 | 62-74             
apps/bot-worker test:coverage:   doc-id.ts        |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   ...re-adapter.ts |     100 |    97.14 |    90.9 |     100 | 40                
apps/bot-worker test:coverage:   ...repository.ts |    97.7 |    86.56 |     100 |    97.7 | 87-90,156-157     
apps/bot-worker test:coverage:   ...ates-cache.ts |   98.52 |     91.3 |     100 |   98.52 | 89                
apps/bot-worker test:coverage:   ...oups-cache.ts |     100 |    86.95 |     100 |     100 | 63,90-98          
apps/bot-worker test:coverage:   ...Repository.ts |   94.63 |    76.36 |   91.66 |   94.63 | 29,32,293-304     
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
apps/bot-worker test:coverage:  pipeline          |   90.06 |    86.41 |   96.55 |   90.06 |                   
apps/bot-worker test:coverage:   ...ext-window.ts |   95.74 |    93.75 |    87.5 |   95.74 | 78-79             
apps/bot-worker test:coverage:   ...aft-mapper.ts |     100 |    92.85 |     100 |     100 | 54                
apps/bot-worker test:coverage:   ...eProcessor.ts |   81.81 |    80.72 |     100 |   81.81 | ...68-282,297-304 
apps/bot-worker test:coverage:   metrics.ts       |     100 |     87.5 |     100 |     100 | 40                
apps/bot-worker test:coverage:   needs-check.ts   |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   optional.ts      |     100 |      100 |     100 |     100 |                   
apps/bot-worker test:coverage:   ...e-pipeline.ts |   92.07 |    89.47 |     100 |   92.07 | ...16-225,288-289 
apps/bot-worker test:coverage:  .../preprocessors |   96.76 |    83.57 |     100 |   96.76 |                   
apps/bot-worker test:coverage:   excel.ts         |   97.83 |     83.9 |     100 |   97.83 | 114-116,121-122   
apps/bot-worker test:coverage:   image.ts         |   88.15 |       80 |     100 |   88.15 | 41-49             
apps/bot-worker test:coverage:   pdf.ts           |   97.22 |    88.88 |     100 |   97.22 | 40-41             
apps/bot-worker test:coverage:   word.ts          |     100 |       80 |     100 |     100 | 36-37,41,53-56    
apps/bot-worker test:coverage:  scheduler         |    91.3 |      100 |   85.71 |    91.3 |                   
apps/bot-worker test:coverage:   cronScheduler.ts |    91.3 |      100 |   85.71 |    91.3 | 32-35             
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
packages/shared: stmts=99.00 branches=91.63 funcs=100.00 lines=99.00 (need stmts/funcs/lines>=90, branches>=90)
excel/: stmts=99.17 branches=89.06 funcs=100.00 lines=99.17 (need stmts/funcs/lines>=85, branches>=85)
parsers/: stmts=97.85 branches=91.72 funcs=100.00 lines=97.85 (need stmts/funcs/lines>=90, branches>=90)
pipeline/: stmts=92.65 branches=85.19 funcs=97.78 lines=92.65 (need stmts/funcs/lines>=85, branches>=85)
ai/: stmts=95.21 branches=89.09 funcs=97.83 lines=95.21 (need stmts/funcs/lines>=85, branches>=85)
db/: stmts=96.23 branches=86.97 funcs=96.47 lines=96.23 (need stmts/funcs/lines>=85, branches>=85)
security/: stmts=96.23 branches=91.18 funcs=100.00 lines=96.23 (need stmts/funcs/lines>=85, branches>=85)
storage/: stmts=98.33 branches=94.87 funcs=100.00 lines=98.33 (need stmts/funcs/lines>=85, branches>=85)
zalo/: stmts=95.86 branches=85.61 funcs=93.75 lines=95.86 (need stmts/funcs/lines>=85, branches>=85)
ops/: stmts=100.00 branches=89.66 funcs=100.00 lines=100.00 (need stmts/funcs/lines>=85, branches>=85)
commands/: stmts=99.65 branches=87.88 funcs=100.00 lines=99.65 (need stmts/funcs/lines>=85, branches>=85)
scheduler/: stmts=91.30 branches=100.00 funcs=85.71 lines=91.30 (need stmts/funcs/lines>=85, branches>=85)
All coverage gates PASS

EXIT_CODE=0
```

### 5. `pnpm build` — PASS — EXIT_CODE=0

Lazy chunks (Login/Dashboard **không** preload exceljs):

- `excel-*.js` ≈ 7.75 kB (wrapper)
- `jszip-*.js` ≈ 97.47 kB (async)
- `exceljs-*.js` ≈ 940.00 kB (async, chỉ khi bấm tải Excel)
- `index-*.js` ≈ 980.25 kB (entry)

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
apps/web-portal build: ✓ 106 modules transformed.
apps/web-portal build: rendering chunks...
apps/web-portal build: computing gzip size...
apps/web-portal build: dist/index.html                    0.43 kB │ gzip:   0.31 kB
apps/web-portal build: (!) Some chunks are larger than 500 kB after minification. Consider:
apps/web-portal build: - Using dynamic import() to code-split the application
apps/web-portal build: - Use build.rollupOptions.output.manualChunks to improve chunking: https://rollupjs.org/configuration-options/#output-manualchunks
apps/web-portal build: - Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
apps/web-portal build: dist/assets/index-BFKuauis.css    20.54 kB │ gzip:   4.69 kB
apps/web-portal build: dist/assets/excel-Bln3gCR3.js      7.75 kB │ gzip:   2.99 kB
apps/web-portal build: dist/assets/jszip-Diy2qdpK.js     97.47 kB │ gzip:  30.26 kB
apps/web-portal build: dist/assets/exceljs-CPZ48tu6.js  940.00 kB │ gzip: 271.20 kB
apps/web-portal build: dist/assets/index-C-jyOWnV.js    980.25 kB │ gzip: 259.49 kB
apps/web-portal build: ✓ built in 6.49s
apps/web-portal build: Done
apps/bot-worker build: Done

EXIT_CODE=0
```

### 6. `pnpm audit --audit-level=high` — PASS — EXIT_CODE=0

```text
(node:20032) [DEP0169] DeprecationWarning: `url.parse()` behavior is not standardized and prone to errors that have security implications. Use the WHATWG URL API instead. CVEs are not issued for `url.parse()` vulnerabilities.
(Use `node --trace-deprecation ...` to show where the warning was created)
12 vulnerabilities found
Severity: 11 moderate | 1 high (1 ignored)

EXIT_CODE=0
```

### 7. `pnpm secret:scan` — PASS — EXIT_CODE=0

```text

> a1agent@0.1.0 secret:scan F:\code\A1Agent
> node scripts/secret-scan.mjs

SECRET SCAN PASS — 0 leaked secrets in tracked files

EXIT_CODE=0
```

### 8. `pnpm deps:check` — PASS — EXIT_CODE=0

```text

> a1agent@0.1.0 deps:check F:\code\A1Agent
> node scripts/deps-check.mjs

a1agent: 0 runtime deps
@a1agent/shared: 2 runtime deps
@a1agent/bot-worker: 12 runtime deps
@a1agent/web-portal: 8 runtime deps
DEPS CHECK PASS — dependency manifests look sane (full knip deferred to Sprint 4 CI)

EXIT_CODE=0
```

### 9. `pnpm firestore:rules-check` — PASS — EXIT_CODE=0

```text

> a1agent@0.1.0 firestore:rules-check F:\code\A1Agent
> node scripts/firestore-rules-check.mjs

FIRESTORE_RULES_CHECK PASS
- default deny: OK
- email_verified gate: OK
- system_status / processed_messages client write locked: OK
- audit_logs append-only create isStaff + schema: OK
- message_templates CR-01 admin+schema: OK
- indexes composites: 4

EXIT_CODE=0
```

## PHẦN D — KIỂM CHỨNG NGHIỆP VỤ LSS LOGISTICS & QUOTA 0Đ

### Artifacts nghiệm thu (upload Drive `A1/A1Agent/Report/sprint3_artifacts/`)

| Artifact | Mục đích |
| --- | --- |
| `LSS_Netpost_11-12-2026.xlsx` | Chế độ 1 — tách 1 group; SUMIF; tô vàng NEEDS_CHECK/UPDATED; gạch ngang CANCELLED; hyperlink Drive |
| `LSS_TONG_HOP_11-12-2026.xlsx` | Chế độ 2 — sheet `TONG_HOP` 6 cột + sheet từng group |
| `ui-login-{1366x768,1920x1080}.png` | Login 100% VI + badge Demo |
| `ui-dashboard-{1366x768,1920x1080}.png` | 4 KPI cards + dòng vàng + dòng hủy |
| `ui-modal-edit-*.png` / `ui-modal-raw-*.png` | Modal Sửa & Xem tin gốc |
| `ui-admin-*.png` | Bot/QR + thẻ CR-02 Ngân sách AI |
| `ui-cr01-step{1,2,3}-*.png` + `ui-cr01-wizard-*.png` | Wizard 3 bước + Live Preview |

### P1.3 — Zero-cost query evidence (raw grep)

```text
﻿# Grep evidence — apps/web-portal/src shipment queries (Sprint 3 P1.3)

## Search 1: unfiltered onSnapshot(collection(..., 'shipments'))
Command: rg -n "onSnapshot\\s*\\(\\s*collection\\s*\\([^)]*shipments" apps/web-portal/src
Result: (no matches) — PASS

## Search 2: shipment query construction + limit
Command: rg -n "collection\\(.*shipments|where\\('flightDate'|limit\\(500\\)|onSnapshot" apps/web-portal/src --glob "*.{ts,tsx}"

apps/web-portal/src\services\shipmentService.ts:17:  onSnapshot,
apps/web-portal/src\services\shipmentService.ts:118:    collection(db, 'shipments'),
apps/web-portal/src\services\shipmentService.ts:119:    where('flightDate', '>=', start),
apps/web-portal/src\services\shipmentService.ts:120:    where('flightDate', '<=', end),
apps/web-portal/src\services\shipmentService.ts:122:    limit(500),
apps/web-portal/src\services\shipmentService.ts:125:  return onSnapshot(
apps/web-portal/src\services\shipmentService.ts:234:  return onSnapshot(

NOTE: onSnapshot at shipmentService.ts:234 is doc(system_status/zalo_bot), NOT shipments.
```

### P1.4 xác nhận

- Demo Mode chỉ khi `import.meta.env.DEV` **hoặc** `VITE_ALLOW_DEMO_MODE=true`; production thiếu Firebase → `ConfigErrorPage` (VI), chặn dữ liệu.
- Nút **TẢI EXCEL TÁCH THEO GROUP**: 1 group → `.xlsx`; ≥2 → `.zip` (jszip dynamic import).
- Nút **TẢI EXCEL GỘP NHIỀU SHEET**: `exportConsolidatedWorkbook` + sheet `TONG_HOP` 6 cột.
- `commandHandler` + cron: `sendFile` qua `SendQueue` jitter 1500–4000ms; cron bỏ group không phát sinh; sender ngoài whitelist bị chặn.

### Quota 0đ

Excel chạy browser (0 Cloud Functions); query shipments luôn `where('flightDate', …)` + `limit(500)`; Firebase Hosting SPA rewrite.

## PHẦN E — RỦI RO, QUYẾT ĐỊNH KỸ THUẬT & VIỆC CẦN CON NGƯỜI

- **Quyết định:** `@a1agent/shared/excel` entry riêng + `import type` sạch schema để tránh Rollup hoist exceljs vào entry; `modulePreload` filter bỏ excel/jszip.
- **Rủi ro P1:** Production cần `VITE_FIREBASE_*` + deploy rules/indexes + seed `allowed_users`.
- **Rủi ro P2:** Zalo `sendFile` thật phụ thuộc adapter Sprint 4.
- **Manual Steps:** Deploy rules/indexes/hosting; seed whitelist; xác nhận cron 18:00/22:00 trên VM (Sprint 4).

---

## PHẦN F — KIỂM TRA CHÉO CỦA KIẾN TRÚC SƯ TRƯỞNG (CHỈ GEMINI ĐIỀN)

- [ ] 1. Tuân thủ Kiến trúc 0đ
- [ ] 2. Code Clean & Type Safety
- [ ] 3. Chuẩn nghiệp vụ Air Cargo (`OK`, SUMIF)
- [ ] 4. Test & Bằng chứng trung thực (raw logs dán đầy đủ, coverage đủ module, khớp Test Files/Tests)
- [ ] 5. An toàn vận hành & Anti-ban (SendQueue jitter sendFile)
- [ ] 6. Bảo mật Firestore Rules (`email_verified`, audit append-only + size caps)
- [ ] 7. Trải nghiệm Non-Tech & Excel + Drive artifacts
- [ ] 8. Commercial Readiness (Demo fail-closed production)

- **VERDICT:** `[ ] APPROVED (PASS)` | `[ ] REJECTED (REWORK REQUIRED)`
- **Ghi chú / Yêu cầu sửa (P0/P1):** ...

## PHỤ LỤC A — `firestore.rules` (NGUYÊN VĂN)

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

    // Sprint 3 Audit Gate: require verified Google email before portal access.
    function isAllowedUser() {
      return isAuthenticated()
        && request.auth.token.email_verified == true
        && exists(allowedUserPath());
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

    // Append-only audit schema: actor must match auth email; text fields size-capped.
    function isValidAuditLog() {
      return request.resource.data.keys().hasAll([
          'id', 'actorEmail', 'action', 'entityType', 'entityId', 'at'
        ])
        && request.resource.data.id is string
        && request.resource.data.id.size() > 0
        && request.resource.data.id.size() <= 128
        && request.resource.data.actorEmail is string
        && request.resource.data.actorEmail == request.auth.token.email
        && request.resource.data.actorEmail.size() <= 320
        && request.resource.data.action is string
        && request.resource.data.action.size() > 0
        && request.resource.data.action.size() <= 128
        && request.resource.data.entityType is string
        && request.resource.data.entityType in ['shipment', 'message_template', 'monitored_group', 'allowed_user', 'other']
        && request.resource.data.entityId is string
        && request.resource.data.entityId.size() > 0
        && request.resource.data.entityId.size() <= 256
        && request.resource.data.at is string
        && request.resource.data.at.size() >= 10
        && request.resource.data.at.size() <= 64
        && (!('note' in request.resource.data)
          || (request.resource.data.note is string && request.resource.data.note.size() <= 2000));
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

    match /allowed_command_senders/{senderId} {
      allow read: if isAdmin();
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

    // Append-only client audit trail (Spark — no Cloud Functions).
    match /audit_logs/{logId} {
      allow read: if isStaff();
      allow create: if isStaff() && isValidAuditLog();
      allow update, delete: if false;
    }
  }
}
```

## PHỤ LỤC B — `firebase.json` (NGUYÊN VĂN)

```json
{
  "firestore": {
    "rules": "firestore.rules",
    "indexes": "firestore.indexes.json"
  },
  "hosting": {
    "public": "apps/web-portal/dist",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "rewrites": [
      {
        "source": "**",
        "destination": "/index.html"
      }
    ]
  }
}
```

### Google Drive links (sprint3_artifacts)

- Folder: https://drive.google.com/drive/folders/1wZpfR2lLtlfbXGdbSse-RfuJxwfzYBSF
- LSS_Netpost_11-12-2026.xlsx: https://drive.google.com/file/d/14LlYaXxZhG5bAtEENPXKqF7OzDJyhnw_/view
- LSS_TONG_HOP_11-12-2026.xlsx: https://drive.google.com/file/d/1BzuCC1Ko2u6gy_8wuj-4yhMflJmfZ_hc/view
- ui-login-1366x768: https://drive.google.com/file/d/1PjO1c0g6j9_OlhAPm4zp_RDqvSwHG6yZ/view
- ui-login-1920x1080: https://drive.google.com/file/d/1YDAskGm4dJkKctUUy_yvcrz4M8oD3t-f/view
- ui-dashboard-1366x768: https://drive.google.com/file/d/1A1KEPn68tFK2i2UtgIDwqJukWXQa_ECm/view
- ui-dashboard-1920x1080: https://drive.google.com/file/d/1tOk7Qy6cSHQQim4Cm-X2nlGxzdCjHAKg/view
- ui-modal-edit-1366x768: https://drive.google.com/file/d/1QqZcI2ExBOcbnv4Z1CpPazSsjfCH1TLh/view
- ui-modal-edit-1920x1080: https://drive.google.com/file/d/1BVMqqfHGPq0ZR20v_CRH-IQrqaRLdK7t/view
- ui-modal-raw-1366x768: https://drive.google.com/file/d/1tCavxJYgIdTWqoHeVNpPShqIXgtM4C-O/view
- ui-modal-raw-1920x1080: https://drive.google.com/file/d/1xirlv5Ln4mNLU5hbvu0dLv9w1dlvMUXT/view
- ui-admin-1366x768: https://drive.google.com/file/d/1J5FsIEFOW8KYU2v6GjQHdFUSLY8-rwc_/view
- ui-admin-1920x1080: https://drive.google.com/file/d/1Q6XQn4aIRnNTT_S5Y-Kvw5ujiikcs44s/view
- ui-cr01-wizard-1366x768: https://drive.google.com/file/d/1GBrrsKa1ssZCga4UXJPjSPk8VRYwqmeH/view
- ui-cr01-wizard-1920x1080: https://drive.google.com/file/d/1YWSXs3rT2R_UV5bUvldPCemWau8chc8V/view
- ui-cr01-step1-1366x768: https://drive.google.com/file/d/1xSdEkedc17Hqe1Qh-YvNPTHNL-kHMHgU/view
- ui-cr01-step1-1920x1080: https://drive.google.com/file/d/1OAzhElmMu0W8KhA2InXPy_tBsLSCpWSa/view

