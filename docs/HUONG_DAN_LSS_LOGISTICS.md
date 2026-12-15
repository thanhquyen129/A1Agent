# Hướng dẫn nhanh A1Agent — dành cho nhân viên LSS Logistics

> Một trang A4 · Không cần kiến thức kỹ thuật · Liên hệ điều phối A1 nếu bot báo lỗi.

## 1) File Excel tự động trên Zalo

- Mỗi ngày bot gửi bảng kê Excel tổng hợp lên **nhóm Zalo Điều Hành** lúc **18:00** (và lần nhắc 22:00 nếu có cấu hình).
- Tên file dạng: `LSS_<TenNhom>_<Ngay>.xlsx` (ví dụ `LSS_Netpost_15-12-2026.xlsx`).
- Chỉ mở bằng Excel / Google Sheets. Không sửa trực tiếp file trên Zalo — nếu sai số liệu, chỉnh trên Web Portal rồi xuất lại.

## 2) Năm lệnh chat nhanh (gõ trong nhóm được phép)

| Lệnh                     | Việc bot làm                                          |
| ------------------------ | ----------------------------------------------------- |
| `#tongket`               | Báo cáo tổng số kiện và trọng lượng trong ngày        |
| `#kiemtra [Mã_Đơn]`      | Tra cứu trạng thái kiện + đường dẫn chứng từ (nếu có) |
| `#xuatbanle [Tên_Khách]` | Xuất bảng kê Excel cho một khách (ví dụ Netpost)      |
| `#danhsachnhom`          | Liệt kê các nhóm Zalo bot đang theo dõi               |
| `#trangthai`             | Kiểm tra bot còn kết nối / đang chờ quét QR hay không |

> Chỉ tài khoản đã được cấp quyền lệnh mới dùng được. Nếu bot không trả lời: báo quản trị A1.

## 3) Web Portal — 3 bước đối soát

1. **Đăng nhập** bằng Google Mail của LSS (chỉ email đã được cấp quyền).
2. **Lọc dòng vàng** (`NEEDS_CHECK` / `UPDATED`) — đây là dòng cần đối chiếu (đọc từ ảnh, tin sửa, hoặc thiếu trường).
3. **Sửa trực tiếp** trên bảng → bấm lưu → **Xuất Excel** khi cần gửi kế toán.

### Mẹo nhận biết màu

- **Vàng nhạt:** cần kiểm tra hoặc tin đã sửa — bấm «Xem tin gốc» / «Mở chứng từ».
- **Hồng / gạch ngang:** đơn đã hủy — không cộng vào tổng kiện/kg/phí an ninh.

### Khi nào báo kỹ thuật A1?

- Không đăng nhập được / báo thiếu cấu hình.
- Bot Zalo yêu cầu quét QR hoặc mất kết nối lâu.
- Tổng kiện / kg / phí an ninh trên Excel lệch so với sổ tay sau khi đã sửa hết dòng vàng.
