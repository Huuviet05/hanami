# Sao lưu và phục hồi Hanami · OPS-06

**Đã phục hồi PostgreSQL và tệp học liệu trong môi trường cách ly. Chưa bật lịch sao lưu hệ thống thật.** Diễn tập dùng dữ liệu giả và phản hồi HTTP Storage mô phỏng. Không cần tài khoản Hanami, kết nối Supabase hay khóa Firebase.

## Chạy thử ngay trên máy phát triển

Dùng Node.js 24, pnpm, Docker chạy Linux containers và [age](https://github.com/FiloSottile/age/releases) gồm `age` và `age-keygen`. Trên Windows có thể đặt hai tệp thực thi tại `%LOCALAPPDATA%\Hanami\tools\age-v1.4.0` hoặc dùng PATH. Lần đầu cần mạng để tải image Supabase PostgreSQL 17.12 đã cố định digest trong [sandbox.mjs](../scripts/backup/sandbox.mjs).

```sh
pnpm backup:preflight -- --mode=drill
pnpm backup:sql
pnpm backup:drill
```

Kiểm tra toàn bộ điều kiện sao lưu thật (gồm `pg_dump`/`pg_restore`/`psql` 17+, TLS, khóa `age`, khóa Storage và dung lượng kho sao lưu) bằng `pnpm backup:preflight -- --mode=all`. Lệnh chỉ đọc và không in mật khẩu hay khóa bí mật.

- Lệnh `backup:sql` tạo PostgreSQL tạm, áp dụng các migration từ đầu rồi chạy bốn bộ SQL với `ON_ERROR_STOP`.
- Lệnh sau tạo khóa age tạm, hai học viên giả, hai lượt ôn, hai kết quả quiz và một bài học dùng chung. Tác vụ thử cả thất bại và thành công, kiểm tra `backup_health()`, ghi nhận một yêu cầu xóa **sau** mốc sao lưu, rồi phục hồi trong container khác.
- Kết quả hợp lệ có `ok: true`, `fixture: true`, `submitted: 2`, `reviews: 2`, `purged_count: 1`, `storage.verified: true` và `storage.objects: 2`. Ca thử kiểm tra điểm của người còn lại, chặn đăng nhập UID đã xóa, bảo toàn bài dùng chung, so từng byte của hai tệp và từ chối tệp bị sửa. Hai chuỗi byte thử không dùng để đánh giá chất lượng hình hoặc tiếng.
- Mỗi container chạy PostgreSQL trên tmpfs, không mở TCP, không gắn thư mục máy chủ và không nối mạng. Các bảng phụ thuộc của Auth và Storage được mô phỏng tối thiểu. Công cụ thu dọn container, khóa thử và tệp tạm khi hoàn tất. Nếu tiến trình bị buộc dừng, kiểm tra container có tên bắt đầu bằng `hanami-drill-` và thư mục tạm của chính lượt đó.

## Phạm vi bảo vệ

| Thành phần | Tác vụ hiện có | Phần cần triển khai khi vận hành |
| --- | --- | --- |
| PostgreSQL | Dữ liệu 27 bảng thuộc `public` và `hanami_private` (gồm 6 bảng Kho học liệu & Nhập hàng loạt từ migration 11–14). Loại dữ liệu phiên và khóa cấp phiên. Khôi phục lược đồ từ migration. | Lưu phiên bản mã nguồn tương ứng từng đợt. Kiểm tra quyền đọc mọi hàng, không sao lưu một phần do RLS. |
| Yêu cầu xóa | Một tệp mã hóa độc lập, xuất sau bản dữ liệu. Có lệnh xuất lại riêng. | Duy trì bản mới nhất ngoài miền sự cố của database. Kiểm tra không mất yêu cầu giữa hai lần xuất. |
| Storage | `storage.age` chứa dữ liệu, bucket, tên, MIME, kích thước, ETag và SHA-256 từng tệp trong `lesson-audio`, `lesson-media`. | Kiểm tra với tệp thật, hạn mức tải xuống, dung lượng và quyền đọc. Khôi phục vào bucket riêng rồi thử phát/hiển thị. |
| Firebase Auth | Bảng tài khoản lưu liên kết UID. | Xác minh danh tính, trạng thái xóa và quy trình phục hồi tài khoản Firebase độc lập. |

Manifest chứa số dòng, thời điểm, checksum và số liệu đối soát. Bảo vệ manifest cùng bản mã hóa trong kho riêng có kiểm soát quyền ghi. Chỉ dùng bản từ nguồn tin cậy. Checksum phát hiện thay đổi của tệp so với manifest, không xác thực người gửi. Không đưa bản sao, tệp mật khẩu hay khóa riêng vào Git hoặc artifact CI.

## Cấu hình tác vụ hằng ngày

Chỉ áp dụng trên máy vận hành có kết nối PostgreSQL trực tiếp, kho riêng đã gắn và chính sách lưu giữ. Dùng `psql`, `pg_dump` tương thích máy chủ PostgreSQL 17, Node.js 24 và age. Công cụ sử dụng biến môi trường libpq riêng, không đọc `.env.local` của web.

1. Tạo khóa bằng `age-keygen` trên máy phục hồi. Giữ khóa riêng ngoài máy chạy lịch, kiểm tra mở được bản thử. Máy chạy lịch chỉ nhận khóa công khai.
2. Cấp tài khoản database phục vụ sao lưu có thể đọc đủ bảng, đọc `storage.buckets` và `storage.objects`, xuất snapshot và ghi trạng thái vào `hanami_private.backup_runs`. Dùng kết nối hỗ trợ hai phiên đồng thời cùng database. Tác vụ đặt `row_security=off` trong giao dịch đọc để PostgreSQL báo lỗi nếu RLS lọc hàng. Tùy chọn này không tự cấp thêm quyền.
3. Đặt cấu hình ngoài kho mã nguồn, ví dụ `/etc/hanami/backup.env`. Thay các giá trị mẫu trước khi dùng. Tệp `PGPASSFILE` chỉ cho tài khoản chạy lịch đọc, quyền 0600 trên Linux.

```ini
PGHOST=db.example.invalid
PGPORT=5432
PGDATABASE=postgres
PGUSER=backup_operator
PGSSLMODE=verify-full
PGSSLROOTCERT=/etc/hanami/db-ca.crt
PGPASSFILE=/etc/hanami/backup.pgpass
PGCONNECT_TIMEOUT=15
HANAMI_BACKUP_DIR=/mnt/hanami-backups
HANAMI_AGE_RECIPIENT=<khóa công khai age>
SUPABASE_URL=https://<project-ref>.supabase.co
HANAMI_STORAGE_KEY_FILE=/etc/hanami/storage.secret
```

   Dùng URL của **cùng dự án** với kết nối PostgreSQL. Tệp `storage.secret` chỉ chứa [khóa bí mật Supabase](https://supabase.com/docs/guides/api/api-keys) riêng cho máy chạy lịch, dạng `sb_secret_…`. Giới hạn quyền đọc tệp như `PGPASSFILE`. Khóa này có đặc quyền cao, giữ ngoài môi trường web, Git và log. Khi cả hai bucket trống, tác vụ không đọc khóa, vì vậy một lần chạy với kho trống chưa chứng minh được quyền tải tệp.

4. Cấu hình kho riêng có mã hóa, phân quyền và vòng đời 30 ngày cho cả bản cũ và phiên bản tệp. Có thể xem trước danh sách bản quá hạn bằng lệnh **chỉ đọc mặc định (dry-run)** `pnpm backup:retention -- --days=30`. Công cụ luôn giữ bản database hợp lệ mới nhất, danh sách xóa hợp lệ mới nhất, **và cặp phục hồi `(database, deletions)` tương thích mới nhất** (ưu tiên định dạng 2 có `storage.age`; nếu không có thì giữ cặp định dạng 1 và cảnh báo rõ). Công cụ bỏ qua tệp lạ và chỉ dọn `.partial` cũ hơn 24 giờ khi truyền `--apply`. Không tự chạy xóa bản thật khi chưa được phép.
5. **Tùy chọn A — Linux (systemd):** mẫu gồm [service](../ops/hanami-backup.service) và [timer](../ops/hanami-backup.timer). Xác minh tài khoản `hanami-backup`, đường dẫn Node, bản triển khai ở `/opt/hanami` và mount độc lập `/mnt/hanami-backups`. Service từ chối chạy khi kho chưa gắn. Sau khi cài unit trên máy được phép, chạy thử service một lần rồi mới bật timer.

```sh
systemctl daemon-reload
systemctl start hanami-backup.service
systemctl status hanami-backup.service
systemctl enable --now hanami-backup.timer
systemctl list-timers hanami-backup.timer
```

6. **Tùy chọn B — Windows (Task Scheduler):** sao chép [ops/backup.env.example](../ops/backup.env.example) ra **ngoài** thư mục dự án (ví dụ `C:\HanamiSecrets\backup.env`), điền cấu hình thật, bảo vệ quyền NTFS rồi chạy xem trước. Script đăng ký gọi qua [windows-run-backup.ps1](../ops/windows-run-backup.ps1) để xử lý an toàn đường dẫn có dấu cách/dấu nháy, truyền đúng exit code, không nhúng bí mật vào dòng lệnh và từ chối ghi đè lịch sẵn có trừ khi truyền `-Force`:

```powershell
powershell -ExecutionPolicy Bypass -File .\ops\windows-register-backup-task.ps1 -EnvFile "C:\HanamiSecrets\backup.env"
# Chỉ khi preflight backup PASS mới thêm -Apply để đăng ký lịch 03:00 hằng ngày:
powershell -ExecutionPolicy Bypass -File .\ops\windows-register-backup-task.ps1 -EnvFile "C:\HanamiSecrets\backup.env" -Apply -At "03:00"
```

Xem bảng so sánh chi phí và phương án (Windows, Linux, GitHub Actions, Supabase Pro) tại [DEPLOYMENT.md](./DEPLOYMENT.md#4-so-sánh-phương-án-sao-lưu-tự-động-ops-06).

7. **Bảo vệ và đối soát Firebase Auth (ngoài PostgreSQL):** `firebase auth:export` xuất danh sách tài khoản hiện có (chỉ định danh/hash mật khẩu, không có `deletion_requests`). Luôn mã hóa trực tiếp qua pipe sang `age` — không lưu tệp JSON plaintext trên ổ đĩa — và chạy công cụ đối soát sau khi khôi phục để bảo đảm không có tài khoản đã yêu cầu xóa còn tồn tại ("zombie UID"):

```sh
firebase auth:export - --format=json --project hanami-nihongo-xhpdij | age -r <khóa-công-khai-age> -o /secure/firebase-auth.age
# Đối soát (chỉ trả về số lượng và mã băm SHA-256, không in UID gốc hay email):
node scripts/backup/firebase-audit.mjs <firebase-export.json> <deleted-hashes.json>
```

Lịch mẫu chạy lúc 20:00 UTC, tương đương 03:00 giờ Việt Nam. Với môi trường đã nạp cấu hình, lệnh tương đương là `pnpm backup:daily`. Mỗi lần thành công trả tên hai thư mục `hanami-database-…` và `hanami-deletions-…`, mỗi thư mục có `backup.age` và `manifest.json`. Thư mục database định dạng 2 có thêm `storage.age`. Chỉ thư mục đã bỏ đuôi `.partial` mới sẵn sàng kiểm tra.

Danh sách tệp được đọc trong cùng snapshot với dữ liệu học. Sau khi kết thúc giao dịch, công cụ tải tuần tự từng tệp riêng tư qua HTTPS. Nếu thiếu bucket, bài đã xuất bản đang dùng tệp bị mất, tải lỗi, sai ETag, MIME hoặc số byte, lượt sao lưu thất bại. Kiểm tra nhật ký dịch vụ và chạy lại toàn bộ sau khi khắc phục. Không ghép tệp từ hai lượt khác nhau. Dự trù thêm khoảng một phần ba dung lượng dữ liệu tệp do mã hóa base64 trước khi mã hóa age.

## Đối soát và diễn tập bản được phép sử dụng

1. Chọn đúng phiên bản migration của bản sao. Lấy danh sách xóa mới nhất từ nguồn độc lập. Khi nguồn chính còn hoạt động, có thể xuất danh sách bổ sung bằng `pnpm backup:deletions`. Lệnh này không cập nhật thời gian sao lưu toàn bộ database.
2. Trên máy phục hồi riêng, đặt `HANAMI_AGE_IDENTITY` trỏ tới tệp khóa riêng. Chạy lệnh dưới đây với hai thư mục tương ứng.

```sh
pnpm backup:verify /secure/hanami-database-UUID /secure/hanami-deletions-UUID
```

3. Công cụ kiểm tra loại tệp, byte và SHA-256 trước khi giải mã. Chỉ phục hồi bằng `pg_restore --data-only --single-transaction` vào PostgreSQL mới trong Docker. Trong lúc nhập, tạm dừng trigger `initial_deck` để tránh tạo bộ mặc định trùng. So sánh số dòng, điểm bài đã chốt, nhật ký ôn và lịch thẻ tại cùng snapshot. Giữ đủ RAM cho database tạm.
4. Kiểm tra mốc danh sách xóa và tập UID đã băm của bản cũ. Nạp danh sách mới vào database cách ly **trước** khi gọi `public.reconcile_after_restore(issuer)`. Hàm chỉ nhận một tham số và đọc bảng `deletion_requests` tại đích. Gọi lại để kiểm tra không xóa thêm. Xác nhận không còn tài khoản khớp, phiên cũ hoặc dữ liệu cấp phiên cũ.
5. Kiểm tra `storage.verified`, `storage.objects` và `storage.bytes`. Mặc định chỉ giải mã tệp trong bộ nhớ, kiểm tra liên kết với checksum database, từng tên, kích thước, SHA-256 và tổng số tệp. Bản định dạng 1 chỉ phục hồi được PostgreSQL, trả `storage.verified: false`.
6. Nếu cần lấy tệp, truyền thêm đường dẫn tuyệt đối tới thư mục riêng đã tồn tại ngoài dự án trên ổ đĩa mã hóa. Sau khi đối soát thành công, dữ liệu **đã giải mã** nằm trong thư mục mới `hanami-media-UUID` với thư mục con theo bucket.

```sh
pnpm backup:verify /secure/hanami-database-UUID /secure/hanami-deletions-UUID /secure/rehearsal
```

7. Tác vụ hủy database tạm, không ghi lên Supabase, không chuyển lưu lượng và không tự đánh dấu bản thật là `verified`. Đối chiếu danh sách xóa đến lúc chuyển đổi, xử lý lại các yêu cầu thu hồi học liệu trước khi đưa tệp vào bucket riêng qua Storage API. Kiểm tra Firebase, thiết lập khóa phiên mới, thu dọn bản giải mã và tệp dở dang sau diễn tập. Nếu chưa xác minh được danh sách xóa mới nhất, tiếp tục khóa truy cập.

## Giám sát

Tác vụ hằng ngày ghi trạng thái `running`, `succeeded` hoặc `failed` loại `full`. Chỉ báo thành công sau khi lưu đủ PostgreSQL, Storage và danh sách xóa. `size_bytes` cộng dung lượng ba tệp mã hóa, `checksum_sha256` là checksum bản PostgreSQL, `row_counts.storage_objects` là số tệp. Firebase Auth vẫn nằm ngoài bản này.

Xem `/quan-tri/he-thong` và kiểm tra cả trạng thái service. `backup_health()` tính 24 giờ từ lúc bắt đầu lượt đầy đủ thành công gần nhất. Lượt chỉ sao lưu database hoặc Storage không kéo dài thời hạn. Giao diện quản trị đồng thời chạy `analyzeBackupHealth()` (`src/features/monitoring/backup-analysis.ts`) để cảnh báo tác vụ chạy treo quá 90 phút, lượt thất bại dừng giữa chừng (thiếu thời điểm kết thúc/mã lỗi), lượt báo thành công nhưng thiếu checksum/dung lượng, lần thất bại mới hơn bản thành công cuối cùng và bản mới chưa xác minh diễn tập phục hồi. Theo dõi lỗi service độc lập vì khi mất kết nối hoặc tiến trình bị dừng, database có thể chưa ghi nhận thất bại.

Để đóng OPS-06 cần xác minh lịch tự chạy vào kho riêng, bằng chứng diễn tập từ bản vận hành được phép, quy trình xóa và đối soát dịch vụ ngoài PostgreSQL. Mục tiêu mất tối đa 24 giờ dữ liệu và phục hồi trong 4 giờ chưa được đo trên hệ thống thật.
