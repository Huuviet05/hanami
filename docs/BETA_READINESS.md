# Đánh giá sẵn sàng phát hành Beta Hanami (BETA_READINESS.md)

**Cập nhật:** 26/12/2026 — kiểm tra bằng `pnpm release:check` (`PASS=8 · WARNING=1 · BLOCKED=2 · NOT VERIFIED=3`).

## 1. Hanami hiện có thể sử dụng được đến đâu?

- **Hoàn chỉnh về mặt phần mềm (44/45 yêu cầu P0 + bộ công cụ CMS & Beta):**
  - Đăng nhập Email Link qua Firebase Auth, chọn mục tiêu, tùy chọn chữ Nhật (`furigana`, `rōmaji`, cỡ chữ), phân quyền `learner`/`teacher`/`editor`/`admin`.
  - Trang **Hôm nay** dữ liệu thật (đề xuất việc tiếp theo thông minh, tiến độ phút học thực tế vượt mục tiêu, biểu đồ 7 ngày), **Thống kê** kỹ năng có trọng số.
  - Học bài theo bước, tra từ điển Nhật–Việt, ngữ pháp, bảng chữ Hiragana/Katakana (dùng được ngay khi kho trống), nghe câu, đo thời gian học chủ động.
  - **Bộ thẻ & Flashcard FSRS 6.0.1**, phát hiện trùng giữ lịch, đồng bộ xung đột 409 xuyên thiết bị.
  - **Quiz engine thống nhất**: luyện nhanh, luyện kana, bài tập trợ từ, JLPT N5 rút gọn, kiểm tra cuối bài, **Sổ lỗi** khắc phục qua 2 ngày không gợi ý.
  - **Báo lỗi học liệu, đính chính/thu hồi phiên bản, giám sát lọc PII 2 lớp, xóa tài khoản xác thực lại.**
  - **Mới bổ sung ngoài backlog P0:** trình biên tập bài học trực quan (chống xung đột `edit_version`), trình quản lý tài nguyên kéo thả có nghe/xem trước, chế độ xem trước bản nháp không ghi dữ liệu thật, bộ **10 bản nháp N5 nguyên bản** (`seed/LES-N5-001..010.json`), công cụ kiểm tra định dạng nhị phân `content:validate:all`, và công cụ `release:check`.

## 2. Có thể mở thử (Beta) cho người dùng thật ngay hôm nay chưa?

**Chưa nên mở công khai ngay**, vì còn **2 mục `BLOCKED`** cần chủ dự án hoàn tất:
1. **Kho học liệu thật đang trống (0/10 bài đã xuất bản):** cần xác nhận quyền sử dụng và tải 52 bản thu thật (ít nhất bắt đầu với 1–3 bài đầu tiên như `LES-N5-001`, `LES-N5-002`, `LES-N5-003` cho đợt thử nghiệm nhỏ).
2. **Chưa bật sao lưu tự động hằng ngày (`OPS-06`):** gói Supabase Free không tự sao lưu hằng ngày; khi có người dùng thật học dài ngày cần kích hoạt lịch sao lưu Windows hoặc Linux (hoặc nâng Supabase Pro) và xác minh 1 lần phục hồi từ bản thật.

*Ghi chú thực tế:* Để **bạn tự dùng thử hoặc test nội bộ** thì có thể chạy và sử dụng ngay hôm nay — chỉ cần cấp quyền `admin` cho chính tài khoản của bạn để nhập/duyệt bài học.

## 3. Những phần đang bị chặn (BLOCKED) & chưa xác minh (NOT VERIFIED)

| Nhóm | Mục | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| Content | Bài học xuất bản & 52 bản thu | **BLOCKED** | 10/10 bản nháp hợp lệ schema (`0 lỗi, 0 cảnh báo`), còn thiếu tệp âm thanh thật và xác nhận bản quyền |
| Operations | Sao lưu tự động & diễn tập bản thật (`OPS-06`) | **BLOCKED** | Đã xong công cụ (`preflight`, `retention`, `firebase-audit`, Windows scripts) và diễn tập Docker mẫu; chưa cấu hình máy chạy lịch thật |
| Application | Cờ production (`ENABLE_PREVIEW=0`, `APP_ORIGIN` HTTPS) | **WARNING** | Đang cấu hình cho máy dev cục bộ |
| Application | Firebase Production Email Link (`Authorized domains`, template tiếng Việt) | **NOT VERIFIED** | Cần kiểm tra tay trong Firebase Console |
| Database | Trạng thái live Supabase & Advisors | **NOT VERIFIED** (trong CLI ngoại tuyến) | Đã xác minh riêng qua MCP: **14/14 migration**, **0 ERROR / 0 WARN** |
| Quality | Chạy lại bộ test trước khi release | **NOT VERIFIED** (trong CLI ngoại tuyến) | Đã chạy thực tế ở phiên kiểm thử — xem [PROGRESS.md](./PROGRESS.md) |

## 4. Những việc chủ dự án cần thao tác thủ công

1. **Tự cấp quyền `admin` cho tài khoản của bạn** sau khi đăng nhập 1 lần (câu lệnh SQL có sẵn tại [ACCOUNT_SETUP.md](./ACCOUNT_SETUP.md#cấp-quyền-khi-đã-được-cho-phép)).
2. **Đưa 1–3 bài N5 đầu tiên lên web:** chuẩn bị tệp MP3/WAV có quyền sử dụng hợp lệ cho từng câu thoại → tải lên `/quan-tri/hoc-lieu` → gắn vào bài qua trình biên tập → kiểm duyệt bản quyền → duyệt xuất bản.
3. **Cấu hình tên miền HTTPS & Firebase Auth:** thêm tên miền vào `Authorized domains`, sửa mẫu email tiếng Việt, đặt `ENABLE_PREVIEW=0` trên nền tảng deploy.
4. **Thiết lập sao lưu (trước khi mời nhóm Beta học thật):** chọn 1 trong các phương án tại [DEPLOYMENT.md](./DEPLOYMENT.md#4-so-sánh-phương-án-sao-lưu-tự-động-ops-06).

## 5. Hướng dẫn nhanh từng bước cho người mới

- **Bước 1 (5 phút):** Chạy `pnpm dev`, mở `http://localhost:3000/dang-nhap`, đăng nhập bằng email của bạn.
- **Bước 2 (2 phút):** Vào Supabase Dashboard → **SQL Editor**, chạy câu lệnh cấp quyền `admin` (thay đúng UID từ Firebase Console).
- **Bước 3 (10 phút):** Mở `http://localhost:3000/quan-tri/hoc-lieu`, bấm **Tạo bài nháp mới** hoặc **Nhập tệp JSON** → chọn `seed/LES-N5-002.json` (hoặc bài bạn muốn) → vào **Xem trước** để trải nghiệm ngay giao diện học.
- **Bước 4:** Khi đã có âm thanh thật, tải lên mục **Quản lý tài nguyên**, gắn vào câu thoại, xác nhận bản quyền và bấm **Duyệt và xuất bản**.
- **Bước 5:** Trước khi gửi link cho bạn bè, chạy `pnpm release:check` để chắc chắn không còn mục `BLOCKED`.

## 6. Chi phí dự kiến

| Giai đoạn | Chi phí | Hạ tầng |
| --- | --- | --- |
| **Phát triển & tự dùng thử (hiện tại)** | **0đ/tháng** | Supabase Free + Firebase Spark (Email Link) + chạy cục bộ hoặc Vercel Hobby |
| **Beta kín (5–20 người học)** | **0đ – ~\$5/tháng** | Vercel Hobby + Supabase Free + Firebase Spark (lưu ý quota email miễn phí) + backup tự động miễn phí qua Windows Task Scheduler (hoặc VPS nhỏ ~\$5/tháng chạy `systemd`) |
| **Mở rộng chính thức (không muốn tự quản backup)** | **~\$25–\$45/tháng** | Supabase Pro (sao lưu quản lý sẵn) + Vercel Pro / VPS + Firebase Blaze theo mức email thực dùng |

## 7. Điều kiện để bắt đầu giai đoạn P1

Chỉ nên bắt đầu các tính năng P1 (`PLN-07`, `ACC-07`, `QUI-04`, `GRM-06`, ...) sau khi đạt đủ 3 điều kiện:
1. Có ít nhất **1–5 bài học N5 thật đã xuất bản** kèm âm thanh được duyệt bản quyền.
2. Hoàn tất và đóng **`OPS-06`** (45/45 P0) bằng lịch sao lưu thật + 1 lần xác minh phục hồi từ bản vận hành.
3. Đã mời nhóm nhỏ **5–10 người học thử** trên điện thoại vật lý (iOS Safari + Android Chrome) và xử lý các phản hồi ưu tiên cao.
