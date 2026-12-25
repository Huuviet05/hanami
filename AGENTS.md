# Web học tiếng Nhật cho người Việt

Đọc đúng mục liên quan trong `docs/Dac-ta-web-hoc-tieng-Nhat.md` theo mã trong `BACKLOG.md`. Khi cần dữ liệu mẫu, dùng `seed/LES-N5-001.json` ở phía máy chủ hoặc trong kiểm thử. Không gửi đáp án và lời giải cho trình duyệt trước lúc được phép xem.

## Khi thiết kế hoặc chỉnh giao diện

Chọn skill theo công việc. Tôn trọng yêu cầu hiện tại của người dùng và hệ thống giao diện đang có trong dự án.

- `$frontend-design` để tạo bố cục có bản sắc. Lấy nội dung đang học làm điểm nhấn, chẳng hạn chữ 水 đi cùng lời thoại, nút nghe và cách đọc みず.
- `$ui-ux-pro-max` để tra màu, kiểu chữ, điều hướng, cảm ứng và khả năng tiếp cận. Đối chiếu kết quả với ngữ cảnh học. Giữ trang Hôm nay tập trung vào việc tiếp theo như “Ôn 8 thẻ” hoặc “Học tiếp bài Gọi món”.
- `$animate` để thêm phản hồi khi mở bảng nghĩa, lưu một từ hoặc thay đổi trạng thái. Ưu tiên CSS cho hiệu ứng đơn giản.
- `$motion-react` khi dùng `motion/react` để kéo vuốt thẻ, chuyển bố cục hoặc đóng mở hộp thoại Base UI. Giữ thao tác bàn phím và hỗ trợ giảm chuyển động.
- `$choreograph` khi nhiều thành phần cần phối hợp, ví dụ lúc kết thúc bài, hiện kết quả rồi dẫn đến câu cần sửa.
- `$pick-ui-library` để chọn thư viện khi được yêu cầu. Kiểm tra thành phần sẵn có trong dự án trước khi đề xuất thêm phụ thuộc.
- `$review-animations` để rà soát mã chuyển động khi người dùng yêu cầu.

## Kiểm tra trước khi bàn giao UI

1. Dùng tiếng Việt có dấu. Gắn `lang="ja"` cho ngữ liệu tiếng Nhật. Dùng `ruby` và `rt` cho furigana. Bảo đảm lớp chú thích không chạm dòng trên và không tiết lộ đáp án ở bài kiểm tra cách đọc.
2. Kiểm tra màn hình rộng 360 px, bố cục máy tính, phóng to 200%, thao tác bàn phím và vùng chạm ít nhất 44 × 44 px cho các nút học chính. Thử nhập chữ Nhật qua IME. Enter xác nhận kanji không được nộp quiz.
3. Khi ôn thẻ, giữ vị trí các nút tự chấm ổn định. Chỉ cho chấm sau khi lật. Không để hiệu ứng làm chậm phím tắt hoặc gửi hai lần. Tôn trọng `prefers-reduced-motion` và bảo toàn nội dung khi tắt chuyển động.
4. Dùng chữ hoặc biểu tượng kèm nhãn để báo đúng, sai và chưa lưu. Trong giờ thi, giữ đồng hồ dễ đọc và tránh chuyển động trang trí quanh câu hỏi.
5. Nếu có môi trường chạy giao diện, thử trên trình duyệt và nêu rõ điều đã kiểm tra. `node check.mjs` chỉ xác minh dữ liệu, không kiểm tra giao diện.
