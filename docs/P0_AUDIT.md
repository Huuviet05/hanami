# Kiểm toán toàn bộ 45 yêu cầu P0 (P0_AUDIT.md)

**Ngày kiểm toán:** 26/12/2026 (cập nhật sau Đợt 1 — Kho học liệu & Nhập hàng loạt, migration 11–14). Supabase `hanami` (`xhpdijlcdhuoyyinxwxj`): **14/14 migration**, **0 ERROR / 0 WARN** advisors.

*Ghi chú phạm vi:* Trình biên tập CMS, Asset Manager, Draft Preview, 9 bản nháp N5 bổ sung, `pnpm release:check` và toàn bộ **Đợt 1 (Kho học liệu & Nhập hàng loạt)** là các hạng mục mở rộng **ngoài backlog P0** — không làm thay đổi mẫu số hay tử số **44/45** P0 (`OPS-06` vẫn giữ `[ ]`, `DEK-06`/`DEK-07` chưa đánh dấu). Xem thêm [CONTENT_STATUS.md](./CONTENT_STATUS.md), [BETA_READINESS.md](./BETA_READINESS.md) và [CONTENT_DATA_MODEL.md](./CONTENT_DATA_MODEL.md).

**Phân loại trạng thái trung thực:**
- **Đã triển khai và kiểm thử:** có mã nguồn thật, kiểm thử tự động/tích hợp đạt, không còn lỗi chặn trong phạm vi P0.
- **Đã triển khai nhưng chưa xác minh thực tế:** có mã nguồn/công cụ đầy đủ và đã thử bằng fixture/emulator/Docker cách ly, nhưng còn thiếu bước xác minh trên hạ tầng/học liệu thật.
- **Đang thực hiện / Bị chặn do thiếu hạ tầng / Chưa triển khai:** ghi rõ nguyên nhân và bước cần làm.

Tổng hợp: **44/45** yêu cầu P0 được đánh dấu `[x]` trong [BACKLOG.md](../BACKLOG.md); **1/45** (`OPS-06`) giữ `[ ]` vì chưa kích hoạt lịch sao lưu vận hành thật và diễn tập bản sao dữ liệu thật.

## P0 / A · Tài khoản và học liệu (5)

| Mã chức năng | Yêu cầu | Trạng thái triển khai | Bằng chứng kiểm thử | Vấn đề còn tồn tại | Việc cần làm tiếp theo |
| --- | --- | --- | --- | --- | --- |
| ACC-02 | Đăng nhập bằng email | Đã triển khai và kiểm thử | `tests/p0a.test.mjs`, `login.account.ts` (T01), `p0a.sql`, đã kiểm tra tạo liên kết Firebase thật | Chưa gửi thử email vào hộp thư cá nhân production (tránh tốn quota) | Kiểm tra template tiếng Việt và Authorized domains trước khi mở thử |
| ACC-03 | Chọn mục tiêu ban đầu | Đã triển khai và kiểm thử | `tests/p0a.test.mjs`, `login.account.ts` (lưu N3, bỏ qua N5/15 phút), `p0a.sql` | Không có | Giữ nguyên |
| ACC-06 | Phân quyền dữ liệu | Đã triển khai và kiểm thử | `tests/p0a.test.mjs`, `access.spec.ts`, `p0a.sql` (T09), `quiz.account.ts` (T09) | Chưa cấp quyền `editor`/`admin` cho tài khoản thật nào | Chủ dự án cấp quyền theo `ACCOUNT_SETUP.md` khi cần duyệt bài |
| CMS-01 | Nhập học liệu có cấu trúc | Đã triển khai và kiểm thử | `tests/p0a.test.mjs`, `tests/content.test.mjs`, `content:validate`, `p0a.sql`, tải ảnh `lesson-media` mới trong `/quan-tri/hoc-lieu` | Chưa nhập bản thu thật | Dùng `pnpm content:validate` trước khi nhập gói bài chính thức |
| CMS-02 | Kiểm tra và xuất bản | Đã triển khai nhưng chưa xác minh thực tế (trên bài thật) | `tests/p0a.test.mjs` (đồng bộ Zod & JSON Schema PG), `p0a.sql` (T02), `login.account.ts` | Kho chính thức chưa có bài xuất bản; `LES-N5-001` còn thiếu quyền duyệt và bản thu `s-01`/`s-02` | Xác nhận bản quyền, tải âm thanh thật và để `admin` duyệt bài đầu tiên |

## P0 / B · Học một bài (12)

| Mã chức năng | Yêu cầu | Trạng thái triển khai | Bằng chứng kiểm thử | Vấn đề còn tồn tại | Việc cần làm tiếp theo |
| --- | --- | --- | --- | --- | --- |
| ACC-05 | Tùy chọn chữ Nhật | Đã triển khai và kiểm thử | `login.account.ts`, `preview.spec.ts`, `p0a.sql` | Chưa thử trên điện thoại vật lý/Safari | Kiểm tra tay trên thiết bị thật khi mở thử |
| PLN-02 | Danh sách bài theo cấp | Đã triển khai và kiểm thử | `login.account.ts` (T03), `p0a.sql`, empty state khi kho rỗng | Kho thật đang trống | Xuất bản bài đầu tiên để người học thấy nội dung |
| VOC-01 | Tìm bằng tiếng Nhật hoặc Việt | Đã triển khai và kiểm thử | `tests/study.test.mjs`, `login.account.ts` | Tìm kiếm phía ứng dụng (đủ cho kho nhỏ) | Chuyển tìm kiếm xuống PostgreSQL/phân trang khi kho lớn hơn |
| GRM-01 | Trang mẫu ngữ pháp | Đã triển khai và kiểm thử | `login.account.ts`, `p0a.sql` (kiểm tra chặn thiếu 5 trường bắt buộc), `tests/content.test.mjs` | Kho thật đang trống | Xuất bản `LES-N5-001` |
| OPS-01 | Đo thời gian hoạt động | Đã triển khai và kiểm thử | `tests/study.test.mjs`, `login.account.ts`, `p0a.sql` (T10 — 2 thiết bị 5 phút = 300s) | Lẻ dưới 15 giây cuối khi đóng tab có thể chưa gửi | Giữ theo thiết kế đặc tả |
| KAN-01 | Bảng chữ tương tác | Đã triển khai và kiểm thử | `login.account.ts`, hoạt động khi kho bài trống | Chưa thẩm định phát âm giọng thiết bị trên mobile thật | Nghe kiểm tra trên iOS/Android thật |
| VOC-02 | Xem nghĩa trong ngữ cảnh | Đã triển khai và kiểm thử | `login.account.ts` (phân biệt `橋`/`箸`) | Kho thật đang trống | Bổ sung học liệu chính thức |
| LES-01 | Bài học theo từng bước | Đã triển khai và kiểm thử | `login.account.ts`, `preview.spec.ts`, `p0a.sql` | Không có | Giữ nguyên |
| VOC-03 | Tra ngay trong câu | Đã triển khai và kiểm thử | `login.account.ts` (`飲みます` → `飲む`), `preview.spec.ts` | Không có | Giữ nguyên |
| LES-02 | Lưu chỗ học dở | Đã triển khai và kiểm thử | `login.account.ts` (T03), `p0a.sql` | Không có | Giữ nguyên |
| LES-03 | Ẩn và hiện bản dịch | Đã triển khai và kiểm thử | `login.account.ts`, `preview.spec.ts` | Không có | Giữ nguyên |
| MED-01 | Nghe theo câu có sẵn | Đã triển khai nhưng chưa xác minh thực tế (trên tệp thật) | `login.account.ts` (WAV mẫu, phát lại, báo lỗi), `/am-thanh/[asset]`, `p0a.sql` | Chưa có bản thu thương mại thật trong bucket `lesson-audio` | Tải tệp thật và nghe thử qua phiên học viên |

## P0 / C · Ghi nhớ (8)

| Mã chức năng | Yêu cầu | Trạng thái triển khai | Bằng chứng kiểm thử | Vấn đề còn tồn tại | Việc cần làm tiếp theo |
| --- | --- | --- | --- | --- | --- |
| DEK-01 | Tổ chức bộ thẻ | Đã triển khai và kiểm thử | `tests/cards.test.mjs`, `p0c.sql`, xác minh phiên thật ở P0/C | Không có | Giữ nguyên |
| DEK-02 | Tạo và sửa ghi chú | Đã triển khai và kiểm thử | `tests/cards.test.mjs`, `p0c.sql`, bổ sung `Cache-Control: private, no-store` cho `/api/v1/notes` | Không có | Giữ nguyên |
| DEK-03 | Phát hiện trùng | Đã triển khai và kiểm thử | `login.account.ts` (T04), `p0c.sql` | Không có | Giữ nguyên |
| SRS-01 | Hàng đợi ôn tập | Đã triển khai và kiểm thử | `tests/cards.test.mjs`, `p0c.sql` (T05) | Không có | Giữ nguyên |
| VOC-04 | Lưu từ kèm câu gốc | Đã triển khai và kiểm thử | `login.account.ts` (T04), `p0c.sql` | Cần bài xuất bản thật để lưu trực tiếp từ hội thoại | Xuất bản `LES-N5-001` |
| SRS-02 | Lật và tự đánh giá | Đã triển khai và kiểm thử | `login.account.ts` (T06), `preview.spec.ts`, sửa `reveal()` dùng `safeParse` | Không có | Giữ nguyên |
| SRS-03 | Ghi lịch mới bằng FSRS | Đã triển khai và kiểm thử | `tests/cards.test.mjs`, `login.account.ts` (T06), `p0c.sql`, bổ sung `Cache-Control: private, no-store` cho `/api/v1/reviews` | Không có | Giữ nguyên |
| SRS-04 | Giới hạn thẻ mới | Đã triển khai và kiểm thử | `p0c.sql` (T05 — hạn mức 0 và Quên học lại chỉ tính 1) | Không có | Giữ nguyên |

## P0 / D · Làm bài và sửa sai (10)

| Mã chức năng | Yêu cầu | Trạng thái triển khai | Bằng chứng kiểm thử | Vấn đề còn tồn tại | Việc cần làm tiếp theo |
| --- | --- | --- | --- | --- | --- |
| QUI-01 | Tạo bài luyện nhanh | Đã triển khai và kiểm thử | `tests/quiz.test.mjs`, `quiz.account.ts` (7/10 không lặp), `p0d.sql` | Kho thật chưa có câu hỏi duyệt | Bổ sung ngân hàng câu hỏi chính thức |
| QUI-02 | Câu hỏi một đáp án | Đã triển khai và kiểm thử | `tests/quiz.test.mjs`, `quiz.account.ts`, `p0d.sql`, thêm `recordOpsEvent` khi tải ảnh `/hinh-anh/[asset]` lỗi | Không có | Giữ nguyên |
| KAN-02 | Luyện nhận mặt chữ | Đã triển khai và kiểm thử | `tests/quiz.test.mjs`, `quiz.account.ts` (Hiragana/Katakana hàng K, đủ >= 4 lựa chọn) | Chưa thử trên điện thoại vật lý | Giữ nguyên |
| GRM-02 | Bài tập trợ từ | Đã triển khai và kiểm thử | `tests/quiz.test.mjs`, `quiz.account.ts`, `seed/LES-N5-001.json` (đã làm giàu `particle`) | Kho thật đang trống | Xuất bản câu hỏi trợ từ |
| QUI-03 | Nộp và xem lời giải | Đã triển khai và kiểm thử | `tests/quiz.test.mjs`, `tests/grade.test.mjs`, `quiz.account.ts` (3/1/1 = 60%), `p0d.sql` | Không có | Giữ nguyên |
| LES-04 | Kiểm tra cuối bài | Đã triển khai và kiểm thử | `quiz.account.ts` (T07 — 4/5 = 80%, retry giữ hoàn thành cũ), `p0d.sql` | Chưa có bài xuất bản thật | Xuất bản `LES-N5-001` |
| JLT-01 | Bài luyện N5 rút gọn | Đã triển khai và kiểm thử | `quiz.account.ts` (nhãn rút gọn, không quy đổi điểm thi), `p0d.sql` | Kho thật đang trống | Bổ sung câu hỏi N5 |
| ERR-01 | Ghi lỗi tự động | Đã triển khai và kiểm thử | `quiz.account.ts`, `p0d.sql` (gộp lỗi, gửi lại không tăng số lần sai) | Không có | Giữ nguyên |
| ERR-02 | Mở lại lời giải | Đã triển khai và kiểm thử | `quiz.account.ts` (nhãn Bỏ trống, lưu từ trùng giữ FSRS), `p0d.sql` | Không có | Giữ nguyên |
| ERR-03 | Luyện lại câu sai | Đã triển khai và kiểm thử | `tests/quiz.test.mjs` (T08 đủ 6 quy tắc), `quiz.account.ts`, `p0d.sql` | Không có | Giữ nguyên |

## P0 / E · Sẵn sàng mở thử (10)

| Mã chức năng | Yêu cầu | Trạng thái triển khai | Bằng chứng kiểm thử | Vấn đề còn tồn tại | Việc cần làm tiếp theo |
| --- | --- | --- | --- | --- | --- |
| ACC-08 | Xóa tài khoản | Đã triển khai và kiểm thử | `tests/p0e.test.mjs`, `p0e.account.ts` (Emulator re-auth, hủy, xóa, tombstone), `p0e.sql` | Chưa chạy xóa thử trên email/tài khoản thật (chủ đích bảo vệ dữ liệu thật) | Chỉ chạy thử với tài khoản kiểm thử riêng do chủ dự án tạo |
| PLN-01 | Việc tiếp theo | Đã triển khai và kiểm thử | `tests/p0e.test.mjs`, `p0e.account.ts` (`Ôn 8 thẻ` → bài dở → empty state), `p0e.sql` | Không có | Giữ nguyên |
| PLN-05 | Tiến độ trong ngày | Đã triển khai và kiểm thử | `tests/p0e.test.mjs`, `p0e.account.ts` (`18/15 phút`, vượt `+3 phút`), `p0a.sql` (T10) | Không có | Giữ nguyên |
| ERR-05 | Thống kê theo kỹ năng | Đã triển khai và kiểm thử | `tests/p0e.test.mjs`, `p0e.account.ts` (`1/2 + 8/8 = 9/10 = 90%`, rỗng = `Chưa có dữ liệu`), `p0e.sql` | Không có | Giữ nguyên |
| CMS-06 | Báo lỗi học liệu | Đã triển khai và kiểm thử | `p0e.account.ts` (không lộ email, admin xử lý), `p0e.sql` | Không có | Giữ nguyên |
| CMS-07 | Đính chính và thu hồi | Đã triển khai và kiểm thử | `p0e.account.ts`, `p0e.sql` (hide/purge, tạo bản sửa, lịch sử audit) | Không có | Giữ nguyên |
| OPS-02 | Tiếp tục trên thiết bị khác | Đã triển khai và kiểm thử | `login.account.ts`, `quiz.account.ts` (409 `stale_sequence`), `p0e.account.ts`, `p0c.sql` | Không có | Giữ nguyên |
| OPS-03 | Hiển thị trạng thái lưu | Đã triển khai và kiểm thử | `tests/p0e.test.mjs` (cô lập `sessionStorage` theo tài khoản), `p0e.account.ts` (503 → `Chưa xác nhận kết quả`) | Không có | Giữ nguyên |
| OPS-08 | Giám sát lỗi học tập | Đã triển khai và kiểm thử | `tests/p0e.test.mjs` (lọc PII 2 lớp), `p0e.account.ts` (mã `INC-…`, trang `/quan-tri/he-thong`), `p0e.sql`, thêm ghi lỗi tải ảnh `/hinh-anh/[asset]` | Không có | Giữ nguyên |
| OPS-06 | Sao lưu và phục hồi | Bị chặn do thiếu hạ tầng vận hành (đã xong công cụ & diễn tập cục bộ) | `tests/backup.test.mjs` (11 ca), `pnpm backup:preflight -- --mode=drill` (PASS), `pnpm backup:sql` (4/4 PASS), `pnpm backup:drill` (4,014s, 2 tệp Storage), `p0e.account.ts` (cảnh báo 24h, stalled/interrupted/incomplete/unverified) | Chưa có máy chạy lịch (PostgreSQL 17 client), kho lưu mã hóa ngoài repo, khóa age/Storage vận hành, lịch tự chạy và diễn tập bản dữ liệu thật | Hoàn tất cấu hình theo [BACKUP_RESTORE.md](./BACKUP_RESTORE.md) và [DEPLOYMENT.md](./DEPLOYMENT.md) |

## Lỗ hổng bảo mật & chất lượng đã phát hiện và sửa trong lần kiểm toán này

1. **`src/app/api/v1/notes/route.ts`**: bổ sung header `Cache-Control: private, no-store` cho phản hồi dữ liệu ghi chú cá nhân.
2. **`src/app/api/v1/reviews/route.ts`**: bổ sung header `Cache-Control: private, no-store` cho cả phản hồi `200` và `409` trong `outcome()`.
3. **`src/features/cards/actions.ts`**: đổi `identity.parse(...)` sang `identity.safeParse(...)` trong `reveal()` để tránh ném exception khi đầu vào sai định dạng.
4. **`src/app/hinh-anh/[asset]/route.ts`**: ghi nhận sự cố `recordOpsEvent("content", "image_download", ...)` khi tải tệp từ bucket `lesson-media` thất bại (không ghi tên tệp hay thông tin cá nhân).
