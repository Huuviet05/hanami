# Sao lưu và phục hồi (OPS-06)

> **Trạng thái hiện tại:** **Chưa hoàn tất xác minh hạ tầng** (`[ ]` trong `BACKLOG.md`).
> Dự án Supabase `hanami` (`xhpdijlcdhuoyyinxwxj`) đang ở gói **Free**, chưa có sao lưu tự động hằng ngày (PITR/Daily Backups). Máy phát triển hiện tại cũng không có `pg_dump`/`psql` và Docker Desktop chưa chạy nên chưa thể diễn tập phục hồi đầy đủ trên môi trường PostgreSQL cách ly.

## 1. Mục tiêu đề xuất

- **RPO (mất dữ liệu tối đa):** 24 giờ.
- **RTO (thời gian phục hồi tối đa):** 4 giờ.
- **Lưu trữ:** không đưa bản dump chứa dữ liệu cá nhân lên GitHub hoặc artifact công khai.

## 2. Phân biệt phạm vi sao lưu

Một bản sao lưu PostgreSQL **không** bao gồm toàn bộ hệ thống Hanami. Cần quản lý riêng 3 lớp dữ liệu:

| Lớp dữ liệu | Nội dung | Cách sao lưu đề xuất |
| --- | --- | --- |
| **PostgreSQL (`public`, `hanami_private`)** | Hồ sơ, phiên bản học liệu (`lesson_revisions`, `question_revisions`), lượt làm bài & điểm đã chốt, Flashcard & lịch FSRS, `review_log`, sổ lỗi, báo lỗi học liệu, nhật ký kiểm toán, `deletion_requests` | `pg_dump --format=custom --schema=public --schema=hanami_private` mã hóa (age/GPG) đẩy lên kho lưu trữ riêng ngoài GitHub (S3/R2/Backblaze có lifecycle 30 ngày) |
| **Supabase Storage (`lesson-audio` + asset)** | Tệp MP3/WAV và hình ảnh câu hỏi dùng chung | Đồng bộ định kỳ sang bucket lưu trữ dự phòng kèm manifest SHA-256 |
| **Firebase Authentication** | Liên kết `firebase_uid` ↔ email xác thực | Xuất định kỳ danh sách định danh bằng Firebase Admin/CLI vào kho mã hóa tách biệt (không bao gồm mật khẩu vì Hanami dùng Email Link) |

## 3. Lịch sao lưu và lưu giữ

- **Hằng ngày (03:00 UTC+7):** xuất PostgreSQL + manifest SHA-256 + số dòng từng bảng bắt buộc (`scripts/backup-verify.mjs`) + ghi nhận qua RPC `record_backup_run`.
- **Lưu giữ:** bản sao lưu tự hủy sau **30 ngày** để khớp cam kết xóa tài khoản (`ACC-08`).
- **Cảnh báo:** RPC `backup_health()` trả `healthy: false` và hiển thị trên `/quan-tri/he-thong` nếu không có bản sao lưu thành công trong **26 giờ** gần nhất.

## 4. Kiểm tra bản sao lưu

```bash
node scripts/backup-verify.mjs /secure/backups/hanami-YYYYMMDD.manifest.json /secure/backups/hanami-YYYYMMDD.dump
```

Công cụ kiểm tra:
- Độ mới ≤ 26 giờ.
- SHA-256 khớp giữa manifest và file dump.
- Đủ số dòng cho 15 bảng bắt buộc (gồm `deletion_requests`, `review_log`, `attempts`, `cards`, `lesson_revisions`).
- Có `storage_manifest.object_count` và ghi chú phạm vi xuất Firebase Auth.

## 5. Quy trình phục hồi và áp dụng lại yêu cầu xóa

1. **Khởi tạo môi trường PostgreSQL cách ly** (tuyệt đối không khôi phục đè lên Supabase `hanami` đang chạy).
2. Giải mã file dump từ kho riêng và chạy `pg_restore --no-owner --clean --if-exists`.
3. Đồng bộ lại tệp trong `lesson-audio` từ bucket dự phòng và đối chiếu `object_count` / checksum.
4. **Áp dụng lại danh sách yêu cầu xóa (tombstones):**
   - Xuất bảng `deletion_requests` hiện hành (hoặc từ kho tombstone tách biệt ngoài snapshot cũ) — gồm `firebase_uid_hash`.
   - Chạy `reconcile_after_restore(issuer, firebase_uid_hashes)` trên database vừa khôi phục để đảm bảo không tài khoản nào đã yêu cầu xóa bị hồi sinh sau khi restore bản cũ.
   - Chạy `node scripts/rehearse-restore.mjs` để đối soát số lượt ôn, điểm quiz đã chốt và xác nhận 0 tài khoản đã xóa còn sót lại.
5. **Kiểm tra toàn vẹn:**
   - Số lượt ôn (`review_log`), tổng thẻ (`cards`), điểm đã chốt (`attempts.score`), số bài học dùng chung (`lesson_revisions`) khớp manifest.
   - Tài khoản bị xóa vẫn bị chặn bởi `ACCOUNT_DELETED` trong `issue_session`.
6. **Chuyển lưu lượng:** chỉ chuyển kết nối ứng dụng sau khi tất cả kiểm tra trên đạt.

## 6. Xử lý khi sao lưu thất bại

1. Mở `/quan-tri/he-thong` → mục **Tình trạng sao lưu (OPS-06)**.
2. Kiểm tra `error_summary` của bản ghi `backup_runs` mới nhất (không chứa dữ liệu cá nhân).
3. Chạy lại job sao lưu thủ công và xác minh `backup-verify.mjs` trả `ok: true`.
4. Nếu lỗi kéo dài > 24 giờ, tạm ngưng migration phá hủy hoặc xuất bản hàng loạt cho tới khi có bản sao lưu sạch.

## 7. Việc cần hoàn thành để đóng OPS-06

- Bật Supabase Daily Backups/PITR (gói Pro) **hoặc** thiết lập cron bảo mật ngoài GitHub (ví dụ VPS/Cloud Scheduler chạy `pg_dump` mã hóa → R2/S3 private, gửi `record_backup_run`).
- Cài đặt công cụ `pg_dump` / `psql` hoặc bật Docker Desktop trên môi trường diễn tập.
- Thực hiện 1 lần diễn tập `pg_restore` thật vào database cách ly, chạy `reconcile_after_restore`, đối soát Storage và ghi lại bằng chứng (timestamp, checksum, row counts, RTO đo thực tế) vào `docs/PROGRESS.md`.
