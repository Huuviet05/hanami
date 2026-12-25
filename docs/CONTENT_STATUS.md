# Trạng thái bộ học liệu N5 Hanami (CONTENT_STATUS.md)

**Cập nhật:** 26/12/2026 — kiểm chứng tự động bằng `pnpm content:validate:all` và `pnpm content:report:all` (**0 lỗi cấu trúc, 0 cảnh báo**).

## Tổng hợp toàn bộ kho bản nháp (`seed/`)

| Chỉ số | Số lượng |
| --- | --- |
| Tổng số bài học (`draft`) | **10 bài** (`LES-N5-001` – `LES-N5-010`) |
| Tổng số câu hội thoại | **52 câu** |
| Tổng số từ vựng (mã `sense_id` không trùng giữa các bài) | **90 mục** |
| Tổng số điểm ngữ pháp (đủ 5 trường bắt buộc xuất bản) | **19 mẫu** |
| Tổng số câu hỏi kiểm tra (có bài tập trợ từ `particle` có cấu trúc mỗi bài) | **50 câu** |
| Số tệp âm thanh còn thiếu (tất cả `audio_asset_id: null`) | **52 tệp** |
| Số bài đã xuất bản trên Supabase thật | **0/10** |
| Số bài đủ điều kiện kỹ thuật để xuất bản | **0/10** |

> [!IMPORTANT]
> Tất cả 10 tệp trong `seed/` là **nội dung nguyên bản tự biên soạn**, giữ nguyên `status: "draft"`, `rights_status: "pending_editor_review"` và `audio_asset_id: null`. Chưa tạo tệp âm thanh giả, chưa tự xác nhận bản quyền và chưa tự xuất bản lên Supabase thật. Đã xác minh **0 rò rỉ đáp án** vào static JS bundle (`.next/static/chunks/`).

## Chi tiết từng bài học

| Mã bài | Tên bài | Chủ đề | Mục tiêu học tập chính | Học trước (khuyến nghị) | Thoại | Từ vựng | Ngữ pháp | Câu hỏi | Thiếu âm thanh | Trạng thái kiểm duyệt |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| `LES-N5-001` | Gọi món | Ăn uống | Gọi nước/trà lịch sự với `N + をください` | — | 2 | 5 | 1 | 5 | 2 | `draft` · Chờ quyền & âm thanh |
| `LES-N5-002` | Chào hỏi | Giao tiếp | Chào hỏi, hỏi thăm sức khỏe, xin phép về trước | — | 6 | 9 | 2 | 5 | 6 | `draft` · Chờ quyền & âm thanh |
| `LES-N5-003` | Giới thiệu bản thân | Giao tiếp | Nói quê quán, ngành học, sở thích bằng `～から来ました` & `N1 の N2` | `LES-N5-002` | 5 | 9 | 2 | 5 | 5 | `draft` · Chờ quyền & âm thanh |
| `LES-N5-004` | Hỏi đường | Di chuyển | Hỏi đường, chỉ hướng rẽ với `Vて + ください` & `角を曲がる` | `LES-N5-002` | 5 | 11 | 2 | 5 | 5 | `draft` · Chờ quyền & âm thanh |
| `LES-N5-005` | Mua sắm | Mua sắm | Hỏi giá, chọn màu/kích thước, trả tiền bằng thẻ (`この/その/あの`, `N で`) | `LES-N5-001` | 6 | 9 | 2 | 5 | 6 | `draft` · Chờ quyền & âm thanh |
| `LES-N5-006` | Hỏi giờ | Thời gian | Hỏi giờ, nói khoảng giờ (`～から～まで`) và rủ cùng làm (`Vましょう`) | `LES-N5-002` | 5 | 8 | 2 | 5 | 5 | `draft` · Chờ quyền & âm thanh |
| `LES-N5-007` | Đi tàu điện | Di chuyển | Phân biệt tàu thường/nhanh, hỏi sân ga (`N に乗る`, `ぐらいで`) | `LES-N5-004`, `LES-N5-006` | 6 | 9 | 2 | 5 | 6 | `draft` · Chờ quyền & âm thanh |
| `LES-N5-008` | Sinh hoạt hằng ngày | Đời sống | Kể giờ thức dậy, học bài, đi ngủ (`Thời gian に`, `N で`) | `LES-N5-006` | 6 | 11 | 2 | 5 | 6 | `draft` · Chờ quyền & âm thanh |
| `LES-N5-009` | Sở thích | Đời sống | Nói sở thích bằng `Vる ことです` và bổ sung ý với `も` | `LES-N5-003` | 5 | 10 | 2 | 5 | 5 | `draft` · Chờ quyền & âm thanh |
| `LES-N5-010` | Hẹn gặp bạn bè | Giao tiếp | Rủ đi xem phim (`Vませんか`) và chốt điểm hẹn (`N で会う`) | `LES-N5-006`, `LES-N5-009` | 6 | 9 | 2 | 5 | 6 | `draft` · Chờ quyền & âm thanh |

## Quy trình đưa bài học lên web thật

1. Chuẩn bị tệp thu âm thật `.mp3` hoặc `.wav` (tối đa 8 MB, giọng Nhật rõ ràng, có quyền sử dụng hợp lệ).
2. Tải lên tại `/quan-tri/hoc-lieu/tai-nguyen` (hàng loạt, chống ghi đè, gợi ý khớp theo mã học liệu) hoặc mục **Quản lý tài nguyên**, nghe thử trực tiếp trong trình duyệt. Có thể nhập thêm học liệu rời (Từ vựng, Kanji, Ngữ pháp, Câu hỏi, Hội thoại) qua `/quan-tri/hoc-lieu/nhap` — xem [CONTENT_IMPORT_GUIDE.md](./CONTENT_IMPORT_GUIDE.md).
3. Gắn đúng tên tệp vào từng câu thoại bằng **Trình biên tập bài học** (`/quan-tri/hoc-lieu/[id]/sua`), xem trước tại `/xem-truoc`.
4. Kiểm tra bằng `pnpm content:validate -- --strict --media-dir=<thu-muc-media> <tep-json>` để xác minh nhị phân (magic bytes + dung lượng).
5. Chỉ đổi `rights_status` sang `"approved"` sau khi biên tập viên/chủ dự án rà soát bản quyền thật, rồi để tài khoản `admin` bấm **Duyệt và xuất bản**.
