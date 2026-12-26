# Hanami N3 · Hội thoại và bài tập

Mỗi bài có 6 lượt thoại, 8 mục từ kèm ví dụ, 2 mẫu ngữ pháp và 5 câu kiểm tra. Các câu lần lượt kiểm tra cách đọc, trợ từ, mẫu câu, đọc hiểu thông báo và nghe một lượt thoại. Cần đọc đủ hội thoại, mở một từ và đạt ít nhất 4/5 để hoàn thành. Thứ tự học là gợi ý.

[Lộ trình N3](https://hanami-nihongo.vercel.app/lo-trinh/n3) xếp các cặp 001 và 004, 002 và 007, 006 và 008, 005 và 009, 003 và 010 thành 5 chặng. Mỗi bài có thêm 5 câu luyện tự do trong `practice/n3-v1.json`, gồm từ vựng, ngữ pháp, đọc hiểu và hai câu nghe. Gói chứa đáp án nên chỉ dùng trong CMS và kiểm thử. Không ghép vào đề cuối bài hoặc bản nghe ngoại tuyến.

| Mã | Tình huống | Mẫu câu |
| --- | --- | --- |
| `LES-N3-001` | Đổi tàu để kịp họp | 〜せいで · 〜ように |
| `LES-N3-002` | Đổi ca ở quán cà phê | 〜ことになる · 〜代わりに |
| `LES-N3-003` | Trả sách khi thư viện đóng cửa | 〜うちに · 〜のは…だけだ |
| `LES-N3-004` | Nhận lại chiếc ô để quên | 〜たばかり · 〜には |
| `LES-N3-005` | Đổi địa điểm lễ hội | 〜によると…そうだ · 〜だけでなく…も |
| `LES-N3-006` | Chọn cách gửi bưu kiện | 〜可能性がある · 〜はずだ |
| `LES-N3-007` | Góp ý cho bản báo cáo | 〜に比べて · 〜次第 |
| `LES-N3-008` | Đặt lịch sửa điều hòa | 〜かどうか · 〜によって |
| `LES-N3-009` | Tìm lối đi bộ an toàn | 〜ずに · 〜ようになる |
| `LES-N3-010` | Thuyết trình ở câu lạc bộ | 〜たびに · 〜ようとする |

## Nguồn và quyền sử dụng

Hanami tự biên soạn cho người Việt học ở mức N3. Đây là bài luyện theo tình huống, chưa có thẩm định độc lập của giáo viên bản ngữ. Nội dung thư viện, giá cước và giờ mở cửa trong bài là giả định để luyện đọc.

Giọng tổng hợp **VOICEVOX Nemo** theo [điều khoản sử dụng](https://voicevox.hiroshiba.jp/nemo/term/). Engine 0.26.0, tốc độ 0,96, PCM mono 24 kHz 16 bit. Mỗi tệp WAV có thông tin nguồn. [Danh mục giọng đọc](./media/index.json) ghi mã giọng, văn bản, cách đọc, thời lượng và SHA-256 từng tệp. Giữ dòng ghi nguồn khi sử dụng lại. Tuân thủ cả [điều khoản VOICEVOX](https://voicevox.hiroshiba.jp/term/). Không dùng các bản thu này cho học máy.

## Kiểm tra và nhập liệu

- `pnpm content:review:n3` kiểm tra phiếu duyệt, tín hiệu, cách gắn và nội dung 60 WAV. Mười câu nghe trỏ lại bản thu trong bài nên có 70 lượt tham chiếu.
- `pnpm content:listen:n3` tạo `out/nghe-n3.html` để nghe ngoại tuyến, kèm lời thoại và bản dịch. Trang này không chứa đề hoặc đáp án.
- `pnpm content:drill:n3` dùng Docker chạy thử cả N5 và N3 trên PostgreSQL cách ly, mô phỏng metadata Storage và kiểm tra quá trình học N3.
- `pnpm content:export:n3` tạo `out/hanami-n3-v1.json` cho người quản lý CMS. Gói có đáp án và lời giải. Chỉ đưa vào bước nhập bản nháp. Không phục vụ gói trong `public/` hoặc đóng gói cùng ứng dụng.

Bộ này đã xuất bản trên Hanami Beta. Khi sửa, tạo phiên bản đính chính ở CMS, giữ phiên bản đã học. Trên một môi trường mới, tải WAV vào bucket riêng `lesson-audio`, nhập JSON ở mục **Bài học hoàn chỉnh**, đối chiếu và xác nhận quyền từng bản rồi để quản trị viên duyệt. Phiếu duyệt chỉ khớp đúng nội dung của phiên bản đã kiểm tra.
