# Sao lưu và phục hồi Hanami · OPS-06

**Tốc độ làm bài N3 · 01/01/2027.** Tác vụ `HanamiDailyBackup` 03:00 chạy `ops-06\runtime-n348` với 48 migration. Khi phục hồi, giữ `hanami_private.n3_pace` cùng các bài thi và buổi luyện nguồn, so số hàng và `n3_pace_digest`. Chỉ chấp nhận bản cũ thiếu dấu này khi bảng thời gian ở đích cách ly trống. Kho học liệu v1–v5 vẫn có bản mã hóa riêng.

**Lịch ôn thi N3 · 01/01/2027.** Trước đợt 15.8, tác vụ `HanamiDailyBackup` 03:00 dùng `ops-06\runtime-n347` với 47 migration. Đối chiếu số hàng và `n3_plan_digest` của `hanami_private.n3_plans`. Kiểm tra ngày thi, các thứ rảnh, ngày nghỉ riêng, trạng thái và phiên bản kế hoạch. Bản sao cũ thiếu dấu đối soát chỉ hợp lệ khi bảng kế hoạch tại đích phục hồi trống. Giữ các bản sao học liệu v1–v5 như hướng dẫn bên dưới.

**Năng lực N3 · 01/01/2027.** Trước đợt 15.7, lịch 03:00 của `HanamiDailyBackup` dùng `ops-06\runtime-n346` với 46 migration. Khôi phục `n3_drills` cùng các bài thi gốc. Đối chiếu số bản ghi và `n3_drill_digest` để kiểm tra cả lựa chọn, phiên bản, trạng thái và điểm. Nếu bản sao trước migration 46 chưa có dấu này, bảng luyện trên đích phải trống. Sau phục hồi, xác minh một buổi đang dở còn lựa chọn và chưa lộ khóa chấm. Không mở quyền luyện nếu thiếu một trong các kho v1–v5.

**Lời giải thi thử N3 · 30/12/2026.** Trước đợt 15.6, tác vụ `HanamiDailyBackup` 03:00 chạy `ops-06\runtime-n345` với 45 migration. Bản sao database có thêm bảng `n3_retries` và dấu kiểm. Giữ các gói mã hóa v1–v5 kèm tệp SHA-256. Phục hồi bốn gói trước theo hướng dẫn dưới. Giải mã `n3-v5.hanami.age` trong thư mục riêng và trỏ `HANAMI_N3_SOLUTIONS` tới tệp đã giải mã. Kiểm tra `node scripts/content/n3-storage.mjs --solutions` và kiểm thử năm gói với `HANAMI_N3_SESSIONS`, `HANAMI_N3_SUPPLEMENT`, `HANAMI_N3_ERRATA`, `HANAMI_N3_READING`, `HANAMI_N3_SOLUTIONS`. Sau khi xác nhận quyền nhập tạm v5 trên đích phục hồi, thêm `--stage` để nạp vào `n3-solutions`. So khớp 34 đối tượng theo `scripts/backup/n3.mjs` trước khi mở quyền học. Đối chiếu một lượt đã nộp và một lượt chưa nộp.

**Phần đọc 12/2020 · 30/12/2026.** Trước đợt 15.4, lịch Windows 03:00 chạy `ops-06\runtime-n344` với 44 migration. Cần giữ cả bốn gói mã hóa và dấu kiểm. Khi phục hồi, giải mã `n3-v4.hanami.age` vào tệp riêng, đặt `HANAMI_N3_READING`, chạy `node scripts/content/n3-storage.mjs --reading` rồi kiểm thử với v1–v3. Khôi phục v4 sau các bản trước vào bucket riêng `n3-reading`, dùng quyền nhập tạm và thêm `--stage`. Kiểm tra ba đối tượng trước khi mở quyền học. `HANAMI_N3_REVISED` là tệp luyện cá nhân chứa cả hai đợt sửa, không dùng để nhập vào kho gốc.

**Đính chính N3 · 30/12/2026.** Trước đợt 15.3, tác vụ `HanamiDailyBackup` 03:00 dùng `ops-06\runtime-n343` với 43 migration. Khi phục hồi, giữ đủ ba bản mã hóa v1, v2, v3 cùng tệp `.sha256` ngoài Git. Giải mã `n3-v3.hanami.age` vào tệp riêng, đặt `HANAMI_N3_ERRATA` và chạy `node scripts/content/n3-storage.mjs --errata`. Phục hồi **sau v1 và v2** vào bucket riêng `n3-errata` với quyền nhập tạm cho phiên bản 3. Chạy lệnh trên kèm `--stage` để đọc lại và kiểm tra sáu đối tượng trước khi mở học. Đối chiếu quyền gốc và hạn dùng trước khi chuyển trạng thái. Không thay thế tệp v1. Thiếu v3 sẽ ảnh hưởng cả việc mở lại các lượt đã chấm với v3.

**Thi thử 29 kỳ · 29/12/2026.** Trước đợt 15.2, tác vụ `HanamiDailyBackup` 03:00 dùng `ops-06\runtime-n342` với 42 migration. Kho v1 và phần bổ sung v2 dùng hai bản mã hóa độc lập. Khi chuyển máy cần mang theo cả `n3-v2.hanami.age` và tệp `.sha256` cùng tên ngoài Git. Dùng age giải mã vào tệp riêng và trỏ `HANAMI_N3_SUPPLEMENT` tới tệp này. Chạy `node scripts/content/n3-storage.mjs --supplement` rồi kiểm thử cùng gói v1. Khi khôi phục kho riêng v2, dùng quyền tạm như v1 với version 2 và bucket `n3-exam`, chạy lại lệnh thêm `--stage`. Xác minh 65 đối tượng trước khi mở học. Tác vụ hằng ngày đối chiếu tên, kích thước và dấu kiểm tra từng bản mã hóa. Không đưa tệp rõ hoặc khóa vào kho mã.

**Kho N3 theo kỳ · 29/12/2026.** Trước đợt 15.1, tác vụ Windows `HanamiDailyBackup` 03:00 dùng `ops-06\runtime-exam41` với 41 migration. Bản sao hằng ngày chứa bài dở, hồ sơ quyền và lịch sử thi thử. `exam_digest` kiểm toàn bộ bản ghi `hanami_private.n3_exams`, kể cả hạn và đáp án. Chỉ chấp nhận bản cũ thiếu dấu này khi bảng thi thử ở đích phục hồi cách ly trống. Kho bất biến có bản sao riêng để tránh tốn khoảng 9 GB lưu lượng tải xuống mỗi tháng. Khi kho mở, tác vụ so danh mục tên và kích thước trên Storage với v1 và kiểm SHA-256 bản mã hóa trên đĩa. Đây là kiểm tra siêu dữ liệu, không tải lại nội dung kho N3 mỗi ngày.

1. Lưu bản gốc v1 ngoài Git. Dùng age mã hóa cho khóa khôi phục của OPS-06, đặt `n3-v1.hanami.age` và tệp `.sha256` đi kèm trong `HANAMI_BACKUP_DIR`. Tệp kiểm tra chứa SHA-256 chữ thường của bản mã hóa. Thử giải mã và kiểm tra SHA-256 bản rõ bằng `node scripts/content/n3-storage.mjs` với `HANAMI_N3_SESSIONS` trỏ đến gói. Hai tệp tĩnh nằm ngoài vòng dọn bản sao hằng ngày, cần sao chép riêng khi chuyển máy.
2. Khi phục hồi môi trường mới, chạy migration, khôi phục dữ liệu và cấu hình khóa phát phiên theo quy trình OPS-06. Giữ ứng dụng đóng. Đặt hồ sơ `jlpt-n3-periods` v1 đã được duyệt ở `scope=private`, `expires_at` là thời điểm kết thúc nhập ngắn hạn, lưu lại hạn phát hành thật để đặt lại sau khi nhập. Không mở lại hồ sơ bị thu hồi.
3. Dùng biến máy chủ của đúng môi trường đích và chạy `node scripts/content/n3-storage.mjs --stage` trên tệp đã giải mã. Tiện ích không ghi đè, đọc lại và so SHA-256 từng đối tượng. Chỉ chuyển về `study` sau khi kiểm đủ 1.160 tệp và điều kiện phát hành. Thử bài đọc, nghe, nộp, quyền khách và sao lưu trên đích. Tác vụ `verify-latest` phục hồi dữ liệu động và 114 tệp tại thời điểm phát hành, không tự đưa gói tĩnh vào Storage.

**Trước khi mở kho theo kỳ.** Tác vụ Windows `HanamiDailyBackup` lúc 03:00 từng dùng `ops-06\runtime-jlpt39` với 39 migration. Mã phân loại nằm trong migration 39, cấu hình bộ lọc nằm trong bảng lượt làm bài đã được sao lưu. Không có bảng hoặc bucket mới. Ngày 29/12/2026 đã phục hồi cách ly hai bản lúc 03:00 (38) và 03:15 (39), mỗi bản đủ 114 tệp. Khi cần phục hồi bản trước nâng cấp, sử dụng đúng bộ migration đi kèm phiên bản đó.

**Sao lưu XP, đợt 13.9.** Bản sao mã hóa bao gồm `quiz_xp` với số dòng và dấu kiểm tra `rewards_digest`. Bảng ghế phòng tạm `quiz_seats` không được sao lưu hoặc phục hồi. Bản cũ thiếu dấu kiểm tra chỉ hợp lệ nếu sổ XP trống và chưa có bộ nào vượt mã 31679. Diễn tập phục hồi 19 XP và mã 31680 phiên bản 3. Khi chuyển lịch, kiểm tra lại `verify-latest` và `pnpm backup:status`.

**Tủ đồ theo tài khoản, đợt 13.8.** Tác vụ trước đây dùng `ops-06\runtime-festival37` với 37 migration. Dùng lược đồ 37 khi phục hồi mã trang phục trên 2999. Dữ liệu tủ đồ nằm trong bản sao mã hóa của bảng tài khoản. Khi phục hồi cách ly, kiểm tra `wardrobe_digest` trên mã tài khoản, bộ đã lưu và phiên bản. Chỉ chấp nhận bản cũ thiếu trường đối soát nếu cả hai cột mới đều bằng 0. Bài diễn tập dùng bộ 31679, phiên bản 3 để phát hiện lỗi khôi phục về mặc định.

**Phòng thi, đợt 13.5.** Tác vụ trước đây dùng `ops-06\runtime-classroom35` với 35 migration. Migration mới cập nhật các hàm điều phối. Báo cáo và lượt đã lưu vẫn nằm trong `quiz_reports`, `quiz_runs` và `quiz_run_answers`. Giữ trường thời gian xem khi có, chấp nhận bản cũ thiếu trường này. Phòng PIN và phiên chữa tạm thời không được phục hồi. Tệp Excel được tạo lại khi chủ phòng tải báo cáo.

**Lượt làm quiz, đợt 13.4.** Trước đó tác vụ 03:00 dùng `ops-06\runtime-journal34` với 34 migration. Kiểm tra số dòng `quiz_runs`, `quiz_run_answers` và ba dấu kiểm tra trong `journal` cho hai bảng cùng các khoảng thời gian của `attempt_items`. Bản trước đợt 13.4 chỉ được thiếu trường này khi chưa có lượt mới và chưa ghi khoảng đo.

**Nhập quiz, đợt 13.3.2.** Trước đó tác vụ 03:00 chạy từ `ops-06\runtime-bulk33` với 33 migration. Dùng bộ này để phục hồi bản chứa quiz trên 10 câu. Phiên bản 32 có thể từ chối các bản nháp mới. Tệp nhập gốc chỉ được đọc trong trình duyệt. Bản sao lưu bao gồm dữ liệu quiz đã lưu.

**Phòng dài, đợt 13.3.1.** Trước đó tác vụ 03:00 chạy từ `ops-06\runtime-rounds32` với 32 migration. Báo cáo cuối trận vẫn nằm trong `quiz_reports` và được kiểm tra khi phục hồi. Phòng đang chơi, mã PIN và đáp án chưa chốt thuộc bảng tạm `live_rooms` không nằm trong bản sao.

**Bài giao, đợt 13.3.** Trước đó tác vụ 03:00 dùng `ops-06\runtime-assignments31` với 31 migration. Bảng `quiz_assignments` lưu câu, hạn, biệt danh và tiến độ. Bản mã hóa kiểm tra số dòng cùng dấu `assignment_digest` của toàn bộ bảng. Nếu phục hồi bản cũ, chỉ chấp nhận thiếu trường này khi bảng trống. Xóa tài khoản chủ sẽ xóa các bài do tài khoản đó giao.

**Quiz và báo cáo, đợt 13.2.** Trước đó tác vụ 03:00 dùng `ops-06\runtime-studio30` với 30 migration. Hai bảng `quiz_sets` và `quiz_reports` nằm trong bản mã hóa. Trường `studio` lưu hai dấu đối soát toàn bộ dòng theo thứ tự id. Đọc được bản cũ nếu cả hai bảng mới đều trống khi nạp. Đã chạy diễn tập với quiz, báo cáo và truy hồi yêu cầu xóa tài khoản.

**Phòng quiz ngày 28/12/2026.** Bảng `hanami_private.live_rooms` có trong danh sách kiểm tra schema nhưng không được cấp cho vai trò sao lưu. Mỗi phòng chỉ dùng trong phiên. Khi phục hồi, migration tạo lại bảng rỗng và trình kiểm tra từ chối nếu có bất kỳ phòng cũ nào. Cả bản trước và sau nâng cấp đã phục hồi cách ly với 114 đối tượng Storage.

**Cây bộ thẻ ngày 28/12/2026.** Trường `deck_tree` đối chiếu các bộ và quan hệ cha–con, thời điểm chuyển thẻ vào thùng rác và lô nhập. Bản sao trước migration 26 không có trường này và cũng không chứa cột `import_batch` trong dấu kiểm tra ghi chú. Kiểm tra phục hồi sẽ từ chối dữ liệu cây mới thiếu đối soát.

Xóa vĩnh viễn có hiệu lực trên dữ liệu đang dùng. Bản sao đã mã hóa từ trước vẫn theo lịch lưu giữ hiện hành. Trước khi mở lại dịch vụ sau phục hồi phải đối chiếu thay đổi sau thời điểm chụp, gồm các thẻ đã xóa vĩnh viễn. Sổ xóa tài khoản không theo dõi từng thẻ riêng lẻ.

**Đợt 12.7–12.8 ngày 27/12/2026.** Trước đó tác vụ 03:00 chạy từ `ops-06\runtime-wave128` với 25 migration. Đối chiếu thêm `media_folders`, `media_items` và `media_shares` trong trường `sharing`. Kiểm thử phục hồi có cả cây thư mục, liên kết và yêu cầu xóa. Khi phục hồi bản cũ lên môi trường có người dùng, giữ trang chia sẻ đóng cho tới khi đối chiếu các lần thu hồi và thay đổi quyền sau thời điểm sao lưu. Nếu không có lịch sử đáng tin cậy, vô hiệu hóa toàn bộ liên kết đã phục hồi trước khi mở lại. Không đưa mã xác minh hoặc khóa máy chủ vào tài liệu kiểm thử. Đổi LOGIN_SECRET làm mất hiệu lực URL cũ, cần thu hồi và tạo lại liên kết.

**Bản trước** dùng `runtime-wave12-r2` với 23 migration. Giữ lại `runtime-wave11`, `runtime-wave10` và `runtime-course21` cho bản trước. Đối soát thêm vị trí từ, tiến độ bộ từ, lịch học theo tài khoản (`course_digest`) và liên kết phụ đề trong ghi chú. Với ghi chú chưa có đoạn nghe, bỏ trường rỗng khi tính dấu kiểm tra để đọc được bản sao trước migration 22. Khi phục hồi, đối chiếu `notes_digest` trên toàn bộ ghi chú, gồm nhãn, nội dung điền khuyết, mã âm thanh và ảnh WebP. Vẫn đọc được bản đợt 9 trước khi có các trường này. Bảng `hanami_private.review_presets` có quyền SELECT và chính sách riêng cho vai trò sao lưu. Ở đợt 9, đối chiếu 34 bảng bằng `backup_coverage()` trong cùng snapshot. Tệp mô tả có thêm `srs` với bốn giá trị kiểm tra cấu hình, liên kết bộ, thẻ và sự kiện gồm cả lượt đã hủy. Dữ liệu thật và khóa không nằm trong Git.

Từ migration 23, đối chiếu thêm `personal_media`, `media_exports`, `resource_rights` và tệp riêng tư dạng `<uuid>_<số phần>.bin`. Nguồn đã nhập xong phải có đủ số phần đúng kích thước. Không ghép các phần từ hai lần sao lưu. Khi giải nén, công cụ kiểm tra toàn bộ tệp nhưng chỉ ghi các phần riêng tư còn nguồn sau khi áp dụng sổ yêu cầu xóa. Bỏ qua nguồn đang xóa hoặc đã hủy. Trước khi mở lại, kiểm tra số phần, SHA-256, quyền riêng tư của bucket và chủ sở hữu. Bản trước migration 23 được đọc khi không có dữ liệu thư viện mới. Thư mục `.partial` là lượt chưa hoàn thành, không dùng để phục hồi.

Khi phục hồi bản trước đợt 9, công cụ nhận biết danh mục cũ, kiểm tra số dòng và dấu vân tay gốc, yêu cầu bảng cấu hình trống và áp dụng giá trị mặc định cho cột mới. Bản mới bắt buộc có thông tin đối soát FSRS nếu có bảng cấu hình. Khi triển khai máy mới, chạy `pnpm backup:sql`, `pnpm backup:drill` và thử phục hồi bản cũ vào Docker rồi mới chuyển tác vụ. Sau khi đổi, chạy lại lịch và `verify-latest`.

**Đã bật lịch Windows trên máy vận hành ngày 26/12/2026.** Tác vụ `HanamiDailyBackup` chạy lúc 03:00 giờ Việt Nam, dùng phiên Windows của chủ máy, không cần quyền quản trị. Đã chạy qua Task Scheduler và phục hồi bản thật vào PostgreSQL cách ly. Sau khi nhập [lô N5](./CONTENT_STATUS.md), đã phục hồi đầy đủ 10 bản nháp và 52 WAV thật trong `lesson-audio` (8.741.736 byte). Bucket `lesson-media` trống. Sau xuất bản, bản lúc 10:41:47 đã được xác minh lúc 10:42:40 giờ Việt Nam. Đã so khớp 10 phiên bản đã xuất bản, 50 câu hỏi, 10 nhật ký duyệt, 2 tài khoản, 1 quyền quản trị và 52 WAV khi phục hồi trong Docker.

## Kiểm tra trên máy chạy lịch

- Chạy `pnpm backup:status`. Kết quả cần có `ok: true` và `verified: true`. Thời gian in theo UTC. Lệnh đối chiếu lịch, lần chạy thành công gần nhất, tuổi bản sao tối đa 24 giờ, checksum tệp cục bộ và dấu xác minh phục hồi trong 30 ngày trên Supabase. Chỉ dùng kết nối đọc. Các giai đoạn báo lỗi là `configuration`, `schedule`, `archive` và `database`.
- Dùng `pnpm release:check -- --live-backup` để đối chiếu khi kiểm tra phát hành. Lệnh mặc định chạy ngoại tuyến và không xác nhận trạng thái phục hồi trên máy chủ.
- Máy cần bật, còn phiên Windows đăng nhập, ổ lưu sẵn sàng và kết nối IPv6 đến Supabase. Có thể khóa màn hình. Task Scheduler chạy bù khi có thể và thử lại tối đa 3 lần cách nhau 15 phút nếu tác vụ lỗi. Nếu mất mạng hoặc tắt máy quá lâu, bản mới nhất có thể cũ hơn 24 giờ. Không có máy chủ thứ hai chạy thay.
- Dữ liệu mã hóa ở `D:\HanamiBackups`. Thư mục riêng `%LOCALAPPDATA%\Hanami\ops-06` chứa cấu hình, mật khẩu PostgreSQL, CA, bản mã chạy lịch và nhật ký mã thoát `hanami-backup-task.log`. Khóa riêng trong `%LOCALAPPDATA%\Hanami\recovery\hanami-recovery.key` chỉ cần khi phục hồi. Cả ba thư mục đã giới hạn quyền NTFS theo tài khoản Windows hiện tại.
- **Sao chép khóa phục hồi vào kho bí mật ngoại tuyến riêng** và lưu thêm bản mã hóa trên thiết bị độc lập. Mất máy có thể làm mất cả khóa và dữ liệu vì hiện chúng ở cùng máy. Không gửi khóa qua chat, lưu trong Git, để cạnh thư mục bản mã hóa hoặc chép vào ứng dụng web.
- Hằng ngày sau khi sao lưu thành công, cấu hình `HANAMI_BACKUP_RETENTION_DAYS=30` dọn các bản đủ điều kiện quá 30 ngày. Cặp phục hồi gần nhất được bảo vệ. Kiểm tra riêng bản lỗi hoặc tệp bị bỏ qua. Không đặt tài liệu khác trong kho.

Trong PowerShell, kiểm tra lịch và yêu cầu chạy ngay nếu cần. Sau khi tác vụ kết thúc, chạy lệnh kiểm tra trạng thái.

```powershell
Get-ScheduledTaskInfo -TaskName HanamiDailyBackup
Start-ScheduledTask -TaskName HanamiDailyBackup
```

Để diễn tập lại trên máy này, bật Docker Desktop và chạy các lệnh sau. Bản chạy lịch được giữ cố định ngoài Git. `verify-latest` chọn cặp đầy đủ mới nhất, chỉ phục hồi vào Docker và ghi xác nhận vào nhật ký Supabase khi khớp checksum của lần chạy. Không ghi dữ liệu phục hồi vào hệ thống thật.

```powershell
$base = Join-Path $env:LOCALAPPDATA 'Hanami'
$ops = Join-Path $base 'ops-06'
$env:HANAMI_AGE_IDENTITY = Join-Path $base 'recovery\hanami-recovery.key'
try {
  node --env-file="$ops\backup.env" "$ops\runtime-jlpt39\scripts\backup\cli.mjs" verify-latest
} finally {
  Remove-Item Env:\HANAMI_AGE_IDENTITY -ErrorAction SilentlyContinue
}
pnpm backup:status
```

Thử lại ít nhất mỗi 30 ngày, sau khi có tệp thật và sau thay đổi lược đồ. Nếu Supabase đang ngừng hoạt động, dùng lệnh `verify` ngoại tuyến với cặp thư mục đã xác định bên dưới. Lưu phiên bản mã và migration tương ứng với từng bản sao. Tác vụ không tự cập nhật khi chuyển nhánh Git. Để nâng cấp, dùng [windows-stage-backup.ps1](../ops/windows-stage-backup.ps1) với `-Destination` là thư mục mới trong vùng riêng. Xác minh bộ mới, giữ lại bộ cũ, đăng ký lại lịch với mã mới và chạy thử trước khi bỏ bộ cũ. Giữ đường dẫn `runtime-wave12-r2` tương ứng ở các lệnh trên.

## Chạy thử bằng dữ liệu mẫu

Dùng Node.js 24, pnpm, Docker chạy Linux containers và [age](https://github.com/FiloSottile/age/releases) gồm `age` và `age-keygen`. Trên Windows có thể đặt hai tệp thực thi tại `%LOCALAPPDATA%\Hanami\tools\age-v1.4.0` hoặc dùng PATH. Lần đầu cần mạng để tải image Supabase PostgreSQL 17.12 đã cố định digest trong [sandbox.mjs](../scripts/backup/sandbox.mjs).

```sh
pnpm backup:preflight -- --mode=drill
pnpm backup:sql
pnpm backup:drill
```

Kiểm tra toàn bộ điều kiện sao lưu thật (gồm `pg_dump`/`pg_restore`/`psql` 17+, TLS, khóa `age`, khóa Storage và dung lượng kho sao lưu) bằng `pnpm backup:preflight -- --mode=all`. Lệnh chỉ đọc và không in mật khẩu hay khóa bí mật.

- Lệnh `backup:sql` tạo PostgreSQL tạm, áp dụng các migration từ đầu rồi chạy bảy bộ SQL và ca hoàn tác đồng thời với `ON_ERROR_STOP`.
- Lệnh sau tạo khóa age tạm, hai học viên giả, hai lượt ôn, hai kết quả quiz và một bài học dùng chung. Tác vụ thử cả thất bại và thành công, kiểm tra `backup_health()`, ghi nhận một yêu cầu xóa **sau** mốc sao lưu, rồi phục hồi trong container khác.
- Kết quả hợp lệ có `ok: true`, `fixture: true`, `submitted: 2`, `reviews: 2`, `purged_count: 1`, `storage.verified: true` và `storage.objects: 2`. Ca thử kiểm tra điểm của người còn lại, chặn đăng nhập UID đã xóa, bảo toàn bài dùng chung, so từng byte của hai tệp và từ chối tệp bị sửa. Hai chuỗi byte thử không dùng để đánh giá chất lượng hình hoặc tiếng.
- Mỗi container chạy PostgreSQL trên tmpfs, không mở TCP, không gắn thư mục máy chủ và không nối mạng. Các bảng phụ thuộc của Auth và Storage được mô phỏng tối thiểu. Công cụ thu dọn container, khóa thử và tệp tạm khi hoàn tất. Nếu tiến trình bị buộc dừng, kiểm tra container có tên bắt đầu bằng `hanami-drill-` và thư mục tạm của chính lượt đó.

## Phạm vi bảo vệ

| Thành phần | Tác vụ hiện có | Phần cần triển khai khi vận hành |
| --- | --- | --- |
| PostgreSQL | Dữ liệu 28 bảng thuộc `public` và `hanami_private` (gồm 6 bảng Kho học liệu & Nhập hàng loạt từ migration 11–14). Loại dữ liệu phiên và khóa cấp phiên. Khôi phục lược đồ từ migration. | Lưu phiên bản mã nguồn tương ứng từng đợt. Kiểm tra quyền đọc mọi hàng, không sao lưu một phần do RLS. |
| Yêu cầu xóa | Một tệp mã hóa độc lập, xuất sau bản dữ liệu. Có lệnh xuất lại riêng. | Duy trì bản mới nhất ngoài miền sự cố của database. Kiểm tra không mất yêu cầu giữa hai lần xuất. |
| Storage | `storage.age` chứa dữ liệu, bucket, tên, MIME, kích thước, ETag và SHA-256 từng tệp trong `lesson-audio`, `lesson-media`, `private-library`. | Theo dõi hạn mức tải xuống, dung lượng và quyền đọc khi kho tăng. Khôi phục vào bucket riêng rồi thử phát/hiển thị. |
| Firebase Auth | Bảng tài khoản lưu liên kết UID. | Xác minh danh tính, trạng thái xóa và quy trình phục hồi tài khoản Firebase độc lập. |

Manifest chứa số dòng, thời điểm, checksum và số liệu đối soát. Bảo vệ manifest cùng bản mã hóa trong kho riêng có kiểm soát quyền ghi. Chỉ dùng bản từ nguồn tin cậy. Checksum phát hiện thay đổi của tệp so với manifest, không xác thực người gửi. Không đưa bản sao, tệp mật khẩu hay khóa riêng vào Git hoặc artifact CI.

## Cấu hình tác vụ hằng ngày

Chỉ áp dụng trên máy vận hành có kết nối PostgreSQL trực tiếp, kho riêng đã gắn và chính sách lưu giữ. Dùng `psql`, `pg_dump` tương thích máy chủ PostgreSQL 17, Node.js 24 và age. Công cụ sử dụng biến môi trường libpq riêng, không đọc `.env.local` của web.

1. Tạo khóa bằng `age-keygen` trên máy phục hồi. Giữ khóa riêng ngoài máy chạy lịch, kiểm tra mở được bản thử. Máy chạy lịch chỉ nhận khóa công khai.
2. Cấp tài khoản database phục vụ sao lưu có thể đọc đủ bảng, đọc `storage.buckets` và `storage.objects`, xuất snapshot và ghi trạng thái vào `hanami_private.backup_runs`. Dùng kết nối hỗ trợ hai phiên đồng thời cùng database. Vai trò `hanami_backup_role` được tạo ở trạng thái `NOLOGIN` bởi migration 16. Khi cài mới, chủ database dùng `\password hanami_backup_role` trong psql để đặt mật khẩu riêng, sau đó bật `ALTER ROLE hanami_backup_role LOGIN`. Không lưu mật khẩu vào migration. Vai trò này dùng `--enable-row-security` và đối soát số dòng với `backup_coverage()` trước khi ghi. Các kết nối cũ dùng `row_security=off` để báo lỗi khi bị lọc.
3. Đặt cấu hình ngoài kho mã nguồn, ví dụ `/etc/hanami/backup.env`. Thay các giá trị mẫu trước khi dùng. Tệp `PGPASSFILE` chỉ cho tài khoản chạy lịch đọc, quyền 0600 trên Linux.

```ini
PGHOST=db.example.invalid
PGPORT=5432
PGDATABASE=postgres
PGUSER=hanami_backup_role
PGSSLMODE=verify-full
PGSSLROOTCERT=/etc/hanami/db-ca.crt
PGPASSFILE=/etc/hanami/backup.pgpass
PGCONNECT_TIMEOUT=15
HANAMI_BACKUP_DIR=/mnt/hanami-backups
HANAMI_AGE_RECIPIENT=<khóa công khai age>
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<khóa công khai dự án>
```

   Với vai trò này, đặt `PGHOST=db.<project-ref>.supabase.co` và `SUPABASE_URL=https://<project-ref>.supabase.co` cùng dự án. Cho phép đọc ba bucket bằng khóa công khai kết hợp mã ngẫu nhiên theo lượt. Mã hết hạn khi tác vụ kết thúc hoặc sau một giờ. Không cần `service_role`. Nếu dùng cơ chế cũ với một vai trò khác, cấu hình riêng `HANAMI_STORAGE_KEY_FILE` chứa khóa `sb_secret_…` được bảo vệ như tệp mật khẩu.

4. Cấu hình kho riêng có mã hóa, phân quyền và vòng đời 30 ngày cho cả bản cũ và phiên bản tệp. Có thể xem trước danh sách bản quá hạn bằng lệnh **chỉ đọc mặc định (dry-run)** `pnpm backup:retention -- --days=30`. Công cụ luôn giữ bản database hợp lệ mới nhất, danh sách xóa hợp lệ mới nhất, **và cặp phục hồi `(database, deletions)` tương thích mới nhất** (ưu tiên định dạng 2 có `storage.age`; nếu không có thì giữ cặp định dạng 1 và cảnh báo rõ). Công cụ bỏ qua tệp lạ và chỉ dọn `.partial` cũ hơn 24 giờ khi truyền `--apply`. Chỉ bật tự dọn trong kho riêng dành cho tác vụ này. Khi không có biến cấu hình 30 ngày, lệnh `daily` không dọn bản cũ.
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

7. Lệnh `verify` ngoại tuyến hủy database tạm, không ghi lên Supabase, không chuyển lưu lượng và không tự đánh dấu bản thật là `verified`. Đối chiếu danh sách xóa đến lúc chuyển đổi, xử lý lại các yêu cầu thu hồi học liệu trước khi đưa tệp vào bucket riêng qua Storage API. Kiểm tra Firebase, thiết lập khóa phiên mới, thu dọn bản giải mã và tệp dở dang sau diễn tập. Nếu chưa xác minh được danh sách xóa mới nhất, tiếp tục khóa truy cập.

## Giám sát

Tác vụ hằng ngày ghi trạng thái `running`, `succeeded` hoặc `failed` loại `full`. Chỉ báo thành công sau khi lưu đủ PostgreSQL, Storage và danh sách xóa. `size_bytes` cộng dung lượng ba tệp mã hóa, `checksum_sha256` là checksum bản PostgreSQL, `row_counts.storage_objects` là số tệp. Firebase Auth vẫn nằm ngoài bản này.

Xem `/quan-tri/he-thong` và kiểm tra cả trạng thái service. `backup_health()` tính 24 giờ từ lúc bắt đầu lượt đầy đủ thành công gần nhất. Lượt chỉ sao lưu database hoặc Storage không kéo dài thời hạn. Giao diện quản trị đồng thời chạy `analyzeBackupHealth()` (`src/features/monitoring/backup-analysis.ts`) để cảnh báo tác vụ chạy treo quá 90 phút, lượt thất bại dừng giữa chừng (thiếu thời điểm kết thúc/mã lỗi), lượt báo thành công nhưng thiếu checksum/dung lượng, lần thất bại mới hơn bản thành công cuối cùng và bản mới chưa xác minh diễn tập phục hồi. Theo dõi lỗi service độc lập vì khi mất kết nối hoặc tiến trình bị dừng, database có thể chưa ghi nhận thất bại.

Đã xác nhận phục hồi cách ly từ bản vận hành. Thời gian lấy lại toàn hệ thống sau sự cố, khả năng phục hồi Firebase Auth và mục tiêu mất tối đa 24 giờ dữ liệu khi máy tắt dài ngày vẫn cần đánh giá riêng.
