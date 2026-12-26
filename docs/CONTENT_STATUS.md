# Trạng thái học liệu Hanami

## Đợt 7 · 26/12/2026

[50 câu luyện bổ sung](./PROGRESS.md#n3-wave-7) đã xuất bản cho 10 bài N3 v1. Mỗi bài có thêm 1 câu từ vựng, 1 câu ngữ pháp, 1 câu đọc và 2 câu nghe. Kho hiện có **150 câu** gồm 50 câu N5 và 100 câu N3. Trong số đó, 30 câu N3 dùng 30 WAV khác nhau. Đề cuối bài vẫn có 5 câu mỗi bài. Số tài liệu và tệp âm thanh không đổi.

## Đợt 6 · 26/12/2026

Đã xuất bản [10 bài N3 đầu tiên](../seed/n3/README.md) qua CMS trên Supabase. Tất cả ở phiên bản 1, bản lưu 2. [Bản phục hồi sau phát hành](./PROGRESS.md#n3-wave-6) khớp 20 tài liệu đã duyệt và SHA-256 của 112 WAV.

| Cấp | Bài đã xuất bản | Lượt thoại | Mục từ | Ngữ pháp | Câu hỏi | WAV riêng |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| N5 | 10 | 52 | 90 | 19 | 50 | 52 |
| N3 | 10 | 60 | 80 | 20 | 50 | 60 |
| Tổng | 20 | 112 | 170 | 39 | 100 | 112 |

Phần N3 có 231,574 giây âm thanh và 11.120.200 byte. Mười câu nghe dùng lại bản thu của chính bài đó. Phần luyện JLPT rút gọn vẫn dành cho N5.

## Bộ N5

**Đợt 3 · 26/12/2026.** Đã xuất bản cả 10 bài của lô `IMP-01460858` trên Supabase `hanami`. Tài khoản đã đăng nhập có thể học và lưu tiến độ. Xem [kiểm thử thực tế](./PROGRESS.md#n5-wave-3).

## Đối chiếu N5 giữa Git và Supabase

| Chỉ số | Số lượng |
| --- | --- |
| Tổng số bài học | **10 bài** (`LES-N5-001` – `LES-N5-010`) |
| Tổng số câu hội thoại | **52 câu** |
| Tổng số từ vựng (mã `sense_id` không trùng giữa các bài) | **90 mục** |
| Tổng số điểm ngữ pháp (đủ 5 trường bắt buộc xuất bản) | **19 mẫu** |
| Tổng số câu hỏi kiểm tra (có bài tập trợ từ `particle` có cấu trúc mỗi bài) | **50 câu** |
| Âm thanh gắn sẵn | **52/52 WAV** · 181,912 giây · 8.741.736 byte |
| Còn thiếu tệp cục bộ | **0** |
| Số bài đã xuất bản trên Supabase thật | **10/10** |
| Số bài qua kiểm tra kỹ thuật trong CMS | **10/10** |
| Tệp ở bucket riêng `lesson-audio` khớp SHA-256 | **52/52** |

> [!IMPORTANT]
> Tệp `seed/` là đầu vào nhập liệu và luôn bắt đầu ở `draft` và `pending_editor_review`. Trên CMS, 10 bài đều có `revision=1`, `edit_version=2`, `rights_status=approved`, `approved_by` và `published_at`. Quyết định xuất bản được ghi vào `lesson_revisions` và nhật ký. Trạng thái nháp trong JSON nguồn chỉ dùng khi nhập.

## Chi tiết từng bài học N5

| Mã bài | Tên bài | Chủ đề | Mục tiêu học tập chính | Học trước (khuyến nghị) | Thoại | Từ vựng | Ngữ pháp | Câu hỏi | Số WAV | Trạng thái kiểm duyệt |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| `LES-N5-001` | Gọi món | Ăn uống | Gọi nước/trà lịch sự với `N + をください` | — | 2 | 5 | 1 | 5 | 2 | Đã xuất bản · v1 |
| `LES-N5-002` | Chào hỏi | Giao tiếp | Chào hỏi, hỏi thăm sức khỏe, xin phép về trước | — | 6 | 9 | 2 | 5 | 6 | Đã xuất bản · v1 |
| `LES-N5-003` | Giới thiệu bản thân | Giao tiếp | Nói quê quán, ngành học, sở thích bằng `～から来ました` & `N1 の N2` | `LES-N5-002` | 5 | 9 | 2 | 5 | 5 | Đã xuất bản · v1 |
| `LES-N5-004` | Hỏi đường | Di chuyển | Hỏi đường, chỉ hướng rẽ với `Vて + ください` & `角を曲がる` | `LES-N5-002` | 5 | 11 | 2 | 5 | 5 | Đã xuất bản · v1 |
| `LES-N5-005` | Mua sắm | Mua sắm | Hỏi giá, so sánh giá và màu sắc, trả tiền bằng thẻ (`この/その/あの`, `N で`) | `LES-N5-001` | 6 | 9 | 2 | 5 | 6 | Đã xuất bản · v1 |
| `LES-N5-006` | Hỏi giờ | Thời gian | Hỏi giờ, nói khoảng giờ (`～から～まで`) và rủ cùng làm (`Vましょう`) | `LES-N5-002` | 5 | 8 | 2 | 5 | 5 | Đã xuất bản · v1 |
| `LES-N5-007` | Đi tàu điện | Di chuyển | Phân biệt tàu thường/nhanh, hỏi sân ga (`N に乗る`, `ぐらいで`) | `LES-N5-004`, `LES-N5-006` | 6 | 9 | 2 | 5 | 6 | Đã xuất bản · v1 |
| `LES-N5-008` | Sinh hoạt hằng ngày | Đời sống | Kể giờ thức dậy, học bài, đi ngủ (`Thời gian に`, `N で`) | `LES-N5-006` | 6 | 11 | 2 | 5 | 6 | Đã xuất bản · v1 |
| `LES-N5-009` | Sở thích | Đời sống | Nói sở thích bằng `V (thể từ điển) + ことです` và bổ sung ý với `も` | `LES-N5-003` | 5 | 10 | 2 | 5 | 5 | Đã xuất bản · v1 |
| `LES-N5-010` | Hẹn gặp bạn bè | Giao tiếp | Rủ đi xem phim (`Vませんか`) và chốt điểm hẹn (`N で会う`) | `LES-N5-006`, `LES-N5-009` | 6 | 9 | 2 | 5 | 6 | Đã xuất bản · v1 |

## Nghe thử và phạm vi duyệt

Chạy `pnpm content:listen` và mở `out/nghe-n5.html` để nghe theo từng vai hoặc cả bài, có thể ẩn bản dịch. Bản xem trước tại `/bai-hoc/goi-mon` dùng hai WAV của bài đầu khi bật xem trước. Chỉ hai câu này có đường dẫn phát mẫu. Kiểm thử trình duyệt đã giải mã 52 tệp. Đã nghe đối chiếu 52 câu với lời Nhật và bản dịch, rà cách đọc, nội dung, phương án và lời giải. Đợt duyệt bằng AI này chưa có giáo viên bản ngữ thẩm định độc lập. Nên kiểm tra thêm độ tự nhiên và ngữ điệu trước khi phát hành.

## Bằng chứng duyệt và đối soát

1. Nguồn ghi trên từng bài là hội thoại và bài tập tự biên soạn cho Hanami. Âm thanh dùng [VOICEVOX Nemo](../seed/media/README.md). Giữ ghi công khi phát hoặc phân phối và không dùng tệp cho học máy. Xem [điều khoản chính thức](https://voicevox.hiroshiba.jp/nemo/term/).
2. `pnpm content:validate:all` kiểm tra đầu vào nên vẫn báo chờ quyền. `pnpm content:review` áp dụng [phiếu duyệt](../seed/review/n5-v1.json) trong bộ nhớ, so SHA-256 của JSON từng bài và danh mục WAV sau `JSON.stringify`, kiểm tra từng tệp và các điều kiện xuất bản. Đây là kiểm tra cục bộ. Khi thay đổi học liệu, rà lại bản mới và lập phiếu mới sau khi duyệt.
3. [Đồng bộ N5](../scripts/content/sync-n5.mjs) dùng phiên biên tập ở máy chủ. Tải tệp ở chế độ không ghi đè và đọc lại để so SHA-256. Sau đó nhập 10 bản nháp trong một giao dịch qua `commit_lesson_import_batch`. Mỗi lần xác nhận quyền bằng `update_lesson_draft` kiểm tra nội dung và phiên bản. Storage, lô nhập và các lần duyệt là các thao tác riêng. Nếu gián đoạn, đối chiếu các bài đã có trước khi chạy lại. Không tự xóa tệp hay sửa bài có khác biệt.
4. Đã [sao lưu và phục hồi](./BACKUP_RESTORE.md) trước và sau khi nhập. Bản sau khớp 10 nội dung đã duyệt, 10 liên kết lịch sử và 52 WAV. Tài khoản kỹ thuật đã được xóa. Chứng cứ vận hành nằm trong [tiến độ đợt 2](./PROGRESS.md#n5-wave-2).

## Sau khi xuất bản

- Mười bản đã được khóa và xuất bản trong cùng giao dịch. [Khối kiểm tra](../scripts/content/publication-n5.mjs) yêu cầu vai trò quản trị, so nội dung JSONB với phiếu duyệt, gọi `publish_lesson` rồi kiểm tra số câu hỏi và nhật ký của từng bài. Không đưa nội dung đề hoặc khóa phiên vào nhật ký vận hành. Khi cần sửa, tạo phiên bản mới theo quy trình đính chính.
- `pnpm content:drill` diễn tập trong PostgreSQL cách ly, gồm lỗi ở bài cuối và tái xuất bản. `pnpm release:check -- --live-backup` trên máy vận hành đọc số bài N5 đã xuất bản và chưa thu hồi. Hai lệnh không xuất bản thêm bài.
- Đã kiểm tra học, nghe, ôn thẻ, luyện lại lỗi và tiến độ trên Supabase thật. Dữ liệu thử đã được dọn. Các câu hỏi JLPT rút gọn hiện lấy từ bài học, không phải một đề thi chính thức.
