# Danh sách kiểm tra trước khi mở thử (Release Checklist)

Tài liệu đối chiếu trước khi mời nhóm người dùng thử đầu tiên vào Hanami.

## 1. Bảo mật & Phân quyền
- [x] Toàn bộ route riêng tư (`/`, `/bai-hoc`, `/on-the`, `/bo-the`, `/luyen-tap`, `/jlpt`, `/so-loi`, `/thong-ke`, `/cai-dat`, `/quan-tri/*`) yêu cầu phiên Hanami hợp lệ.
- [x] Route quản trị (`/quan-tri/hoc-lieu`, `/quan-tri/bao-loi`, `/quan-tri/he-thong`) trả 403/redirect với học viên thường.
- [x] RLS bật trên mọi bảng `public` và `hanami_private`; RPC công khai đều `SECURITY INVOKER` chỉ cấp quyền `anon` và tự xác thực bằng `hanami_private.account_id()`.
- [x] `log_ops_event` và `submit_content_report` không lưu email, mật khẩu, token, ghi chú riêng, đáp án cá nhân hoặc bản ghi âm.
- [x] `next.config` và header API đặt `Cache-Control: private, no-store` cho dữ liệu cá nhân (bao gồm `/api/v1/notes` và `/api/v1/reviews`).
- [x] Không commit `.env.local`, khóa bí mật hoặc dump dữ liệu lên GitHub.

## 2. Dữ liệu & Nghiệp vụ P0
- [x] Đã ghi nhận 16 migration trên Supabase `hanami` (`xhpdijlcdhuoyyinxwxj`, PostgreSQL 17.12).
- [x] 7 bộ SQL (`p0a`, `p0c`, `p0d`, `p0e`, `cms`, `content_import`, `backup_operator`) và kiểm thử hoàn tác đồng thời đều đạt trong PostgreSQL cách ly.
- [x] Dashboard `/`: đề xuất ưu tiên thẻ đến hạn → lỗi cần ôn → bài học dở → bài học mới → thẻ mới → luyện chữ; không có dữ liệu giả khi kho trống.
- [x] `PLN-05`: hiển thị chính xác `X / Y phút` kể cả khi vượt mục tiêu (`18/15`), thanh tiến độ giới hạn `100%`.
- [x] `ERR-05`: tỷ lệ đúng tính có trọng số (`1/2 + 8/8 = 9/10 = 90%`), không hiện `0%` khi không có dữ liệu.
- [x] `CMS-06` / `CMS-07`: báo lỗi đúng phiên bản, ẩn khẩn cấp/gỡ hoàn toàn không làm sai lệch điểm cũ.
- [x] `OPS-02` / `OPS-03`: 8 trạng thái lưu thống nhất, `beforeunload`, giữ `request_id` khi mất mạng sau khi nộp bài.
- [x] `ACC-08`: xác thực lại qua Firebase Email Link + xác nhận cụm `XÓA TÀI KHOẢN` + tombstone `ACCOUNT_DELETED`.
- [x] **OPS-06 · Diễn tập cục bộ & công cụ vận hành**. Đã chạy `pnpm backup:preflight -- --mode=drill`, `pnpm backup:sql` và `pnpm backup:drill` với PostgreSQL 17.12 cách ly, tệp Storage mô phỏng, dữ liệu mã hóa và yêu cầu xóa phát sinh sau snapshot. Đã bổ sung `backup:preflight`, `backup:retention` (dry-run mặc định 30 ngày), đối soát Firebase Auth export (`firebase-audit.mjs`), mẫu Windows Task Scheduler và cảnh báo chẩn đoán trên `/quan-tri/he-thong`.
- [x] **Đợt 1 · Kho học liệu & Nhập hàng loạt** (ngoài đếm P0): 6 bảng riêng + 17 RPC, 6 bộ template, Import Wizard 5 bước, lịch sử & hoàn tác `admin`, xuất dữ liệu chống CWE-1236, tải media hàng loạt & picker trong `LessonEditor`. Xem [CONTENT_IMPORT_GUIDE.md](./CONTENT_IMPORT_GUIDE.md).
- [x] **OPS-06 · Vận hành**. Đã kiểm tra lịch Windows, bản mã hóa 27 bảng cùng hai bucket và phục hồi cách ly có đối soát yêu cầu xóa. Sau khi nhập, so khớp đủ 10 bài và 52 WAV. Xem [hướng dẫn](./BACKUP_RESTORE.md).
- [ ] Trước khi mở rộng, cất bản sao khóa ở nơi an toàn tách khỏi máy, lưu bản mã hóa ngoài máy và đối soát Firebase Auth riêng.

## 3. Học liệu trước khi mở cho người dùng thật
- [x] Chuẩn bị 10 bản nháp N5 nguyên bản trong `seed/LES-N5-001..010.json` (52 câu thoại, 90 từ vựng, 19 ngữ pháp đủ 5 trường, 50 câu hỏi) và hoàn thiện trình biên tập CMS + công cụ `pnpm content:validate:all` (kiểm tra magic bytes/dung lượng, không trả `publish_ready=true` khi chưa xác minh media) + `pnpm release:check`.
- [x] Đã gắn 52 WAV giọng tổng hợp VOICEVOX Nemo cho 10 bài trong Git, kiểm tra Chrome và diễn tập phục hồi cục bộ.
- [x] Rà nội dung, nghe và xác nhận quyền, tải WAV vào `lesson-audio` riêng tư, đọc lại 52 tệp, nhập và duyệt quyền trên 10 bản nháp. Xem [CONTENT_STATUS.md](./CONTENT_STATUS.md).
- [x] Xuất bản 10 bài qua quyền quản trị. Đã kiểm tra bằng học viên kỹ thuật tạm với dữ liệu thật và dọn dữ liệu phát sinh. Xem [đợt 3](./PROGRESS.md#n5-wave-3).
- [x] Firebase đã cho phép tên miền Beta và dùng ngôn ngữ mặc định `vi`. Đã ghi nhận phiên đăng nhập thật qua Email Link. Spark giới hạn 5 thư đăng nhập/ngày cho cả dự án.
- [x] Bật Google, giữ Email Link và kiểm tra chuyển hướng HTTPS, ràng buộc cookie với trình duyệt, hủy và dùng lại mã trong bộ thử.
- [x] Xác nhận đăng nhập Google thật giữ đúng hồ sơ, vai trò và mục tiêu của tài khoản đã dùng Email Link.
- [x] N3 đợt 6 đã xuất bản đủ 10 bài. Kiểm tra `pnpm content:review:n3`, `pnpm content:drill:n3` và đối chiếu bản phục hồi 20 bài, 100 câu, 112 WAV. Xem [kết quả](./PROGRESS.md#n3-wave-6).
- [x] [N3 đợt 7](./PROGRESS.md#n3-wave-7) kiểm tra 5 chặng, 10 bài nghe và 50 câu bổ sung, kiểm tra lại quyền quản trị và bản sao sau phát hành.
- [ ] Đọc lại thư thực nhận trên điện thoại và thử mở trong cùng trình duyệt trên iOS Safari, Android Chrome.

## 4. Vận hành
- [x] Đã thiết lập 9 biến Production trên Vercel theo [hướng dẫn triển khai](./DEPLOYMENT.md), gồm `ENABLE_PREVIEW=0` và `ENABLE_GOOGLE_SIGN_IN=1`. Chạy `pnpm beta:check` sau khi phát hành.
- [ ] Kiểm tra `/quan-tri/he-thong` sau khi deploy để chắc chắn không có cảnh báo vượt ngưỡng.
- [ ] Theo dõi `deletion_requests` còn bước `failed` để chạy lại dọn Firebase/Supabase khi có lỗi tạm thời.
