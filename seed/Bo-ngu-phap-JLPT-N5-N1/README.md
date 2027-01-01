# Bộ ngữ pháp JLPT N5–N1

**632 mục · 53 Unit · 5 cấp độ · Nhật – Việt**

## Tra cứu ngay

Giải nén cả thư mục, nhấp đúp vào `tra-cuu-ngu-phap.html` và mở bằng Chrome, Edge, Firefox hoặc Safari. Sổ có dữ liệu nhúng sẵn, không cần cài đặt hoặc khởi động máy chủ. Chỉ khi mở liên kết nguồn mới cần mạng.

- Chọn cấp và Unit. Nhập từ khóa như `によって`, `điều kiện`, `dieu kien` hoặc `#25`. Tìm kiếm cũng nhận ID, ví dụ `jlpt-n5-u01-001`.
- Chọn ☆ để đánh dấu. Bật “Đã đánh dấu” rồi lưu JSON hoặc CSV để sao lưu nhóm này. Mức độ lưu lâu dài phụ thuộc trình duyệt và vị trí tệp trên máy.
- Bật “Ẩn bản dịch câu” và thử dịch. Bấm “Hiện bản dịch” ở dòng cần kiểm tra.
- “Lưu JSON” và “Lưu CSV” xuất tất cả kết quả đã lọc trên mọi trang, gồm cả câu dịch bị ẩn.

## Các tệp cần dùng

| Tệp hoặc thư mục | Công dụng |
|---|---|
| `jlpt-grammar-n5-n1.json` | Mảng đầy đủ cho dự án. Dùng tệp này khi cần nhập cả năm cấp. |
| `jlpt-grammar-n5-n1.csv` | Cùng dữ liệu, mã hóa UTF-8 có BOM, phân tách bằng dấu phẩy, phù hợp với Excel. |
| `tra-cuu-ngu-phap.html` | Sổ tra cứu ngoại tuyến độc lập. |
| `theo-cap/` | Mỗi cấp có một bản JSON và một bản CSV. |
| `theo-unit/N5/` đến `theo-unit/N1/` | Mỗi Unit có một cặp JSON và CSV trong thư mục của cấp đó. |
| `muc-luc.csv` | Tên Unit, số mục, dải STT và đường dẫn đến từng bài. |
| `manifest.json` | Danh mục cho ứng dụng và các đường dẫn tương đối trong gói. |
| `du-an/grammar.schema.json` và `du-an/grammar.d.ts` | Lược đồ dữ liệu và kiểu TypeScript. |
| `nguon-va-ky-hieu.md` | Nguồn tham khảo, ký hiệu ngữ pháp và cách chia bài. |

**Chọn một cách nhập dữ liệu.** Các bản theo cấp và theo Unit được tách từ bản chung. Nếu nhập cả ba bộ, mỗi mục sẽ xuất hiện nhiều lần. Sổ HTML cũng là bản chụp dữ liệu tại thời điểm xuất, nên việc sửa riêng JSON không làm thay đổi HTML.

## Phạm vi

| Cấp | Unit | Mục |
|---|---:|---:|
| N5 | 8 | 100 |
| N4 | 9 | 113 |
| N3 | 13 | 140 |
| N2 | 12 | 141 |
| N1 | 11 | 138 |
| **Tổng** | **53** | **632** |

## Tích hợp vào web

Đặt `jlpt-grammar-n5-n1.json` trong thư mục tĩnh của ứng dụng, chẳng hạn `public/data/`. Đoạn sau dùng trong một mô-đun JavaScript khi web đã chạy qua máy chủ.

```js
const response = await fetch('/data/jlpt-grammar-n5-n1.json')
if (!response.ok) throw new Error('Không đọc được dữ liệu ngữ pháp')
const grammar = await response.json()
const baiDauN3 = grammar
  .filter(item => item.level === 'N3' && item.unit === 1)
  .sort((a, b) => a.stt_unit - b.stt_unit)
```

Dùng `id` làm khóa chính khi thêm hoặc cập nhật. Giữ lại ID kể cả khi đổi tên Unit. Nếu cần sắp toàn bộ giáo trình, dùng thứ tự N5, N4, N3, N2, N1 rồi sắp `stt` tăng dần trong mỗi cấp.

| Trường | Kiểu | Ý nghĩa |
|---|---|---|
| id | string | Khóa duy nhất của mục, ví dụ jlpt-n5-u01-001 |
| level | string | N5, N4, N3, N2 hoặc N1 |
| unit | integer | Số Unit, bắt đầu từ 1 trong mỗi cấp |
| unit_title_vi | string | Tên Unit bằng tiếng Việt |
| stt | integer | STT từ 1 trong cấp |
| stt_unit | integer | STT từ 1 trong Unit |
| structure | string | Công thức hoặc các biến thể gần nghĩa |
| meaning_vi | string | Nghĩa và cách dùng tóm tắt |
| example_ja | string | Ví dụ tiếng Nhật |
| example_vi | string | Bản dịch tiếng Việt |

Mọi tệp con giữ nguyên ID và số thứ tự của bản chung. Khóa ghép cho một bài là `level` và `unit`. Hãy hiển thị các trường nội dung dưới dạng văn bản thuần. Mỗi mục là một cách dùng hoặc nhóm biến thể. Một số mẫu được ôn lại ở cấp sau nên không nên xóa trùng chỉ dựa vào cấu trúc.
