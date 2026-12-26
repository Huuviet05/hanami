# Nhập bộ từ vựng dùng chung vào Hanami

Hãy triển khai và kiểm thử việc nhập từ vựng theo bộ vào Hanami trong dự án hiện tại. Mục tiêu là mọi người học, kể cả tài khoản mới, có thể mở cùng bộ đã xuất bản và học từng thẻ ngay. Mỗi người có tiến độ, ghi chú và lịch ôn riêng. Ưu tiên độ chính xác hơn số lượng.

## 1. Đối chiếu nguồn và cấu trúc

- Bắt đầu với Mimi Kara N3, Unit 01, 名詞A, Bài 1. Kiểm tra trọn một bài từ tệp nguồn đến màn hình học, sau đó tiếp tục các bài và cấp có đủ nguồn. Hỗ trợ hiển thị theo thứ tự N5, N4, N3, N2, N1.
- Tham khảo cách tổ chức của [Mimi Kara N3](https://www.vnjpclub.com/mimikara-n3/). [N3](https://www.vnjpclub.com/mimikara-n3-tu-vung/) và [N2](https://www.vnjpclub.com/mimikara-n2-tu-vung/) chia theo Unit và Bài. [N1](https://www.vnjpclub.com/mimikara-n1-tu-vung/) hiển thị Unit và khoảng số từ. Giữ thứ tự, tên nhóm và số thứ tự theo đúng ấn bản đã đối chiếu. Để trống trường Bài nếu nguồn không chia bài.
- Chỉ gắn tên Mimi Kara khi xác minh được đúng bộ, cấp độ, ấn bản và vị trí từng mục. Với N5 và N4, nếu chưa có nguồn Mimi Kara tương ứng, dùng bộ Hanami hoặc nguồn khác được phép và ghi rõ tên thật. Không suy ra cấp độ từ độ khó của từ hay tự điền những số thứ tự còn thiếu.
- Tìm tệp có sẵn trong dự án và nguồn được phép dùng chung. Ghi nguồn, phiên bản, vị trí và căn cứ quyền sử dụng cho từng lô, kể cả ví dụ và âm thanh. Không mặc định trang đọc được là được phép tái xuất bản. Không chép hàng loạt nội dung chưa có quyền hoặc vượt bước xác minh của trang.
- Nếu thiếu nguồn, vẫn hoàn thành luồng nhập, mẫu tệp và kiểm thử bằng từ đã xuất bản của Hanami trong môi trường thử. Ghi riêng các cấp còn thiếu và tệp cần bổ sung. Không gắn nhãn Mimi Kara cho dữ liệu thử.

## 2. Nhập dữ liệu một lần vào kho chung

- Đọc AGENTS.md, BACKLOG.md, các mục CMS-01/02, VOC-01/02/04, DEK-02/03, SRS-01–04 trong đặc tả, docs/CONTENT_IMPORT_GUIDE.md và docs/CONTENT_DATA_MODEL.md. Kiểm tra mã và cấu trúc Supabase hiện tại trước khi sửa. Đếm riêng từ trong bài đã xuất bản và từ độc lập.
- Dùng trình nhập học liệu tại `/quan-tri/hoc-lieu/nhap`, loại `vocabulary`, theo mẫu `Hanami_Vocabulary_Template`. Tránh luồng nhập CSV dành cho bộ thẻ cá nhân. Tái sử dụng cơ chế kiểm tra, phân quyền, lịch sử và hoàn tác của CMS.
- Ánh xạ `word_code`, `sense_id`, `surface`, `reading`, `gloss_vi`, `part_of_speech`, `level`, `topic`, `example_ja`, `example_vi`, `note_vi`, `source` và `audio_asset_id` nếu có. Ghi nguồn tường minh. Dùng đúng mã loại từ và quy tắc của mẫu hiện tại.
- Lưu riêng quan hệ giữa bộ, ấn bản, cấp, Unit, Bài nếu có, số thứ tự gốc và `sense_id`. Kiểm tra các trường này được lưu và đọc lại đúng sau khi nhập. Nếu mẫu hiện tại chưa hỗ trợ, bổ sung bảng ánh xạ hoặc mở rộng trình nhập tương thích với tệp cũ. Một nghĩa có thể xuất hiện ở nhiều nhóm mà vẫn giữ một mã ổn định.
- So với cả từ trong bài học và kho độc lập. Chỉ dùng lại mã khi đã khớp đúng nghĩa và cách đọc. Giữ riêng 橋 và 箸 dù cùng đọc はし. Phân biệt 開く đọc あく và ひらく theo ngữ cảnh. Đưa trường hợp mơ hồ vào danh sách cần duyệt. Không ghi đè bản đã xuất bản hay sửa thẻ cũ của người học.

## 3. Kiểm tra độ chính xác và xuất bản

- Đối chiếu từng mục với nguồn đúng ấn bản về vị trí và cấp. Kiểm tra mặt chữ, kana, trường âm, âm ngắt, từ loại và nghĩa bằng từ điển Nhật đáng tin cậy. Viết nghĩa Việt tự nhiên, đúng nghĩa dùng trong câu. Soát cặp ví dụ Nhật–Việt và phân biệt tự động từ, tha động từ khi có liên quan. Ghi lại nguồn đã tra. Thiếu bằng chứng hoặc có mâu thuẫn thì giữ chờ duyệt, không đoán.
- Chạy thử không ghi dữ liệu. Báo cáo theo cấp, Unit và Bài gồm số dòng nguồn, số nghĩa mới, số dùng lại, số thiếu, trùng, xung đột và lỗi kèm vị trí. Phân biệt số vị trí trong bộ với số nghĩa duy nhất. Không dùng kết quả kiểm tra định dạng để khẳng định đã duyệt ngôn ngữ.
- Nhập các dòng hợp lệ theo lô tối đa 500 dòng, dùng khóa chống nhập trùng. Lưu `draft` và `pending_editor_review`. Đối soát sau khi ghi. Chỉ cho người học xem phiên bản đã được duyệt nội dung, quyền sử dụng và xuất bản theo CMS. Không tự cấp quyền hay tự xác nhận thay người duyệt.

## 4. Học bằng thẻ và nghiệm thu

- Kiểm tra từ độc lập sau xuất bản có thực sự hiển thị ở phía người học. Nếu thiếu, bổ sung đường đọc có phân quyền và mục “Bộ từ vựng” trong giao diện hiện có. Cho chọn cấp → bộ → Unit → Bài nếu có → từng thẻ. Hiển thị số từ thực tế, tiến độ riêng và nút học tiếp.
- Mỗi thẻ kiểm tra một nghĩa. Mặt trước hiện từ tiếng Nhật. Mặt sau hiện kana, loại từ, nghĩa Việt, ví dụ Nhật–Việt và nút nghe nếu có tệp hợp lệ. Hỗ trợ lật, trước, sau và “Lưu từ”. Dùng quy ước tiếng Nhật, bàn phím và thiết bị di động trong AGENTS.md.
- Mở bộ chung không tự thêm toàn bộ từ vào hàng ôn. Khi người học chọn lưu, dùng cơ chế thẻ và lịch ôn hiện có. Chỉ cho chấm sau khi lật. Lưu lại cùng nghĩa và hướng phải giữ nguyên thẻ, lịch sử và hạn ôn.
- Thử bằng hai tài khoản. Cả hai thấy cùng bộ đã xuất bản, không thấy bản nháp. A lưu và ôn một thẻ thì B không đổi tiến độ hoặc hạn ôn. Nhập lại cùng tệp hai lần không làm tăng số nghĩa hay số vị trí. Kiểm tra tìm bằng chữ Nhật, kana và tiếng Việt, thứ tự bài, trường hợp thiếu âm thanh, quyền truy cập và giao diện 360 px.
- Bàn giao tệp nhập, tệp đối chiếu nguồn, báo cáo lỗi, mã lô thực tế, cách chạy lại và kết quả kiểm thử. Tách rõ số đã kiểm chứng, đã nhập nháp, đã xuất bản và còn thiếu theo cấp. Chỉ báo hoàn tất một cấp khi đã đối chiếu đủ với nguồn.
