# Danh sách công việc cho web học tiếng Nhật

[Đặc tả 2.0](./docs/Dac-ta-web-hoc-tieng-Nhat.md) có 164 yêu cầu. Đến đợt 14 đã đánh dấu 81 mục, gồm 45/45 P0, 28/84 P1 và 8/35 P2. Xem [lộ trình đề xuất](#waves-v2). Đánh dấu sau khi hoàn tất triển khai và kiểm tra cả trường hợp thành công lẫn trường hợp biên. Các mục đã được sắp theo quan hệ phụ thuộc.

## P0 / A · Tài khoản và học liệu (5)

Đăng nhập, chọn mục tiêu, kiểm tra quyền và xuất bản được gói dữ liệu thử.

- [x] [ACC-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#acc-02) Đăng nhập bằng email
- [x] [ACC-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#acc-03) Chọn mục tiêu ban đầu — Cần ACC-02
- [x] [ACC-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#acc-06) Phân quyền dữ liệu — Cần ACC-02
- [x] [CMS-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cms-01) Nhập học liệu có cấu trúc — Cần ACC-06
- [x] [CMS-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cms-02) Kiểm tra và xuất bản — Cần CMS-01

Đã kiểm tra năm yêu cầu của bước A với Firebase Auth và Supabase. Xem [phạm vi nghiệm thu](./docs/PROGRESS.md#p0a). Chưa gửi thư tới hộp thư cá nhân hay phát hành bản Gọi món.

## P0 / B · Học một bài (12)

Mở bài, nghe câu, tra từ, đổi cỡ chữ và tiếp tục sau khi tải lại.

- [x] [ACC-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#acc-05) Tùy chọn chữ Nhật — Cần ACC-02
- [x] [PLN-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-02) Danh sách bài theo cấp — Cần ACC-03, CMS-02
- [x] [VOC-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#voc-01) Tìm bằng tiếng Nhật hoặc Việt — Cần CMS-02
- [x] [GRM-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#grm-01) Trang mẫu ngữ pháp — Cần CMS-02
- [x] [OPS-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#ops-01) Đo thời gian hoạt động — Cần ACC-02
- [x] [KAN-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#kan-01) Bảng chữ tương tác — Cần CMS-02, ACC-05
- [x] [VOC-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#voc-02) Xem nghĩa trong ngữ cảnh — Cần VOC-01
- [x] [LES-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#les-01) Bài học theo từng bước — Cần PLN-02
- [x] [VOC-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#voc-03) Tra ngay trong câu — Cần VOC-02, LES-01
- [x] [LES-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#les-02) Lưu chỗ học dở — Cần LES-01
- [x] [LES-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#les-03) Ẩn và hiện bản dịch — Cần LES-01, ACC-05
- [x] [MED-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#med-01) Nghe theo câu có sẵn — Cần LES-01

Đã kiểm tra 12 chức năng bước B. [Phạm vi kiểm thử và giới hạn học liệu](./docs/PROGRESS.md#p0b) ghi rõ các ca dùng kho thử. Chưa xuất bản bản nháp Gọi món.

## P0 / C · Ghi nhớ (8)

Lưu 水, lật thẻ, chấm và kiểm tra lại hạn ôn trên thiết bị khác.

- [x] [DEK-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#dek-01) Tổ chức bộ thẻ — Cần ACC-06
- [x] [DEK-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#dek-02) Tạo và sửa ghi chú — Cần DEK-01
- [x] [DEK-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#dek-03) Phát hiện trùng — Cần DEK-02
- [x] [SRS-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-01) Hàng đợi ôn tập — Cần DEK-02
- [x] [VOC-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#voc-04) Lưu từ kèm câu gốc — Cần VOC-03, DEK-03
- [x] [SRS-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-02) Lật và tự đánh giá — Cần SRS-01
- [x] [SRS-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-03) Ghi lịch mới bằng FSRS — Cần SRS-02
- [x] [SRS-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-04) Giới hạn thẻ mới — Cần SRS-03

Đã kiểm tra 8 chức năng bước C. Xem [kết quả T04–T06, hai phiên đăng nhập và phạm vi dùng học liệu thử](./docs/PROGRESS.md#p0c).

## P0 / D · Làm bài và sửa sai (10)

Nộp quiz mẫu, xem giải thích, mở lỗi và luyện lại bằng lượt mới.

- [x] [QUI-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#qui-01) Tạo bài luyện nhanh — Cần CMS-02
- [x] [QUI-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#qui-02) Câu hỏi một đáp án — Cần QUI-01
- [x] [KAN-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#kan-02) Luyện nhận mặt chữ — Cần KAN-01, QUI-02
- [x] [GRM-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#grm-02) Bài tập trợ từ — Cần GRM-01, QUI-02
- [x] [QUI-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#qui-03) Nộp và xem lời giải — Cần QUI-02
- [x] [LES-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#les-04) Kiểm tra cuối bài — Cần LES-02, QUI-03
- [x] [JLT-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-01) Bài luyện N5 rút gọn — Cần QUI-03
- [x] [ERR-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#err-01) Ghi lỗi tự động — Cần QUI-03
- [x] [ERR-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#err-02) Mở lại lời giải — Cần ERR-01, VOC-04
- [x] [ERR-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#err-03) Luyện lại câu sai — Cần ERR-01

Đã hoàn tất 10 chức năng bước D (tổng cộng 35/45 yêu cầu P0). Xem [bằng chứng kiểm thử, ảnh giao diện và lưu ý áp dụng migration trên Supabase](./docs/PROGRESS.md#p0d).

## P0 / E · Sẵn sàng mở thử (10)

Kết nối Hôm nay, thống kê, xử lý lỗi mạng, xóa dữ liệu và thử phục hồi.

- [x] [ACC-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#acc-08) Xóa tài khoản — Cần ACC-06
- [x] [PLN-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-01) Việc tiếp theo — Cần SRS-01, ERR-01, LES-02
- [x] [PLN-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-05) Tiến độ trong ngày — Cần OPS-01, ACC-03
- [x] [ERR-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#err-05) Thống kê theo kỹ năng — Cần ERR-01
- [x] [CMS-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cms-06) Báo lỗi học liệu — Cần CMS-02
- [x] [CMS-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cms-07) Đính chính và thu hồi — Cần CMS-02
- [x] [OPS-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#ops-02) Tiếp tục trên thiết bị khác — Cần SRS-03, LES-02
- [x] [OPS-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#ops-03) Hiển thị trạng thái lưu — Cần QUI-03, SRS-03
- [x] [OPS-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#ops-08) Giám sát lỗi học tập — Cần QUI-03, SRS-03
- [x] [OPS-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#ops-06) Sao lưu và phục hồi — Cần ACC-08

Đã hoàn tất 10/10 chức năng bước E và **45/45** yêu cầu P0. Ngày 26/12/2026 đã bật `HanamiDailyBackup` lúc 03:00 giờ Việt Nam. Đã phục hồi bản thật vào Docker cách ly và đối soát PostgreSQL, Storage, danh sách xóa. Máy phải có phiên Windows đăng nhập và mạng. Xem [quy trình kiểm tra](./docs/BACKUP_RESTORE.md).

*Hạng mục Beta ngoài phạm vi đếm P0:* Đã bổ sung trình biên tập học liệu có cấu trúc (`/quan-tri/hoc-lieu/tao-moi`, `/[id]/sua`), trình quản lý tài nguyên kéo thả, chế độ xem trước bản nháp (`/xem-truoc`), 9 bản nháp N5 nguyên bản mới (tổng 10 bản nháp trong `seed/`), công cụ kiểm tra media nhị phân (`pnpm content:validate:all`) và công cụ kiểm tra sẵn sàng Beta (`pnpm release:check`). Xem [kiểm toán 45 yêu cầu P0](./docs/P0_AUDIT.md), [trạng thái học liệu](./docs/CONTENT_STATUS.md), [sẵn sàng Beta](./docs/BETA_READINESS.md), [hướng dẫn sao lưu](./docs/BACKUP_RESTORE.md) và [triển khai](./docs/DEPLOYMENT.md).

## Đợt 1 · Kho học liệu & Nhập hàng loạt (ngoài đếm P0)

Đã kiểm thử lại 8 lỗi toàn vẹn và áp dụng [migration 15](./supabase/migrations/20261225235648_content_import_integrity.sql) lên dự án `hanami`. Xem [bằng chứng và giới hạn](./docs/PROGRESS.md#ổn-định-luồng-học-liệu--26122026).

Triển khai hạ tầng quản trị nội dung độc lập bằng Excel, CSV, TSV và JSON. Đợt này nằm ngoài P0 và chưa bao gồm `DEK-06`/`DEK-07` (nhập và xuất thẻ của người học P1).

- [x] Mô hình dữ liệu 6 bảng riêng (`content_items`, `content_item_revisions`, `lesson_content_links`, `import_batches`, `import_batch_items`, `import_mapping_presets`) trên Supabase `hanami` (migration 11–15)
- [x] Trang Tổng quan Kho học liệu (`/quan-tri/hoc-lieu`) & Thư viện học liệu (`/quan-tri/hoc-lieu/thu-vien`) tìm Kanji/kana/tiếng Việt không dấu (`nuoc` → `nước`), lọc, phân trang máy chủ, CRUD khóa lạc quan 409, lưu trữ mềm
- [x] Parser an toàn (`.xlsx` via `exceljs` chặn macro/zip-bomb/không chạy công thức, RFC-4180 CSV/TSV UTF-8 BOM, JSON từ chối khóa trùng), ánh xạ cột VI/EN/JA, validator tiếng Việt ép `draft` + `pending_editor_review`, phân loại trùng không tự gộp từ đồng âm/đồng hình (`橋/箸`, `生`)
- [x] 5 bộ mẫu đơn lẻ (`.xlsx`/`.csv`/`.json`) và gói bài học (Excel 9 sheet hoặc JSON) và Import Wizard 5 bước (`/quan-tri/hoc-lieu/nhap`) với sửa nhanh inline, so sánh trùng song song, lưu preset ánh xạ, chia lô ≤ 500 dòng idempotent
- [x] Lịch sử nhập (`/quan-tri/hoc-lieu/lich-su-nhap`) & hoàn tác an toàn chỉ dành cho `admin` (chặn nếu đã xuất bản/đang liên kết/bị sửa sau lần nhập)
- [x] Xuất dữ liệu `.xlsx`/`.csv`/`.json` round-trip chống formula injection (CWE-1236)
- [x] Tải lên & gắn tài nguyên media hàng loạt theo mã (`/quan-tri/hoc-lieu/tai-nguyen`) và hộp thoại **Chọn từ Kho học liệu** trong `LessonEditor` (bản chụp độc lập không ảnh hưởng bài đã xuất bản)

Xem [CONTENT_IMPORT_GUIDE.md](./docs/CONTENT_IMPORT_GUIDE.md), [CONTENT_DATA_MODEL.md](./docs/CONTENT_DATA_MODEL.md) và [IMPORT_PROGRESS.md](./docs/IMPORT_PROGRESS.md).

## Đợt 1 · Dữ liệu N5

Đã chuẩn hóa [10 bản nháp N5](./docs/CONTENT_STATUS.md), gắn 52 tệp WAV giọng VOICEVOX Nemo và kiểm thử nhập, phát, phục hồi. Phạm vi này nằm ngoài 45 yêu cầu P0.

## Đợt 2 · Duyệt và nhập N5 trên Supabase

- [x] Rà bài, nghe 52 câu, duyệt quyền theo [phiếu N5](./seed/review/n5-v1.json) và đối chiếu bằng `pnpm content:review`.
- [x] Nhập 10 bản nháp qua CMS, đọc lại 52 WAV từ Storage, thu hồi phiên và xóa danh tính biên tập tạm.
- [x] [Sao lưu và phục hồi trước và sau khi nhập](./docs/PROGRESS.md#n5-wave-2). Đã so nội dung, lịch sử và từng tệp.
- [x] Đã xuất bản và kiểm tra qua tài khoản học viên kỹ thuật trên Supabase thật trong đợt 3.

## Đợt 3 · Phát hành N5 và kiểm thử trên Supabase

- [x] Xác nhận tài khoản mới qua phiên Hanami đã xác minh Firebase, cấp một quyền quản trị và giữ nguyên vai trò tài khoản cũ.
- [x] Xuất bản 10 bài trong một giao dịch, kiểm tra 50 câu hỏi và nhật ký. Đã sao lưu, phục hồi trước và sau phát hành.
- [x] Kiểm thử trên dữ liệu thật, sửa lỗi đọc Sổ lỗi và bài luyện khi `removed` bằng `null`, dọn dữ liệu thử. Xem [kết quả](./docs/PROGRESS.md#n5-wave-3).
- [x] Chuyển phần triển khai HTTPS và kiểm tra tên miền sang đợt 4.

## Đợt 4 · Hanami Beta trên Vercel Hobby

- [x] Triển khai [Beta](https://hanami-nihongo.vercel.app/dang-nhap) qua HTTPS tại Singapore, tắt xem thử và tách biến Production. Đã kiểm tra truy cập của khách bằng `pnpm beta:check`.
- [x] Cấu hình Firebase Email Link cho tên miền cố định và tiếng Việt. Đã xác nhận phát sinh phiên sau một lần đăng nhập thật.
- [x] Kiểm thử với học viên tạm qua Vercel và Supabase, đối chiếu 10 bài và 52 WAV, dọn dữ liệu thử. Xem [kết quả](./docs/PROGRESS.md#beta-wave-4).
- [ ] Thử trực tiếp trên iOS Safari và Android Chrome, rà lại nội dung thư và theo dõi hạn mức trước khi mở rộng nhóm.

## Đợt 5 · Đăng nhập Google và trải nghiệm Beta

- [x] Bật Google trên Firebase, cho phép đúng URI của Beta và máy phát triển, giữ Email Link làm phương án thứ hai.
- [x] Dùng chung cơ chế cấp phiên theo UID. Kiểm thử bằng Firebase Emulator việc giữ hồ sơ khi chuyển phương thức, hủy, từ chối mã lỗi, hết hạn và đăng xuất.
- [x] Cập nhật trang đăng nhập, thử giao diện sáng, tối và bàn phím từ 360 đến 1440 px. Kiểm tra Beta mở đúng trang đăng nhập Google. Xem [kết quả đợt 5](./docs/PROGRESS.md#beta-wave-5).
- [x] Xác nhận đăng nhập Google thật giữ UID, hồ sơ, mục tiêu và quyền quản trị trên Beta.

## Đợt 6 · Mười bài học N3 đầu tiên

- [x] Biên soạn và kiểm tra [10 bài theo tình huống](./seed/n3/README.md), 60 WAV, 80 mục từ, 20 mẫu ngữ pháp và 50 câu hỏi.
- [x] Sao lưu, nhập qua CMS, xác nhận quyền và xuất bản đủ 10 bài N3 trên Supabase. Phục hồi và đối chiếu nội dung cả hai cấp sau xuất bản.
- [x] Diễn tập học, chấm điểm và chống lộ đáp án, kiểm tra danh mục và ngân hàng câu hỏi trên [Beta](https://hanami-nihongo.vercel.app/bai-hoc). Xem [kết quả đợt 6](./docs/PROGRESS.md#n3-wave-6).

## Đợt 7 · Lộ trình, luyện nghe và shadowing N3

- [x] [Lộ trình theo chủ đề](https://hanami-nihongo.vercel.app/lo-trinh/n3) gồm 5 chặng, 10 bài và tiến độ tài khoản.
- [x] Xuất bản thêm 50 câu luyện tự do, nâng tổng số câu N3 lên 100, gồm 30 câu nghe. Mỗi đề cuối bài vẫn có 5 câu.
- [x] Cho phép chọn câu, chỉnh phụ đề, lặp đoạn, nhại sau, nói đuổi và nghe lại bản thu của mình trên máy cho 10 bài. Xem [kiểm thử và giới hạn](./docs/PROGRESS.md#n3-wave-7).

<a id="waves-v2"></a>

## Đợt 8 · Đặc tả 2.0 và rà soát database

- [x] Đối chiếu [năm nền tảng](./docs/Dac-ta-web-hoc-tieng-Nhat.md#v2), giữ 144 mã, thêm 20 yêu cầu và 20 kịch bản nghiệm thu.
- [x] Rà soát [PostgreSQL, phân quyền, chỉ mục và sao lưu](./docs/DATABASE_REVIEW_V2.md) ở chế độ chỉ đọc.
- [x] Đồng bộ [yêu cầu](./docs/requirements.json), [kịch bản](./tests/acceptance.json) và kiểm tra liên kết bằng `node check.mjs`. Xem [kết quả đợt 8](./docs/PROGRESS.md#wave-8).

## Đợt 9 · Flashcard, FSRS và hoàn tác

- [x] Cấu hình 70–97% theo bộ, nhật ký theo chiều và hoàn tác lần chấm cuối trong phiên. Kiểm tra T21–T23, chấm lại và hai phiên cùng lưu.
- [x] Hoãn thẻ liên quan, gợi ý khi quên liên tiếp, luyện tự do theo bộ hoặc thẻ vừa quên, dự báo 7 hoặc 30 ngày. Đợt 10 đã bổ sung lọc theo nhãn.
- [x] [Migration 18](./supabase/migrations/20261226113208_fsrs_presets_and_undo.sql) trên Supabase, nâng cấp tác vụ Windows và đối chiếu hai bản phục hồi cách ly. Xem [bằng chứng đợt 9](./docs/PROGRESS.md#wave-9).

## Đợt 10 · Bộ thẻ và hàng đợi học trong ngày

- [x] Tìm, sửa theo nhóm ghi chú, xem trước số thẻ liên quan. Tạo thẻ nghe, ảnh, điền một hoặc hai chỗ trống.
- [x] Nhập CSV, TSV, xem lỗi và xử lý bản trùng. Xuất TSV để ghép trường trong Anki. Giữ ID, hạn, trạng thái và nhật ký của các thẻ đã học.
- [x] Ôn riêng theo bộ, xem khoảng lặp của cả bốn mức và tự lấy lại thẻ đúng hạn. Kiểm tra bước một phút bằng đồng hồ thực.
- [x] [Migration 19](./supabase/migrations/20261226120537_deck_tools_and_study_queue.sql), tác vụ sao lưu 03 giờ và thử phục hồi trước, sau nâng cấp. Xem [bằng chứng đợt 10](./docs/PROGRESS.md#wave-10).

## Đợt 11 · Học từ phụ đề và đồng bộ từ vựng

- [x] Chép chính tả 60 câu N3, chấm theo chữ, cách đọc hoặc biến thể khai báo trong khóa biên soạn. Chỉ mở lời gốc khi xin xem hoặc nộp câu.
- [x] Tra cụm và ngữ pháp trong phụ đề. Lưu từ hoặc cả câu, nghe lại và quay về đúng câu. Kiểm tra T24 trên bản phục hồi.
- [x] Đối chiếu 2.823 mục N5–N3 và 116 phần học. Kiểm tra lịch khách, chuyển tiến độ vào tài khoản, quyền sở hữu và xung đột giữa các thiết bị.
- [x] [Migration 22](./supabase/migrations/20261226171751_subtitle_clips.sql) và nâng cấp tác vụ sao lưu từ bản 19 qua 21 đến 22. Xem [kiểm thử đợt 11](./docs/PROGRESS.md#wave-11).

### Lộ trình triển khai

Đây là các nhóm ưu tiên. Danh sách mã phía dưới vẫn giữ những chức năng chưa xếp lịch. Một đợt có thể chia thành nhiều lần bàn giao. Khi đổi thứ tự, kiểm tra trường `depends_on` và các điều kiện dữ liệu. Chỉ tính dòng có mã yêu cầu vào tiến độ sản phẩm.

| Đợt | Mã trọng tâm | Kết quả có thể kiểm chứng |
| --- | --- | --- |
| 9 · Ôn theo lịch | SRS-09, SRS-05–08, SRS-10–11 | Đổi cấu hình một bộ, chấm, hoàn tác, thử máy thứ hai và kiểm tra số thẻ đến hạn. Đã kiểm tra ở [đợt 9](./docs/PROGRESS.md#wave-9). |
| 10 · Quản lý bộ thẻ | DEK-04–07 | Nhập, sửa nhiều ghi chú, tạo thẻ nghe và điền khuyết, xuất lại mà không đổi ID hoặc lịch thẻ cũ. Đã kiểm tra ở [đợt 10](./docs/PROGRESS.md#wave-10). |
| 11 · Học từ phụ đề | MED-09, MED-08, QUI-04, MED-07 | Chạm cụm → lưu thẻ → nghe lại đúng đoạn. Chép chính tả bằng IME và thử thu hồi nguồn. Đã kiểm tra ở [đợt 11](./docs/PROGRESS.md#wave-11). |
| 12 · Thư viện cá nhân | OPS-07, CMS-09, MED-02, MED-10 | Nhập nguồn hợp lệ, chỉnh mốc, tiếp tục ở máy khác và kiểm tra người khác không đọc được. [Đợt 12](./docs/PROGRESS.md#wave-12) hoàn tất MED-02 và MED-10. OPS-07 và CMS-09 còn một phần. |
| 12.1 · Tự tạo phụ đề | AID-01, AID-02, AID-08, MED-10 | [Đã thử](./docs/PROGRESS.md#wave-12-1) nhận diện và dịch cục bộ, furigana, kết nối YouTube. Chưa đủ điều kiện đóng tác vụ AI có hạn mức và dịch theo ngữ cảnh. |
| 12.2 · YouTube | MED-10, AID-01, AID-02, AID-08 | [Nhập từ liên kết](./docs/PROGRESS.md#wave-12-2) và tạo lời Nhật, dịch Việt, furigana bằng hạn mức chung. Còn thiếu sổ hạn mức AI liên máy chủ. |
| 12.3 · Hội thoại dài | MED-10, AID-02, AID-08 | [Ghép lời Nhật và bản dịch theo đoạn](./docs/PROGRESS.md#wave-12-3), tạo tiếp phần bị ngắt và kiểm tra cách đọc theo ngữ cảnh. Cần đo thêm trên nhiều giọng và đối chiếu toàn bài. |
| 12.4 · Phát YouTube | MED-03, MED-04, MED-10 | [Kiểm tra tua theo câu và phục hồi trình phát](./docs/PROGRESS.md#wave-12-4). Chỉ lưu khi video đã phát tại mốc mới. Còn kiểm tra độ ổn định ở các mốc xa. |
| 12.5 · Học song song | MED-03, MED-04, MED-10 | [Đồng bộ YouTube và phụ đề nổi](./docs/PROGRESS.md#wave-12-5). Đã thử tua theo câu, tạm dừng, tự căn và lưu mốc. Còn kiểm tra phát liên tục toàn video khi YouTube đứng tải. |
| 12.6 · Tua xa và phát liên tục | MED-03, MED-04, MED-10 | [Nạp lại trong cùng khung và quay về mốc đã nghe](./docs/PROGRESS.md#wave-12-6). **Một phần.** Còn lỗi nguồn phát khi tua xa. Chưa đạt ca phát liên tục hết video 26:24. |
| 12.7 · Tổ chức học liệu | MED-10, OPS-06 | [Thư mục lồng nhau và nhập hàng loạt](./docs/PROGRESS.md#wave-12-7) đã chạy trên Beta. Ghép phụ đề theo tên, báo lỗi từng nguồn, giữ nguyên bản trùng. |
| 12.8 · Chia sẻ chỉ xem | MED-10, CMS-09, OPS-06 | [Liên kết thư mục hoặc tệp](./docs/PROGRESS.md#wave-12-8) đã kiểm tra trên Beta. Khách xem khi chủ ngoại tuyến. Thu hồi riêng từng liên kết, giới hạn quyền tới từng phần tệp. |
| Bổ sung · Cây bộ thẻ | DEK-01, DEK-02, SRS-01, OPS-06 | [Ôn cả nhánh, thùng rác và xóa vĩnh viễn](./docs/PROGRESS.md#deck-tree). Xác nhận riêng cho một thẻ, bộ đang mở hoặc toàn tài khoản. |
| 13.1 · Quiz từ bộ thẻ | QUI-05–08 | [Chọn nhiều và ghép cặp](./docs/PROGRESS.md#wave-13-1) đã nghiệm thu. Có gợi ý và luyện lại. Đợt 13.4 lưu cờ dùng gợi ý. Còn đối chiếu từ đồng nghĩa. |
| 13.1 · Phòng quiz cá nhân | LIV-01–04 | [Ưu tiên sớm theo yêu cầu](./docs/PROGRESS.md#live-quiz). Chủ phòng tạo PIN, duyệt khách, cả phòng trả lời cùng câu và xem bảng điểm. LIV-01 còn chế độ đội nên chưa đóng nhóm phụ thuộc. |
| 13.2 · Thư viện quiz và thi đội | LIV-01–05, LIV-06, LIV-10 | [Soạn, duyệt, công khai và thi đội](./docs/PROGRESS.md#wave-13-2). Đã có báo cáo theo người và câu. Đợt 13.3 bổ sung nhịp tự làm. Đợt 13.5 bổ sung chữa bài chung và thời gian xem. |
| 13.3 · Giao bài và sảnh quiz | LIV-09, QUI-08 | [Mã QR, ảnh đại diện, bục xếp hạng, chọn nhiều, đúng/sai và bài tự làm có hạn](./docs/PROGRESS.md#wave-13-3). Luyện từ bộ thẻ chọn từ 1 đến hết số câu hợp lệ. |
| 13.3.1 · Trận dài và 30 người | LIV-01–05, LIV-10 | [Chọn số câu tới hết bộ, thử 30 phiên cùng gửi](./docs/PROGRESS.md#wave-13-3-1). Đã lưu đủ 450 và 5.640 đáp án trên máy chủ cách ly. |
| 13.3.2 · Soạn và nhập quiz | QUI-08, LIV-01, LIV-09, LIV-10 | [Soạn 1–500 câu, nhập Excel, CSV hoặc JSON](./docs/PROGRESS.md#wave-13-3-2). Kiểm tra từng dòng trước khi thêm. Dùng cùng quiz để luyện, mở phòng và giao bài. |
| 13.4 · Phân tích lượt luyện | QUI-07–10 | [Báo cáo từng lượt cá nhân](./docs/PROGRESS.md#wave-13-4), thời gian chủ động theo câu, số gợi ý và lượt sửa sai độc lập. QUI-08 còn đối chiếu đáp án đồng nghĩa. |
| 13.5 · Điều phối và chữa bài | LIV-06, LIV-10 | [Điều khiển phòng, chữa bài đồng bộ, báo cáo và luyện lại](./docs/PROGRESS.md#wave-13-5). Excel riêng cho chủ phòng. Người chơi có thể lưu lượt của mình. |
| 13.6 · Linh vật và điểm tốc độ | LIV-02–05 | [Phối đồ, đổi luật trong sảnh, che mã, ẩn xếp hạng và gia hạn](./docs/PROGRESS.md#wave-13-6). Thanh thưởng xuất hiện sau 5 giây thực chơi. |
| 13.7 · Tủ đồ theo tài khoản | LIV-02 | [24 động vật mới, 30 linh vật và 3.000 cách phối](./docs/PROGRESS.md#wave-13-7). Dùng bộ đã lưu trên các thiết bị, ngăn bản cũ ghi đè. |
| 13.8 · Phối đồ và phản hồi | LIV-02–05 | [17 món mới, 6 bộ phối sẵn và phản hồi theo kết quả](./docs/PROGRESS.md#wave-13-8). Giữ 3.000 mã cũ, hỗ trợ giảm chuyển động. |
| 13.9 · Hành trình linh vật | LIV-02, LIV-04, một phần PLN-09–10 | [7 cấp, 3 nhiệm vụ, 6 món mở khóa theo XP quiz](./docs/PROGRESS.md#wave-13-9). PLN-09–10 còn phạm vi ngoài quiz, hoàn tác và đổi nhiệm vụ. |
| 13.10 · Tối ưu Quiz | LIV-01–04, LIV-06, LIV-10 | [Ghim và tìm quiz, thiết lập nhanh, tự chuyển câu có kiểm soát, phục hồi kết nối và lọc báo cáo dài](./docs/PROGRESS.md#wave-13-10). |
| 14 · Kho luyện Hanami | JLT-09, JLT-02, CMS-03–05, CMS-08, JLT-10 | [Luyện theo cấp, kỹ năng, dạng và chủ đề](./docs/PROGRESS.md#wave-14). Đã kiểm tra quyền, cụm đọc, tệp và thử loa. Còn CMS chuyên sâu và kiểm tra mẫu đề thi đủ phần. |
| 14 · Nguồn đề từng kỳ | JLT-02, JLT-09, CMS-02 | [Tra cứu theo kỳ và tuyển tập chính thức](./docs/PROGRESS.md#wave-14-sources). Chưa có nguyên đề N1–N5 được xác minh và cho phép phát hành. Chỉ đưa vào kho đề gốc khi đối chiếu được từng kỳ và quyền với ban tổ chức. |
| 14 · Tự học N3 | JLT-02, JLT-09 | [Trình làm bài N3](./docs/PROGRESS.md#wave-14-n3-workbook) đọc gói cá nhân gồm 201 câu của hai tuyển tập. Đủ 55 bản nghe cho hai tập, hỗ trợ ZIP cũ. Còn thiếu nguyên đề theo kỳ được xác minh và cho phép sử dụng. |
| 14 · Luyện N3 theo kỳ | JLT-02, JLT-09 | [Mở 29 kỳ sau đăng nhập](./docs/PROGRESS.md#wave-14-n3-cloud), nghe theo câu, đồng bộ bài dở và giữ chế độ tệp cá nhân. Cần bổ sung hồ sơ cấp quyền chi tiết. Chưa xác minh nguyên đề. |
| 15 · Thi thử | JLT-03–08, ERR-07, JLT-11 | [Thi thử N3](./docs/PROGRESS.md#wave-15-1) mở đủ 29 kỳ trong kho, 100–102 câu mỗi kỳ, khóa phần, lưu lịch sử và luyện câu sai. [Đã so 2.944 vị trí, sửa 4 câu](./docs/PROGRESS.md#wave-15-2). [Cuộn theo phần, sửa 13 câu đọc 12/2020 và đối chiếu thêm G22 tháng 07/2023](./docs/PROGRESS.md#wave-15-3). [Lời giải Việt và Sổ lỗi thi thử N3](./docs/PROGRESS.md#wave-15-4) theo ERR-01–03. [Tra từ sau thi, Furigana, lưu thẻ và báo cáo 17 dạng câu](./docs/PROGRESS.md#wave-15-5). [Năng lực N3, biểu đồ nhiều lượt và luyện câu khác cùng dạng](./docs/PROGRESS.md#wave-15-6). [Lịch ôn N3 theo ngày thi và điểm yếu](./docs/PROGRESS.md#wave-15-7). [Ước tính thời gian và điều chỉnh lịch N3 theo tốc độ làm bài](./docs/PROGRESS.md#wave-15-8). [Đánh giá mức sẵn sàng, kỹ năng yếu và chiến lược thời gian N3](./docs/PROGRESS.md#wave-15-9). [Phiếu tô đáp án, lọc câu và đánh số theo phần](./docs/PROGRESS.md#n3-answer-sheet). Chưa mở các cấp khác hoặc đánh dấu thành thạo sau luyện. |
| 16 · Học cá nhân | ACC-04, PLN-03–04, PLN-06–07, PLN-09–11 | [Gợi ý luyện theo chủ đề trong 14 ngày](./docs/PROGRESS.md#wave-16-1). Còn kiểm tra đầu vào, nhiệm vụ và XP ngoài quiz, hoàn thiện nhắc học và lộ trình chung. Huy hiệu PLN-08 thuộc P2. |
| 17 · Trợ giảng | AID-08 trước AID-01–03, AID-09 | Kiểm tra đồng ý, hạn mức, nhãn máy tạo, hủy và xóa dữ liệu. Khi dịch vụ lỗi vẫn học thủ công được. |
| 18 · Phòng học | LIV-01–07, LIV-09–10 | Bổ sung chữa chung, báo cáo thời gian chủ động và phòng tập trung tự nguyện. Đã thử 30 phiên HTTP cách ly. Còn đo trên nhiều thiết bị qua mạng thực. |
| 19 · Lớp và bạn học | CLS-01–04, CLS-06–09, LIV-08, LIV-11, PLN-08 | Giao bài, cố định sĩ số, thống kê theo câu, xuất đúng quyền và nhiệm vụ chung. CLS-05 chờ OUT-06. |

**Việc chạy song song.** Trước lần phát hành ngoài CMS tiếp theo, hoàn tất OPS-09. Trước mỗi migration thêm bảng, cập nhật và diễn tập OPS-06. Với dữ liệu, ưu tiên biên soạn và duyệt câu nghe N5, phân loại N3 theo dạng và kiểm tra quyền từng tài nguyên. N4, N2, N1 mở riêng khi đủ nội dung theo mục tiêu. Không lấy số WAV làm số câu nghe.

**Điều kiện bàn giao.** Có ca thành công và ca biên cho mã tương ứng, kiểm tra quyền, lưu và khôi phục nếu có, giao diện di động và máy tính khi liên quan. Ghi rõ đâu là thử nghiệm cách ly và đâu là xác minh trên Beta. Không đánh dấu hoàn thành dựa vào giao diện hoặc tệp đặc tả.

## P1 · Mở rộng kỹ năng và luyện đề (84)

Ưu tiên các nhóm người học thực sự dùng. Chỉ mở từng cấp khi có đủ dữ liệu.

- [ ] [ACC-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#acc-01) Học thử không đăng ký — Cần QUI-03
- [ ] [ACC-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#acc-04) Kiểm tra đầu vào — Cần QUI-03
- [ ] [ACC-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#acc-07) Quản lý thiết bị — Cần ACC-02
- [ ] [PLN-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-03) Lập lịch theo ngày thi — Cần PLN-02
- [ ] [PLN-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-06) Nhắc học theo giờ — Cần PLN-05
- [x] [PLN-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-07) Bài tập theo điểm yếu — Cần ERR-05, QUI-01
- [ ] [KAN-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#kan-03) Âm ghép và trường âm — Cần KAN-01, MED-01
- [ ] [KAN-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#kan-04) Phân biệt chữ gần giống — Cần KAN-02
- [ ] [KAN-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#kan-05) Tra một chữ kanji — Cần VOC-01
- [ ] [VOC-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#voc-05) Tìm theo dạng chia — Cần VOC-01
- [ ] [VOC-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#voc-06) Tìm không dấu và rōmaji — Cần VOC-01
- [ ] [VOC-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#voc-07) So sánh từ dễ nhầm — Cần VOC-02
- [ ] [GRM-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#grm-03) So sánh cấu trúc — Cần GRM-01
- [ ] [GRM-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#grm-04) Bảng chia thể — Cần VOC-02
- [ ] [GRM-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#grm-06) Sắp xếp thành câu — Cần QUI-03
- [ ] [LES-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#les-05) Kho bài đọc phân cấp — Cần LES-01
- [x] [DEK-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#dek-04) Tìm và sửa hàng loạt — Cần DEK-02
- [x] [DEK-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#dek-05) Mẫu thẻ nâng cao — Cần DEK-02, MED-01
- [x] [DEK-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#dek-06) Nhập từ tệp văn bản — Cần DEK-03
- [x] [DEK-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#dek-07) Xuất để học nơi khác — Cần DEK-02
- [x] [SRS-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-05) Hoàn tác lần chấm cuối — Cần SRS-03
- [x] [SRS-09](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-09) Cấu hình ôn theo bộ thẻ — Cần SRS-03, DEK-01
- [x] [SRS-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-06) Tạm ẩn thẻ liên quan — Cần SRS-03, SRS-09
- [x] [SRS-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-07) Xử lý thẻ hay quên — Cần SRS-03
- [x] [SRS-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-08) Ôn ngoài lịch — Cần SRS-03
- [x] [MED-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#med-02) Nhập tệp và phụ đề — Cần ACC-06
- [x] [MED-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#med-03) Dòng phụ đề đồng bộ — Cần MED-01
- [ ] [OUT-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#out-01) Hội thoại phân vai — Cần MED-01
- [ ] [OUT-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#out-05) Nhật ký bằng tiếng Nhật — Cần ACC-06
- [x] [QUI-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#qui-04) Nhập đáp án tiếng Nhật — Cần QUI-03
- [x] [QUI-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#qui-05) Chọn nhiều đáp án — Cần QUI-03
- [x] [QUI-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#qui-06) Ghép cặp từ và nghĩa — Cần QUI-03
- [x] [QUI-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#qui-07) Chế độ luyện có gợi ý — Cần QUI-03
- [ ] [QUI-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#qui-08) Tạo quiz từ bộ thẻ — Cần DEK-02, QUI-03
- [x] [JLT-09](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-09) Danh mục dạng câu theo cấp và phiên bản — Cần JLT-01, CMS-02
- [x] [JLT-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-02) Luyện theo dạng câu — Cần JLT-01, JLT-09
- [ ] [ERR-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#err-04) Ghi nguyên nhân sai — Cần ERR-01
- [ ] [ERR-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#err-06) Biểu đồ thời gian học — Cần OPS-01
- [ ] [CMS-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cms-03) Trình soạn trực quan — Cần CMS-02
- [ ] [CMS-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cms-08) Theo dõi độ phủ — Cần CMS-02, JLT-09
- [ ] [OPS-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#ops-04) Học ngoại tuyến có giới hạn — Cần OPS-02, OPS-03
- [ ] [OPS-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#ops-05) Xuất dữ liệu cá nhân — Cần ACC-06
- [ ] [OPS-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#ops-07) Quản lý tác vụ nền — Cần ACC-06
  Đã lưu trạng thái nhập và mã xuất phụ đề. Còn xử lý nền độc lập, dịch và quản lý tác vụ chung.
- [ ] [PLN-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-04) Điều chỉnh khi bỏ buổi — Cần PLN-03
- [ ] [KAN-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#kan-06) Xem và tô theo nét — Cần KAN-05
- [ ] [GRM-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#grm-05) Tự luyện chia động từ — Cần GRM-04, QUI-04
- [ ] [GRM-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#grm-07) Tạo thẻ điền khuyết — Cần GRM-01, DEK-05
- [ ] [LES-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#les-06) Đọc và tìm bằng chứng — Cần LES-05, QUI-03
- [ ] [LES-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#les-07) Đọc văn bản cá nhân — Cần VOC-05, ACC-06
- [x] [MED-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#med-04) Lặp đoạn và đổi tốc độ — Cần MED-03
- [x] [MED-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#med-07) Nghe chép chính tả — Cần MED-03, QUI-04
- [x] [MED-09](./docs/Dac-ta-web-hoc-tieng-Nhat.md#med-09) Tra từ và cấu trúc ngay trong phụ đề — Cần MED-03, VOC-02, GRM-01
- [x] [MED-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#med-08) Tạo thẻ từ phụ đề — Cần MED-03, VOC-04, MED-09
- [ ] [OUT-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#out-02) Luyện phản xạ — Cần OUT-01
- [ ] [OUT-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#out-03) Tự đánh giá bài nói — Cần OUT-01
- [ ] [OUT-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#out-07) So sánh hai bản viết — Cần OUT-05
- [ ] [ERR-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#err-07) Kiểm tra bằng ngữ cảnh mới — Cần ERR-03, JLT-02
- [ ] [CMS-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cms-04) Quy trình phản biện — Cần CMS-03
- [ ] [CMS-09](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cms-09) Quyền sử dụng và nguồn gốc từng tài nguyên — Cần CMS-02, CMS-07
  Đã có sổ quyền, phạm vi cá nhân và chặn một số đường phát khi hết hạn. Còn rà soát quyền toàn kho và báo cáo các liên kết bị ảnh hưởng.
- [ ] [CMS-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cms-05) Lắp ráp đề hoàn chỉnh — Cần CMS-03, JLT-09, CMS-09
- [ ] [AID-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#aid-08) Đồng ý và hạn mức AI — Cần ACC-06, OPS-07
- [x] [MED-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#med-05) Nhại sau hoặc nói đuổi — Cần MED-04
- [ ] [JLT-10](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-10) Kiểm tra điều kiện mở đề và thử loa — Cần CMS-05, CMS-08, JLT-02
- [ ] [JLT-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-03) Thi thử đủ phần — Cần JLT-02, CMS-05, JLT-10
- [ ] [AID-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#aid-01) Tạo phụ đề tự động — Cần MED-02, OPS-07, AID-08
- [ ] [AID-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#aid-02) Dịch phụ đề theo ngữ cảnh — Cần MED-03, AID-08
- [ ] [AID-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#aid-03) Giải thích một câu — Cần VOC-02, GRM-01, AID-08
- [x] [MED-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#med-06) Ghi âm và đối chiếu — Cần MED-05
- [ ] [JLT-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-04) Đồng hồ và chuyển phần — Cần JLT-03
- [x] [QUI-09](./docs/Dac-ta-web-hoc-tieng-Nhat.md#qui-09) Thời gian trả lời theo từng câu — Cần QUI-03, OPS-01
- [ ] [JLT-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-07) Báo cáo theo kỹ năng — Cần JLT-03, QUI-09
- [ ] [JLT-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-05) Phần nghe trong chế độ thi — Cần JLT-04, MED-03
- [ ] [JLT-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-06) Khôi phục lượt thi — Cần JLT-04
- [ ] [JLT-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-08) Chữa đề theo câu — Cần JLT-07, ERR-01
- [x] [SRS-10](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-10) Lịch sử và hoàn tác trên từng thẻ — Cần SRS-05
- [x] [SRS-11](./docs/Dac-ta-web-hoc-tieng-Nhat.md#srs-11) Dự báo số thẻ đến hạn — Cần SRS-01, SRS-04
- [x] [MED-10](./docs/Dac-ta-web-hoc-tieng-Nhat.md#med-10) Thư viện riêng và chỉnh mốc phụ đề — Cần MED-02, MED-03
- [x] [QUI-10](./docs/Dac-ta-web-hoc-tieng-Nhat.md#qui-10) Phân tích lượt luyện và phương án sai — Cần QUI-09, ERR-01
- [ ] [JLT-11](./docs/Dac-ta-web-hoc-tieng-Nhat.md#jlt-11) Từ kết quả thi đến bài luyện cùng dạng — Cần JLT-08, ERR-07
- [ ] [PLN-09](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-09) Điểm kinh nghiệm từ hoạt động đã xác nhận — Cần PLN-05, SRS-03, QUI-03
- [ ] [PLN-10](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-10) Nhiệm vụ ngày và tuần — Cần PLN-09
- [ ] [PLN-11](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-11) Lộ trình theo chặng và khu luyện cá nhân — Cần PLN-02, PLN-07, ERR-03
- [ ] [OPS-09](./docs/Dac-ta-web-hoc-tieng-Nhat.md#ops-09) Nhật ký phát hành ngoài phiên ứng dụng — Cần CMS-02, OPS-06
- [ ] [AID-09](./docs/Dac-ta-web-hoc-tieng-Nhat.md#aid-09) Quản lý phiên bản kết quả AI và xóa dữ liệu — Cần AID-08, AID-03

## P2 · Học cùng nhau và công cụ nâng cao (35)

Mở tính năng lớp theo từng nhóm nhỏ, kiểm tra quyền trước khi mở rộng.

- [ ] [PLN-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#pln-08) Nhịp học và huy hiệu — Cần PLN-05
- [ ] [KAN-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#kan-07) Tự kiểm tra chữ viết — Cần KAN-06
- [ ] [KAN-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#kan-08) Tìm theo bộ và thành phần — Cần KAN-05
- [ ] [VOC-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#voc-08) Sổ cụm từ và cao độ — Cần VOC-02
- [ ] [GRM-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#grm-08) Viết câu với mẫu đã học — Cần OUT-05, GRM-01
- [ ] [LES-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#les-08) Đo tốc độ đọc — Cần LES-06, OPS-01
- [ ] [DEK-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#dek-08) Chia sẻ bản sao bộ thẻ — Cần DEK-03, CMS-03
- [ ] [OUT-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#out-04) Bài tập theo ngữ vực — Cần GRM-01
- [ ] [OUT-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#out-08) Hồ sơ năng lực cá nhân — Cần OUT-03, OUT-05
- [ ] [ERR-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#err-08) Báo cáo tuần cá nhân — Cần ERR-05, PLN-07
- [x] [LIV-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-01) Tạo phòng bằng mã — Cần QUI-03, ACC-06
- [ ] [LIV-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-08) Thử thách với bạn — Cần QUI-03, ACC-06
- [ ] [CLS-01](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cls-01) Tạo lớp và mời học viên — Cần ACC-06
- [ ] [AID-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#aid-04) Đối thoại theo tình huống — Cần OUT-01, AID-08
- [ ] [AID-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#aid-05) Gợi ý sửa bài viết — Cần OUT-07, AID-08
- [ ] [AID-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#aid-06) Phản hồi bản nói — Cần MED-06, AID-08
- [ ] [AID-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#aid-07) Tạo nháp bài tập — Cần CMS-04, AID-08
- [ ] [OUT-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#out-06) Nhận xét theo đoạn — Cần OUT-05, CLS-01
- [x] [LIV-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-02) Sảnh chờ và điều phối — Cần LIV-01
- [ ] [LIV-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-07) Phòng cùng tập trung — Cần LIV-01, OPS-01
- [ ] [CLS-02](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cls-02) Giao bài có thời hạn — Cần CLS-01, QUI-03
- [ ] [CLS-08](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cls-08) Kho học liệu của giáo viên — Cần CLS-01, CMS-03
- [x] [LIV-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-03) Đồng bộ câu trực tiếp — Cần LIV-02
- [ ] [CLS-03](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cls-03) Nộp muộn và gia hạn — Cần CLS-02
- [ ] [CLS-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cls-04) Bảng kết quả lớp — Cần CLS-02, QUI-10
- [ ] [CLS-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cls-05) Chấm bài nói và viết — Cần OUT-06, CLS-02
- [x] [LIV-04](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-04) Tính điểm trò chơi — Cần LIV-03
- [ ] [CLS-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cls-06) Giao bài bổ sung — Cần CLS-04
- [ ] [CLS-07](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cls-07) Xuất báo cáo lớp — Cần CLS-04
- [x] [LIV-05](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-05) Thi theo đội — Cần LIV-04
- [x] [LIV-06](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-06) Cùng chữa sau trận — Cần LIV-04, ERR-01
- [x] [LIV-09](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-09) Phòng tự làm hoặc do chủ phòng điều khiển — Cần LIV-03
- [x] [LIV-10](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-10) Báo cáo phiên trực tiếp theo người và câu — Cần LIV-04, LIV-09, QUI-10
- [ ] [CLS-09](./docs/Dac-ta-web-hoc-tieng-Nhat.md#cls-09) Báo cáo lượt giao và bài bổ sung theo dạng — Cần CLS-04, CLS-06, QUI-10, JLT-09
- [ ] [LIV-11](./docs/Dac-ta-web-hoc-tieng-Nhat.md#liv-11) Nhiệm vụ tuần cùng bạn học — Cần LIV-08, PLN-10
