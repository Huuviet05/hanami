# Hanami · Rà soát PostgreSQL và Storage cho đặc tả 2.0

**Ngày 26/12/2026 · Đợt 8**. Đối chiếu nhánh `main` tại `9c9976b`, thư mục [migration](../supabase/migrations/), mã đọc và ghi dữ liệu, danh mục PostgreSQL và Supabase Advisors của dự án Hanami. Truy vấn chỉ đọc, giới hạn ở cấu trúc, quyền và số liệu tổng hợp. Không thay schema, chính sách, tài khoản, nội dung hay tệp trên Beta.

**Quyết định kiến trúc** — Giữ Firebase Auth, Supabase PostgreSQL và Storage riêng tư. Mở rộng theo từng đợt với dữ liệu có phiên bản. Việc cần chuẩn bị trước lần thêm bảng đầu tiên là nâng cấp quy trình sao lưu đang kiểm tra một danh sách bảng cố định.

## 1. Bằng chứng hiện trạng

| Đã đối chiếu | Kết quả | Giới hạn của kết luận |
| --- | --- | --- |
| Lịch sử migration | 17/17 cặp phiên bản và tên trùng nhau, mới nhất `20261226102357_n3_practice`. | So tên và phiên bản chưa chứng minh từng câu lệnh trên máy chủ giống Git. |
| Phạm vi lưu trữ | 5 bảng `public`, 24 bảng `hanami_private`, 29/29 bật RLS. Bucket `lesson-audio` riêng có 112 đối tượng. | Chưa kiểm thử tải cao hoặc đo băng thông. Đợt này không tải lại các WAV. |
| Quyền hàm | 71 hàm public, 0 hàm public chạy theo quyền chủ hàm. 80/94 hàm riêng chạy với quyền chủ hàm, cả 80 có cấu hình `search_path`. | Cần xét nội dung và quyền từng hàm trước khi đổi. Chỉ đếm cấu hình chưa chứng minh từng đường đọc đều đúng. |
| Học liệu đang hiệu lực | N5 có 10 bài, 50 câu, 0 câu nghe. N3 có 10 bài, 100 câu gồm 30 câu nghe dùng 30 tệp khác nhau. Không thấy liên kết WAV thiếu trong 30 câu này. | Câu nghe dùng lại hội thoại. Chưa có kho đề thi đủ phần được duyệt. |
| Phát hành trước | 50 sự kiện xuất bản N3 mở rộng có `actor_id` rỗng, khớp [đợt 7](./PROGRESS.md#n3-wave-7) do quản trị database thực hiện. | Trường rỗng cũng có thể do xóa người dùng. Không suy ra danh tính chỉ từ trường này. |
| Dữ liệu học hiện còn | 1 lượt bắt đầu, 0 lượt đã nộp, 0 thẻ và 0 lượt ôn. Hồ sơ thử cũ đã được dọn theo tiến độ. | Không thể suy ra tỷ lệ quay lại, hiệu quả FSRS hay hiệu năng thực tế từ mẫu này. |
| Sao lưu | Vai trò sao lưu có SELECT và 27 chính sách `backup_read` trên 27 bảng, không có quyền INSERT/UPDATE/DELETE trực tiếp trên 29 bảng. Hai bảng phiên bị loại. | Kiểm tra chi tiết bản phục hồi gần nhất ở [đợt 7](./PROGRESS.md#n3-wave-7). Chưa xác nhận có bản sao ngoài máy chạy lịch. |

### Phân quyền đang dùng

Firebase xác minh đăng nhập. Máy chủ Next.js dùng phiên Hanami liên kết `accounts` qua mã Firebase. PostgreSQL xác định người hiện tại qua `account_id()` và vai trò qua `member_role()`. Vai trò PostgreSQL `anon` cũng được dùng cho cuộc gọi có phiên Hanami. Không đồng nhất vai trò đó với khách chưa đăng nhập. Khi thêm tài nguyên, lấy chủ sở hữu từ phiên và xác minh quyền ngay cả khi đã ẩn nút thao tác.

- `profiles` cho phép đọc và sửa hồ sơ của chính mình. `attempts` cho phép đọc lượt của chính mình. `lesson_revisions` giới hạn đọc trực tiếp cho biên tập và quản trị. Khóa đúng và nội dung sau khi nộp cần tiếp tục ở dữ liệu riêng cho tới thời điểm được phép.
- `cards` còn quyền đọc và ghi trực tiếp cho `anon`, nhưng chính sách `own_card` giới hạn vào thẻ của mình có `note_id IS NULL`. Hiện có 0 thẻ dạng này. Trước khi thu hẹp quyền, kiểm tra máy khách cũ, lệnh nhập và các hàm ghi. Thẻ đang liên kết ghi chú phải đi qua nghiệp vụ ôn.
- `staff` có một hàng vai trò toàn cục mỗi tài khoản. Không thể dùng riêng giá trị `teacher` để suy ra tư cách thành viên, quyền xem bài hay chấm điểm trong một lớp. Đọc dữ liệu lớp cần kiểm tra quan hệ hiện hành với đúng lớp và bài giao.
- [Supabase Advisors](https://supabase.com/docs/guides/observability/advisors) ghi hai thông báo bảo mật mức INFO cho `sessions` và `session_issuer` vì bật RLS mà không có policy. Cả `anon`, `authenticated` và vai trò sao lưu đều không có quyền đọc/ghi trực tiếp hai bảng này. Giữ phạm vi đó, không thêm policy rộng để xóa thông báo. Mục sức khỏe không trả cảnh báo tại lần kiểm tra. Xem [hướng dẫn RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## 2. Việc cần xử lý theo thứ tự

| Ưu tiên | Ràng buộc hiện tại | Quyết định và kiểm chứng |
| --- | --- | --- |
| Trước migration thêm bảng | [snapshot.mjs](../scripts/backup/snapshot.mjs) từ chối sao lưu khi danh sách quan hệ thay đổi. [Vai trò sao lưu](../supabase/migrations/20261226001729_backup_operator.sql) và số liệu đối soát cũng có danh sách riêng. | Cập nhật đồng bộ danh sách, quyền tối thiểu, hàm đếm, bản chạy lịch, phục hồi và thử các bản sao cũ. Tệp mới cần phạm vi Storage và thủ tục xóa tương ứng. |
| Trước lần phát hành ngoài CMS tiếp theo | Nhật ký theo từng tài nguyên chưa biểu diễn riêng người phê duyệt và dịch vụ thực thi. Gói N3 v1 chỉ áp dụng cho đúng bản đã duyệt. | Theo OPS-09, dùng mã lô, nguồn thao tác và tham chiếu phê duyệt có kiểm chứng. Không tạo tài khoản giả, không thay dữ liệu lịch sử, không mở hàm nhập tùy ý. |
| Trước hoàn tác FSRS | Khóa `review_log(owner_id,event_id)` và duy nhất `(card_id,version)`. `new_used` đếm sự kiện `was_new`. Hạ phiên bản sẽ xung đột lượt sau. | Tăng phiên bản khi hoàn tác. Đếm suất theo sự kiện còn hiệu lực trong hàng đợi, Hôm nay, giới hạn và báo cáo. T22 kiểm tra chấm lại và xung đột đa thiết bị. |
| Trước thẻ nâng cao | Duy nhất `cards(note_id,direction)`, hướng chỉ có `ja` và `vi`. | Thêm khóa mẫu và vị trí vùng trống ổn định. Ánh xạ hai hướng cũ theo đúng ID, giữ nguyên lịch và lịch sử trước khi thay ràng buộc. Thử một ghi chú với hai vùng trống và hai hướng cũ. |
| Trước quiz mới | `question_revisions` và `attempt_items` bắt buộc có `choices`, `correct_option_id`. Câu đã chọn chỉ có một `selected_option_id`. | Giữ bộ đọc cũ. Thêm mô hình đáp án theo loại với quy tắc kiểm tra có phiên bản. Không nhồi danh sách đáp án vào chuỗi ID. Kiểm tra riêng dữ liệu trả trước và sau nộp. |
| Trước thi đủ phần | `attempts.mode` đang có sáu loại. `jlpt` đã phục vụ N5 rút gọn. Chưa có trạng thái và hạn riêng từng phần. | Giữ nghĩa cũ của `jlpt`. Tách lượt thi đủ phần, chỉ công bố sau khi mọi phần đã khóa hợp lệ. Không chuyển lượt cũ thành thi thử chính thức. |

## 3. Thiết kế đích theo đợt

Tên bảng dưới đây là **đề xuất**. Chỉ tạo những gì đợt triển khai cần. Chủ sở hữu, trạng thái và phiên bản phải có ràng buộc ở cơ sở dữ liệu. Trường JSON chỉ chứa cấu hình hoặc dữ liệu biến thiên đã kiểm tra. Không sao chép đáp án vào dữ liệu đọc trực tiếp của học viên.

| Phạm vi | Dữ liệu và bất biến đề xuất | Khi ghi hoặc thu hồi |
| --- | --- | --- |
| 9–10 · SRS, DEK | `review_presets` và `review_preset_versions` theo chủ. Bộ tham chiếu cấu hình cùng chủ. Lưu phiên bản đã dùng cùng tham số trong lịch sử. `review_reversals` duy nhất theo sự kiện gốc. `card_holds` tách nguyên nhân và ngày hết hạn. | Khóa hồ sơ rồi thẻ theo cùng thứ tự như thao tác chấm. Xác minh phiên bản thẻ, cấu hình và sự kiện cuối trước khi ghi. Không chạy I/O ngoài trong giao dịch. Hoàn tác không hồi sinh nguồn đã bị thu hồi. |
| 11–12 · MED | `media_sources`, `media_revisions`, `segments`, `note_segments`. Duy nhất mã đoạn theo bản, kiểm tra 0 ≤ đầu < cuối ≤ độ dài. Liên kết ghi chú theo chủ và bản. Với WAV có sẵn có thể lưu mã câu và bản bài để tái tạo mốc. | Không lưu URL có chữ ký vào thẻ. Mỗi lần nghe kiểm tra quyền và phiên bản, từ chối liên kết hết hạn. Giữ văn bản nếu được phép. Tệp riêng phải có hạn lưu, dọn tệp tải dở. Bản thu đối chiếu cục bộ không thuộc kho này. |
| 13 · QUI | `item_formats`, `answer_specs` riêng theo bản câu và `item_responses` theo mục trong lượt. Câu phát hành một lần có bản chụp cách chấm. `item_intervals` theo người, mục và mã sự kiện. | Máy chủ nhận số thứ tự tăng dần. Gửi lại cùng thao tác trả biên nhận, khác nội dung báo xung đột. Gộp khoảng thời gian trùng. Không suy ra thời gian từng câu bằng cách chia đều cả lượt. |
| 14–15 · CMS, JLT | `exam_blueprints`, `item_types`, `stimulus_revisions`, `exam_forms`, `exam_sections`, `exam_runs`, `section_runs`. Khóa cấp, năm, phiên bản và vị trí khối. Ràng buộc duy nhất một phần đang mở trên mỗi lượt. | Chốt hạn theo máy chủ. Câu trả lời, tác vụ đóng phần và nộp kết quả phải cùng kiểm tra khóa phần. Tệp thi tách khỏi kho tự học. Tôn trọng hạn 24 giờ của lượt và tách lượt sự cố. |
| 16 · PLN | `path_revisions`, `path_steps`, `xp_events`, `quest_periods`, `quest_contributions`. Tiến độ trỏ về lượt học hiện có. Duy nhất người, loại thưởng và nguồn nghiệp vụ. Mỗi nhiệm vụ chỉ nhận một lần mỗi sự kiện. | Giữ ngày, múi giờ và phiên bản luật khi chốt. Hoàn tác dùng bản ghi bù. Gợi ý cho người học cần giải thích được và loại nội dung chưa có quyền. |
| 17 · AID, OPS | `consent_receipts`, `processing_jobs`, `usage_entries`, `assistant_revisions`. Đồng ý theo người, nhà cung cấp, mục đích, phiên bản chính sách. Mỗi yêu cầu có một lần giữ hạn mức và một kết quả đối soát. | Kiểm tra trước khi xếp hàng, trước khi gửi và khi lưu. Xử lý ngoài giao dịch. Xóa kết quả cá nhân theo chính sách, tách sổ chi phí tối giản khỏi nội dung. Không đưa tệp cá nhân hoặc đáp án vào log. |
| 18 · LIV | `rooms`, `room_members`, `rounds`, `live_responses`, `score_events`. Duy nhất phòng, vòng, người trả lời. Mã tham gia có hạn, không thay cho xác thực thành viên. | Máy chủ chốt lần trả lời hợp lệ đầu tiên và sự kiện điểm trong một giao dịch. Đồng bộ chỉ phát trạng thái công khai được phép. Kết nối lại đọc trạng thái đã chốt, không khởi tạo lượt mới. |
| 19 · CLS | `classes`, `class_members`, `assignments`, `assignment_roster`, `submissions`. Danh sách lúc giao tách khỏi quyền hiện tại. Nhiều lượt nộp thuộc một người và lần giao. | Kiểm tra lại quyền khi xuất, tải, chấm và giao bổ sung. Người rời lớp không làm sai mẫu số đã chốt. Khi xóa tài khoản áp dụng ẩn danh hoặc xóa theo chính sách. Không xuất sổ lỗi cá nhân. |

### Phát hành và quyền sử dụng

Dùng `resource_rights` gắn với phiên bản tài nguyên, ghi phạm vi, hiệu lực, yêu cầu ghi công và tham chiếu bằng chứng. Lô vận hành `release_batches` có khóa duy nhất theo nguồn và mã lô, dấu kiểm tra, trạng thái và mã bản sao. Liên kết `content_audit_log` bằng mã lô cho các lần mới. Tách người phê duyệt và định danh vận hành. Không ghi hồi tố danh tính cho 50 mục cũ.

Khi một bài được thay bằng bản mới, kiểm tra lại câu bổ sung do `current_questions` nối với `current_lessons`. Trước khi công bố phải hiện phần chênh lệch số câu và các thẻ, mẫu đề chịu ảnh hưởng. Chặn xuất bản nếu quyền không rõ. Gỡ nguồn phải chặn cả đường phát trực tiếp và bản sao trong kho cá nhân ngoài phạm vi được cấp.

## 4. Hiệu năng và chỉ mục

Tại thời điểm kiểm tra, [Advisors](https://supabase.com/docs/guides/observability/advisors) trả về **12 khóa ngoại thiếu chỉ mục hỗ trợ** và **10 chỉ mục chưa ghi nhận sử dụng**, đều ở mức INFO. Đây là cơ sở để chọn truy vấn cần đo. Không thêm hoặc xóa chỉ mục trong đợt 8.

| Nhóm cần đo | Khóa ngoại chưa có chỉ mục hỗ trợ |
| --- | --- |
| Theo lỗi và câu hỏi | `mistake_events.mistake_id`, `content_reports.question_revision_id` |
| Hoàn tác nhập | `import_batch_items.target_lesson_revision_id` |
| Tham chiếu tài khoản | `content_audit_log.actor_id`, `content_item_revisions.actor_id`, `content_items.created_by`, `content_items.updated_by`, `content_reports.handled_by`, `import_batches.undone_by`, `lesson_content_links.created_by`, `ops_incidents.acknowledged_by`, `lesson_revisions.withdrawn_by` |

1. Kiểm tra lịch sử sửa lỗi, thu hồi câu và hoàn tác lô trên bản phục hồi với dữ liệu giả lập đủ lớn. Đo cả tác động khi xóa tài khoản. So sánh `EXPLAIN (ANALYZE, BUFFERS)` trước và sau trên môi trường cách ly. Ưu tiên cột dẫn đầu khớp truy vấn thực tế, ghi riêng chi phí ghi và dung lượng.
2. Giữ `cards_due`, `review_log_owner_day` và `qrev_bank_filter` làm mốc. Với lọc chỉ theo cấp và kỹ năng, đo riêng vì khóa hiện có bắt đầu bằng cấp rồi chủ đề. Chỉ thêm chỉ mục khi kiểm chứng được cải thiện.
3. Mười chỉ mục chưa ghi nhận sử dụng nằm trên thẻ, sổ lỗi, thư viện học liệu, liên kết bài và mục nhập lô. Các truy vấn tìm kiếm, truy vết và hoàn tác diễn ra không thường xuyên. Quan sát cả chu kỳ nhập, học, báo lỗi và xóa trước khi cân nhắc loại bỏ.

## 5. Trình tự thay đổi an toàn

1. **Đóng mốc**. Lưu phiên bản migration, số lượng theo chủ đề, số thẻ, lượt chấm, lượt làm, liên kết WAV và lô duyệt. Xác minh bản sao database, Storage và sổ yêu cầu xóa trên PostgreSQL riêng. Dùng tài khoản thử trong bản cách ly.
2. **Bổ sung tương thích**. Tạo migration mới, thêm cột tùy chọn hoặc bảng riêng với RLS, khóa sở hữu, chỉ mục và quyền tối thiểu. Cấm truy cập trực tiếp dữ liệu chấm. Không sửa các migration đã triển khai.
3. **Kiểm tra OPS-06 trong cùng thay đổi**. Cập nhật [danh mục cần phục hồi](../scripts/backup-verify.mjs), [snapshot](../scripts/backup/snapshot.mjs), quyền đọc và hàm đếm trong migration mới, [kiểm thử SQL](../supabase/tests/), dữ liệu kiểm thử và runtime Windows. Tránh khoảng thời gian tác vụ chạy với schema không tương thích. Giữ hai bảng phiên ngoài bản sao. Thử mất một quyền đọc phải báo lỗi. Kiểm tra khôi phục được bản trước nâng cấp theo schema tương ứng rồi chạy migration tiến.
4. **Chuyển dữ liệu**. Chuyển theo lô nhỏ có điểm tiếp tục, chạy lại không tạo trùng. Giữ ID thẻ, hạn, phiên bản và các bản chụp lượt cũ. So khớp kết quả đọc giữa hai mô hình trước khi mở ghi mới.
5. **Nghiệm thu**. Kiểm tra hai tài khoản, hai thiết bị, lỗi giữa giao dịch, gửi trùng, thứ tự sai, thu hồi quyền, xóa tài khoản và phục hồi. Chạy `pnpm backup:sql`, `pnpm test` và các ca trình duyệt liên quan. Kiểm tra Advisors và quyền hàm mới. Trước mở rộng, xác minh bản sao sau migration và chạy lại [quy trình phục hồi](./BACKUP_RESTORE.md).
6. **Quay lui**. Nếu sai số liệu hoặc quyền, dừng tác vụ ghi mới, tắt tính năng và giữ cấu trúc bổ sung. Chỉ dùng lại bộ đọc cũ cho dữ liệu tương thích. Đối chiếu phần đã ghi trong khoảng chuyển đổi và thực hiện sửa tiến. Không khôi phục đè sản xuất khi chưa bảo toàn các sự kiện mới và yêu cầu xóa.
