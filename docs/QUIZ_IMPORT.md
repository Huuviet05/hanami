# Nhập câu hỏi vào Hanami

1. Đăng nhập và mở [Soạn quiz](https://hanami-nihongo.vercel.app/quiz/soan) hoặc chỉnh sửa một quiz của bạn.
2. Chọn **Nhập câu hỏi** và tải mẫu **Excel**, **CSV** hoặc **JSON**. Thay các câu ví dụ bằng nội dung bạn có quyền sử dụng.
3. Chọn tệp trên máy. Mở từng câu để xem trước đáp án và lời giải. Nếu có lỗi, sửa tệp rồi chọn lại. Với JSON, số dòng trên màn hình là số thứ tự của câu trong mảng.
4. Bấm **Thêm … câu** để nối vào cuối bài. Hanami giữ các câu đã soạn và bỏ ô trống ban đầu của quiz mới. **Hủy** sẽ đóng cửa sổ và giữ nguyên bản đang soạn.
5. Kiểm tra tên, cấp độ và nội dung. Xác nhận quyền sử dụng rồi bấm **Lưu quiz** trước khi rời trang. Sau khi lưu, bạn có thể luyện thử, tạo phòng hoặc giao bài. Muốn đưa vào thư viện công khai, chọn **Gửi duyệt**.

## Mẫu Excel và CSV

Giữ nguyên hàng tiêu đề. Mỗi dòng gồm tám cột và tương ứng một câu.

| kind | prompt | A | B | C | D | answer | explanation |
|---|---|---|---|---|---|---|---|
| single | 駅 | Nhà ga | Bệnh viện | Sân bay | Công viên | A | 駅 (えき) nghĩa là nhà ga. |
| multi | 果物を選んでください。 | Táo | Cà rốt | Cam | Hành tây | A,C | Táo và cam là trái cây. |
| boolean | 一週間は七日です。 | | | | | TRUE | Một tuần có bảy ngày. |

- `single` dùng một chữ cái từ A đến D. `multi` dùng hai hoặc ba chữ cái khác nhau. Khi CSV phân cột bằng dấu phẩy, đặt trường như `"A,C"` trong dấu ngoặc kép.
- `boolean` dùng `TRUE` hoặc `FALSE` và để trống bốn ô A đến D.
- Excel dùng đuôi `.xlsx` và một trang tính. Dán dưới dạng giá trị để bỏ công thức và liên kết. Với CSV và JSON, lưu bằng UTF-8 để giữ dấu tiếng Việt và chữ Nhật.

## Mẫu JSON

Dùng mảng câu hỏi hoặc đối tượng có thuộc tính `questions` chứa mảng. Câu đúng/sai có thể bỏ `options`.

```json
[
  {
    "kind": "multi",
    "prompt": "果物を選んでください。",
    "options": ["Táo", "Cà rốt", "Cam", "Hành tây"],
    "answer": ["A", "C"],
    "explanation": "Táo và cam là trái cây."
  }
]
```

## Giới hạn

Mỗi tệp tối đa 3 MB. Một quiz có 1–500 câu, tính cả câu đã soạn. Câu hỏi dài tối đa 200 ký tự, mỗi lựa chọn 100 ký tự, lời giải 350 ký tự. Mỗi câu cần có lời giải. Tránh trùng câu và trùng lựa chọn kể cả khi chỉ khác chữ hoa, chữ thường hoặc khoảng trắng.

Hanami đọc tệp trên thiết bị và chỉ gửi nội dung quiz khi bạn lưu. Bản sao lưu hệ thống chứa quiz đã lưu. Bạn nên giữ tệp gốc trên máy nếu cần sửa hoặc dùng lại.
