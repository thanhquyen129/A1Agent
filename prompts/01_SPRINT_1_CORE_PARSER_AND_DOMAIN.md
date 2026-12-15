# SPRINT 1 PROMPT — Khởi Tạo Monorepo `A1Agent`, Domain Schema & Hybrid Parser

> Đọc kỹ toàn bộ `.cursor/rules/*.mdc` và `docs/SAMPLES.md` trước khi viết bất kỳ dòng code nào.
> Branch bắt buộc: `feat/sprint-1-core-parser`

## Nhiệm vụ bắt buộc

1. **Task 1.1 (Monorepo Setup):** Khởi tạo `pnpm workspaces` TypeScript 5.x (`strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`) gồm `packages/shared`, `apps/bot-worker`, `apps/web-portal` (skeleton), ESLint flat config (cấm `any`), Prettier, Vitest + v8 coverage, root scripts (`typecheck`, `lint`, `test`, `test:coverage`, `build`).
2. **Task 1.2 (`packages/shared`):** Xây dựng Zod schemas (`ShipmentRecordSchema`, `ParseResultSchema`, `MonitoredGroupSchema`, `SystemStatusSchema`, `CargoTypeEnum`, `ShipmentStatusEnum`) và pure normalizers (`normalizeAwb`, `parseVndAmount`, `parseDateVN`, `parsePiecesAndWeight`).
3. **Task 1.3 (Noise Filter & Regex Parser):** Chặn tin rác (0 token AI) và bóc tách 100% chính xác mẫu báo hàng Air Cargo LSS Logistics (kể cả gộp nhiều vận đơn và `(200k an ninh)`) với 0 token AI.
4. **Task 1.4 (Word/Excel/PDF/Image Preprocessor):**
   - Excel (`.xlsx`/`.xls`/`.csv`): `exceljs` đọc 100% dòng, chỉ gửi header + tối đa 4 dòng mẫu sang Gemini để map cột -> code ánh xạ toàn bộ dòng.
   - Word (`.docx`): `mammoth` trích xuất text -> chạy Regex trước, không khớp mới gọi Gemini Fast.
   - Ảnh & PDF: `sharp` tối ưu ảnh <= 1600px / < 1.5MB -> gửi multimodal sang Gemini Vision kèm ngữ cảnh tin nhắn liền kề.
5. **Task 1.5 (Gemini Rate-Limited Queue):** SDK `@google/genai`, model ID đọc từ `.env` (`GEMINI_MODEL_FAST`, `GEMINI_MODEL_VISION`, `GEMINI_MODEL_FALLBACK`), ép Structured JSON Output + Zod validation, bọc trong `p-queue` (concurrency 1, 4 RPM configurable) + exponential backoff jitter khi 429/503 + fallback `NEEDS_CHECK` không làm crash tiến trình.
6. **Task 1.6 (Vitest Suite):** Viết tối thiểu 25 test cases bám sát `docs/SAMPLES.md`.

## Definition of Done (Hard Gate)

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` PASS 100% (0 errors, 0 warnings, 0 skipped tests).
- Coverage `packages/shared` & `parsers/` >= 90%.
- Điền `docs/REPORT_TEMPLATE.md` -> nộp `SPRINT_1_REPORT_v1` lên Google Drive `A1/A1Agent/Report/` và DỪNG CHỜ DUYỆT.
