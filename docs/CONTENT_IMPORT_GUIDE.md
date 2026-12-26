# Hướng dẫn nhập và quản lý học liệu hàng loạt (Kho học liệu Hanami)

Dành cho **biên tập viên (`editor`)** và **quản trị viên (`admin`)** vận hành nội dung tại `/quan-tri/hoc-lieu`. Không cần biết lập trình.

---

## 1. Kiến trúc khu vực Kho học liệu

| Đường dẫn | Chức năng | Quyền |
| --- | --- | --- |
| `/quan-tri/hoc-lieu` | Tổng quan số liệu thật (bài học, từ vựng, Kanji, ngữ pháp, câu hỏi, hội thoại, phân bổ JLPT, lần nhập gần đây) và danh sách phiên bản bài học | `editor`, `admin` |
| `/quan-tri/hoc-lieu/thu-vien` | Thư viện học liệu độc lập: tìm kiếm Kanji/kana/tiếng Việt không dấu (`nuoc` → `nước`), lọc, sắp xếp, xem lịch sử phiên bản, sửa có khóa lạc quan, lưu trữ mềm, xuất dữ liệu | `editor`, `admin` |
| `/quan-tri/hoc-lieu/nhap` | Trình hướng dẫn **Nhập hàng loạt** 5 bước hỗ trợ `.xlsx`, `.csv`, `.tsv`, `.json` | `editor`, `admin` |
| `/quan-tri/hoc-lieu/lich-su-nhap` | Lịch sử các đợt nhập (`IMP-...`), chi tiết từng dòng, tải lại báo cáo lỗi và **hoàn tác an toàn** | Xem: `editor`/`admin` · Hoàn tác: **`admin`** |
| `/quan-tri/hoc-lieu/tai-nguyen` | Tải lên hàng loạt âm thanh/hình ảnh, chống ghi đè trùng tên, đối chiếu theo mã học liệu và gắn tệp vào bản nháp | `editor`, `admin` |

---

## 2. 6 bộ tệp mẫu (Template)

Tải trực tiếp trong Bước 2 của `/quan-tri/hoc-lieu/nhap` (hoặc gọi `GET /api/v1/admin/content/templates/[type]?format=xlsx|csv|json`):

1. **`Hanami_Vocabulary_Template.{xlsx,csv,json}`** — Từ vựng (`sense_id`, `word_code`, `surface`, `reading` kana thuần, `gloss_vi`, `part_of_speech`, `level`, `topic`, ví dụ song ngữ, `audio_asset_id`, `image_asset_id`, `source`, và các cột vị trí tùy chọn trong bộ dùng chung: `collection_name`, `edition`, `unit_number`, `group_name`, `lesson_number` để trống nếu không chia Bài, `source_order`, `source_range`, hoặc `placements` JSON khi một nghĩa xuất hiện ở nhiều vị trí).
2. **`Hanami_Kanji_Template.{xlsx,csv,json}`** — Kanji (`code`, `character`, `han_viet`, `meaning_vi`, `on_readings`/`kun_readings` phân cách bằng `|`, `strokes`, `radical`, `level`, từ ví dụ, gợi ý nhớ).
3. **`Hanami_Grammar_Template.{xlsx,csv,json}`** — Ngữ pháp (`code`, `pattern`, `formula`, `explanation_vi`, `usage_vi`, `context_vi`, `note_vi`, `level`, `topic`, `example_ja`, `example_vi`).
4. **`Hanami_Quiz_Template.{xlsx,csv,json}`** — Câu hỏi (`code`, `question_type`: `single_choice` hoặc `particle`, `choice_a..d`, `correct_option_id`, `explanation_vi`, và các trường trợ từ kèm `distractor_notes_raw` dạng `B: lý do | C: lý do`).
5. **`Hanami_Dialogue_Template.{xlsx,csv,json}`** — Hội thoại (`dialogue_code`, `line_code`, `sort_order`, `speaker_vi`, `ja`, `reading`, `vi`, `audio_asset_id`, `related_vocab`).
6. **`Hanami_Lesson_Template.{xlsx,json}`** — Gói bài học đầy đủ gồm **9 sheet Excel**: `HuongDan`, `BaiHoc`, `HoiThoai`, `TuVung`, `NguPhap`, `CauHoi`, `LuaChon`, `LienKet`, `TaiNguyen` (liên kết theo `lesson_id`, tối đa 25 bài mỗi đợt).

> [!TIP]
> - **Màu tiêu đề Excel:** Đỏ hoa anh đào (`#C53D58`) là cột bắt buộc; Xanh chàm (`#53658A`) là cột tùy chọn.
> - **Dòng ví dụ mẫu:** Mã bắt đầu bằng `EXAMPLE-` (hoặc `[MẪU]`) sẽ được hệ thống **tự động bỏ qua** khi nhập.
> - **Giữ số 0 ở đầu:** Các cột mã đã định dạng kiểu Text (`@`). Khi tự tạo CSV/TSV, hãy lưu bằng bảng mã **UTF-8 (khuyến nghị UTF-8 BOM)**.

---

## 3. Quy trình Nhập hàng loạt 5 bước

1. **Bước 1 — Chọn loại học liệu:** Từ vựng, Kanji, Ngữ pháp, Câu hỏi trắc nghiệm, Hội thoại hoặc Gói bài học hoàn chỉnh.
2. **Bước 2 — Tải tệp lên:** Kéo thả hoặc chọn `.xlsx`, `.csv`, `.tsv`, `.json` (tối đa **10 MB**, **12 sheet**, **10.000 dòng/sheet**, **60 cột**, **4.000 ký tự/ô**). Hệ thống tự chặn tệp macro (`.xlsm`, `vbaProject.bin`), zip bomb (>25 MB giải nén) và đánh dấu ô công thức (không thực thi).
3. **Bước 3 — Ánh xạ cột:** Tự nhận diện tiêu đề tiếng Việt, tiếng Anh và tiếng Nhật kèm nhãn tin cậy (`Cao`, `Trung bình`, `Chưa ghép`). Cột lạ sẽ để trống thay vì đoán sai. Có thể đặt giá trị mặc định, chọn sheet, xem trước 10 dòng và **lưu cấu hình ánh xạ** để dùng lại.
4. **Bước 4 — Kiểm tra dữ liệu:** Hiển thị 8 bộ đếm (tổng, hợp lệ, lỗi, cảnh báo, trùng trong tệp, trùng với kho, tạo mới, bỏ qua/cập nhật), 6 bộ lọc, phân trang 50 dòng/trang, **sửa nhanh lỗi trực tiếp và kiểm tra lại**, so sánh **trùng lặp song song**, và **tải báo cáo lỗi** (`.xlsx`/`.csv`).
5. **Bước 5 — Xác nhận nhập:** Chọn chiến lược xử lý trùng lặp (mặc định **`skip` — Bỏ qua**), xem tóm tắt và xác nhận. Hệ thống chia lô tự động tối đa **500 dòng/lô**, dùng `idempotency_key` để gửi lại khi mất mạng với cùng nội dung, và trả mã đợt **`IMP-...`**.

---

**Xử lý khi mạng gián đoạn.** Nếu vẫn ở màn hình xác nhận, giữ nguyên tệp và cấu hình rồi bấm xác nhận lại. Sau khi tải lại trang hoặc đổi tệp, trình nhập tạo khóa mới. Hãy đối chiếu lịch sử trước khi nhập lại để tránh tạo bản sao. Nếu một lô xung đột, chỉ lô đó được hoàn lại. Kiểm tra lịch sử trước khi đổi tệp hay bắt đầu một đợt mới. Quản trị viên có thể bấm **Dừng nhập** để đóng một đợt dở. Các dòng đã ghi được giữ nguyên. Đợt đã dừng không nhận thêm lô và chỉ được hoàn tác sau khi kiểm tra điều kiện.

**Gói bài học.** Dùng Excel nhiều sheet hoặc JSON. CSV và TSV dành cho từng loại riêng. Ghi các mã bài nên học trước trong `recommended_before` phân cách bằng `|`. Nếu mã câu hỏi và mã hội thoại trùng nhau, điền `target_sheet` ở sheet `TaiNguyen`. Ghi chính xác `CauHoi` hoặc `HoiThoai`. Chỉ thêm dòng khi có tên tệp. Khi xuất nhiều loại ra CSV, lọc theo `item_type` và tách từng loại trước khi nhập lại.

## 4. Quy tắc an toàn & chống nhầm lẫn tiếng Nhật

- **Luôn ép bản nháp:** Dù tệp Excel ghi `status=published` hoặc `rights_status=approved`, máy chủ luôn bỏ qua, phát cảnh báo và lưu ở trạng thái `draft` + `pending_editor_review`.
- **Bỏ qua mục trùng** là mặc định. Nếu hai dòng có cùng nội dung chính nhưng cần lưu riêng, chọn tạo mã mới. Muốn cập nhật theo mã, giữ một dòng cho mỗi mã. Khi thấy xung đột, kiểm tra lại để lấy phiên bản mới nhất.
- **Không tự gộp từ đồng hình/đồng âm:**
  - Cùng mặt chữ khác cách đọc (vd: `生` `なま` vs `せい`) → cảnh báo `same_surface_diff_reading`, cho phép giữ cả hai nếu khác mã.
  - Đồng âm khác nghĩa (vd: `橋` vs `箸` cùng `はし`) → cảnh báo `same_reading_diff_meaning`, không tự gộp.
- **Không ghi đè bài đã xuất bản:** Chiến lược `update_draft` chỉ sửa bản `draft`/`reviewed`; mục đã `published` luôn bất biến.
- **Chống Formula Injection (CWE-1236):** Mọi ô xuất ra `.xlsx`/`.csv` bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r` đều được chèn dấu nháy đơn `'` phía trước.

---

## 5. Hoàn tác an toàn (chỉ Quản trị viên `admin`)

Vào `/quan-tri/hoc-lieu/lich-su-nhap` → biểu tượng hoàn tác bên cạnh đợt `IMP-...`:
- Hệ thống xem trước số mục mới sẽ chuyển sang `archived` và số bản nháp sẽ khôi phục về **snapshot phiên bản trước**.
- Nếu có bất kỳ mục nào trong đợt **đã xuất bản**, **đang liên kết trong bài học**, hoặc **đã bị chỉnh sửa sau lần nhập**, hoàn tác sẽ bị **chặn** và hiển thị rõ lý do.
- Phải nhập lý do hoàn tác (tối thiểu 3 ký tự) — mọi thao tác đều ghi vào `content_audit_log`.

---

## 6. Dùng lại học liệu trong Trình biên tập bài học

Khi soạn bài tại `/quan-tri/hoc-lieu/[id]/sua`, các mục **Hội thoại**, **Từ vựng**, **Ngữ pháp** và **Câu hỏi kiểm tra** đều có nút **Chọn từ Kho học liệu**:
- Tìm nhanh bằng Kanji, hiragana, katakana hoặc tiếng Việt không dấu.
- Chèn bản sao độc lập vào `lesson_revisions.body` và ghi nhận tham chiếu vào `lesson_content_links` khi lưu bản nháp. Hai thao tác nằm trong một giao dịch. Khi mở lại, hệ thống giữ liên kết còn đủ mã và đúng loại trong bài. Nếu mã bị xóa hoặc đổi thì liên kết cũ được gỡ.
- Từ vựng trong thư viện có thể thiếu ví dụ. Khi chèn vào bài, kiểm tra và điền cả **Ví dụ tiếng Nhật** và **Dịch ví dụ tiếng Việt** trước khi lưu bản nháp.
- **Chỉnh sửa học liệu trong Thư viện về sau không âm thầm thay đổi nội dung bài học đã xuất bản.**

---

## 7. Tải lên & gắn tài nguyên media hàng loạt

1. Mở `/quan-tri/hoc-lieu/tai-nguyen`.
2. Đặt tên tệp âm thanh/ảnh theo mã ổn định (vd: `VOC-N5-001.mp3`) — chỉ gồm chữ Latin, số, `-`, `_`.
3. Kéo thả nhiều tệp (`.mp3`/`.wav` ≤ 8 MB, `.png`/`.webp`/`.jpg` ≤ 4 MB). Tệp trùng tên bị từ chối (`409`), không bao giờ ghi đè.
4. Nghe/xem trước, chọn các gợi ý khớp tự động theo tên mã và bấm **Gắn đã chọn**. Máy chủ xác minh tệp thực sự tồn tại trên Supabase Storage trước khi cập nhật bản nháp.
