# Giám sát lỗi học tập (OPS-08)

## 1. Kiến trúc nội bộ (không dùng dịch vụ trả phí bên thứ ba)

- **Bảng lưu trữ riêng:** `hanami_private.ops_counters` (tổng số thao tác & lỗi theo giờ/nhóm/hành động) và `hanami_private.ops_incidents` (từng sự cố với mã `INC-XXXXXXXX`).
- **Hàm ghi nhận:** `recordOpsEvent()` (`src/features/monitoring/logger.ts`) gọi RPC `log_ops_event` qua `DB_SESSION_KEY` (không để trình duyệt tự ghi trực tiếp với quyền tự do).
- **Nhóm thao tác theo dõi:**
  - `auth` (gửi liên kết email, xác minh liên kết, chặn tài khoản đã xóa)
  - `session` (cấp phiên, thu hồi phiên cũ)
  - `audio` (tải bản thu `/am-thanh/[asset]`, báo lỗi phát từ client)
  - `content` (tải học liệu, tải hình minh họa `/hinh-anh/[asset]`)
  - `review` (lấy snapshot & commit chấm Flashcard)
  - `progress` (nhịp thời gian học `/api/hoat-dong`)
  - `quiz` (chấm bài `/api/v1/attempts/[id]/submit`)
  - `sync` (lưu lựa chọn `/api/v1/attempts/[id]/answers`)
  - `deletion` (saga xóa tài khoản)
  - `backup` (trạng thái sao lưu)

## 2. Chống lộ dữ liệu cá nhân (2 lớp)

1. **Tầng ứng dụng (`src/features/monitoring/sanitize.ts`):**
   - `sanitizeMeta()` loại bỏ mọi khóa nhạy cảm (`email`, `password`, `token`, `cookie`, `secret`, `answer`, `note`, `audio`, `stack`, `url`, `firebase_uid`, …).
   - `scrubText()` che email, JWT (`eyJ...`), chuỗi hex ≥ 32 ký tự và Bearer token.
2. **Tầng PostgreSQL (`hanami_private.log_ops_event`):**
   - Lặp lại danh sách khóa bị chặn và regex `@|eyJ|[a-f0-9]{32,}` trước khi ghi vào `ops_incidents.safe_meta`.
   - Không bao giờ lưu nội dung request/response hoặc stack trace thô.

## 3. Ngưỡng cảnh báo

RPC `ops_health_summary(hours)` tự động phát sinh cảnh báo khi một nhóm có:
- `errors >= 1` VÀ (`tỷ lệ lỗi >= 5%` HOẶC `errors >= 5`) → mức `warn`.
- `tỷ lệ lỗi >= 20%` → mức `critical`.

## 4. Giao diện vận hành

- Đường dẫn: `/quan-tri/he-thong` (chỉ `editor` và `admin`).
- API: `GET /api/v1/admin/health?hours=24|72|168` (`401` khách, `403` học viên).
- Hỗ trợ lọc theo cửa sổ thời gian, xem tỷ lệ lỗi thực tế, cảnh báo vượt ngưỡng, tra cứu sự cố theo mã `INC-...` và kiểm tra trạng thái sao lưu.
- Cửa sổ lỗi 24 giờ, 3 ngày hoặc 7 ngày không thay đổi ngưỡng sao lưu. Hệ thống báo quá hạn khi mốc của bản đủ PostgreSQL và Storage gần nhất đã qua 24 giờ. Khi làm mới thất bại, màn hình cảnh báo dữ liệu cũ và bỏ chỉ báo an toàn. Bộ phân tích `analyzeBackupHealth()` (`src/features/monitoring/backup-analysis.ts`) hiển thị thêm cảnh báo chạy treo quá 90 phút, dừng giữa chừng, thiếu checksum/dung lượng, lần thất bại mới hơn bản thành công cuối và bản chưa xác minh phục hồi, kèm danh sách `recent_runs` và lệnh CLI kiểm tra thủ công an toàn. Xem [quy trình xác minh](./BACKUP_RESTORE.md#giám-sát).
- Phản hồi cho người dùng khi gặp lỗi nghiêm trọng luôn có thông điệp tiếng Việt dễ hiểu kèm `(Mã hỗ trợ: INC-...)`.
