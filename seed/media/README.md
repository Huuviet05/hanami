# Âm thanh tiếng Nhật N5 · Hanami

**Giọng tổng hợp bằng VOICEVOX Nemo**. Bộ này gồm 52 câu thoại tự biên soạn, không có nhạc nền. Dùng [VOICEVOX Nemo Engine 0.26.0](https://github.com/VOICEVOX/voicevox_nemo_engine/releases/tag/0.26.0) chạy bằng CPU trên máy cục bộ. Chỉ tệp đầu ra và danh mục được đưa vào Git.

Khi sử dụng hoặc chia sẻ lại, giữ ghi công **VOICEVOX Nemo** ở nơi người nghe có thể thấy và tuân thủ [điều khoản VOICEVOX Nemo](https://voicevox.hiroshiba.jp/nemo/term/) cùng [điều khoản VOICEVOX](https://voicevox.hiroshiba.jp/term/). Không dùng các tệp này cho học máy. Việc duyệt nội dung và quyền sử dụng trên Hanami được thực hiện riêng.

## Cách nghe và kiểm tra

- Tại thư mục dự án, chạy `pnpm content:listen` và mở `out/nghe-n5.html`. Tệp chạy ngoại tuyến và tự chứa 52 bản WAV, lời thoại và bản dịch. Không gửi trang nghe thử cho học viên trước khi duyệt.
- [index.json](./index.json) gắn tên tệp với câu Nhật, mã giọng, chuỗi kana do bộ tổng hợp trả về, thời lượng và SHA-256. Ký hiệu ngắt và trọng âm trong trường `reading` dùng để rà cách đọc, không dùng làm furigana. Các tệp ở [lesson-audio](./lesson-audio/) dùng PCM 16-bit, mono, 24 kHz.
- Chạy `pnpm content:validate:all` để so danh mục với dữ liệu. Dùng `pnpm content:drill` khi Docker và age sẵn sàng để thử nhập, mã hóa, phục hồi và so từng byte trong môi trường cách ly.
- Mỗi người nói trong một bài dùng một mã giọng cố định. Tốc độ 0,90, độ đệm trước 150 ms và sau 240 ms. Đã chỉnh cách đọc 角 ở ngữ cảnh góc đường và 何 trong câu hỏi về sở thích. Các câu hỏi được thêm ngữ điệu nghi vấn khi tổng hợp. Âm lượng được cân theo phần có tiếng, với biên độ đỉnh giới hạn dưới ngưỡng méo.
- Khi sửa lời thoại, tổng hợp lại đúng câu đó, nghe kiểm tra và cập nhật danh mục. Sau khi một phiên bản đã được phát hành, tăng phiên bản bài và dùng tên mới cho các tệp của phiên bản mới. Giữ các tệp mà bài đã xuất bản còn sử dụng trong Storage.

Tên tệp `hanami-n5-004-s-03-v1.wav` chỉ bài 004, lượt thoại 03, phiên bản 1. Đường dẫn tải lên là `lesson-audio/<tên tệp>`. Trong JSON chỉ lưu tên tệp.
