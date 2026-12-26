# Từ vựng Nhật – Việt cho dự án học tiếng Nhật

Gói này có 2.823 mục học trong 62 bài. Mở So-tra-tu-Nhat-Viet.html bằng trình duyệt để tìm từ, lọc theo cấp và bài hoặc xuất dữ liệu đã lọc. Chỉ cần Internet khi mở liên kết tham khảo.

| Cấp | Giáo trình tham khảo | Bài giữ theo sách | Số mục |
| --- | --- | --- | ---: |
| N5 | Minna no Nihongo sơ cấp I | 1–25 | 1.059 |
| N4 | Minna no Nihongo sơ cấp II | 26–50 | 884 |
| N3 | Mimikara Oboeru | Unit 1–12 | 880 |

## Sử dụng trong dự án

- Chọn một cách nhập, dùng mảng đầy đủ từ Tu-vung-N5-N4-N3.json hoặc tải từng bài trong thư mục units. Các bản theo cấp nằm ở levels. Chúng chứa cùng dữ liệu với bản đầy đủ.
- Mở mucluc.json để lấy đường dẫn theo Unit, số lượng và khoảng STT. Bản CSV dùng UTF-8 có BOM để đọc trong Excel trên Windows. Bản JSON dùng UTF-8 không BOM.
- Mỗi phần tử có một id duy nhất. Dùng id để cập nhật hoặc lưu tiến độ. Tránh dùng riêng mặt chữ, cách đọc hoặc STT làm khóa. Chẳng hạn hai mục đầu bài 11 đều là います nhưng luyện hai cách sử dụng riêng.
- Sắp xếp cấp theo mảng ["N5","N4","N3"], sau đó theo stt dạng số. Nếu dùng N4, Unit đầu tiên là 26. Khi thêm từ riêng, giữ nguyên id các mục đã có để bảo toàn lịch ôn.

```js
const items = await fetch('/Tu-vung-N5-N4-N3.json').then(r => r.json())
const lesson26 = items.filter(x => x.level === 'N4' && x.unit === 26)
                     .sort((a,b) => a.stt_unit - b.stt_unit)
```

## Trường dữ liệu

| Trường | Ý nghĩa |
| --- | --- |
| id | Mã ổn định theo giáo trình, cấp, số bài và vị trí trong bài của bộ dữ liệu này |
| level, book | Cấp học của dự án và tên giáo trình |
| unit, unit_title_vi | Số bài gốc và chủ đề tiếng Việt do người biên soạn đặt |
| stt | Số liên tục theo cấp, bắt đầu từ 1. N5 và N4 được đánh theo thứ tự bài trong từng cấp. N3 dùng số của danh sách tham khảo |
| stt_unit | Số thứ tự trong bài, bắt đầu từ 1, tiếp tục qua phần tổng hợp |
| section, section_title_vi | main là phần chính. matome là phần tổng hợp まとめ. Dùng section_title_vi làm tiêu đề hiển thị |
| word | Từ, cụm, mẫu giao tiếp hoặc tên riêng. Dấu ～ chỉ vị trí cần thay bằng từ hoặc số |
| kana | Cách đọc, giữ từ vay mượn ở katakana. Dấu ／ ngăn các biến thể. Một cách đọc có thể ứng với nhiều cách viết và ngược lại |
| meaning_vi | Nghĩa chính bằng tiếng Việt theo ngữ cảnh ôn tập. Một số mục đa nghĩa được giải thích theo nghĩa của bài |
| dictionary_form | Gợi ý dạng từ điển của động từ chính hoặc cụm động từ. Với nhiều cách viết, trường này ưu tiên cách thứ nhất. Có thể trống |
| is_proper_name | Nhãn để lọc bớt tên riêng, địa danh và tên minh họa. Được gán thủ công |
| source_url | Bài tham khảo dùng để tra vị trí. Mỗi liên kết mở một bài hoặc một nhóm từ |

## Nguồn và giới hạn

[3A Network](https://www.3anet.co.jp/np/info-detail/129/) xác nhận phạm vi hai tập 1–25 và 26–50. Xếp hai tập vào N5 và N4 theo lộ trình người dùng chọn. Các cấp là nhãn học trong dự án. Số lượng tính theo mục, bao gồm mẫu nói, hậu tố, tên riêng và các lần lặp được dạy ở bài khác. Vị trí dựa trên danh sách học [Minna của Minh Sensei](https://minhsensei.com/hoc-tu-vung-50-bai-minna-no-nihongo/bai-1).

[Danh mục ALC](https://book.alc.co.jp/search/s101747.html) liệt kê sách từ vựng Mimikara từ N3 trở lên. [Trang N3, ISBN 9784757436916](https://book.alc.co.jp/book/b10029921.html) ghi 876 từ. [Minh Sensei](https://minhsensei.com/tu-vung-mimikara-oboeru-n3) đánh 880 mục và [nguồn đối chiếu Unit 12](https://tiengnhatvui.com/tu-vung-mimi-kara-oboeru-n3-bai-12.html) cũng kết thúc ở 880. Giữ trọn dãy để tiện tra cứu. Chưa xác định được nguyên nhân chênh lệch hay bốn mục cụ thể có khác nhau giữa các bản hay không.

Theo thứ tự các phần ở [VNJPClub](https://www.vnjpclub.com/mimikara-n3-tu-vung/) và cách nhóm của Minh Sensei, phần tổng hợp được gắn vào cuối Unit trước. N3 có 820 mục chính và 60 mục tổng hợp. Các nhóm sau nằm trong tổng số 880.

| Unit | Mục chính | Mục tổng hợp | Chủ đề tổng hợp |
| --- | --- | --- | --- |
| 2 | 121–220 | 221–258 | Danh từ tạo từ động từ |
| 3 | 259–298 | 299–310 | Các cặp động từ đuôi まる và める |
| 11 | 796–835 | 836–845 | Động từ nấu ăn |

Bản tra cứu chuẩn hóa một số cách ghi và tự biên soạn nghĩa tiếng Việt ngắn. Ví dụ đã rà soát [使用中](https://jlearn.net/dictionary/%E4%BD%BF%E7%94%A8%E4%B8%AD), [お宅](https://kotobank.jp/word/%E5%BE%A1%E5%AE%85-452808), [具合](https://kotobank.jp/word/%E5%85%B7%E5%90%88-482073) và [N3 số 600](https://tuhoconline.net/tu-vung-n3-sach-mimi-kara-oboeru-8.html). Chưa đối chiếu toàn bộ từng dòng với sách in. Trước khi phát hành công khai, nên rà soát nội dung, quyền sử dụng và bản sách mà dự án muốn hỗ trợ.
