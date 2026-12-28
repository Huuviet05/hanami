# Ngân hàng luyện JLPT · Hanami 2026.1

Mở [/jlpt](https://hanami-nihongo.vercel.app/jlpt) sau khi đăng nhập. Chọn cấp, kỹ năng, dạng, chủ đề và 1–20 câu. Chọn trực tiếp một dạng sẽ chọn luôn kỹ năng tương ứng. Có thể thử loa bằng tiếng bíp độc lập khi trong bộ lọc có câu nghe. Không phát trước tệp của bài, không tính giờ và không tạo lượt khi thử loa.

Đây là danh mục nội bộ áp dụng năm 2026 cho câu trắc nghiệm chọn một đáp án. Kết quả gồm số câu đúng và tỷ lệ luyện tập. Không dùng tỷ lệ này để kết luận đỗ, trượt hoặc quy đổi điểm JLPT. Chưa có đề thi chính thức hoặc đề mô phỏng đủ phần.

## Phạm vi học liệu đã xuất bản

| Cấp | Từ vựng | Ngữ pháp | Đọc hiểu | Nghe hiểu | Tổng |
| --- | ---: | ---: | ---: | ---: | ---: |
| N5 | 21 | 18 | 11 | 0 | 50 |
| N3 | 20 | 30 | 20 | 30 | 100 |

N4, N2 và N1 chưa có câu đã duyệt trong ngân hàng này. Từ vựng của bộ thẻ và các tệp hội thoại không tự động trở thành câu kiểm tra. Số trên là đối chiếu lúc phát hành, giao diện luôn dùng số liệu máy chủ.

## Danh mục phiên bản 1

Nguồn phân loại là [ngân hàng N5](../seed/LES-N5-001.json), [các bài N3](../seed/n3/) và [50 câu luyện N3](../seed/n3/practice/n3-v1.json). Đối chiếu yêu cầu [JLT-09](./Dac-ta-web-hoc-tieng-Nhat.md#jlt-09) và [JLT-02](./Dac-ta-web-hoc-tieng-Nhat.md#jlt-02). Tên các dạng mô tả thao tác của người học. Không coi thứ tự Mondai hay số lượng câu trong kho là cấu trúc kỳ thi. Trước khi thiết kế đề đủ phần cần xác minh [hướng dẫn JLPT theo năm](https://www.jlpt.jp/reference/pdf/guide_2026.pdf) và [cách tính điểm chuẩn hóa](https://www.jlpt.jp/e/about/pdf/scaledscore_e.pdf).

| Mã dạng | Tên Việt | 日本語 | Kỹ năng | N5 | N3 |
| --- | --- | --- | --- | ---: | ---: |
| `kanji` | Đọc kanji | 漢字読み | vocab | 9 | 10 |
| `meaning` | Nghĩa của từ | 語の意味 | vocab | 5 | 0 |
| `context` | Từ trong ngữ cảnh | 文脈理解 | vocab | 1 | 10 |
| `expression` | Cách diễn đạt | 表現 | vocab | 6 | 0 |
| `particle` | Điền trợ từ | 助詞 | grammar | 10 | 10 |
| `pattern` | Chọn mẫu câu | 文法形式の判断 | grammar | 8 | 20 |
| `short` | Đọc đoạn ngắn | 短文理解 | reading | 11 | 4 |
| `notice` | Đọc thông báo | お知らせの読解 | reading | 0 | 16 |
| `detail` | Nghe chi tiết | ポイント理解 | listening | 0 | 22 |
| `action` | Nghe yêu cầu và hành động | 課題理解 | listening | 0 | 8 |

- Mã đầy đủ ghép cấp, dạng và phiên bản, ví dụ `N3.notice.v1`. Phần kiến thức ngôn ngữ gồm từ vựng và ngữ pháp. Đọc và nghe dùng ngữ liệu riêng. Quy ước này dành cho luyện tập.
- [Danh mục](../src/features/jlpt/forms.ts) và [bảng gán mã](../src/features/jlpt/classification-v1.json) ghim vào bài và câu phiên bản 1. Khi đổi học liệu, duyệt lại bản mới rồi thêm phiên bản bằng migration mới. Không sửa migration đã phát hành. Câu chưa phân loại vẫn có thể luyện nhanh.
- Máy chủ chỉ đếm bản hiện hành đã xuất bản, có người duyệt, quyền đã xác nhận, đáp án và lời giải. Thiếu đoạn đọc, tệp hoặc quyền phát thì loại khỏi bộ luyện. Kiểm tra Storage dựa trên đường dẫn, quyền và kích thước, không phát thử từng tệp lúc đếm.
- Trong cùng phiên bản bài, cấp, kỹ năng và chủ đề, các câu đọc có cùng `prompt_ja` sau khi bỏ khoảng trắng hai đầu hoặc câu nghe dùng cùng `audio_asset_id` nằm trong một cụm. Câu con xếp theo mã thứ tự từ điển, nên dùng hậu tố có độ rộng cố định. Nếu khác dạng, cụm quá 20 hoặc có câu không hợp lệ thì loại cả cụm. Người học chủ động nghe và có thể nghe lại.
- Máy chủ xáo trộn các cụm rồi chọn tổng lớn nhất không vượt yêu cầu bằng quy hoạch động. Không chia cụm và không lặp câu. Nếu thiếu, trả về số có thể ghép, chờ người học xác nhận. Nếu không ghép nổi một cụm, đổi số câu hoặc bộ lọc.
- Chỉ gửi số lượng trước khi tạo lượt. Sau khi tạo, giữ nguyên ID phiên bản câu, thứ tự và phương án trong lượt. Lời giải chỉ mở sau nộp. Gửi lại cùng mã yêu cầu và cấu hình trả về lượt cũ. Luyện lại mở bộ lọc của lượt trước để tạo một lượt riêng.
- Quản trị và biên tập có thể xem độ phủ theo số câu đang chọn, số nháp theo cấp và cảnh báo lỗi đang mở. Báo lỗi không tự thu hồi câu. Chưa có trình duyệt chéo, lắp mẫu đề hoàn chỉnh hoặc kiểm tra định mức toàn bộ phần thi.

## Kiểm thử

`pnpm test` đối chiếu bảng gán mã với SQL, bộ lọc, mã phiên bản và phép ghép cụm. `pnpm backup:sql` chạy trên PostgreSQL cách ly với 20 bài và 50 câu bổ sung, tạo riêng trường hợp hai câu chung thông báo, mất tệp, đổi phiên bản, báo lỗi, xem chéo tài khoản, gửi lại và chấm bài. Không chạy fixture trên Beta. Sau khi build, chạy `pnpm test:accounts tests/quiz.account.ts --workers=1` để kiểm tra trải nghiệm bằng Chrome và Firebase Auth Emulator.
