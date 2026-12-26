# Đánh giá sẵn sàng phát hành Beta Hanami (BETA_READINESS.md)

**Ngày 26/12/2026.** Chạy `pnpm release:check -- --live-backup` trên máy vận hành được `PASS=13 · WARNING=1 · BLOCKED=0 · NOT VERIFIED=3`.

## 1. Hanami hiện có thể sử dụng được đến đâu?

- **Hoàn chỉnh về mặt phần mềm (45/45 yêu cầu P0 + bộ công cụ CMS & Beta):**
  - Đăng nhập Google và Email Link qua Firebase Auth, chọn mục tiêu, tùy chọn chữ Nhật (`furigana`, `rōmaji`, cỡ chữ), phân quyền `learner`/`teacher`/`editor`/`admin`.
  - Trang **Hôm nay** dữ liệu thật (đề xuất việc tiếp theo thông minh, tiến độ phút học thực tế vượt mục tiêu, biểu đồ 7 ngày), **Thống kê** kỹ năng có trọng số.
  - Học bài theo bước, tra từ điển Nhật–Việt, ngữ pháp, bảng chữ Hiragana/Katakana (dùng được ngay khi kho trống), nghe câu, đo thời gian học chủ động.
  - **Bộ thẻ & Flashcard FSRS 6.0.1**, phát hiện trùng giữ lịch, đồng bộ xung đột 409 xuyên thiết bị.
  - **Quiz engine thống nhất**: luyện nhanh, luyện kana, bài tập trợ từ, JLPT N5 rút gọn, kiểm tra cuối bài, **Sổ lỗi** khắc phục qua 2 ngày không gợi ý.
  - **Báo lỗi học liệu, đính chính/thu hồi phiên bản, giám sát lọc PII 2 lớp, xóa tài khoản xác thực lại.**
  - **Mới bổ sung ngoài backlog P0:** trình biên tập bài học trực quan (chống xung đột `edit_version`), trình quản lý tài nguyên kéo thả có nghe/xem trước, chế độ xem trước bản nháp không ghi dữ liệu thật, bộ **10 bản nháp N5 nguyên bản** (`seed/LES-N5-001..010.json`), công cụ kiểm tra định dạng nhị phân `content:validate:all`, và công cụ `release:check`.

## 2. Có thể mở thử (Beta) cho người dùng thật ngay hôm nay chưa?

**Kho học liệu đã sẵn sàng cho người học đăng nhập.** Đã xuất bản 10 bài N5 và 10 bài N3, đồng bộ 150 câu hỏi (100 câu N3, trong đó có 30 câu nghe) và kiểm tra 112 WAV từ bucket riêng. Đã phục hồi bản sau phát hành. [Beta dùng HTTPS](https://hanami-nihongo.vercel.app/dang-nhap) đã hoạt động, có phiên đăng nhập thật qua Firebase. Ưu tiên Google khi thử với nhóm nhỏ. Email Link dùng hạn mức 5 thư đăng nhập/ngày của cả dự án. Ai biết đường dẫn cũng có thể yêu cầu đăng nhập.

Có thể nghe ngoại tuyến bằng `pnpm content:listen`. Hiện có một quản trị viên và một người học. Đã dọn tài khoản kiểm thử tạm.

## 3. Kết quả kiểm tra phát hành

| Nhóm | Mục | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| Content | Phiếu duyệt và âm thanh | **PASS** | `pnpm content:review` và `pnpm content:review:n3` xác minh 20 bài và 112 WAV. Đã duyệt quyền từng bài trong CMS. |
| Content | Xuất bản cho học viên | **PASS** | 20 bài đã xuất bản trên Supabase. Kiểm tra bằng `pnpm release:check -- --live-backup` trên máy vận hành. Khi chạy ngoại tuyến, mục này báo `NOT VERIFIED`. |
| Operations | Sao lưu tự động và phục hồi (`OPS-06`) | **PASS** | Đã đối chiếu lịch, checksum và bằng chứng phục hồi trên Supabase. Mặc định lệnh kiểm tra ngoại tuyến vẫn báo `NOT VERIFIED`. |
| Application | Cờ Production (`ENABLE_PREVIEW=0`, `APP_ORIGIN` HTTPS) | **PASS trên Beta** | `pnpm beta:check` kiểm tra trực tiếp. `release:check` đọc `.env.local` nên vẫn cảnh báo ở máy phát triển. |
| Application | Firebase Email Link | **PASS trên Beta** | Đã cho phép tên miền, đặt ngôn ngữ `vi` và ghi nhận một lần đăng nhập thành công. Chưa đọc bản thư thực nhận. |
| Application | Firebase Google | **PASS trên Beta** | Tài khoản thật giữ UID, vai trò và hồ sơ sau khi đăng nhập Google. Xem [đợt 5](./PROGRESS.md#beta-wave-5). |
| Database | Trạng thái live Supabase & Advisors | **NOT VERIFIED** (trong CLI ngoại tuyến) | Đã xác minh riêng qua MCP: **16/16 migration**, **0 ERROR / 0 WARN** |
| Quality | Chạy lại bộ test trước khi release | **NOT VERIFIED** (trong CLI ngoại tuyến) | Đã chạy thực tế ở phiên kiểm thử — xem [PROGRESS.md](./PROGRESS.md) |

## 4. Những việc chủ dự án cần thao tác thủ công

1. Kiểm tra trải nghiệm trên điện thoại thật và rà thêm ngữ điệu với người có chuyên môn.
2. Giữ phân quyền theo [ACCOUNT_SETUP.md](./ACCOUNT_SETUP.md#cấp-quyền-khi-đã-được-cho-phép). Dùng bản đính chính cho học liệu đã phát hành.
3. Thử mở thư tiếng Việt trên điện thoại trong cùng trình duyệt, tránh gửi lại nhiều lần. Theo dõi hạn mức Spark.
4. **Kiểm tra sao lưu** bằng `pnpm backup:status` trên máy chạy lịch và duy trì bản sao ngoài máy.

## 5. Hướng dẫn nhanh từng bước cho người mới

- Mở [Hanami Beta](https://hanami-nihongo.vercel.app/dang-nhap) rồi chọn Google hoặc Email Link. Dùng `pnpm beta:check` khi chỉ cần kiểm tra hệ thống mà không gửi thư.
- Với tài khoản có quyền duyệt, mở `/quan-tri/hoc-lieu`, kiểm tra 10 phiên bản đã xuất bản của lô `IMP-01460858`.
- Đăng nhập bằng tài khoản người học để kiểm tra bản đã mở. Chạy `pnpm release:check -- --live-backup` và đối chiếu thủ công các mục chưa xác minh trước khi mời người dùng.

## 6. Chi phí dự kiến

| Giai đoạn | Chi phí | Hạ tầng |
| --- | --- | --- |
| **Phát triển & tự dùng thử (hiện tại)** | **0đ/tháng** | Supabase Free + Firebase Spark (Email Link) + chạy cục bộ hoặc Vercel Hobby |
| **Beta dùng thử theo nhóm nhỏ** | **0đ – ~\$5/tháng** | Vercel Hobby + Supabase Free + Firebase Spark (lưu ý quota email miễn phí) + backup tự động miễn phí qua Windows Task Scheduler (hoặc VPS nhỏ ~\$5/tháng chạy `systemd`) |
| **Mở rộng chính thức (không muốn tự quản backup)** | **~\$25–\$45/tháng** | Supabase Pro (sao lưu quản lý sẵn) + Vercel Pro / VPS + Firebase Blaze theo mức email thực dùng |

## 7. Điều kiện để bắt đầu giai đoạn P1

Chỉ nên bắt đầu các tính năng P1 (`PLN-07`, `ACC-07`, `QUI-04`, `GRM-06`, ...) sau khi đạt đủ 3 điều kiện:
1. Có ít nhất **1–5 bài học N5 thật đã xuất bản** kèm âm thanh được duyệt bản quyền.
2. Duy trì `OPS-06` bằng việc kiểm tra lần chạy gần nhất, lưu khóa dự phòng riêng và thử lại với học liệu có âm thanh.
3. Đã mời nhóm nhỏ **5–10 người học thử** trên điện thoại vật lý (iOS Safari + Android Chrome) và xử lý các phản hồi ưu tiên cao.
