# Hướng dẫn triển khai & vận hành Hanami (DEPLOYMENT.md)

Tài liệu dành cho chủ dự án chưa có nhiều kinh nghiệm DevOps, hướng dẫn đưa Hanami lên mạng an toàn với **chi phí thấp / miễn phí**, giữ đúng kiến trúc hiện tại (**Next.js App Router + Firebase Auth + Supabase PostgreSQL & Storage**).

> [!IMPORTANT]
> Không chuyển sang Supabase Auth, không tác động tới dự án `nihongo-studio`, không tự bật gói trả phí (Supabase Pro hoặc Firebase Blaze) khi chưa cần thiết, và tuyệt đối không commit `.env.local`, khóa bí mật hoặc bản sao database lên GitHub.

## 1. Các dự án đang sử dụng

- **Repository:** `https://github.com/Huuviet05/hanami` (nhánh `main`)
- **Supabase:** `hanami`, Project ID **`xhpdijlcdhuoyyinxwxj`** (PostgreSQL 17.12, Singapore, 23 migration đã áp dụng)
- **Firebase:** **`hanami-nihongo-xhpdij`** (Authentication với Google và Email Link)
- [Hanami Beta](https://hanami-nihongo.vercel.app/dang-nhap) chạy trên [Vercel Hobby](https://vercel.com/veito/hanami-nihongo), dự án `veito/hanami-nihongo`. Functions ở Singapore (`sin1`), Node.js 24.x, preset Next.js. Dùng cho thử nghiệm cá nhân, phi thương mại theo [điều kiện Hobby](https://vercel.com/docs/plans/hobby).

Đã triển khai trực tiếp bằng Vercel CLI. Dự án chưa liên kết Git tự động. Sau khi kiểm thử một commit, dùng thư mục đã liên kết với đúng dự án và chạy các lệnh sau.

```sh
npx --yes vercel@69.10.0 deploy --dry --prod --scope veito
npx --yes vercel@69.10.0 deploy --prod --scope veito
pnpm beta:check
```

- Nếu đổi máy, đăng nhập Vercel rồi dùng `vercel link --scope veito --project hanami-nihongo`. Tránh ghi đè cấu hình phát triển khi CLI đề nghị tải biến môi trường. Không tải khóa Production về máy.
- Đối chiếu danh sách tệp của lần chạy thử trước khi gửi. Cần đủ `src/`, kể cả `src/lib/supabase`, `public/`, cấu hình build, `seed/LES-N5-001.json` và hai tệp `Tu-vung-N5-N4-N3.json`, `mucluc.json` trong `seed/bo-tu-vung-full-N5-N1/`. Nếu CLI chọn nhầm tệp, tạo thư mục phát hành sạch chỉ chứa các tệp trên và liên kết đúng dự án. Loại tệp môi trường, bản sao lưu, SQL, tài liệu, bộ thử và WAV cục bộ. Chỉ phát âm thanh thật sau khi xác thực.
- Mở [Từ vựng Nhật – Việt](https://hanami-nihongo.vercel.app/bo-tu-vung) trong cửa sổ khách. Để đối chiếu 89 bài, đặt `TEST_URL=https://hanami-nihongo.vercel.app` cho lệnh `pnpm exec playwright test tests/vocabulary-course.spec.ts --workers=1` chạy từ thư mục mã nguồn.
- Cài bằng `npx --yes pnpm@12.30.1 install --frozen-lockfile`, build bằng `npm run build`. Khi nâng pnpm, đồng bộ cấu hình Install Command trên Vercel với `packageManager`.
- Beta chủ động yêu cầu công cụ tìm kiếm bỏ qua trang. Bất kỳ ai biết địa chỉ đều có thể yêu cầu thư đăng nhập. Vai trò mặc định vẫn là người học. Giữ phạm vi chia sẻ nhỏ.
- [Vercel Hobby chỉ nhận 4,5 MB mỗi yêu cầu](https://vercel.com/docs/functions/limitations). CMS giới hạn 4 MB/tệp trên Vercel để chừa chỗ cho biểu mẫu. Chia nhỏ bảng tính nếu dữ liệu sau giải nén quá lớn. Có thể dùng CMS cục bộ cho tệp nhập tới 10 MB và âm thanh tới 8 MB.
- Nếu phát hành lỗi, vào Deployments của đúng dự án, chọn bản Production tốt gần nhất và dùng Instant Rollback khi khả dụng. Kiểm tra lại `pnpm beta:check`. Thao tác này chỉ đổi bản chạy web, dữ liệu Supabase và cấu hình Firebase vẫn giữ nguyên.

## 2. Biến môi trường cần khai báo trên nền tảng deploy

Đặt 7 biến máy chủ và 2 cờ tính năng trong môi trường Production. Đánh dấu 4 khóa là Sensitive. Giữ các khóa ở máy chủ, tránh dùng tiền tố `NEXT_PUBLIC_`. Cờ công khai `NEXT_PUBLIC_HANAMI_VERCEL` do Next.js tự tạo khi build chỉ cho biết giới hạn tải tệp.

| Biến | Giá trị / lưu ý |
| --- | --- |
| `APP_ORIGIN` | `https://hanami-nihongo.vercel.app` (không dấu `/` cuối) |
| `FIREBASE_PROJECT_ID` | `hanami-nihongo-xhpdij` |
| `FIREBASE_WEB_API_KEY` | Lấy trong Firebase Console → Project settings → General → Web API Key |
| `SUPABASE_URL` | `https://xhpdijlcdhuoyyinxwxj.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Khóa publishable (`sb_publishable_...`), **không** dùng `sb_secret_` cho web |
| `LOGIN_SECRET` | Chuỗi ngẫu nhiên 64 ký tự hex (giữ nguyên giữa các lần deploy) |
| `DB_SESSION_KEY` | Chuỗi ngẫu nhiên 64 ký tự hex (khớp bản băm SHA-256 trong `hanami_private.session_issuer`) |
| `ENABLE_PREVIEW` | **`0`** trên môi trường thật để tắt bản xem trước dữ liệu mẫu |
| `ENABLE_GOOGLE_SIGN_IN` | **`1`** sau khi xác nhận nhà cung cấp Google và hai URI chuyển hướng |

Tạo khóa mới (chỉ dùng khi dựng dự án Supabase trống hoàn toàn):

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

## 3. Cấu hình Firebase Authentication cho production

1. Mở Firebase Console → dự án `hanami-nihongo-xhpdij` → **Authentication → Settings → Authorized domains**.
2. Đã thêm `hanami-nihongo.vercel.app`, giữ `localhost` và hai tên miền mặc định. Không thêm URL tạm của từng lần build. Khi thay tên miền, cập nhật `APP_ORIGIN` và danh sách Firebase đồng thời.
3. Đã đặt `notification.defaultLocale=vi`. Máy chủ gửi `X-Firebase-Locale: vi`. Mở liên kết từ hộp thư trên cùng trình duyệt đã gửi yêu cầu trong vòng 15 phút. Kiểm tra bản dịch của thư thực nhận khi đổi mẫu.
4. [Firebase Spark giới hạn 5 thư đăng nhập mỗi ngày](https://firebase.google.com/docs/auth/limits) trên toàn dự án. Kể cả gửi lại hoặc xác thực để xóa tài khoản cũng dùng hạn mức. Chạy `pnpm test:accounts` với Emulator để kiểm thử lặp lại.
5. Vào **Supabase → Settings → API**: bảo đảm header `x-hanami-session` được cho phép (mặc định PostgREST đã cho phép khi cấu hình hiện tại chạy ổn).

<a id="google-sign-in"></a>

### Google Sign-In

- Đã bật Google trên ứng dụng web Hanami Web bằng trình cấp cấu hình của Firebase CLI. Giữ chế độ một tài khoản cho mỗi email. Tên hiển thị là Hanami. Chỉ nhập email hỗ trợ do chủ dự án phê duyệt trong công cụ quản trị vì người dùng có thể thấy địa chỉ đó.
- Giữ các miền đã cho phép trong Firebase. Trên OAuth client web của Google, kiểm tra **Authorized redirect URIs** có chính xác `https://hanami-nihongo.vercel.app/auth/google/callback` và `http://localhost:3000/auth/google/callback`. Giữ handler mặc định của Firebase. Khi đổi miền, thêm URI mới trước khi đổi `APP_ORIGIN`.
- Hanami dùng Firebase REST trên máy chủ. Không đưa OAuth client secret vào ứng dụng, không cần thêm khóa Google. Tệp `firebase.json` trong Git chỉ chứa cấu hình khởi tạo email. Tham số Google và địa chỉ hỗ trợ được quản lý ngoài Git.
- Sau khi thiết lập, bật `ENABLE_GOOGLE_SIGN_IN=1` và triển khai lại. Nếu cần tạm ngưng Google, đặt cờ về `0`, triển khai lại và xác nhận Email Link còn hoạt động. Các phiên hiện có tiếp tục theo thời hạn cũ.
- Dùng cửa sổ riêng để kiểm tra Google. Đối chiếu mục tiêu, quyền và hồ sơ gốc. Nếu gặp `redirect_uri_mismatch`, kiểm tra từng ký tự của URI, kể cả giao thức và cổng. Không sao chép URL callback, email, mã hoặc cookie vào báo cáo.
- `pnpm test:accounts` chạy Firebase Emulator. Bộ thử chỉ mô phỏng đoạn chọn tài khoản Google và đổi mã mà Emulator chưa hỗ trợ. Firebase Emulator thực hiện đăng nhập bằng thông tin nhà cung cấp thử và đối chiếu người dùng. `pnpm beta:check` chỉ kiểm tra bề mặt công khai, không xác nhận quyền thay người dùng.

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

## 5. Kiểm tra bài học đã phát hành (`LES-N5-001`)

1. Kiểm tra bản nháp bằng `pnpm content:validate:all` và `pnpm content:report:all`.
2. Nghe hai tệp `hanami-n5-001-s-01-v1.wav` và `hanami-n5-001-s-02-v1.wav` trong [gói âm thanh N5](../seed/media/README.md).
3. Đăng nhập tài khoản đã được chủ dự án cấp quyền biên tập viên (`editor`) hoặc quản trị (`admin`) — xem [ACCOUNT_SETUP.md](./ACCOUNT_SETUP.md#cấp-quyền-khi-đã-được-cho-phép).
4. Trên `hanami`, mở phiên bản đã xuất bản `LES-N5-001` trong `/quan-tri/hoc-lieu`. 10 bài và 52 tệp đã nhập theo [lô N5](./CONTENT_STATUS.md). Tránh tải hoặc nhập lại phiên bản này.
5. Chạy `pnpm content:review` để đối chiếu gói trong Git. Chọn `/bai-hoc` bằng tài khoản người học, thử nghe và làm bài. Khi cần sửa, dùng bản đính chính và để quản trị viên duyệt phiên bản mới.

## 6. Kiểm tra nhanh sau mỗi lần triển khai

1. Chạy `pnpm beta:check` với Chrome và Node.js 24. Lệnh chỉ đọc, không gửi thư. Khi thay đổi đăng nhập, kiểm tra Google và Email Link bằng tài khoản của người đã đồng ý rồi xác nhận vào được `/`.
2. Xác nhận khách chưa đăng nhập không truy cập được `/thong-ke`, `/cai-dat`, `/quan-tri/he-thong` và các API `/api/v1/*` trả HTTP `401`.
3. Mở `/quan-tri/he-thong` bằng tài khoản quản trị: kiểm tra **0 cảnh báo vượt ngưỡng lỗi** và theo dõi thẻ **Tình trạng sao lưu (OPS-06)**.
4. Kiểm tra định kỳ bảng `hanami_private.deletion_requests` không có yêu cầu xóa bị treo ở bước `failed`.

## Thư viện cá nhân trên Beta

Áp dụng `20261226182523_private_library.sql` trước khi phát hành giao diện. Kiểm tra `private-library` vẫn riêng tư và tác vụ sao lưu có đủ 34 bảng. Không cấp quyền công khai hay đưa khóa máy chủ sang trình duyệt. Không cần thêm khóa AI hoặc Firebase Storage.

Mở **Công cụ → Thư viện cá nhân** bằng tài khoản thử. Kiểm tra tệp MP3, video MP4, phụ đề SRT và WebVTT, tua qua biên 3 MiB, tải lại sau khi ngắt và từ chối phiên khác. Chỉ xóa nguồn do tài khoản thử tạo. Khi cần lùi giao diện, giữ nguyên migration và bộ sao lưu đọc được cả ba bucket.
