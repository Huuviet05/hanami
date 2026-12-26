# Hướng dẫn triển khai & vận hành Hanami (DEPLOYMENT.md)

Tài liệu dành cho chủ dự án chưa có nhiều kinh nghiệm DevOps, hướng dẫn đưa Hanami lên mạng an toàn với **chi phí thấp / miễn phí**, giữ đúng kiến trúc hiện tại (**Next.js App Router + Firebase Auth + Supabase PostgreSQL & Storage**).

> [!IMPORTANT]
> Không chuyển sang Supabase Auth, không tác động tới dự án `nihongo-studio`, không tự bật gói trả phí (Supabase Pro hoặc Firebase Blaze) khi chưa cần thiết, và tuyệt đối không commit `.env.local`, khóa bí mật hoặc bản sao database lên GitHub.

## 1. Các dự án đang sử dụng

- **Repository:** `https://github.com/Huuviet05/hanami` (nhánh `main`)
- **Supabase:** `hanami`, Project ID **`xhpdijlcdhuoyyinxwxj`** (PostgreSQL 17.12, Singapore, 10/10 migration đã áp dụng)
- **Firebase:** **`hanami-nihongo-xhpdij`** (chỉ dùng cho Authentication Email Link)

## 2. Biến môi trường cần khai báo trên nền tảng deploy

Khi deploy Next.js (ví dụ Vercel Hobby/Pro hoặc VPS Node.js 24), cấu hình đúng 7 biến phía máy chủ (không thêm tiền tố `NEXT_PUBLIC_`):

| Biến | Giá trị / lưu ý |
| --- | --- |
| `APP_ORIGIN` | Địa chỉ chính xác có `https://`, ví dụ `https://hanami.example.com` (không dấu `/` cuối) |
| `FIREBASE_PROJECT_ID` | `hanami-nihongo-xhpdij` |
| `FIREBASE_WEB_API_KEY` | Lấy trong Firebase Console → Project settings → General → Web API Key |
| `SUPABASE_URL` | `https://xhpdijlcdhuoyyinxwxj.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Khóa publishable (`sb_publishable_...`), **không** dùng `sb_secret_` cho web |
| `LOGIN_SECRET` | Chuỗi ngẫu nhiên 64 ký tự hex (giữ nguyên giữa các lần deploy) |
| `DB_SESSION_KEY` | Chuỗi ngẫu nhiên 64 ký tự hex (khớp bản băm SHA-256 trong `hanami_private.session_issuer`) |
| `ENABLE_PREVIEW` | **`0`** trên môi trường thật để tắt bản xem trước dữ liệu mẫu |

Tạo khóa mới (chỉ dùng khi dựng dự án Supabase trống hoàn toàn):

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

## 3. Cấu hình Firebase Authentication cho production

1. Mở Firebase Console → dự án `hanami-nihongo-xhpdij` → **Authentication → Settings → Authorized domains**.
2. Thêm tên miền production (ví dụ `hanami.example.com`), giữ `localhost` cho môi trường phát triển.
3. Vào **Authentication → Templates → Email address sign-in**: tùy chỉnh tiêu đề/nội dung tiếng Việt ngắn gọn, rõ thương hiệu Hanami.
4. Kiểm tra **Usage / Quotas** của gói miễn phí: giới hạn số email gửi mỗi ngày — chỉ mở thử cho nhóm nhỏ trước khi nâng gói nếu cần.
5. Vào **Supabase → Settings → API**: bảo đảm header `x-hanami-session` được cho phép (mặc định PostgREST đã cho phép khi cấu hình hiện tại chạy ổn).

## 4. So sánh phương án sao lưu tự động (OPS-06)

Đã dùng Windows Task Scheduler trên máy hiện tại từ 26/12/2026. Lịch 03:00 giờ Việt Nam yêu cầu máy có phiên đăng nhập, ổ đĩa và mạng. Xem [cách kiểm tra và chạy bù](./BACKUP_RESTORE.md).

| Phương án | Chi phí | Độ dễ vận hành cho cá nhân | Độ tin cậy & bảo mật | Khuyến nghị |
| --- | --- | --- | --- | --- |
| **Windows Task Scheduler** (`ops/windows-register-backup-task.ps1`) | **0đ** | Rất dễ, dùng trực tiếp máy Windows cá nhân | Chỉ chạy khi máy bật; cần ổ cứng rời / đồng bộ kho mã hóa riêng (giữ cả tệp `.age` và `manifest.json`, lưu khóa riêng ở nơi khác) | Tốt nhất để bắt đầu ngay trên máy hiện có (cần cài PostgreSQL 17 client) |
| **Máy chủ Linux nhỏ + systemd timer** (`ops/hanami-backup.service` + `.timer`) | Thấp (VPS nhỏ) | Trung bình | Chạy 24/7 lúc 03:00 giờ VN, phân quyền user `hanami-backup`, khóa file `0600`, mount riêng | Tốt nhất khi mở thử ổn định cho nhiều người dùng |
| **GitHub Actions (cron)** | 0đ (hạn mức private repo) | Trung bình | **Không được lưu bản dump làm artifact công khai/GitHub**. Chỉ khả thi nếu đẩy thẳng tệp đã mã hóa `age` tới kho S3/B2/R2 riêng bằng GitHub Secrets và giới hạn IP/quyền tối thiểu | Chỉ dùng nếu đã có kho đối tượng riêng ngoài GitHub |
| **Supabase Pro Backups / PITR** | Có phí hằng tháng | Dễ nhất | Sao lưu tự động quản lý sẵn (lưu ý vẫn phải đối soát riêng tệp Storage & Firebase Auth) | Cân nhắc khi có doanh thu/người dùng thường xuyên |

> [!WARNING]
> Script [windows-register-backup-task.ps1](../ops/windows-register-backup-task.ps1) **mặc định chỉ xem trước (dry-run)** và yêu cầu truyền `-EnvFile` nằm **ngoài** repo cùng `-Apply` sau khi `pnpm backup:preflight -- --mode=backup` đạt toàn bộ.

## 5. Quy trình phát hành bài học đầu tiên (`LES-N5-001`)

1. Kiểm tra bản nháp bằng `pnpm content:validate` và `pnpm content:report`.
2. Thu âm/chuẩn bị tệp MP3 hoặc WAV có bản quyền hợp lệ cho `s-01` và `s-02`.
3. Đăng nhập tài khoản đã được chủ dự án cấp quyền biên tập viên (`editor`) hoặc quản trị (`admin`) — xem [ACCOUNT_SETUP.md](./ACCOUNT_SETUP.md#cấp-quyền-khi-đã-được-cho-phép).
4. Tải tệp âm thanh lên `/quan-tri/hoc-lieu` (mục **Bản thu**) và ảnh minh họa nếu có (mục **Hình minh họa**).
5. Cập nhật `audio_asset_id` và `rights_status: "approved"` trong bản nháp (chỉ sau khi xác nhận quyền sử dụng), chạy lại `pnpm content:validate -- --strict --media-dir=<thu-muc-media>`.
6. Nhập gói JSON lên `/quan-tri/hoc-lieu` và để **quản trị viên** nghe thử, kiểm tra tiếng Việt/Nhật rồi bấm duyệt xuất bản.

## 6. Kiểm tra nhanh sau mỗi lần triển khai

1. Mở `/dang-nhap`: đăng nhập bằng email thử được phép, xác nhận nhận phiên và vào `/`.
2. Xác nhận khách chưa đăng nhập không truy cập được `/thong-ke`, `/cai-dat`, `/quan-tri/he-thong` và các API `/api/v1/*` trả HTTP `401`.
3. Mở `/quan-tri/he-thong` bằng tài khoản quản trị: kiểm tra **0 cảnh báo vượt ngưỡng lỗi** và theo dõi thẻ **Tình trạng sao lưu (OPS-06)**.
4. Kiểm tra định kỳ bảng `hanami_private.deletion_requests` không có yêu cầu xóa bị treo ở bước `failed`.
