# A1Agent — Air Cargo Real-World Test Fixtures (`docs/SAMPLES.md`)

Tài liệu chứa 25 ca dữ liệu kiểm thử bắt buộc cho bộ Unit/Integration Tests của dự án **A1Agent** (LSS Logistics).

---

## Nhóm 1: Tin Nhắn Chuẩn Mẫu (Regex Parser — Bắt buộc 0 Token AI)

### Sample 01 — Mẫu chuẩn có phí an ninh 200k (Canonical Case)

```text
Báo hàng ngày 11/12/2026
Bill : Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-2012 5081
Loại hàng: HTT
Số kiện bay: 09 kiện= 106kg
(200k an ninh)
```

- **Expected:** `flightDate: "2026-12-11"`, `billName: "Netpost"`, `route: "HAN-DAD"`, `flightNumber: "9G905"`, `flightTime: "05:45"`, `awbNumber: "809-20125081"`, `cargoType: "HTT"`, `pieces: 9`, `weightKg: 106`, `securityFeeVnd: 200000`, `parserSource: "regex"`, `status: "OK"`.

### Sample 02 — Mẫu chuẩn không có phí an ninh

```text
Báo hàng ngày 11/12/2026
Bill: Viettel Post
Chặng: HAN-SGN
Chuyến bay: VN215
Giờ bay: 14:30
Số vận đơn: 738-4455 1122
Loại hàng: HTT
Số kiện bay: 15 kiện = 230.5kg
```

- **Expected:** `awbNumber: "738-44551122"`, `pieces: 15`, `weightKg: 230.5`, `securityFeeVnd: 0`, `parserSource: "regex"`.

### Sample 03 — Hàng VUL (Pin/Ắc quy) với phí an ninh viết kiểu khác

```text
Báo hàng ngày 12/12/2026
Bill : J&T Express
Chặng: han - sgn
Chuyến bay: VJ141
Giờ bay: 08:15
Số vận đơn: 978-8821 0094
Loại hàng: VUL
Số kiện bay: 04 kiện= 48,5 kg
(350K xử lý pin an ninh)
```

- **Expected:** `route: "HAN-SGN"`, `awbNumber: "978-88210094"`, `cargoType: "VUL"`, `pieces: 4`, `weightKg: 48.5`, `securityFeeVnd: 350000`.

### Sample 04 — Bẫy Ngày Bay Qua Đêm (Overnight Date Trap)

- **Zalo messageTimestamp:** `2026-12-11T23:35:00+07:00`

```text
Báo hàng ngày 12/12/2026
Bill : Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-2012 9901
Loại hàng: HTT
Số kiện bay: 12 kiện= 150kg
```

- **Expected:** `flightDate: "2026-12-12"` (KHÔNG được lấy ngày gửi tin `2026-12-11`).

### Sample 05 — Tin nhắn gộp 3 vận đơn cùng lúc

```text
Báo hàng ngày 11/12/2026
Bill: Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Giờ bay: 05:45
Số vận đơn: 809-2012 5082
Loại hàng: HTT
Số kiện bay: 05 kiện= 60kg

Báo hàng ngày 11/12/2026
Bill: Netpost
Chặng: HAN-SGN
Chuyến bay: VN211
Giờ bay: 09:00
Số vận đơn: 738-1122 3344
Loại hàng: VUL
Số kiện bay: 03 kiện= 28kg
(200k an ninh)

Báo hàng ngày 11/12/2026
Bill: GHN
Chặng: HAN-PQC
Chuyến bay: VJ451
Giờ bay: 11:20
Số vận đơn: 978-5566 7788
Loại hàng: PER
Số kiện bay: 20 kiện= 310kg
(0.5tr an ninh)
```

- **Expected:** `shipments.length === 3`, lần lượt `securityFeeVnd`: `0`, `200000`, `500000`.

---

## Nhóm 2: Biến Thể Đơn Vị Tiền, Cân Nặng & Ngày (Normalizer Unit Tests)

- **Sample 06 (AWB):** `"809-2012 5081"`, `"809 - 2012  5081"`, `"80920125081"` -> đều ra `"809-20125081"`.
- **Sample 07 (Tiền VNĐ):** `"200k"` -> `200000`; `"200.000đ"` -> `200000`; `"200,000 VND"` -> `200000`; `"0.2tr"` -> `200000`; `"1tr2"` -> `1200000`; `"1.5tr"` -> `1500000`.
- **Sample 08 (Kiện & Cân):** `"09 kiện= 106kg"`, `"9k = 106,5 ký"`, `"09 kien / 106.5 kgs"` -> `{ pieces: 9, weightKg: 106 / 106.5 }`.
- **Sample 09 (Ngày không ghi năm):** `"Báo hàng ngày 15/12"` gửi năm 2026 -> `"2026-12-15"`.
- **Sample 10 (Thiếu ngày trong nội dung):** Không có dòng ngày -> fallback về ngày của `messageTimestamp` múi giờ `+07:00`.

---

## Nhóm 3: Tin Nhắn Lệch Mẫu (Chuyển sang Gemini Fast Parser)

### Sample 11 — Gõ tự do không theo form

```text
Em báo bổ sung lô Netpost bay 9G905 sáng nay 11/12 chặng HN-ĐN giờ 05h45 nhé chị, bill 809-2012 6677 hàng pin VUL 6 kiện nặng 74 ký phụ phí an ninh 250k ạ
```

- **Expected:** Regex bỏ qua -> gọi Gemini Fast -> `awbNumber: "809-20126677"`, `route: "HAN-DAD"`, `cargoType: "VUL"`, `pieces: 6`, `weightKg: 74`, `securityFeeVnd: 250000`.

### Sample 12 — Thiếu thông tin cân nặng (Cờ kiểm tra)

```text
Báo hàng ngày 11/12/2026
Bill: Netpost
Chặng: HAN-DAD
Chuyến bay: 9G905
Số vận đơn: 809-2012 7700
Loại hàng: HTT
Số kiện bay: 05 kiện (chưa cân xong)
```

- **Expected:** `weightKg: 0`, `status: "NEEDS_CHECK"`, `checkReasons` chứa lý do thiếu trọng lượng.

---

## Nhóm 4: Sửa Đơn, Trùng AWB & Hủy Chuyến (Idempotency & Revision History)

### Sample 13 — Reply chỉnh sửa kiện & cân

- Tin gốc (`msg_100`): Sample 01 (`809-20125081`, 9 kiện, 106kg).
- Tin reply (`msg_101`, `quoteMessageId: "msg_100"`): `"Sửa lại giúp em bill 5081 thành 10 kiện = 118kg nhé, vẫn 200k an ninh"`
- **Expected:** `intent: "UPDATE_SHIPMENT"`, cập nhật bản ghi cũ -> `pieces: 10`, `weightKg: 118`, `status: "UPDATED"`, `revisionHistory.length === 1`.

### Sample 14 — Gửi lại toàn bộ tin báo hàng với cùng số AWB

- Cùng `groupId`, `flightDate: "2026-12-11"`, `awbNumber: "809-20125081"`, thay đổi phí an ninh thành `300k`.
- **Expected:** Không tạo dòng thứ 2; cập nhật bản ghi cũ, `securityFeeVnd: 300000`, `status: "UPDATED"`.

### Sample 15 — Hủy chuyến / Hủy vận đơn

- Tin nhắn: `"Hủy lô 809-2012 5081 chuyến 9G905 hôm nay nhé, khách hoãn bay"`
- **Expected:** `intent: "CANCEL_SHIPMENT"`, `status: "CANCELLED"`, giữ nguyên trong DB nhưng bị loại khỏi công thức `SUMIF` trong Excel.

### Sample 16 — Sửa đơn mơ hồ (không khớp AWB nào)

- Tin nhắn: `"Đổi lại 12 kiện nhé em"` (không reply, không có số AWB).
- **Expected:** Không tự đoán bừa; tạo cảnh báo `NEEDS_CHECK` kèm `rawText`.

---

## Nhóm 5: Tin Rác (Noise Filter — Bắt buộc 0 Token AI, Không Lưu DB)

- **Sample 17:** `"Ok anh"`
- **Sample 18:** `"Đã nhận thông tin, cảm ơn em nhé"`
- **Sample 19:** `"👍"` / Sticker
- **Sample 20:** `"Chị ơi lát em gửi bill nhé"`

---

## Nhóm 6: Đính Kèm & Lỗi Hệ Thống (Attachments, Context & Resilience)

- **Sample 21 (Excel 50 dòng):** File `.xlsx` báo hàng 50 vận đơn -> `exceljs` đọc đủ 50 dòng, Gemini chỉ nhận <= 5 dòng mẫu để map cột -> kết quả đủ 50 bản ghi không sót dòng nào.
- **Sample 22 (Word `.docx`):** File Word chứa bảng báo hàng 3 vận đơn -> `mammoth` trích xuất text -> bóc đủ 3 vận đơn.
- **Sample 23 (Ảnh chụp vận đơn + Tin chú thích tách rời):** Tin 1 gửi ảnh vận đơn AWB; Tin 2 (cùng người gửi, sau 25 giây) nhắn `"lô trên có 200k an ninh hàng pin nhé"` -> pipeline ghép ngữ cảnh, bóc đúng phí an ninh và gắn link Google Drive.
- **Sample 24 (PDF vận đơn nhiều trang):** Gửi file PDF -> nén/validate kích thước <= 20MB -> upload Drive Vault -> gửi Gemini Vision bóc tách -> `attachmentUrl` hợp lệ.
- **Sample 25 (Gemini HTTP 429 Quota Exhausted):** Giả lập API trả 429 liên tục vượt `GEMINI_MAX_RETRIES` -> không crash worker, lưu bản ghi fallback `status: "NEEDS_CHECK"`, `checkReasons: ["AI_QUOTA_EXCEEDED_MANUAL_REVIEW"]`, phát cảnh báo Telegram.
