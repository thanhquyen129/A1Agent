# BÁO CÁO NGHIỆM THU SPRINT — DỰ ÁN A1Agent

> **Quy tắc sắt từ Kiến trúc sư trưởng:** KHÔNG CÓ BẰNG CHỨNG = CHƯA LÀM. Dán log thực tế (stdout/exit code). Nộp báo cáo này lên Google Drive `A1/A1Agent/Report/SPRINT_<N>_REPORT_v<V>.md` (hoặc Google Doc) và DỪNG CHỜ KÝ DUYỆT trước khi sang Sprint tiếp theo.

## PHẦN A — THÔNG TIN ĐỊNH DANH

- **Dự án:** A1Agent (A1 Logistics Platform × LSS Logistics)
- **Sprint số:** `[1 / 2 / 3 / 4]`
- **Phiên bản báo cáo:** `v1`
- **Thời gian hoàn thành:** `YYYY-MM-DD HH:mm +07`
- **Git Branch:** `feat/sprint-X-...`
- **Commit SHA cuối cùng:** `<full-git-commit-sha>`
- **Pull Request / Tag:** `<link-or-tag>`

## PHẦN B — MA TRẬN PHẠM VI HOÀN THÀNH (TASK MATRIX)

| Mã Task  | Yêu cầu trong Prompt | Trạng thái (`DONE`/`PARTIAL`/`BLOCKED`) | File chính đã tạo/sửa | Sai lệch / Ghi chú |
| -------- | -------------------- | --------------------------------------- | --------------------- | ------------------ |
| Task X.1 | ...                  | DONE                                    | `...`                 | Không              |

## PHẦN C — BẰNG CHỨNG KIỂM CHỨNG TỰ ĐỘNG (RAW LOGS)

1. **`pnpm typecheck`:** `[PASS/FAIL]`

```text
<dán output thật tại đây>
```

2. **`pnpm lint`:** `[PASS/FAIL — 0 errors, 0 warnings]`

```text
<dán output thật tại đây>
```

3. **`pnpm test`:** `[PASS/FAIL — X/X passed, 0 skipped]`

```text
<dán output thật tại đây>
```

4. **`pnpm test:coverage`:**
   | Module            | Statements | Branches | Functions | Lines |
   | ----------------- | ---------- | -------- | --------- | ----- |
   | `packages/shared` | %          | %        | %         | %     |
   | `apps/bot-worker` | %          | %        | %         | %     |
5. **`pnpm build`:** `[PASS/FAIL]`
6. **Security / Secret Scan / Dead Code (`pnpm audit`, secret check):** `[PASS/FAIL + chi tiết]`

## PHẦN D — KIỂM CHỨNG NGHIỆP VỤ LSS LOGISTICS & QUOTA 0Đ

- Mẫu chuẩn Netpost `809-2012 5081` + `(200k an ninh)`: `[PASS/FAIL]`
- Bẫy ngày bay qua đêm / sửa đơn / hủy đơn / file Excel-Word-PDF-Ảnh: `[PASS/FAIL + ghi chú]`
- Ước tính tiêu thụ quota 0đ (Firestore reads/writes, Gemini RPM): `...`
- Minh chứng đầu ra (File Excel mẫu / Screenshot Web Portal / Log Firestore & Drive): `...`

## PHẦN E — RỦI RO, QUYẾT ĐỊNH KỸ THUẬT & VIỆC CẦN CON NGƯỜI THAO TÁC

- **Quyết định kỹ thuật bổ sung (nếu có):** ...
- **Rủi ro / Hạn chế tồn đọng (`P0`/`P1`/`P2`):** ...
- **Checklist việc Chủ dự án cần thao tác (Manual Steps):** ...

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
