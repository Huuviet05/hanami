# Đánh giá sẵn sàng phát hành Beta Hanami (BETA_READINESS.md)

**Ngày 26/12/2026.** Chạy `pnpm release:check -- --live-backup` trên máy vận hành được `PASS=9 · WARNING=1 · BLOCKED=1 · NOT VERIFIED=3`.

## 1. Hanami hiện có thể sử dụng được đến đâu?

- **Hoàn chỉnh về mặt phần mềm (45/45 yêu cầu P0 + bộ công cụ CMS & Beta):**
  - Đăng nhập Email Link qua Firebase Auth, chọn mục tiêu, tùy chọn chữ Nhật (`furigana`, `rōmaji`, cỡ chữ), phân quyền `learner`/`teacher`/`editor`/`admin`.
  - Trang **Hôm nay** dữ liệu thật (đề xuất việc tiếp theo thông minh, tiến độ phút học thực tế vượt mục tiêu, biểu đồ 7 ngày), **Thống kê** kỹ năng có trọng số.
  - Học bài theo bước, tra từ điển Nhật–Việt, ngữ pháp, bảng chữ Hiragana/Katakana (dùng được ngay khi kho trống), nghe câu, đo thời gian học chủ động.
  - **Bộ thẻ & Flashcard FSRS 6.0.1**, phát hiện trùng giữ lịch, đồng bộ xung đột 409 xuyên thiết bị.
  - **Quiz engine thống nhất**: luyện nhanh, luyện kana, bài tập trợ từ, JLPT N5 rút gọn, kiểm tra cuối bài, **Sổ lỗi** khắc phục qua 2 ngày không gợi ý.
  - **Báo lỗi học liệu, đính chính/thu hồi phiên bản, giám sát lọc PII 2 lớp, xóa tài khoản xác thực lại.**
  - **Mới bổ sung ngoài backlog P0:** trình biên tập bài học trực quan (chống xung đột `edit_version`), trình quản lý tài nguyên kéo thả có nghe/xem trước, chế độ xem trước bản nháp không ghi dữ liệu thật, bộ **10 bản nháp N5 nguyên bản** (`seed/LES-N5-001..010.json`), công cụ kiểm tra định dạng nhị phân `content:validate:all`, và công cụ `release:check`.

## 2. Có thể mở thử (Beta) cho người dùng thật ngay hôm nay chưa?

**Còn một mục bị chặn trong kiểm tra phát hành.**
**Kho chính thức chưa có bài xuất bản.** Đã có 52 tệp WAV trong Git. Cần thẩm định giọng tổng hợp, duyệt quyền, tải các tệp lên Storage và xuất bản bài qua CMS.

*Ghi chú thực tế:* Để **bạn tự dùng thử hoặc test nội bộ** thì có thể chạy và sử dụng ngay hôm nay — chỉ cần cấp quyền `admin` cho chính tài khoản của bạn để nhập/duyệt bài học.

## 3. Những phần đang bị chặn (BLOCKED) & chưa xác minh (NOT VERIFIED)

| Nhóm | Mục | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| Content | Quyền sử dụng và xuất bản | **BLOCKED** | 10 bản nháp hợp lệ, 52 WAV đã xác minh cục bộ, 10 bài chờ duyệt quyền |
| Operations | Sao lưu tự động và phục hồi (`OPS-06`) | **PASS** | Đã đối chiếu lịch, checksum và bằng chứng phục hồi trên Supabase. Mặc định lệnh kiểm tra ngoại tuyến vẫn báo `NOT VERIFIED`. |
| Application | Cờ production (`ENABLE_PREVIEW=0`, `APP_ORIGIN` HTTPS) | **WARNING** | Đang cấu hình cho máy dev cục bộ |
| Application | Firebase Production Email Link (`Authorized domains`, template tiếng Việt) | **NOT VERIFIED** | Cần kiểm tra tay trong Firebase Console |
| Database | Trạng thái live Supabase & Advisors | **NOT VERIFIED** (trong CLI ngoại tuyến) | Đã xác minh riêng qua MCP: **16/16 migration**, **0 ERROR / 0 WARN** |
| Quality | Chạy lại bộ test trước khi release | **NOT VERIFIED** (trong CLI ngoại tuyến) | Đã chạy thực tế ở phiên kiểm thử — xem [PROGRESS.md](./PROGRESS.md) |

## 4. Những việc chủ dự án cần thao tác thủ công

1. **Tự cấp quyền `admin` cho tài khoản của bạn** sau khi đăng nhập 1 lần (câu lệnh SQL có sẵn tại [ACCOUNT_SETUP.md](./ACCOUNT_SETUP.md#cấp-quyền-khi-đã-được-cho-phép)).
2. **Đưa 1–3 bài N5 đầu tiên lên web** theo [hướng dẫn kiểm duyệt](./CONTENT_STATUS.md).
3. **Cấu hình tên miền HTTPS & Firebase Auth:** thêm tên miền vào `Authorized domains`, sửa mẫu email tiếng Việt, đặt `ENABLE_PREVIEW=0` trên nền tảng deploy.
4. **Kiểm tra sao lưu** bằng `pnpm backup:status` trên máy chạy lịch và phục hồi lại sau khi tải tệp thật.

## 5. Hướng dẫn nhanh từng bước cho người mới

- **Bước 1 (5 phút):** Chạy `pnpm dev`, mở `http://localhost:3000/dang-nhap`, đăng nhập bằng email của bạn.
- **Bước 2 (2 phút):** Vào Supabase Dashboard → **SQL Editor**, chạy câu lệnh cấp quyền `admin` (thay đúng UID từ Firebase Console).
- **Bước 3 (10 phút):** Mở `http://localhost:3000/quan-tri/hoc-lieu`, bấm **Tạo bài nháp mới** hoặc **Nhập tệp JSON** → chọn `seed/LES-N5-002.json` (hoặc bài bạn muốn) → vào **Xem trước** để trải nghiệm ngay giao diện học.
- **Bước 4**. Tải WAV tương ứng lên kho tài nguyên, kiểm tra bản xem trước và chỉ phê duyệt sau khi xác nhận nội dung, âm thanh và quyền.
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
2. Duy trì `OPS-06` bằng việc kiểm tra lần chạy gần nhất, lưu khóa dự phòng riêng và thử lại với học liệu có âm thanh.
3. Đã mời nhóm nhỏ **5–10 người học thử** trên điện thoại vật lý (iOS Safari + Android Chrome) và xử lý các phản hồi ưu tiên cao.
