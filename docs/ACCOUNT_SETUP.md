# Tài khoản và học liệu P0/A–B

## Môi trường đang dùng

- [Firebase Hanami](https://console.firebase.google.com/project/hanami-nihongo-xhpdij/authentication/providers) xác minh email. Ứng dụng web là Hanami Web. Google và Email Link đã bật, cho phép `hanami-nihongo.vercel.app` và `localhost`. Ngôn ngữ mặc định là `vi`. Gói Spark có [hạn mức 5 thư đăng nhập mỗi ngày](https://firebase.google.com/docs/auth/limits) cho cả dự án. Khi kiểm thử lặp lại, dùng Emulator.
- [Supabase hanami](https://supabase.com/dashboard/project/xhpdijlcdhuoyyinxwxj) tại Singapore giữ PostgreSQL cùng hai bucket riêng `lesson-audio` và `lesson-media`. Không cần khóa service role. Dự án cũ `nihongo-studio` độc lập.
- Mở [Beta](https://hanami-nihongo.vercel.app/dang-nhap) hoặc [bản cục bộ](http://localhost:3000/dang-nhap) rồi chọn **Tiếp tục với Google**. Dùng lại địa chỉ email đã học trước đây. Nếu chọn Email Link, mở thư trong cùng trình duyệt. Liên kết hết hiệu lực ở Hanami sau 15 phút. Yêu cầu mới thay thế yêu cầu trước trong trình duyệt này. Phiên học hết hạn sau 24 giờ hoặc khi đăng xuất.
- Google không sử dụng hạn mức gửi thư. Xác thực lại trước khi xóa tài khoản vẫn qua Email Link. Nếu gặp thông báo Google đã hết hạn, bắt đầu lại từ trang đăng nhập trên cùng trình duyệt.
- Tài khoản đầu tiên cũng là người học. Chọn cấp độ, 1–240 phút và múi giờ. Bỏ qua dùng N5, 15 phút, Asia/Ho_Chi_Minh. Người mới học thấy danh mục N5. Không trộn tiến độ mẫu vào tài khoản.

## Thiết lập máy khác

Dùng `.env.example` làm mẫu. Lưu thông số thật trong `.env.local` hoặc trình quản lý bí mật. Không đặt tiền tố NEXT_PUBLIC cho các biến này. Khi kết nối tới Hanami đang chạy, lấy cấu hình hiện có từ người vận hành qua kênh an toàn. Không tự tạo lại khóa phát hành trên cơ sở dữ liệu đã cấu hình.

| Biến | Cách dùng |
| --- | --- |
| `APP_ORIGIN` | Địa chỉ chính xác, gồm cổng. Dùng HTTPS khi triển khai. Thêm tên miền vào Firebase Authentication → Settings → Authorized domains |
| `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY` | Cùng một web app trong Firebase. Bật Email/Password và Email link trong Authentication → Sign-in method. `firebase.json` chỉ bật nhà cung cấp email ban đầu. Luôn kiểm tra lại Email link sau khi triển khai cấu hình nhà cung cấp |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | URL và publishable key cùng dự án. Cho phép header `x-hanami-session` giữa Next.js và Supabase. Loại bỏ header này và tham số đăng nhập khỏi nhật ký |
| `ENABLE_GOOGLE_SIGN_IN` | `1` bật nút Google và callback. Mặc định tắt trên dự án chưa cấu hình. Xem [cách bật trên Firebase](./DEPLOYMENT.md#google-sign-in) |
| `LOGIN_SECRET` | 32 byte ngẫu nhiên, biểu diễn hex. Dùng để ký trạng thái chờ xác minh |
| `DB_SESSION_KEY` | 32 byte ngẫu nhiên khác, biểu diễn hex. Chỉ Next giữ giá trị gốc. Cơ sở dữ liệu giữ SHA-256 |
| `ENABLE_PREVIEW` | `1` mở bản mẫu cho khách ở máy phát triển. Đặt `0` khi đưa lên mạng |

Với **dự án Supabase trống mới**, chạy toàn bộ migration trong `supabase/migrations` theo thứ tự tên. Từ migration thứ ba, tài khoản dùng UID Firebase. Các migration tiếp theo bổ sung tiến độ, kiểm tra học liệu, bộ thẻ, lịch ôn, ngân hàng câu hỏi, luyện tập và sổ lỗi. Nếu đã cài đủ P0/C, chỉ áp dụng [migration P0/D](../supabase/migrations/20261225173629_quiz_and_mistakes.sql) một lần (bản cập nhật này cũng tạo bucket riêng `lesson-media` cho ảnh câu hỏi). Giữ nguyên khóa phiên đã cấu hình. Tạo hai khóa riêng bằng bộ sinh số ngẫu nhiên bảo mật, mỗi lần chạy lệnh dưới đây lấy một khóa. Không lưu giá trị vào lịch sử mã nguồn.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Khi đã đặt biến môi trường, lấy bản băm để khởi tạo bộ phát hành của **dự án trống**.

```sh
node --env-file=.env.local -e "console.log(require('node:crypto').createHash('sha256').update(process.env.DB_SESSION_KEY).digest('hex'))"
```

Chỉ chủ cơ sở dữ liệu chạy lệnh sau, thay chuỗi giữ chỗ bằng **bản băm** 64 ký tự hex.

```sql
insert into hanami_private.session_issuer(digest)
values (decode('<SHA256_HEX>', 'hex'));
```

## Cấp quyền khi đã được cho phép

Đợt 3 đã cấp quyền quản trị cho đúng một tài khoản đã đăng nhập qua Firebase. Tài khoản người học ban đầu giữ nguyên vai trò. Không lưu email hay UID thật trong Git. Người được cấp quyền phải đăng nhập thành công trước. Chủ dự án kiểm tra UID trong Firebase Authentication và đối chiếu đúng email. Ví dụ dưới đây chỉ thực hiện khi có quyết định cấp quyền cụ thể. Có thể thay `admin` bằng `editor` hoặc `teacher`. Không dùng siêu dữ liệu người dùng để quyết định vai trò.

```sql
insert into hanami_private.staff(user_id, role)
select id, 'admin' from hanami_private.accounts
where firebase_uid = '<UID_FIREBASE>' and email = '<EMAIL_DA_XAC_MINH>'
on conflict (user_id) do update set role = excluded.role, granted_at = now()
returning user_id, role;
```

Để thu hồi, xóa duy nhất dòng tương ứng trong `hanami_private.staff`. Máy chủ đọc lại vai trò ở lần truy cập tiếp theo. Giáo viên chưa có quyền quản lý lớp ở P0. Không vai trò nào mặc nhiên xem được dữ liệu học riêng của người khác.

## Quy trình nhập và duyệt

1. Biên tập viên mở [kho học liệu](http://localhost:3000/quan-tri/hoc-lieu). Chọn một tệp JSON chứa một bài theo [mẫu](../seed/LES-N5-001.json) hoặc mảng tối đa 25 bài, giới hạn 512 KB. Mỗi mã bài chỉ xuất hiện một lần trong gói. Người nhập chịu trách nhiệm và được ghi nhận tự động.
2. Khi sửa, giữ mã bài, tăng `revision`, giữ `status` là `draft`. Không ghi đè dữ liệu cũ. Mã câu, mục từ, lời thoại, ngữ pháp phải duy nhất trong từng nhóm. Câu một lựa chọn có tối thiểu hai phương án, một `correct_option_id` trỏ tới khóa chữ A–Z và lời giải tiếng Việt.
3. Tải từng MP3 hoặc WAV tối đa 8 MB, tên duy nhất chỉ gồm chữ Latin, số, gạch ngang và gạch dưới trước phần mở rộng. Ghi đúng tên gồm phần mở rộng vào `audio_asset_id`. Tệp âm thanh là tài nguyên độc lập, chỉ nhập gói JSON trong một giao dịch.
4. Chỉ dùng `rights_status: "approved"` sau khi kiểm tra quyền sử dụng. Gói nguồn Gọi món bắt đầu ở trạng thái chờ duyệt. Bản 1 trên Supabase đã duyệt quyền, có đủ WAV và đã xuất bản. Không nhập lại cùng phiên bản.
5. Quản trị viên đọc nội dung, nghe bản thu và kiểm tra lời giải trước khi xác nhận xuất bản. Hệ thống kiểm tra tệp tồn tại, dung lượng và định dạng. Chất lượng tiếng Nhật và quyền sử dụng thực tế cần người duyệt. Khi có bản mới, người đang học tiếp tục bản cũ cho đến lúc nộp bài.

## Trường học liệu cho P0/B

| Vị trí | Ý nghĩa |
| --- | --- |
| `topic` | Chủ đề hiển thị trong bộ lọc. Bản chưa khai báo dùng “Giao tiếp” |
| `recommended_before` | Mảng tối đa 10 mã bài nên học trước. Chỉ hiện đề xuất nếu bài còn trong danh mục. Người học có thể vào thẳng bài bất kỳ |
| `dialogue[].terms[].reading` | Cách đọc của dạng xuất hiện trong câu. Ví dụ `飲みます` có cách đọc `のみます`, còn `sense_id` liên kết tới mục từ `飲む`. Với mặt chữ trùng từ gốc, có thể dùng cách đọc của mục từ |
| `grammar[]` | Giữ `id`, `pattern`, `explanation_vi` như mẫu. Khi duyệt phải có thêm `formula`, `context_vi`, `note_vi`, `example_ja` và `example_vi`. Dùng lại cùng mã cho cùng một mẫu ở các bài khác nhau |
| `required_steps` | Chọn ít nhất một trong `read_dialogue`, `open_word`, `pass_quiz`. Nếu bỏ `pass_quiz`, người học có thể kết thúc sau khi làm đủ các bước còn lại |

Ví dụ bảng chữ lấy từ mục từ của bài đã duyệt, ưu tiên cách đọc bắt đầu bằng âm đang chọn. Biên tập viên xem số lần báo lỗi bản thu theo câu trong mục Các phiên bản. Không có danh tính người báo trong kết quả tổng hợp.

## Trường câu hỏi tùy chọn cho P0/D

Mỗi câu hỏi trong `quiz.questions` giữ tương thích ngược hoàn toàn với bài mẫu cũ, đồng thời hỗ trợ thêm:

| Trường | Ý nghĩa |
| --- | --- |
| `topic` | Chủ đề riêng của câu hỏi (mặc định lấy theo `topic` của bài học hoặc `Giao tiếp`) |
| `jlpt_group` | Nhóm báo cáo rút gọn: `vocab`, `grammar`, `reading` hoặc `listening` |
| `prompt_ja` | Ngữ liệu tiếng Nhật tách riêng để hiển thị với `lang="ja"` |
| `image_asset_id` | Tên tệp PNG/WebP/JPG/JPEG đã tải lên bucket riêng `lesson-media` |
| `audio_asset_id` | Tên tệp MP3/WAV đã tải lên bucket riêng `lesson-audio` |
| `sense_id` | Liên kết tới một mục từ trong `vocabulary` của cùng bài để lưu vào Flashcard từ lời giải/sổ lỗi |
| `grammar_id` | Liên kết tới một mẫu câu trong `grammar` của cùng bài |
| `particle` | Gồm `sentence_ja`, `sentence_vi`, `role_vi` và `distractor_notes_vi` (phải có lý do loại trừ cho mọi phương án sai) |

## Vận hành, cài đặt tài khoản và giám sát (P0/E)

- **Người học (`/cai-dat`):** xem thông tin tài khoản, mục tiêu, múi giờ và thực hiện quy trình xóa tài khoản an toàn (gửi lại liên kết xác thực `intent=delete` → hủy hoặc gõ `XÓA TÀI KHOẢN` để xác nhận cuối). Dữ liệu cá nhân bị xóa ngay ở Supabase và Firebase, học liệu dùng chung được giữ nguyên; đăng nhập lại bằng tài khoản đã xóa bị chặn bởi `ACCOUNT_DELETED`.
- **Biên tập viên / Quản trị viên:** truy cập `/quan-tri/bao-loi` để xử lý báo lỗi học liệu (ẩn danh hoàn toàn), `/quan-tri/hoc-lieu/[id]` để tạo bản đính chính hoặc ẩn/gỡ khẩn cấp (riêng `admin` được thu hồi), và `/quan-tri/he-thong` để theo dõi tỷ lệ lỗi, tra cứu mã `INC-...` và tình trạng sao lưu.
- Xem [MONITORING.md](./MONITORING.md), [BACKUP_RESTORE.md](./BACKUP_RESTORE.md) và [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md).

## Chạy lại kiểm thử

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm test:accounts --retries=0
```

Lệnh cuối khởi động Firebase Auth Emulator, Next production và máy chủ PostgREST mô phỏng ở các cổng 9099, 3210, 3211 (chạy tuần tự 1 worker). Không gửi email thật. Playwright chờ hộp thư của dự án `demo-hanami` sẵn sàng trước khi chạy.

[Luồng đăng nhập dùng chung](../tests/fixtures/auth-emulator.ts) đọc thư của đúng người nhận, mở liên kết bằng cùng trình khách HTTP của Playwright và yêu cầu Firebase trả chuyển hướng 303. Trước khi mở trang xác thực, bộ thử kiểm tra nguồn, đường dẫn, mã, trạng thái và mục đích của liên kết. Chrome mở `/auth/callback` trên cổng 3210 trong đúng phiên đã yêu cầu thư. Firebase Emulator vẫn là nơi xác thực mã.

Nếu thấy `Auth Emulator inbox` hoặc `Auth Emulator action`, kiểm tra tiến trình nghe trên 127.0.0.1 cổng 9099. Chỉ hai yêu cầu đọc này được thử lại tối đa ba lần khi có `ECONNREFUSED` hoặc `ECONNRESET`. Mỗi lần thử lại có cảnh báo. Lỗi HTTP, chuyển hướng sai hoặc lỗi tại callback không tự thử lại. Nếu báo lỗi callback, kiểm tra Next trên cổng 3210 và máy chủ thử ở 3211. Khi báo lỗi, chỉ ghi tên bước và mã lỗi, tránh sao chép liên kết đăng nhập hoặc cookie.

Để chạy kiểm thử quyền, chạy riêng từng tệp [p0a.sql](../supabase/tests/p0a.sql), [p0c.sql](../supabase/tests/p0c.sql), [p0d.sql](../supabase/tests/p0d.sql) và [p0e.sql](../supabase/tests/p0e.sql) từ đầu đến cuối ở SQL Editor của cơ sở dữ liệu phát triển riêng. Script dùng phiên thử, vai trò thử và metadata media trong giao dịch rồi ROLLBACK. Không chạy từng đoạn riêng.
