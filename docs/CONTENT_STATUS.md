# Trạng thái bộ học liệu N5 Hanami (CONTENT_STATUS.md)

**Ngày 26/12/2026.** Đã rà 10 bài N5, chuẩn hóa câu thoại, từ vựng, giải thích ngữ pháp và ngữ cảnh câu hỏi. `pnpm content:validate:all` ghi nhận 0 lỗi và 0 cảnh báo.

## Tổng hợp toàn bộ kho bản nháp (`seed/`)

| Chỉ số | Số lượng |
| --- | --- |
| Tổng số bài học (`draft`) | **10 bài** (`LES-N5-001` – `LES-N5-010`) |
| Tổng số câu hội thoại | **52 câu** |
| Tổng số từ vựng (mã `sense_id` không trùng giữa các bài) | **90 mục** |
| Tổng số điểm ngữ pháp (đủ 5 trường bắt buộc xuất bản) | **19 mẫu** |
| Tổng số câu hỏi kiểm tra (có bài tập trợ từ `particle` có cấu trúc mỗi bài) | **50 câu** |
| Âm thanh gắn sẵn | **52/52 WAV** · 181,912 giây · 8.741.736 byte |
| Còn thiếu tệp cục bộ | **0** |
| Số bài đã xuất bản trên Supabase thật | **0/10** |
| Số bài đủ điều kiện kỹ thuật để xuất bản | **0/10** |

> [!IMPORTANT]
> Cả 10 bài giữ `draft` và `pending_editor_review`. Đã dùng giọng tổng hợp **VOICEVOX Nemo**. Xem [danh mục, thông tin ghi công và điều khoản](../seed/media/README.md). Tệp hiện ở Git, chưa tải lên Supabase Storage và chưa xuất bản.

## Chi tiết từng bài học

| Mã bài | Tên bài | Chủ đề | Mục tiêu học tập chính | Học trước (khuyến nghị) | Thoại | Từ vựng | Ngữ pháp | Câu hỏi | Số WAV | Trạng thái kiểm duyệt |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| `LES-N5-001` | Gọi món | Ăn uống | Gọi nước/trà lịch sự với `N + をください` | — | 2 | 5 | 1 | 5 | 2 | `draft` · Chờ duyệt quyền |
| `LES-N5-002` | Chào hỏi | Giao tiếp | Chào hỏi, hỏi thăm sức khỏe, xin phép về trước | — | 6 | 9 | 2 | 5 | 6 | `draft` · Chờ duyệt quyền |
| `LES-N5-003` | Giới thiệu bản thân | Giao tiếp | Nói quê quán, ngành học, sở thích bằng `～から来ました` & `N1 の N2` | `LES-N5-002` | 5 | 9 | 2 | 5 | 5 | `draft` · Chờ duyệt quyền |
| `LES-N5-004` | Hỏi đường | Di chuyển | Hỏi đường, chỉ hướng rẽ với `Vて + ください` & `角を曲がる` | `LES-N5-002` | 5 | 11 | 2 | 5 | 5 | `draft` · Chờ duyệt quyền |
| `LES-N5-005` | Mua sắm | Mua sắm | Hỏi giá, so sánh giá và màu sắc, trả tiền bằng thẻ (`この/その/あの`, `N で`) | `LES-N5-001` | 6 | 9 | 2 | 5 | 6 | `draft` · Chờ duyệt quyền |
| `LES-N5-006` | Hỏi giờ | Thời gian | Hỏi giờ, nói khoảng giờ (`～から～まで`) và rủ cùng làm (`Vましょう`) | `LES-N5-002` | 5 | 8 | 2 | 5 | 5 | `draft` · Chờ duyệt quyền |
| `LES-N5-007` | Đi tàu điện | Di chuyển | Phân biệt tàu thường/nhanh, hỏi sân ga (`N に乗る`, `ぐらいで`) | `LES-N5-004`, `LES-N5-006` | 6 | 9 | 2 | 5 | 6 | `draft` · Chờ duyệt quyền |
| `LES-N5-008` | Sinh hoạt hằng ngày | Đời sống | Kể giờ thức dậy, học bài, đi ngủ (`Thời gian に`, `N で`) | `LES-N5-006` | 6 | 11 | 2 | 5 | 6 | `draft` · Chờ duyệt quyền |
| `LES-N5-009` | Sở thích | Đời sống | Nói sở thích bằng `V (thể từ điển) + ことです` và bổ sung ý với `も` | `LES-N5-003` | 5 | 10 | 2 | 5 | 5 | `draft` · Chờ duyệt quyền |
| `LES-N5-010` | Hẹn gặp bạn bè | Giao tiếp | Rủ đi xem phim (`Vませんか`) và chốt điểm hẹn (`N で会う`) | `LES-N5-006`, `LES-N5-009` | 6 | 9 | 2 | 5 | 6 | `draft` · Chờ duyệt quyền |

## Nghe thử trước khi nhập

Chạy `pnpm content:listen` và mở `out/nghe-n5.html` để nghe theo từng vai hoặc cả bài, có thể ẩn bản dịch. Bản xem trước tại `/bai-hoc/goi-mon` dùng hai WAV của bài đầu khi bật xem trước. Chỉ hai câu này có đường dẫn phát mẫu. Kiểm thử trình duyệt đã giải mã 52 tệp. Cần người có chuyên môn nghe duyệt độ tự nhiên, ngữ điệu và ý nghĩa trước khi phát hành.

## Quy trình đưa bài học lên web thật

1. Đối chiếu lời thoại, nội dung và quyền với [ghi công VOICEVOX Nemo](../seed/media/README.md). Giữ nguyên trạng thái chờ duyệt trong gói nguồn.
2. Tài khoản có quyền biên tập tải các WAV của bài được chọn từ `seed/media/lesson-audio` lên `/quan-tri/hoc-lieu/tai-nguyen`. Giữ nguyên tên. Nếu đã có cùng tên, so sánh phiên bản trước khi làm tiếp.
3. Nhập JSON tương ứng từ `seed/` theo [hướng dẫn nhập](./CONTENT_IMPORT_GUIDE.md). Từng câu đã chứa `audio_asset_id`. Kiểm tra bản nháp và nghe trên Storage thật.
4. Chỉ cập nhật quyền sử dụng sau khi thẩm định. Quản trị viên duyệt phiên bản trước khi xuất bản. Sau lần tải tệp đầu tiên, kiểm tra lại sao lưu và [diễn tập phục hồi](./BACKUP_RESTORE.md).
