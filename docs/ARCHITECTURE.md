# Kiến trúc Hanami

## Phạm vi

Next.js App Router tách phiên người học khỏi bản mẫu trong trình duyệt. Với tài khoản, Firebase Auth xác minh đăng nhập Google hoặc Email Link, Supabase PostgreSQL lưu dữ liệu theo chủ sở hữu và Supabase Storage giữ âm thanh riêng tư. Chỉ bật bản mẫu ở máy phát triển. Xem [thiết lập và vận hành P0/A](./ACCOUNT_SETUP.md).

## Bài giao và phòng trực tiếp · LIV-09

- /phong tạo PIN đồng bộ hoặc liên kết giao bài một lần với hạn 1 giờ, 24 giờ hay 7 ngày. Hai đường dẫn và hai loại lệnh riêng biệt. QR được tạo cục bộ từ đường dẫn mời, không chứa thông tin phiên. Chỉ máy chủ lấy được bộ câu đầy đủ qua makeCards.
- /phong/bai/[id] dùng bảng riêng quiz_assignments với RLS, khóa ngoại chủ sở hữu và RPC quiz_assignment yêu cầu khóa máy chủ. Chủ phòng theo dõi trong /quiz/bai-giao. Mỗi tài khoản có tối đa 3 bài còn hạn, mỗi bài tối đa 30 người. Tựa đề và câu hỏi được cố định khi giao. Khách chỉ cần liên kết và biệt danh. Định danh người làm được dẫn xuất riêng theo bài từ tài khoản hoặc cookie khách HttpOnly có hạn 30 ngày. Khi mất cookie, khách mất khả năng tiếp tục lượt cũ.
- Trước mỗi lần ghi, máy chủ so khớp vị trí của người gửi. PostgreSQL khóa dòng, kiểm tra phiên bản và hạn. Gửi lại một câu đã lưu không tăng điểm. Hai người có thể ở hai câu khác nhau. Trước hạn, chủ chỉ nhận tiến độ, người học chỉ nhận câu hiện tại. Sau hạn hoặc khi chủ kết thúc, máy chủ tính báo cáo từ các câu đã chốt, trả cho người học phần cá nhân và thống kê chung. Thời gian tính cả lúc đóng trang. Không ghi vào FSRS.
- Quiz đã lưu giữ định dạng cũ khi thiếu kind. Câu đúng/sai dùng hai phương án. Chọn nhiều dùng bốn bit biểu thị tập lựa chọn, chỉ tính đúng nếu trùng cả tập. Báo cáo thống kê riêng từng lựa chọn nên tổng tỷ lệ có thể vượt 100%.
- Luyện từ bộ thẻ dùng capacity chung cho giao diện và kiểm tra máy chủ. Chọn một hoặc nhiều dựa vào số từ có nhóm cùng từ loại hợp lệ, ghép cặp dựa vào số nhóm đủ bốn từ. Vé lượt luyện dài được gia hạn khi tiếp tục làm bài.

## Điều phối tại trình duyệt · 13.10

- Máy chủ vẫn quyết định trạng thái trận, thời điểm được trả lời, đáp án và điểm. Sau khi nhận trạng thái `reveal`, tab chủ phòng có thể hẹn gửi lệnh `next` sẵn có kèm PIN và số câu. Tải lại trang đưa trình duyệt về chế độ thủ công. Chuyển tab hoặc kết nối lại cho người chơi đủ thời gian xem đáp án trước khi tự chuyển. Không hẹn kết thúc trận.
- Khi có mạng trở lại, đọc trạng thái từ máy chủ. Không tự gửi lại lựa chọn. Ghim cục bộ chỉ lưu mã bộ giáo trình và mã quiz công khai. Khi nguồn bị thu hồi, danh sách lấy từ máy chủ không còn chứa mục đó.
- Phân trang trên dữ liệu báo cáo đã được giới hạn theo quyền tại máy chủ. Trang chỉ dựng tối đa 20 câu chi tiết cùng lúc. Tải xuống Excel vẫn dùng báo cáo đầy đủ theo quyền chủ phòng.

## Cấp độ linh vật và nhiệm vụ quiz · 13.9

Migration 38 thêm sổ XP riêng `hanami_private.quiz_xp` có RLS. Khóa chính gồm tài khoản, loại hoạt động và mã sự kiện. Điểm chỉ được cấp trong giao dịch chốt kết quả. Hàm cấp XP nội bộ khóa dòng tài khoản để hai phiên không thể nhận hai lần cùng một thưởng ngày hay tuần. Lưu phiên bản quy tắc, ngày theo múi giờ hồ sơ (mặc định Asia/Ho_Chi_Minh), số đúng, số XP trước lượt, XP cơ bản, ba cờ thưởng và tổng XP của lượt. Không ghi đề, đáp án hay tên người chơi vào sổ XP.

- Phòng trực tiếp dùng mã trận. Bảng tạm `quiz_seats` nối ghế với phiên tài khoản khi tạo hoặc vào phòng. Chỉ ghế còn trong trận và có lựa chọn đã chốt nhận XP khi chủ phòng kết thúc. Bảng này không tham gia báo cáo hoặc bản sao lưu. Dọn ánh xạ khi kết thúc, đóng hoặc xóa phòng và khi xóa tài khoản.
- Quiz bộ thẻ, quiz đã công bố và luyện lại qua nhật ký dùng mã lượt, chỉ khi lượt đã kết thúc với ít nhất một câu có trả lời. Không tính lượt xem thử bản nháp hoặc bản sao trận trực tiếp lưu vào lịch sử.
- Bài làm có kết quả chuẩn của hệ thống dùng mã `attempts` khi nộp lần đầu và có câu đúng hoặc sai. Không cấp bù cho các lượt đã có trước migration.
- Mỗi lượt được 5 XP và thêm 2 XP cho mỗi câu đúng, tối đa 10 câu đúng mỗi lượt và 100 XP cơ bản mỗi ngày. Ngoài hạn mức này, lượt đầu ngày thêm 10 XP, tích lũy 5 câu đúng trong ngày thêm 15 XP, tham gia 3 ngày khác nhau từ thứ Hai tới Chủ nhật thêm 40 XP. XP tích lũy không hết hạn khi đổi ngày hay tuần.
- API `/api/v1/live/rewards` chỉ đọc kết quả theo phiên hiện tại. Không nhận số điểm từ trình duyệt. Tủ đồ tải tiến độ cùng bộ đã lưu. Máy chủ đối chiếu bộ đã lưu khi đổi món thưởng trong sảnh. Khách chỉ xem thử món thưởng. Quyền mở khóa được tính từ tổng XP, không làm thay đổi điểm thi, lịch FSRS hay quyền học.
- 31.680 mã gốc vẫn miễn phí. Cột `quiz_look` chuyển sang integer. Dải 31680–37439 dành cho mũ mới với áo và kính cũ, 37440–46799 cho kính mới với áo cũ, 46800–54599 cho áo mới. Dùng ngưỡng cao nhất của các món phối chung.

| Cấp | XP tích lũy | Món mở khóa |
|---|---:|---|
| 1 | 0 | Toàn bộ tủ đồ 13.8 |
| 2 | 15 | Chồi non |
| 3 | 40 | Kính hoa mai |
| 4 | 90 | Happi cá chép |
| 5 | 160 | Mũ hồ ly |
| 6 | 250 | Kính cực quang |
| 7 | 380 | Áo choàng thiên hà |

## Trang phục và hiệu ứng phòng quiz · 13.8

Tủ đồ có 30 linh vật × 12 kiểu áo × 11 lựa chọn đội đầu × 8 lựa chọn kính. Sáu bộ phối sẵn dùng chính các món lẻ, giữ nguyên linh vật. Thành phần `collection.tsx` vẽ các chi tiết SVG trên cùng hệ tọa độ với linh vật gốc.

| Mã lưu | Cách phối |
|---|---|
| 0–2999 | Giải mã theo thứ tự của đợt 13.7 |
| 3000–6599 | Áo và kính cũ, thêm lựa chọn đội đầu mới |
| 6600–13199 | Áo cũ, kính mới, mọi lựa chọn đội đầu |
| 13200–31679 | Áo mới, mọi loại kính và lựa chọn đội đầu |

Migration 37 mở rộng ràng buộc trên `accounts.quiz_look` và kiểm tra đầu vào của RPC, không ghi lại giá trị cũ. Không đổi thứ tự các danh sách đã phát hành. Trước khi mở thêm dải mã phải kiểm tra giới hạn 32767 của `smallint`, đồng bộ phạm vi dữ liệu và bổ sung kiểm thử hai chiều.

Chỉ hiện phản hồi cá nhân khi máy chủ công bố đáp án trong pha `reveal`. Điểm cộng dùng lại luật tốc độ của phòng. Khi kết thúc, `podiumOutcome` dùng thứ hạng cá nhân hoặc so sánh điểm trung bình hai đội trước khi làm tròn. Không có điểm thì chỉ hiện bục vinh danh. Chế độ giảm chuyển động giữ nguyên lời nhận xét, kết quả và linh vật.

## Tủ đồ theo tài khoản · 13.7

Mỗi nhóm 6 linh vật chiếm 600 mã cố định. Nhóm Hanami giữ nguyên mã 0–599. Bốn nhóm mới dùng mã 600–2999. Mỗi linh vật có 5 trang phục, 5 lựa chọn mũ hoặc nơ và 4 lựa chọn kính, kể cả tháo phụ kiện. Từ đợt 13.8, quy tắc này chỉ áp dụng cho 3.000 mã ban đầu.

Migration 36 thêm `quiz_look` và `quiz_look_revision` vào `hanami_private.accounts`. Tài khoản cũ bắt đầu với Mèo và phiên bản 0. Không suy diễn sở thích từ lịch sử trận. Máy chủ kiểm tra phiên, nguồn yêu cầu và tài khoản đang mở trước khi gọi `quiz_wardrobe`. RPC xác định chủ sở hữu từ phiên đã xác thực. Cập nhật chỉ thành công khi phiên bản khớp. Gửi lại cùng bộ không tăng phiên bản. Khi có xung đột, máy chủ trả về bộ đang lưu và yêu cầu người chơi xem lại.

Trang `/phong` nạp bộ mặc định từ máy chủ. Khi trang chọn phòng hoặc sảnh đang hiển thị, ứng dụng đọc lại sau mỗi 20 giây, khi quay lại trang hoặc khi có mạng. Nếu lưu thất bại, giữ lựa chọn chờ thử lại. Khi tạo, xin vào hoặc tái đấu, máy chủ ưu tiên bộ mới nhất. Nếu dịch vụ tủ đồ gián đoạn, phòng vẫn dùng được bộ gửi kèm hoặc bộ của trận vừa chơi. Trong sảnh, người chơi chủ động mặc bộ đã lưu từ máy khác. Khi trận bắt đầu, phòng dùng mã đã chốt. Khách chỉ giữ lựa chọn tạm trên trang và trong phòng.

## Linh vật, bảng điều phối và điểm tốc độ · 13.6

- `outfit.ts` mã hóa linh vật, kiểu áo, mũ và kính thành một trong 600 giá trị nguyên của trường `avatar`. Các mã 0–5 giữ nguyên nhân vật. Không đổi thứ tự các danh sách đã phát hành. `mascot.tsx` vẽ từng lớp bằng SVG của Hanami. Khi sửa trong sảnh, máy chủ lấy người gửi từ phiên của họ, chỉ đổi bộ đồ của chỗ đã được duyệt và khóa khi bắt đầu. Bộ đồ đi cùng trận, không tạo hồ sơ hay tệp mới.
- `configure` chỉ hoạt động ở sảnh. `standings` ẩn tên gắn với điểm, hạng thực và số câu đúng giữa trận bằng cách không gửi điểm hoặc xếp theo điểm. Trạng thái đã nộp và thống kê tổng hợp của câu đã chốt vẫn hiển thị. Kết thúc trận trả bảng xếp hạng cuối. Nút che mã mời chỉ ẩn PIN và QR trong giao diện của chủ phòng. Người có liên kết vẫn có thể vào sảnh mở. Dùng khóa sảnh để ngừng nhận người.
- Máy chủ đặt `grace` cho phòng mới, dùng chung hàm `speed` với giao diện. Với thời lượng gốc D giây và t giây thực chơi, thưởng bằng phần nguyên của 20 × min(1, max(0, (D − t)/(D − 5))). Phòng cũ thiếu cờ này dùng mẫu số D. Câu sai hoặc đến sau hạn không có điểm. Chỉ báo trên trình duyệt là ước tính theo mốc giờ máy chủ. Điểm chính thức dùng lúc máy chủ nhận câu trả lời.
- `extend` chỉ tăng hạn trả lời thêm 10 giây một lần trong câu còn mở. Kiểm tra quyền chủ phòng, mã câu, trạng thái dừng và hạn trước khi ghi. Hạn thưởng giữ nguyên. Trạng thái `extended` và thời gian chốt cá nhân `took` được xóa khi chuyển câu. Thời gian chờ đầu câu và tạm dừng được loại khỏi thời gian tính thưởng. Trường đo ước tính của trang nhận tối đa 70 giây để bao gồm thời gian gia hạn, không tham gia tính điểm.
- Tận dụng dữ liệu JSON của phòng và bản rút gọn từng câu từ migration 35 trở về trước. Giữ nguyên kho báo cáo, lịch FSRS và quy trình sao lưu.

## Điều phối và chữa bài trực tiếp · 13.5

- Chủ phòng trở lại qua danh sách phòng đang mở hoặc PIN. Duyệt nhóm chỉ áp dụng cho đúng danh sách mã chỗ đã nhìn thấy. Đổi đội hoán vị hai người khác đội. Khi thêm hoặc loại người sau đó, đội được cân bằng lại. Người mất kết nối sau khi bắt đầu vẫn nằm trong mẫu số.
- `/api/v1/live` lấy danh tính từ phiên máy chủ hoặc cookie khách. Khi điều khiển, máy chủ đọc toàn bộ trận và ghép những lựa chọn đã lưu của câu hiện tại trước khi so phiên bản để ghi. Trong lúc tạm dừng, PostgreSQL từ chối đáp án mới. Tiếp tục dời cả mốc bắt đầu lẫn hạn chốt, giữ nguyên thời gian tính điểm. Chốt sớm cần xác nhận và giữ nguyên hạn gốc để tính thưởng.
- Thời gian trả lời theo đồng hồ máy chủ, thời gian xem do trình duyệt ước tính khi trang hiện, có mạng và câu đang nhận đáp án. Tải lại có thể mất phần đã xem trước đó. Số đo giới hạn theo thời gian trả lời, không tham gia chấm điểm. Trung bình loại số đo thiếu. Câu trống vẫn thuộc mẫu số đúng và hoàn thành.
- Sau khi chốt trận, chủ phòng có thể đổi chỉ số câu chữa. Các máy đang hiện trang hỏi `signal` khoảng 1,9 giây một lần, chỉ nhận chỉ số. Màn chữa hiện phân bố và lời giải chung. Chỉ chủ phòng nhận chi tiết mọi chỗ và tải Excel từ `/api/v1/live/reports/[id]` qua quyền đọc báo cáo cũ. Tệp tạo khi tải, dùng ô văn bản cho nội dung người dùng và không lưu vào Storage.
- Người đã đăng nhập chọn lưu hoặc luyện lại trong thời hạn phòng. `save_live_result` dùng chỗ ngồi hiện tại làm mã lượt, kiểm tra chủ tài khoản và trận đã kết thúc, lấy nội dung từ máy chủ kể cả lựa chọn nhiều đáp án. Nhấn lại không tạo thêm lượt. Luyện lại tạo lượt riêng qua QUI-10. Khách luyện tạm trên trang kết quả. Cả hai giữ nguyên điểm trận và lịch FSRS.
- Migration 35 cập nhật hàm xử lý phòng, giữ bảng, PIN, báo cáo và dữ liệu cũ. Ứng dụng đọc được cả lựa chọn cũ không có thời gian xem. Cần nâng cấp cơ sở dữ liệu trước khi triển khai giao diện mới.

## Lịch sử quiz cá nhân · 13.4

- Đường dẫn /quiz/luot-lam lấy 30 lượt đã hoàn thành mỗi trang qua quiz_journal. Máy chủ nhận diện chủ sở hữu qua phiên tài khoản, kiểm tra khóa phát hành riêng và giới hạn truy cập bằng RLS. Chỉ máy chủ chuyển dữ liệu sang giao diện. Khách luyện thử không lưu lịch sử trên tài khoản.
- Với quiz tự soạn và bộ thẻ, máy chủ chấm từng câu, ghi lựa chọn, đáp án, lời giải, cách đọc, cờ gợi ý và thời gian tại thời điểm chấm. Mỗi lần ghi khóa dòng quiz_runs, xác minh nguồn và thứ tự rồi thêm vào quiz_run_answers. Gửi lại cùng lựa chọn giữ bản ghi đầu. Câu cuối đồng thời chốt lượt. RPC từ chối đọc lượt chưa hoàn thành. Lượt dở sau 7 ngày không hoạt động được dọn khi chủ tài khoản bắt đầu ghi lượt khác. Xóa tài khoản xóa cả hai bảng theo khóa ngoại.
- Các bài trong public.attempts tiếp tục dùng read_quiz_attempt, chỉ mở báo cáo sau khi nộp. Tái sử dụng kết quả và quyền xem của từng câu. Luyện lại qua ID riêng trong Sổ lỗi. Với quiz tự soạn và bộ thẻ, lượt sửa sai đọc bản đã chốt và chỉ nhận đề cùng phương án trước khi trả lời. Lượt mới có mã riêng. Không ghi thay đổi vào lịch FSRS.
- Trình duyệt hiệu chỉnh performance.now() bằng /api/v1/quiz-time rồi đo các khoảng hiển thị có mạng. Dừng khi ẩn trang, mất mạng, đổi câu hoặc gửi chấm. Luồng quiz theo từng bước tính hợp các khoảng trên máy chủ khi chấm. Với bài cho phép nhiều tab mở cùng mã lượt, lưu int8multirange trong attempt_items.active_windows mỗi 20 giây, khi rời câu và trước khi nộp. Cơ sở dữ liệu cắt theo thời điểm bắt đầu và thời gian máy chủ, gộp khoảng trùng, khóa ghi sau khi nộp. Nếu kết nối gián đoạn, thử gửi lại trong trang đang mở. Nếu đóng hẳn trang trước khi truyền thành công, phần thời gian chưa gửi có thể bị thiếu.
- Chỉ đưa số đo có dữ liệu vào trung bình. Thời gian dùng cho phân tích cá nhân, không đổi điểm hay hạn thi. Phòng trực tiếp và bài giao dùng báo cáo riêng. Thay đổi schema nằm ở 20261228093306_quiz_journal.sql.

## Soạn và nhập quiz · 13.3.2

- Trình soạn tại `/quiz/soan` giữ danh sách theo thứ tự và chỉ hiển thị nhóm 10 nút điều hướng cùng một câu đang sửa. `MAX_QUESTIONS` trong `quiz-studio/model.ts` giới hạn 500 câu cho cả bộ soạn, chỉ số lượt luyện (0–499) và bài giao. Tác giả có thể nhập nối tiếp hoặc tự gõ.
- `quiz-studio/import` đọc tệp ngay trong trình duyệt, chỉ tải ExcelJS khi cần Excel. Giới hạn 3 MiB cho mỗi tệp và 12 MiB tổng dung lượng khai báo sau giải nén Excel. Dùng một trang tính, văn bản UTF-8 cho CSV và JSON. Kiểm tra định dạng, số dòng, đáp án, công thức, ký tự không hợp lệ và câu trùng sau chuẩn hóa NFKC. [Hướng dẫn nhập](./QUIZ_IMPORT.md).
- Tệp lỗi giữ nguyên bản đang soạn. Nhập thành công yêu cầu xác nhận lại quyền nội dung. Khi bấm lưu, Server Action kiểm tra lại bằng Zod rồi gọi RPC với quyền và phiên bản hiện có. Giữ quy trình gửi duyệt để xuất bản. Luyện thử mở tài liệu mới để tách dữ liệu biên tập khỏi trang làm bài. Mỗi câu luyện chỉ nhận nội dung và lựa chọn cho tới khi chấm.
- Migration `20261228085905_quiz_bulk.sql` thay bốn ràng buộc dung lượng trên JSONB. Giới hạn bản nháp và nội dung bài giao là 2 MiB mỗi bản, trạng thái phòng và báo cáo là 4 MiB mỗi bản. Cả hai mảng câu hỏi đều phải có 1–500 phần tử. Không đổi bảng người dùng, quyền truy cập hoặc lịch FSRS.

## Phòng trực tiếp dài · 13.3.1

- Người tạo phòng chọn từ 1 đến số từ đủ phương án của bộ giáo trình công khai hoặc số câu thực trong quiz được phép dùng. Máy chủ kiểm tra lại sức chứa và quyền đọc. Với quiz tự soạn, lấy số câu đầu theo thứ tự đã soạn. Với giáo trình, xáo trộn các từ hợp lệ không lặp trong một trận. Quyền chia sẻ bộ thẻ cá nhân giữ nguyên.
- RPC live_quiz tiếp nhận lệnh join và answer trong giao dịch khóa dòng theo PIN. Lệnh answer chỉ ghi lựa chọn và thời điểm máy chủ nhận được vào picks của lượt hiện tại. Mỗi thay đổi tăng phiên bản để ngăn chủ phòng ghi đè một đáp án vừa đến. Lệnh watch gửi máy chủ ứng dụng bản rút gọn round_view, chỉ chứa một câu và danh sách không kèm lịch sử, cùng các lựa chọn đang chờ. Hàm present tiếp tục lọc trạng thái trước khi trả cho trình duyệt.
- Khi chủ chuyển câu, load đọc bản đầy đủ cùng picks. Hàm materialize áp dụng cùng quy tắc chấm như khi xem trước, rồi ghi theo phiên bản. Trigger live_projection làm mới lượt và xóa picks trong cùng giao dịch. Nếu phiên bản cũ, máy chủ đọc lại trước khi chuyển. Việc lưu chốt cuối dùng trigger hiện có. Giới hạn lưu mỗi bản trận và báo cáo tăng từ 128 KiB lên 2 MiB.
- Sau build, chạy pnpm test:live:load để thử 30 phiên HTTP, 15 và 188 câu, trong Docker và Firebase Emulator. Lệnh này rút phần chờ trước câu ở riêng trận 188 câu. Để giữ cả đếm ngược ở trận dài, dùng pnpm test:live --load --workers=1. Các bài thử tải chỉ chạy với máy chủ thử nghiệm cục bộ.

## Thư viện quiz và báo cáo thi đội

- `/quiz` gộp mục lục giáo trình với các bản đã duyệt từ Supabase. `src/features/quiz-studio` tách kiểm tra dữ liệu, đọc qua RPC, thao tác máy chủ và giao diện. Danh mục chỉ chứa thông tin tóm tắt. Bản soạn đầy đủ chỉ được gửi tới tác giả hoặc quản trị duyệt đúng bản chờ. Trang tự luyện gửi từng câu, trả đáp án và giải thích sau khi người chơi kiểm tra hoặc bỏ qua.
- RPC `quiz_studio` xác thực máy chủ và tra danh tính qua phiên Hanami. Người soạn giữ bản nháp. Gửi duyệt, trả bài, duyệt, sửa và gỡ đều kiểm tra số phiên bản khi khóa dòng. Bản công khai chỉ thay khi duyệt. Phòng đã mở dùng bản sao câu hỏi riêng. Không dùng quiz cộng đồng làm đề thi chính thức.
- `src/features/live-quiz` xử lý lượt chơi. Khi bắt đầu, người được duyệt được xếp xen kẽ vào hai đội theo thứ tự vào phòng. Mẫu số điểm đội không thay đổi sau đó. Máy chủ chốt lựa chọn hợp lệ đầu tiên, lưu thời gian kể từ lúc mở câu, tách thưởng tốc độ. Lượt chưa nộp không có thời gian đo.
- Trong giao dịch chốt trận, trigger `save_quiz_result` ghi `quiz_reports` với chủ là người điều phối đã đăng nhập, khóa chính là mã trận. Chỉ giữ danh sách đã duyệt, biệt danh, mã ngẫu nhiên trong trận, kết quả, câu hỏi và giải thích. Loại bỏ khóa định danh người chơi và PIN. Người chơi xem phần của mình trong phiên, chủ phòng đọc lại báo cáo đã lưu. Dữ liệu của chủ bị xóa theo tài khoản. Phòng chờ nhận thành viên trong 20 phút. Mỗi lần bắt đầu hoặc chuyển câu, thời hạn lưu phòng tạm được tính lại thành 2 giờ. Sau khi chốt trận, phòng còn 2 giờ để xem kết quả. Việc đọc hay gửi trùng không gia hạn. Cookie khách được làm mới khi vào phòng và có hạn 24 giờ.
- `pnpm test:live` sau build dùng Firebase Emulator và PostgreSQL cách ly trong Docker. Cầu nối chỉ chấp nhận ba RPC thử nghiệm trên loopback. Các bảng được sao lưu và kiểm tra theo [hướng dẫn vận hành](./BACKUP_RESTORE.md).

## Hướng mở rộng theo đặc tả 2.0

Đọc [bản rà soát PostgreSQL và Storage](./DATABASE_REVIEW_V2.md) để xem mốc trước migration đợt 9. Bản rà soát phân biệt hiện trạng của 29 bảng với mô hình đề xuất cho thẻ, phụ đề, đề thi, báo cáo, phòng học và AI. Giữ dữ liệu cũ có thể đọc được. Mỗi bảng mới cần được xem xét trong danh mục sao lưu, quyền truy cập và quy trình xóa tài khoản. Đợt 8 chưa thay đổi schema hoặc ứng dụng Beta.

## Ranh giới mã nguồn

| Vị trí | Trách nhiệm |
| --- | --- |
| `src/app` | Định tuyến, metadata, tạo shell, ghép dữ liệu ban đầu và nạp CSS |
| `src/features/account` | Gọi Firebase Auth REST ở máy chủ, xác minh Google, Email Link và phiên, chọn mục tiêu, điều hướng theo quyền |
| `src/lib/supabase` | Kiểu dữ liệu sinh từ PostgreSQL và client theo yêu cầu, dùng publishable key |
| `src/features/content` | Kiểm tra tệp, gửi bản nháp, duyệt, lưu âm thanh, mở và nộp lượt học |
| `src/features/cards` | Ghi chú, bộ thẻ, phiên ôn, kiểm tra dữ liệu và lập lịch FSRS |
| `src/features/quiz` | Engine trắc nghiệm dùng chung, bộ sinh câu hỏi kana, tạo bài luyện nhanh/trợ từ/JLPT N5, đồng bộ nháp và hiển thị kết quả |
| `src/features/mistakes` | Giao diện Sổ lỗi cá nhân, lọc trạng thái/kỹ năng, mở lại lời giải, lưu từ liên kết và tạo lượt luyện lại |
| `supabase/migrations` | Chính sách RLS, các hàm kiểm quyền, giao dịch và lược đồ JSON. Áp dụng theo thứ tự tên |
| `src/components/ui` | Button và Dialog theo cấu trúc shadcn/ui, dùng Base UI, cva và biến giao diện |
| `src/features/shell` | Điều hướng máy tính và di động, hồ sơ, tùy chọn, thông báo và tra cứu |
| `src/features/dashboard` | Hồ sơ/mô hình `today_dashboard`, logic ưu tiên việc tiếp theo (`pickNextAction`), định dạng mục tiêu ngày và biểu đồ 7 ngày thật |
| `src/features/analytics` | Thống kê kỹ năng có trọng số (`ERR-05`), phân tách cohort luyện lại/gợi ý/lỗi kỹ thuật/đã hủy |
| `src/features/reports` | Hộp thoại báo lỗi học liệu không đính kèm PII (`CMS-06`) và giao diện xử lý cho biên tập viên/admin |
| `src/features/monitoring` | Lọc dữ liệu nhạy cảm 2 lớp (`sanitize.ts`), `recordOpsEvent` và màn giám sát `/quan-tri/he-thong` (`OPS-08`) |
| `src/features/sync` | Thành phần `<SaveStatusBadge>` 8 trạng thái, hook `useOnline` và `draft-storage` cô lập theo tài khoản (`OPS-02`, `OPS-03`) |
| `src/features/settings` | Trang `/cai-dat` và saga xóa tài khoản an toàn (`ACC-08`) dùng re-auth AES-256-GCM |
| `src/features/lesson/model.ts` | Hợp đồng dữ liệu hiển thị và đường dẫn từng bước |
| `src/features/lesson/repository.ts` | Chỉ chạy phía máy chủ. Đọc seed, chọn trường công khai và quản lý bộ từ mẫu |
| `src/features/lesson/grade.ts` | Hàm chấm độc lập với React, xác thực dữ liệu bằng Zod |
| `src/features/lesson/actions.ts` | Nhận bài nộp, trả mặt sau một thẻ hoặc tra từ theo yêu cầu |
| `src/features/lesson` | Hội thoại, ngữ pháp, tra nghĩa, điều khiển giọng thiết bị và bài kiểm tra |
| `src/features/progress` | Store Zustand theo từng Provider, kiểm tra cấu trúc dữ liệu và suy ra tiến độ |
| `src/features/review` | Phiên tự chấm 1–4, không lập lịch |
| `tests` | Giữ nguyên bộ nghiệm thu, bổ sung kiểm thử Node và Playwright |

## Tài khoản và học liệu

1. Máy chủ bắt đầu đăng nhập bằng một trong hai cách.
   - Email Link dùng `EMAIL_SIGNIN`. Cookie HttpOnly gắn địa chỉ, thời điểm và mã ngẫu nhiên với chữ ký HMAC. Callback từ chối sau 900 giây.
   - Google dùng `accounts:createAuthUri` với `CODE_FLOW`. Chỉ chuyển hướng tới Google với callback cố định. Cookie HttpOnly `hanami-google` ký mã phiên Firebase theo `state` riêng trong 15 phút. Callback chỉ gửi `state`, mã dùng một lần và mã phiên tương ứng cho `accounts:signInWithIdp`. Hủy, sai trình duyệt hoặc tham số lặp không tạo phiên.
   - Cả hai cách đều đối chiếu UID và email đã xác minh qua `accounts:lookup`. Firebase dùng một tài khoản cho mỗi email. Hanami nhận diện theo UID do Firebase trả về, không tự gộp hồ sơ hay cấp quyền theo email. Token Firebase chỉ được xử lý phía máy chủ.
2. Máy chủ gọi `issue_session` với khóa phát hành riêng. PostgreSQL chỉ giữ bản băm của khóa và của từng mã phiên. Mỗi UID gắn một UUID nội bộ. Cookie phiên có hạn 24 giờ và được bảo vệ bằng HttpOnly, SameSite Lax cùng Secure khi chạy HTTPS. Đăng xuất xóa đúng phiên khỏi cơ sở dữ liệu trước khi xóa cookie.
3. Máy chủ truyền mã phiên qua `x-hanami-session` riêng từng yêu cầu tới PostgREST và Storage. Vai trò API PostgreSQL là `anon` do dùng publishable key. RLS kiểm tra phiên trong cơ sở dữ liệu và đối chiếu chủ sở hữu, kể cả khi tài khoản quản trị biết đúng UUID. Khách không có phiên sẽ không khớp bất kỳ chủ sở hữu nào. Các bảng riêng trong `hanami_private` không cấp quyền trực tiếp cho client. Các hàm đặc quyền đặt search_path rỗng, các RPC public dùng quyền người gọi.
4. Tệp được kiểm tra ở Next và trong giao dịch nhập SQL. Mỗi cặp mã bài và số phiên bản là duy nhất. Bản nhập bất biến, thay đổi bằng số phiên bản mới. Quản trị viên xem toàn bộ tài liệu để duyệt. Xuất bản khóa theo mã bài, kiểm tra lại quyền sử dụng, cấu trúc, tệp trong bucket và số phiên bản. Mã và thời gian người duyệt được lưu cùng bản ghi.
5. Trang Hôm nay đọc danh mục đã xuất bản. Bắt đầu bài sẽ tạo hoặc trả lại lượt đang mở theo người và mã bài. Lượt giữ khóa ngoại tới đúng phiên bản. Máy chủ chỉ gửi trường cho phép của câu hỏi. Nộp bài khóa hàng, kiểm tra từng mã chọn, chấm một lần rồi mới trả đáp án và lời giải cho chủ lượt.

## Không gian học P0/B

- `src/features/study` tách mã hiển thị, kiểm tra dữ liệu bằng Zod, truy vấn máy chủ và thao tác lưu. `/bai-hoc` dùng `catalog` để đọc phiên bản mới nhất, trạng thái và lượt đang mở. Bản có `withdrawn_at` bị loại khỏi danh mục. Truy cập lượt đã gỡ chỉ nhận trạng thái gỡ. Luồng thu hồi và thay thế trong CMS thuộc phần sau.
- `/tra-tu`, `/ngu-phap` và `/bang-chu` dùng `references_for_study` để lấy từ, mẫu và câu đã xuất bản. Không trả quiz. Tìm kiếm chuẩn hóa NFKC và kana, ưu tiên khớp chính xác, sau đó khớp tiền tố và chuỗi con. Đang xử lý trên tập học liệu nhỏ, cần phân trang và tìm tại cơ sở dữ liệu khi kho lớn.
- `/luot-hoc/[id]` tải bản chụp theo phiên bản. Mỗi thao tác gửi bước, vị trí trong bước, mã câu đã đọc hoặc nghĩa đã mở qua `save_bookmark`. Hàng đợi phía trình duyệt giữ thứ tự. Điều kiện so khớp `bookmark_version` ngăn tab cũ ghi đè. Một trigger kiểm tra các bước bắt buộc trước khi đóng lượt bằng quiz hoặc bỏ qua quiz tự chọn.
- `profiles` lưu ba tùy chọn chữ. Server Action chỉ ghi hồ sơ chủ phiên. Từng bản dịch, bảng nghĩa mở và lựa chọn quiz đang soạn nằm trong bộ nhớ giao diện. Mở bảng nghĩa sẽ tạm dừng bản thu và giữ nguyên thời điểm phát.
- Mỗi 15 giây, màn hình học kiểm tra tab đang hiển thị và lần tương tác gần nhất trong 60 giây hoặc bản thu đang phát. `POST /api/hoat-dong` xác minh nguồn, phiên và số giây. PostgreSQL dùng giờ máy chủ và hợp các đoạn thời gian bằng `tstzmultirange`. `today_seconds` cắt theo nửa đêm ở múi giờ hồ sơ. Khi đóng tab trước nhịp tiếp theo, phần lẻ dưới 15 giây có thể chưa được ghi.
- `/am-thanh/[asset]` đọc bucket riêng qua phiên hiện tại. `report_audio` kiểm tra chủ lượt và câu, chống ghi trùng. `report_summary` chỉ trả tổng theo phiên bản và câu cho người duyệt.

## Ghi nhớ P0/C

- `/bo-the` dùng `deck_library` và `change_deck`. Hồ sơ có sẵn và hồ sơ tạo mới đều có bộ mặc định. Bộ riêng có thể lưu trữ, khôi phục hoặc chuyển tất cả ghi chú sang bộ đang hoạt động trước khi xóa trong cùng giao dịch. Mỗi ghi chú thuộc một bộ. Cả hai chiều đi cùng nhau khi chuyển bộ.
- `POST /api/v1/notes` dùng `save_note`. Với từ trong bài, PostgreSQL đọc đúng nghĩa, câu và bản dịch từ phiên bản của lượt học hoặc bài đang phát hành. Với từ tự nhập, khóa so trùng gồm mặt chữ, cách đọc và nghĩa sau NFKC, chuyển chữ thường và chuẩn hóa khoảng trắng. Mỗi chiều chỉ có một thẻ trên ghi chú. Sửa nội dung tăng phiên bản thẻ để từ chối đánh giá từ giao diện cũ, giữ nguyên lịch.
- Bảng riêng `hanami_private.decks`, `notes`, `review_log` chặn truy cập trực tiếp. RLS trên `public.cards` giữ giao diện dữ liệu P0/A cho thẻ cá nhân cũ có `note_id` rỗng. Thẻ do bộ lập lịch quản lý chỉ truy cập qua RPC kiểm tra phiên. Khóa máy chủ xác thực bên được phép ghi lịch.
- `GET /api/v1/reviews/queue` nhận `deck_id` tùy chọn và `limit` từ 1 đến 100. Giao diện lấy một mặt trước mỗi lần và gọi Server Action khi lật. Hạn mức đếm các nhật ký chấm lần đầu theo ngày địa phương và toàn tài khoản. Bảng ghi giữ nguyên ngày đã chốt khi thay đổi múi giờ.
- `POST /api/v1/reviews` nhận `event_id`, `card_id`, `version`, `rating`. Lượt đọc của `review_step` kiểm tra chủ sở hữu, mã đã dùng, phiên bản và điều kiện đến hạn. Next.js dùng [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) với mục tiêu lấy từ cấu hình của bộ (mặc định 0,90), tắt nhiễu ngẫu nhiên và lấy thời gian từ PostgreSQL. Lượt ghi khóa hàng hồ sơ, kiểm tra lại và cập nhật thẻ cùng nhật ký trong một giao dịch. Mã cũ cùng nội dung nhận lại kết quả đã lưu. Mã trùng khác nội dung, thẻ cũ hoặc hết suất trả 409. Mã gửi lại nằm trong bộ nhớ của trang đang mở.

### Flashcard đợt 9

[Migration 18](../supabase/migrations/20261226113208_fsrs_presets_and_undo.sql) mở rộng theo hướng bổ sung. Không tính lại lịch cũ. Bốn Server Action gọi RPC cùng tên nghiệp vụ với phiên Hanami đã xác thực qua Firebase. Các hàm public dùng quyền bên gọi, hàm riêng xác định chủ từ phiên, cố định `search_path` và khóa hàng hồ sơ trước khi ghi.

- `save_review_preset` dùng khóa ngoại ghép theo chủ sở hữu. Thao tác sửa kiểm tra cả phiên bản cấu hình và dấu vân tay của danh sách bộ, phép gán và cấu hình người dùng đã xem. Bộ chưa gán dùng 90% và không hoãn chiều còn lại để giữ hành vi P0. Khi tạo cấu hình mới, giao diện gợi ý bật hoãn. Chấm thẻ kiểm tra lại bộ, phiên bản và tham số ở lượt ghi. Nhật ký lưu bản chụp cấu hình cùng tham số thực dùng. Thẻ chưa chấm không đổi hạn.
- `undo_review` chấp nhận duy nhất sự kiện cuối của phiên đăng nhập còn hiệu lực, đúng thẻ và đúng phiên bản. Máy chủ tự xác định phiên, không nhận mã phiên từ trình duyệt trong nội dung yêu cầu. Khóa phiên ôn trong nhật ký là giá trị dẫn xuất riêng, không dùng để đăng nhập. Mã yêu cầu cho phép gửi lại sau mất phản hồi. Khôi phục chính xác `schedule` (kể cả NULL), hạn và trạng thái, tăng phiên bản hiện tại và đánh dấu hủy trong cùng giao dịch. Gửi lại lần chấm đã hủy gặp xung đột. Hạn mức, Hôm nay và thống kê chỉ đếm sự kiện còn hiệu lực.
- `card_history` tách hai hướng. Lượt trước nâng cấp vẫn đọc được nhưng không thể hoàn tác khi thiếu bản chụp hoặc phiên. Mỗi lần hoãn gắn với sự kiện đã tạo ra nó và hết hạn lúc nửa đêm theo múi giờ khi chấm. Bước học ngắn trong ngày không bị hoãn. `suspend_card` tăng phiên bản, giữ lịch, tách khỏi trạng thái lưu trữ bộ và hoãn.
- [Dự báo](../src/features/cards/plan.ts) phân ngày từ một lần đọc có giờ máy chủ và múi giờ hồ sơ. Danh sách chi tiết và số lượng dùng chung dữ liệu. Luyện tự do tại `/on-the?practice=<deck_id>` lấy tối đa 10 mặt trước, có thể lọc lần chấm Quên. Khi lật, máy chủ kiểm tra lại chủ, phiên bản và bộ. Kết quả tạm chỉ nằm trong trang luyện, không gọi RPC chấm hoặc thay đổi hạn.
- [Quy trình sao lưu](./BACKUP_RESTORE.md) đối chiếu thêm cấu hình, liên kết bộ, trạng thái ngưng và toàn bộ nhật ký. Kiểm tra nâng cấp ở [fsrs-upgrade.mjs](../scripts/backup/fsrs-upgrade.mjs) và quy tắc nghiệp vụ ở [fsrs.sql](../supabase/tests/fsrs.sql).

### Bộ thẻ đợt 10

- [Migration 19](../supabase/migrations/20261226120537_deck_tools_and_study_queue.sql) thêm `tags`, `kind`, `cues`, `media` vào ghi chú riêng tư. Một ghi chú là đơn vị đổi bộ và gắn nhãn. Mỗi hướng hoặc chỗ trống có ID thẻ và lịch riêng. Hai vị trí điền khuyết dùng hai giá trị hướng để giữ ràng buộc duy nhất của thẻ con. Không thay đổi những lịch đã lưu.
- [Bộ đọc tệp](../src/features/cards/transfer.ts) kiểm tra UTF-8, ghép cột và lập danh sách lỗi trên thiết bị. Server Action kiểm tra lại bằng Zod. RPC `manage_notes` khóa hồ sơ, kiểm tra quyền, phiên bản tập ghi chú, thẻ và bộ. Từ chối cả giao dịch nếu chọn nhầm chủ hoặc dữ liệu đã đổi. Khóa trùng của ghi chú thủ công dựa trên chữ, cách đọc, nghĩa đã chuẩn hóa. Khi gộp, chỉ bổ sung nhãn và ví dụ. Khi chuyển bộ, giữ nguyên lịch hiện có và dùng cấu hình bộ đích ở lần chấm tiếp theo.
- Âm thanh trỏ tới câu đã xuất bản và còn tệp trong Storage. Thiếu nguồn thì loại khỏi hàng đợi. Ảnh được thu nhỏ trên thiết bị, chỉ nhận WebP tối đa 180.000 ký tự ở dạng data URL. API `/api/v1/card-image/[id]` kiểm tra phiên, chủ thẻ và cấm lưu cache. Danh sách ôn không chứa ảnh hay mặt sau. Bản sao lưu đầy đủ đối chiếu thêm `notes_digest`.
- `review_queue` xét thời gian PostgreSQL. Ưu tiên thẻ học và học lại đã đến giờ, sau đó thẻ ôn đến hạn, cuối cùng là thẻ mới trong hạn mức chung. `/on-the?deck=<uuid>` giữ phạm vi bộ khi tải tiếp. [Màn hình chờ](../src/features/cards/waiting.tsx) lấy hiệu giữa giờ máy chủ và hạn kế hoặc nửa đêm, hỏi lại khi hết giờ, trở về tab hoặc nối mạng. Không tự lật hay thay thẻ đang trả lời.
- Lúc lật, máy chủ tính bốn khoảng bằng [cùng hàm FSRS](../src/features/cards/fsrs.ts) với lúc chấm. Mốc lưu chính thức được tính ở thời điểm chấm. Thời gian hiện thẻ trên màn hình có thể trễ do mạng hoặc trình duyệt chạy nền.

### Từ vựng dùng chung và học từ phụ đề

- Migration 20 và 21 tách nội dung CMS (`word_set_placements`, `word_set_progress`) với lịch học giáo trình (`course_progress`). [Kho từ vựng](./WORD_SETS_IMPORT.md) đọc hai tệp JSON trên máy chủ. Khách dùng trình duyệt. Sau đăng nhập, kiểm tra chủ tài khoản, mã từ, trạng thái FSRS và phiên bản trước khi đồng bộ. Không thay thế lịch tài khoản bằng lịch khách cũ.
- [Trang chép chính tả](../src/app/luyen-nghe/[code]/chep-chinh-ta/page.tsx) tách khỏi trang có phụ đề. Trình duyệt nhận mã câu, đoạn âm thanh, người nói, chế độ chấm. [Server Action](../src/features/listening/check-line.ts) kiểm tra lại phiên, bài, phiên bản và câu còn công bố. Chỉ sau thao tác nộp hoặc xem lời mới trả về nguyên văn, nghĩa và đối chiếu.
- [Khóa chấm N3](../src/features/listening/n3-keys.ts) gắn với nguyên văn. Người soạn đặt `mode` bằng `writing`, `reading` hoặc `variants` kèm danh sách biến thể. Câu đổi nội dung mặc định đối chiếu đúng chữ cho đến khi biên soạn lại. [Bộ đối chiếu](../src/features/quiz/japanese-answer.ts) chuẩn hóa NFKC, giữ hệ chữ khi yêu cầu, căn chỉnh từng ký tự và chỉ đánh giá âm khi có cách đọc đã khai báo.
- [Migration 22](../supabase/migrations/20261226171751_subtitle_clips.sql) thêm `notes.clips` và RPC `subtitle_clip`. Ghi chú lưu mốc trong bài, mã câu, mã tệp và phiên bản. Một câu có một tệp âm thanh. Lượt phát [qua API riêng](../src/app/api/v1/subtitle/[note]/route.ts) kiểm tra phiên, chủ ghi chú, phiên bản đang phát hành, mã tệp và Storage. Không cấp URL phát vĩnh viễn. Thẻ mới gợi nhớ từ tiếng Nhật sang tiếng Việt. Thẻ đã có giữ lịch. Kiểm tra lưu trùng, cách ly tài khoản và thu hồi trong [bộ SQL](../supabase/tests/subtitle_clips.sql).

## Làm bài và sửa sai P0/D

- `supabase/migrations/20261225173629_quiz_and_mistakes.sql` mở rộng `public.attempts` (hỗ trợ `mode` gồm `lesson`, `quick`, `kana`, `particle`, `jlpt`, `mistake`; `create_request_id`, `submit_request_id`, `submit_payload_hash`, `result`, `submitted_local_day`), thêm bucket riêng `lesson-media` cho ảnh câu hỏi (`/hinh-anh/[asset]`), và tạo các bảng nội bộ `hanami_private.question_revisions`, `attempt_items`, `mistakes`, `mistake_events` (bật RLS, thu hồi quyền truy cập trực tiếp).
- `hanami_private.current_questions` chỉ lấy câu hỏi từ các `lesson_revisions` mới nhất đã xuất bản và chưa bị gỡ. Khi xuất bản (`publish_lesson`), máy chủ đồng bộ câu hỏi và `sense_snapshot` sang `question_revisions`. `start_lesson` và `retry_lesson` giữ nguyên `revision_id` của lượt đang mở để không trộn phiên bản cũ/mới.
- Bộ API REST dưới `/api/v1/`:
  - `GET /api/v1/attempts/bank` (`question_bank_count`) đếm câu hợp lệ theo bộ lọc, không trả đáp án.
  - `POST /api/v1/attempts` (`create_quiz_attempt`) tạo lượt mới hoặc phát lại theo `request_id`; không lặp câu, trả 409 `INSUFFICIENT_QUESTIONS` khi thiếu số câu. Riêng `mode: "kana"` sinh câu hỏi phía máy chủ từ `kana-data.ts` và xác thực bằng `DB_SESSION_KEY`.
  - `GET /api/v1/attempts/[id]` (`read_quiz_attempt`) chỉ trả trường hiển thị khi lượt đang mở; chỉ mở `correct_option_id`, `explanation_vi`, `particle` và `sense_snapshot` sau khi nộp.
  - `PUT /api/v1/attempts/[id]/answers` (`save_attempt_answer`) khóa lượt `FOR UPDATE`, kiểm tra `sequence` đơn điệu tăng, trả 409 khi lượt đã chốt (`locked`) hoặc thứ tự cũ (`stale_sequence`).
  - `POST /api/v1/attempts/[id]/submit` (`grade_attempt`) chạy toàn bộ giao dịch chấm điểm, cập nhật `attempt_items`, `mistakes`, `mistake_events`, trạng thái bài học và khóa lượt trong một transaction. Gửi lại cùng `request_id` và payload trả kết quả đã lưu (`replayed: true`), khác nội dung hoặc lượt đã chốt trả 409.
  - `GET /api/v1/mistakes` (`list_mistakes`) trả sổ lỗi theo chủ phiên, hỗ trợ lọc `status`, `skill`, `source_mode`.
- `save_note` hỗ trợ thêm `mistake` và `question_item` (kiểm tra lượt đã nộp), ghi nhận `question_sources` trên `hanami_private.notes` kể cả khi trùng từ mà không làm xáo trộn lịch FSRS hiện có. Khi luyện lại trong `mode: "mistake"`, máy chủ bảo toàn `source_label` gốc và dừng tăng `correct_day_streak` ở mốc `2` khi lỗi đã `resolved`.
- `/luot-hoc/[id]` bước 3 tái sử dụng trực tiếp `QuizRunner` và `QuizResultView` thay vì chạy hai hệ thống quiz song song.

## Lộ trình và luyện nghe N3

- `courseFor` trong `src/features/listening` sắp các mã trong danh mục được phép xem thành 5 chặng. Tiến độ dùng lại cờ hoàn thành và lượt học đang mở của tài khoản. Chỉ nghe sẽ không tự mở lượt hay hoàn thành bài.
- Trang nghe chỉ chuyển lời thoại, từ vựng và liên kết âm thanh cho trình duyệt. `decodeLesson` lấy 6 WAV riêng qua phiên Hanami, nối PCM theo số mẫu thực và tính mốc câu. `timeline.ts` lập lịch cho Web Audio. Đồng hồ âm thanh điều khiển phụ đề, lượt và khoảng nghỉ. Đổi câu, dừng, ẩn tab hoặc rời trang sẽ hủy các nguồn đã hẹn. Nhịp hoạt động nhận biết cả Web Audio và thẻ audio.
- `useRecording` chỉ xin mic sau khi người học bấm ghi. MediaRecorder giữ tối đa 30 giây trong bộ nhớ. Ghi lại, bỏ, rời trang sẽ giải phóng luồng và thu hồi URL tạm. Không có API nhận giọng học viên.
- Migration `20261226102357_n3_practice.sql` thêm RPC riêng cho gói 50 câu được duyệt. Server Action và PostgreSQL cùng kiểm tra quyền quản trị và SHA-256 của JSON đã tuần tự hóa. Một giao dịch kiểm tra cả mười bản nguồn, tham chiếu WAV và ghi nhật ký cho từng câu. Gửi lại cùng gói không nhân đôi dữ liệu. Câu mới gắn với bản bài học v1, tự rời kho hiện hành khi bản nguồn bị thu hồi hoặc thay thế. Khi nâng phiên bản cần duyệt lại các câu liên quan.
- Phần luyện nhanh lọc theo cấp độ, chủ đề và nhóm kỹ năng trên máy chủ. Đề cuối bài vẫn lấy ID từ `body.quiz.questions`. Các lượt đã tạo dùng bản chụp cũ. Gói có lời giải nằm ngoài bộ tệp triển khai Vercel.

## Luồng dữ liệu xem trước

1. Trang `/` chọn tiêu đề, cấp độ và ngưỡng đạt. Từ hồ sơ mẫu, tám thẻ chưa ôn và một bài đã đọc hội thoại, người học có thể ôn ngay hoặc đi tiếp. Trang `/bai-hoc/goi-mon` mở bước đã lưu. Tham số `buoc` từ 0 đến 3 mở thẳng một phần. Bốn phần hiển thị gồm ba bước bắt buộc và ngữ pháp tự chọn.
2. `server-only` giới hạn nơi nhập `seed/LES-N5-001.json`. Không đặt seed hay fixture trong `public`. Chỉ chuyển mã, đề và lựa chọn qua ranh giới Server Component đối với từng câu hỏi. Nội dung từ, ngữ pháp và bản dịch thuộc phần học. Màn hình kiểm tra không hiển thị cách đọc có chú thích.
3. Lựa chọn được lưu theo mã câu hỏi và mã phương án. Khi nộp, máy chủ loại mã không hợp lệ, tính đúng, sai, bỏ trống và tỷ lệ, rồi mới trả đáp án và giải thích. Không tin điểm do trình duyệt cung cấp. Khi xem lịch sử, máy chủ chấm lại lựa chọn đã lưu của cùng bản học liệu. Không lưu đáp án chuẩn hay lời giải vào kho tiến độ.
4. Hoàn thành cần đọc hội thoại, mở nghĩa và đạt ngưỡng trong một lượt. Lần luyện lại không xóa thành tích trước. Mở từ không tự lưu thẻ. Lưu từ thêm tối đa một thẻ vào hàng chờ thử. Trang `/on-the` chỉ nhận mặt trước, yêu cầu mặt sau khi lật. Tự chấm cập nhật gợi ý về lỗi hoặc bài dở.
5. Số phút, streak, tổng số bài và lịch sử bảy ngày là số minh họa theo ngày Việt Nam. Trạng thái thu gọn được đọc từ cookie giao diện để giữ nguyên độ rộng ngay khi tải. next-themes lưu chế độ màu. Tiến độ nằm trong localStorage với khóa theo mã và phiên bản bài. Sự kiện storage giúp các tab cùng địa chỉ cập nhật. Không có giao dịch giữa tab. Nếu không ghi được thì trang cảnh báo và giữ thay đổi trong bộ nhớ của phiên.

## Chạy và kiểm tra

Dùng Node.js 24 và pnpm 12.30.1. Chạy từ thư mục gốc.

```sh
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1 --port 3000
```

| Lệnh | Nội dung |
| --- | --- |
| `pnpm lint` | ESLint và quy tắc Next.js |
| `pnpm typecheck` | Sinh kiểu route và kiểm tra tĩnh TypeScript strict |
| `pnpm test` | Kiểm tra dữ liệu gốc và hàm chấm |
| `pnpm test:e2e` | Chạy Chrome qua Playwright. Lệnh tự chạy dev server nếu chưa có. Dùng biến BROWSER_CHANNEL để chọn kênh khác, TEST_URL để trỏ đến server đang chạy hoặc TEST_PRODUCTION=1 sau khi build để tự chạy bản production ở cổng 3100 |
| `pnpm build` và `pnpm start` | Tạo và chạy bản production trên máy cục bộ |

## Sẵn sàng mở thử P0/E

- `supabase/migrations/20261225181620_operational_readiness.sql` mở rộng 8 chỉ mục phân tích, bổ sung cờ `is_retry`/`technical_error` trên `attempts`, trường thu hồi `hide`/`purge` trên `lesson_revisions` và `question_revisions`, tombstone `deletion_requested_at`/`deleted_at`, cùng 6 bảng nội bộ bật RLS (`content_reports`, `content_audit_log`, `ops_incidents`, `ops_counters`, `deletion_requests`, `backup_runs`).
- **17 RPC `public.*` `SECURITY INVOKER` mới (cấp riêng cho `anon`, tự xác thực qua phiên Hanami hoặc `DB_SESSION_KEY`):**
  - Dashboard & thống kê: `today_dashboard`, `skill_analytics`.
  - Chất lượng học liệu: `submit_content_report`, `list_content_reports`, `resolve_content_report`, `withdraw_lesson_revision`, `withdraw_question_revision`, `create_correction_draft`, `content_audit_history`.
  - Giám sát: `log_ops_event`, `ops_health_summary`.
  - Xóa tài khoản & sao lưu: `request_account_deletion`, `execute_account_purge`, `mark_deletion_step`, `record_backup_run`, `backup_health`, `reconcile_after_restore`.
- **API mới:** `GET /api/v1/today`, `GET /api/v1/analytics/skills`, `POST/GET /api/v1/reports`, `PATCH /api/v1/reports/[id]`, `POST /api/v1/telemetry/client-error`, `GET /api/v1/admin/health`.
- **Saga xóa tài khoản (`ACC-08`):** xác thực lại qua Firebase Email Link (`intent=delete`) → lưu tạm `idToken` mã hóa AES-256-GCM trong cookie HttpOnly 10 phút (`hanami-reauth`) → tạo yêu cầu xóa & thu hồi phiên ngay (`request_account_deletion`) → xóa dữ liệu cá nhân Supabase giữ học liệu dùng chung (`execute_account_purge`) → xóa định danh Firebase (`accounts:delete`) → ghi mốc hoàn tất/lỗi từng bước (`mark_deletion_step`). Mọi lần đăng nhập lại bằng UID/email đã xóa bị chặn bởi lỗi `ACCOUNT_DELETED`.
- Xem chi tiết vận hành tại [MONITORING.md](./MONITORING.md), [BACKUP_RESTORE.md](./BACKUP_RESTORE.md) và [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md).

## Mở rộng

- Khi kho bài lớn hơn, cần phân trang và tìm kiếm từ điển/sổ ghi chú tại PostgreSQL.
- Migration `20261226001729_backup_operator` tách vai trò PostgreSQL chuyên sao lưu khỏi Firebase và tài khoản học viên. 27 chính sách cho phép đọc từng bảng. Vai trò này không có quyền bỏ qua RLS hoặc đọc phiên. `backup_coverage()` đối chiếu số dòng từ phía chủ bảng trong cùng snapshot để chặn bản thiếu. Quyền ghi giới hạn ở nhật ký của tác vụ. Mỗi lần chạy có mã ngẫu nhiên để đọc hai bucket qua API. Database chỉ giữ giá trị băm, quyền hết ngay khi kết thúc hoặc sau tối đa một giờ. Xem [sao lưu và phục hồi](./BACKUP_RESTORE.md).
- `scripts/backup/` chạy độc lập với Next.js (`cli.mjs`, `preflight.mjs`, `retention.mjs`, `firebase-audit.mjs`, `archive.mjs`, `media-archive.mjs`, `storage.mjs`, `restore.mjs`, `drill.mjs`, `sql-tests.mjs`). Tác vụ lấy số liệu đối soát, danh sách tệp và `pg_dump` từ cùng một snapshot PostgreSQL. Từng tệp được tải qua Supabase Storage API và so ETag với snapshot. Ba phần mã hóa age gồm dữ liệu PostgreSQL, tệp học liệu và danh sách xóa. `retention.mjs` bảo vệ cặp `(database, deletions)` còn phục hồi được (ưu tiên định dạng 2 có `storage.age`). Công cụ `scripts/content/validate.mjs` tái sử dụng trực tiếp schema Zod và kiểm tra định dạng nhị phân (magic bytes + giới hạn dung lượng) trước khi nhập/xuất bản. `scripts/release/check.mjs` (`pnpm release:check`) đánh giá sẵn sàng Beta theo 5 nhóm (`PASS`, `WARNING`, `BLOCKED`, `NOT VERIFIED`).
- **CMS học liệu & Migration #10 (`20261225202739_cms_draft_editor.sql`):** bổ sung `edit_version` và `updated_at` trên `public.lesson_revisions` cùng 4 RPC `SECURITY INVOKER` (`create_lesson_draft`, `update_lesson_draft`, `list_cms_revisions`, `list_cms_assets`), khóa chỉnh sửa trực tiếp bản đã xuất bản/đã thu hồi, chống ghi đè lạc quan qua `edit_version` (trả 409). API mới `/api/v1/admin/lessons`, `/api/v1/admin/lessons/[id]` và `/api/v1/admin/assets` đi kèm trình biên tập có cấu trúc (`src/features/content/editor/`), `AssetManager` và `DraftPreview` hoàn toàn tách biệt khỏi tiến độ/FSRS/thống kê thật. Xem [CONTENT_STATUS.md](./CONTENT_STATUS.md), [BETA_READINESS.md](./BETA_READINESS.md), [BACKUP_RESTORE.md](./BACKUP_RESTORE.md) và [DEPLOYMENT.md](./DEPLOYMENT.md).
- **Đợt 1 · Kho học liệu & Nhập hàng loạt (Migration #11–#14):** bổ sung 6 bảng riêng trong `hanami_private` (`content_items`, `content_item_revisions`, `lesson_content_links`, `import_batches`, `import_batch_items`, `import_mapping_presets` — bật RLS, ghi vào `REQUIRED_TABLES` trong `backup-verify.mjs`) và 17 RPC `SECURITY INVOKER` mới (xem [CONTENT_DATA_MODEL.md](./CONTENT_DATA_MODEL.md)). Tách mô-đun dưới `src/features/content/{shared,library,import,templates,export,history,assets}`, thêm phụ thuộc `exceljs` (đánh dấu `serverExternalPackages` trong `next.config.ts`). `lesson_revisions.body` tiếp tục giữ bản chụp độc lập nên sửa học liệu trong Kho không âm thầm làm biến đổi bài học đã xuất bản.
- `20261225194159_full_backup_health.sql` giữ nguyên quyền kiểm tra của biên tập viên và quản trị viên. Chỉ lượt `full` thành công có checksum, dung lượng và thời điểm hợp lệ mới cập nhật mốc theo dõi 24 giờ. Bản đầy đủ tại đây gồm PostgreSQL và Storage của Hanami. Firebase Auth được quản lý độc lập.
- Khi có API truy vấn cần phân trang, làm mới và quản lý bộ nhớ đệm, cân nhắc TanStack Query. Hiện Server Components và Server Actions đủ cho luồng hiện tại.

## Tính toàn vẹn kho học liệu sau migration 15

- `lesson_revisions.body` lưu bản chụp bài học. `lesson_content_links` lưu nguồn theo cặp loại và mã. PostgreSQL đối chiếu các mục được chọn, các liên kết cũ và thân bài ngay trong giao dịch tạo hoặc cập nhật. Dữ liệu tạm `_picked_items` được lấy ra trước khi kiểm tra và lưu thân bài. Ứng dụng không gọi RPC đồng bộ danh sách riêng.
- Tệp bài học được kiểm tra quan hệ giữa các sheet trước khi ghép. Một gói bài học chạy trong một giao dịch. Các mục độc lập chia thành lô tối đa 500 dòng. Chỉ các lô đã ghi thành công mới được giữ khi gặp sự cố. Việc dừng và hoàn tác là hai thao tác riêng của quản trị viên.
- Khóa dòng theo ID và kiểm tra lại phiên bản sau khi chờ khóa. Khi xung đột, từ chối cập nhật và yêu cầu đối chiếu lại. Mỗi phiên bản đã lưu có lịch sử riêng. Giao dịch xuất theo trang dừng nếu danh sách mã hoặc phiên bản thay đổi.
- Đã kiểm tra danh mục 29 bảng ứng dụng và các hàm liên quan trên Supabase. Các gợi ý hiệu năng về khóa ngoại và chỉ mục chưa sử dụng cần được đối chiếu với tải thực tế trước khi thay đổi thêm. Xem [mô hình dữ liệu](./CONTENT_DATA_MODEL.md).

## Thư viện cá nhân · Đợt 12

- `src/features/private-library` tách phân tích mốc và định dạng phụ đề, hợp đồng Zod, kiểm tra media máy chủ, truy cập Supabase và giao diện. Trang `/thu-vien` và `/thu-vien/[id]` yêu cầu hồ sơ. Trình phát HTML dùng Range trên cùng origin, tránh phát hành đường dẫn Storage công khai.
- `POST /api/v1/library` kiểm tra phiên và Origin. Mỗi nguồn dùng UUID bền vững và khóa duy nhất theo chủ, SHA-256 nội dung tệp hoặc phụ đề độc lập. Máy chủ gắn issuer cho các bước thao tác tệp. `PUT /api/v1/library/[id]?part=n` nhận từng phần 3 MiB, không ghi đè. Gửi lặp chỉ chấp nhận cùng nội dung. Khi hoàn tất, máy chủ đọc lại từng phần, kiểm tra SHA-256, container, luồng, thời lượng rồi đối chiếu từng mốc và kích thước trong giao dịch. Dữ liệu phân tích tối đa 100 MiB mỗi nguồn, 200 MiB và 100 nguồn mỗi tài khoản, 500 MiB cho toàn kho cá nhân. Cần đánh giá lại bộ nhớ và băng thông khi mở rộng Beta.
- Migration [23](../supabase/migrations/20261226182523_private_library.sql) tạo ba bảng riêng. `personal_media` lưu nguồn, trạng thái, mốc, câu song ngữ, phiên bản hiện tại, vị trí và dấu trang. `media_exports` gắn mã yêu cầu với nguồn và phiên bản trong một giờ. `resource_rights` nhận bằng chứng, ghi công và phạm vi theo phiên bản qua SQL quản trị. Storage kiểm tra chủ qua phiên Hanami và trạng thái tệp. Quyền sao lưu chỉ mở trong lượt chạy. Xóa tài khoản qua ứng dụng dọn các phần trước khi thu hồi phiên.
- `GET /api/v1/library/[id]?v=n` kiểm tra chủ, hạn dùng và phiên bản. Tệp được trả với `private, no-store`. Khoảng vượt kích thước nhận 416. Khi sửa, phiên bản cũ nhận 409 và hộp sửa giữ nội dung đang nhập. Thẻ mang liên kết tới đúng nguồn và phiên bản đã lưu. Khi đổi phiên bản, hết quyền hoặc xóa nguồn, giữ nội dung thẻ và lịch FSRS, ngừng phát liên kết cũ.
- Bản Beta chưa có tiến trình tự tải nền khi đóng trang, dịch AI hoặc báo cáo CMS đầy đủ về phạm vi ảnh hưởng. Quản trị cần rà soát quyền học liệu chung trước khi áp dụng hàng loạt.

## Nhận diện cục bộ và liên kết video · 12.1

- Lệnh `pnpm dev` và `pnpm build` chạy `tooling/browser-models.mjs` để đưa bản chạy trình duyệt, WASM và từ điển IPADIC vào thư mục công khai sinh tự động. Bộ chạy Node không cần cài tệp nhị phân cho bước này. Mô hình được tải từ Hugging Face theo phiên bản cố định khi người học bắt đầu, tái dùng bộ nhớ đệm trình duyệt nếu có. Không đóng gói trọng số trong Git.
- `local-ai.ts` giải mã mono 16 kHz và chuyển bộ đệm sang worker. `hanami-speech.js` chia tại vùng năng lượng thấp, nhận dạng bằng Whisper Base đa ngôn ngữ với mốc thời gian. Dịch từng câu trống bằng Translator trên máy nếu đã có gói Nhật–Việt, nếu không dùng hai mô hình OPUS-MT Nhật–Anh và Anh–Việt. Chỉ thêm dấu kết câu vào bản dùng để dịch. Hủy sẽ dừng worker. Cần giữ tab mở, chưa có hàng đợi nền xuyên thiết bị.
- `hanami-reading.js` dùng Kuromoji tại trình duyệt. React hiển thị ruby và rt, tách okurigana và từ chối ghép khi văn bản đã khác. Tắt furigana giữ nguyên câu. Cách đọc được tính lại từ nguồn, không cần sao lưu thêm bảng.
- Dùng lược đồ sẵn có. Câu lưu cờ tùy chọn `autoJa`, `autoVi`. Khi sửa tay, gỡ nhãn ở phần người học sửa. Bảo toàn phiên bản, kiểm tra chủ, mã trùng, RLS và sao lưu JSON. Nguồn YouTube lưu dưới dạng phụ đề riêng `text` với nguồn `YouTube · https://www.youtube.com/watch?v=<id>`. Không lưu dữ liệu hình tiếng của YouTube. Chỉ mở ID 11 ký tự hợp lệ qua IFrame Player API.

## Phụ đề YouTube · 12.2

- Người học dán liên kết rồi đồng ý xử lý. Ở lượt đầu, trình duyệt gửi ID video và cờ đồng ý tới `POST /api/v1/library/youtube`. Máy chủ kiểm tra Origin, phiên, cấu trúc yêu cầu, kho riêng và vùng hỗ trợ. Mở lại nguồn trùng đã hoàn tất, giữ các câu sửa tay và vị trí học.
- Máy chủ dùng `videos.list` để kiểm tra trạng thái công khai, quyền nhúng và thời lượng trước khi gửi URL chuẩn vào Gemini 3.1 Flash-Lite với video tối đa 5 phút hoặc Gemini 3.5 Flash-Lite với video dài hơn. Mỗi API nhận khóa riêng ở header. Google không nhận cookie Hanami, tên tài khoản hay tham số chia sẻ trong yêu cầu tạo lời. Chỉ nhận kết quả hoàn tất, có lời Nhật, bản dịch từng câu và mốc hợp lệ. Trình duyệt lưu qua luồng nhập phụ đề hiện có và chạy từ điển furigana khi đọc.
- Vercel Production dùng hai biến Sensitive, `HANAMI_YOUTUBE_KEY` giới hạn YouTube Data API v3 và `HANAMI_GEMINI_KEY` giới hạn Generative Language API. Chỉ cấu hình trong môi trường máy chủ. Giữ dự án Google Cloud **không liên kết thanh toán**. Nếu chuyển sang gói có thanh toán, gỡ hai biến và triển khai lại trước khi chuyển. Không tự thử lại hay chuyển sang dịch vụ trả phí.
- Giới hạn tạm một yêu cầu đồng thời và năm lần bắt đầu mỗi mười phút, tối đa 15 yêu cầu tính cả các phần tiếp theo theo tài khoản trên từng tiến trình. Google giới hạn tổng theo dự án. Chưa có sổ hạn mức bền vững giữa các máy chủ. Lỗi không lưu bản dở. Khi từ chối AI, có thể nhập thủ công và dịch trên thiết bị.
- Xem [điều kiện video](https://ai.google.dev/gemini-api/docs/video-understanding#youtube), [bảng giá](https://ai.google.dev/gemini-api/docs/pricing), [điều khoản](https://ai.google.dev/gemini-api/terms) và [lưu nhật ký](https://ai.google.dev/gemini-api/docs/usage-policies).

### Xử lý hội thoại dài · 12.3

- Với video trên 5 phút đến 30 phút, máy chủ tính 2–9 [đoạn video](https://ai.google.dev/gemini-api/docs/video-understanding#clipping-intervals). Hai đoạn kề nhau cùng nhận 8 giây ở chỗ nối. Mỗi lượt gọi Gemini dùng mốc tuyệt đối của video, tiêu đề công khai để đối chiếu tên riêng và tối đa 3 cặp Nhật–Việt vừa nhận để giữ ngữ cảnh. Không đưa lời đã chỉnh trong thư viện vào yêu cầu.
- Máy chủ ký dữ liệu tiếp tục bằng HMAC, gắn với tài khoản, video và thời hạn 15 phút tính từ phần thành công gần nhất. Dữ liệu gồm chỉ số phần, tiêu đề, thời lượng và trích đoạn trên. Chữ ký bảo vệ tính toàn vẹn, nội dung có thể đọc được. Máy chủ tự chọn mô hình và khoảng thời gian. Mỗi lần tiếp tục đều kiểm tra phiên, khu vực và hạn mức. Không tự gọi lại khi lỗi.
- Trình duyệt giữ các phần trong bộ nhớ của cửa sổ nhập. Đóng cửa sổ hoặc đổi liên kết sẽ bỏ bản dở. Chỉ lưu qua luồng thư viện sau khi kiểm tra đủ phần, thứ tự, giới hạn 1.200 câu và thời lượng. Nguồn cũ vẫn mở theo mã video, không ghi đè phụ đề đã sửa.
- So khớp câu chồng theo chữ Nhật và thời gian. Nếu một bên bị ngắt giữa chừng, thử tìm cả cụm ở bên kia để giữ các lượt đáp nhỏ. Tách câu dài khi ranh giới câu của hai ngôn ngữ khớp về số lượng. Cắt mốc vượt biên trong phạm vi hẹp, chia lại các lượt bị làm tròn cùng giây, khôi phục mốc cuối bị thiếu hàng chục giây nếu chỉ có một khả năng trong khoảng tối đa 6 giây trước câu kế tiếp và lưu cờ `estimated` cho các mốc đó. Mốc người học sửa được ưu tiên.
- Mảng `readings` tùy chọn trong JSON của câu chứa tối đa 12 cặp kanji và hiragana. Chỉ xét từ xuất hiện một lần và khớp biên từ của IPADIC. Bỏ gợi ý mâu thuẫn, bỏ gợi ý cũ khi sửa tiếng Nhật. Dùng lại RLS và cơ chế sao lưu JSON của thư viện, không đổi schema.

### Mốc phát và mốc phụ đề

Mốc lời lưu trong `cues` là cơ sở chỉnh sửa và xuất tệp. Trong từng đoạn khi nhập mới từ YouTube, kiểm tra thứ tự mốc và tránh hai câu cùng hoạt động bằng cách cắt phần chồng tối đa 250 ms ở cuối câu trước. Chồng dài hơn sẽ báo lỗi. Riêng giữa hai đoạn, sau khi ghép theo nội dung, cắt phần đuôi chồng tối đa 4 giây và từ chối mốc đảo thứ tự. Không áp dụng quy tắc này cho tệp người học tự soạn.

Khi phát lại trên YouTube, `videoWindows` chừa tối đa 320 ms đầu và 120 ms cuối cho câu máy nhận diện nếu có khoảng trống. Câu chỉnh mốc trong trình biên tập mới được gắn `manualTiming` và phát theo đúng mốc người học chọn. Dữ liệu cũ không có cờ này. `currentLine` giữ chữ qua khoảng nghỉ tối đa một giây giữa hai đoạn phát mà không kéo dài vòng lặp. Khi tua, tách mốc yêu cầu khỏi vị trí phát đã xác nhận.

### Phát YouTube dài · 12.4

- `youtube-transport.ts` giữ mốc mới nhất khi [IFrame Player](https://developers.google.com/youtube/iframe_api_reference) chưa sẵn sàng. Khi chọn câu, giao diện đánh dấu ngay. Chỉ cập nhật vị trí đã nghe khi trình phát báo đang phát và hai lần lấy mẫu gần đích cho thấy đồng hồ tiến. Bỏ qua mốc cũ, sự kiện tạm dừng lúc tua và lượt phát thử trong trình biên tập. Nếu YouTube trả khung hình xa đích, chỉ căn lại một lần.
- `youtube-player.tsx` dùng miền nhúng tăng cường quyền riêng tư. Sau 1,2 giây chưa có tiến triển, hiện trạng thái và đường mở video gốc theo giây. Khi đang phát mà đứng quá 12 giây hoặc gặp lỗi 5, khởi tạo lại trình phát một lần ở câu đã chọn hoặc vị trí cuối xác nhận, giữ tốc độ. Không tự lặp khi đã thử lại mà chưa phát được. Không tự tải lại cho lỗi cấm nhúng hay khi trình duyệt yêu cầu người học nhấn Phát.
- Không ghi mốc tua thất bại vào Supabase. Mở trên YouTube dùng liên kết công khai và giây nguyên làm tròn xuống, không chuyển thông tin phiên hoặc ghi nhận hoạt động bên ngoài. Không thay đổi schema, khóa Google hay cách tạo phụ đề.

### Học song song với YouTube · 12.5

- `Player` chỉ gắn một trình phát nhúng. Khi chuyển chế độ, Hanami dừng và tháo khung nhúng, hủy lặp và giữ câu đang xem. Quay về **Trong Hanami** dùng mốc nghe đã xác nhận hoặc mốc người học chủ động lưu. Sau khi nối lại, cần 8 giây phát ổn định trước khi cho tự thử lại lần nữa.
- `useParallel` tách thời gian xem phụ đề khỏi mốc lưu. Khi tự căn, tính vị trí bằng thời gian đơn điệu `performance.now()` và tốc độ đã chọn. Lúc có kết nối, nhận thời gian thực từ video. Giữ nguyên phụ đề khi chờ tải, tua hoặc quảng cáo. Sau 6 giây mất tín hiệu thì trở về tự căn ở mốc cuối. Đóng cửa sổ nổi không làm mất bài.
- **Lưu mốc này** gửi lệnh `position` hiện có với phiên bản nguồn. Ghi nhận mốc sau phản hồi thành công, không gửi lại mốc cũ khi rời trang trong lúc đang lưu. Thao tác đánh dấu câu dùng vị trí nghe đã xác nhận. Không tự lưu vị trí xem thử, tốc độ hay hoạt động của tab YouTube.
- Tiện ích Manifest V3 tùy chọn dành riêng cho Beta. `tooling/companion.mjs` đóng gói đúng bốn tệp trong `companion/` khi chạy dev/build. Giải nén [gói từ Beta](https://hanami-nihongo.vercel.app/hanami-youtube.zip), vào `chrome://extensions`, bật chế độ nhà phát triển, tải thư mục đã giải nén rồi tải lại trang thư viện. Không yêu cầu quyền cookies, lịch sử, tabs hay bộ nhớ. Gỡ hoặc tắt tiện ích không chặn chế độ tự căn.
- Trang bài học kiểm tra nguồn thông điệp cùng cửa sổ. Mỗi lần mở YouTube tạo một UUID ghép đôi mới trong phần fragment, độc lập với mã học liệu và thông tin đăng nhập. Service worker liên kết hai cổng từ đúng hai miền và cùng mã video, chỉ chuyển trạng thái, thời gian và lệnh tua giới hạn 30 phút. Không đọc nội dung học, lấy luồng video hoặc gửi dữ liệu về máy chủ. Tab do người học tự mở ngoài Hanami không có fragment này. Khi đổi video, đóng trang hoặc ngắt kết nối, dừng trao đổi. Đồng bộ phụ thuộc giao diện trình phát trên trang YouTube và có thể thay đổi theo phiên bản trình duyệt.

### Phục hồi khi tua YouTube · 12.6

- Mặc định dùng `www.youtube-nocookie.com`. Trong **Tùy chọn trình phát**, người học có thể chủ động chuyển sang trình nhúng tiêu chuẩn `www.youtube.com` sau khi đọc thông báo về cookie và lịch sử xem. Lựa chọn chỉ tồn tại trong lần mở trình phát đó. Không đổi miền tự động, không yêu cầu đăng nhập YouTube, không đọc cookie hay tải luồng video về máy chủ.
- Khi khung mới đã nhận đúng giây khởi tạo, tránh gọi lại `seekTo`. Với mốc lẻ hoặc câu được chọn sau lúc khởi tạo, vẫn tua đến mốc chính xác. Để nhận mẫu tới trễ, chỉ tính thêm thời gian thực sự ở trạng thái phát, có xét tốc độ, tối đa hai giây. Hai mẫu gần đích phải cho thấy thời gian đang tăng trước khi xác nhận mốc. Đang đệm, đang hồi phục và đang đọc trước chưa đủ để xác nhận.
- Khi đang phát mà YouTube trả mã 5, hoặc tua từ 30 giây trở lên rồi chờ đệm quá 5 giây, thử `loadVideoById` trong chính khung đó. Giữ mã video, vị trí và khôi phục tốc độ. Nếu không thể dùng API này, giữ cơ chế tạo lại khung có giới hạn của 12.4. Sau khi thử mà vẫn không tiến triển quá 12 giây, dừng, cho người học tải lại hoặc trở về mốc đã nghe. Không nạp lại tự động khi người học tạm dừng, trình duyệt chặn tự phát hoặc nguồn cấm nhúng.
- `youtube-feedback.tsx` tách phần thông báo và nút điều khiển khỏi vòng đời IFrame. Không lưu mốc chọn thử khi chuyển chế độ hoặc hủy thao tác. Không có thay đổi schema hoặc dịch vụ AI.

#### Kiểm tra lại trên Chrome

Chạy `pnpm build` trước. Kịch bản trong `tests/fixtures/youtube-playback.ts` dùng Firebase Emulator, kho cá nhân giả lập và mốc câu thử. Chính video, trình nhúng, đồng hồ giao diện và yêu cầu ghi vị trí được quan sát trong Chrome. Hai ca trực tuyến bên dưới chạy riêng để có thể phân biệt lỗi phát bên ngoài với kiểm thử hồi quy.

```powershell
$env:HANAMI_YOUTUBE_PLAYBACK = "continuous"
pnpm test:accounts tests/library.account.ts -g "YouTube 26"
$env:HANAMI_YOUTUBE_PLAYBACK = "seek"
pnpm test:accounts tests/library.account.ts -g "YouTube 26"
Remove-Item Env:HANAMI_YOUTUBE_PLAYBACK
```

Có thể đặt `$env:HANAMI_YOUTUBE_STANDARD = "1"` trong phiên kiểm tra riêng để dùng miền tiêu chuẩn. Ca liên tục chờ kết thúc video ở tốc độ 1× trong cùng khung, kiểm tra độ lệch đồng hồ, phát hiện nhảy cóc, dừng quá 30 giây và kiểm tra mốc ghi cuối. Ca tua đi từ 00:09.200 tới 13:55.250, 26:00.500 rồi về 00:36.500. Ca này báo lỗi nếu không phát được bất kỳ mốc nào trong bốn mốc, kể cả khi ứng dụng đã bảo vệ được tiến độ.

### Thư mục và chia sẻ riêng qua liên kết · 12.7–12.8

- [Migration 25](../supabase/migrations/20261227153821_library_sharing.sql) thêm ba bảng trong `hanami_private`. `media_folders` lưu cây tối đa 12 cấp và 200 thư mục mỗi chủ. `media_items` nối vị trí và xác nhận quyền phân phối với nguồn. Đổi vị trí giữ nguyên UUID tệp, mốc câu, liên kết thẻ và dữ liệu Storage. Khóa giao dịch theo tài khoản tuần tự hóa các thay đổi. Chỉ xóa thư mục trống.
- Trình duyệt ghép tệp theo tên đã chuẩn hóa Unicode và nhập tuần tự qua quy trình thư viện. Mỗi nguồn hoàn tất độc lập. Nếu chuyển vào thư mục đích thất bại sau khi đã lưu, nguồn còn ở gốc. Không di chuyển bản trùng. Không tự đăng công khai.
- `POST /api/v1/library/manage` kiểm tra phiên, nguồn yêu cầu và lệnh Zod. `manage_library` yêu cầu cả phiên chủ lẫn khóa máy chủ. `media_shares` lưu mã xác minh riêng cho từng liên kết. Máy chủ tạo mã URL bằng HMAC từ LOGIN_SECRET và UUID liên kết. Mã ở sau dấu # nên không vào đường dẫn HTTP. Trình duyệt gửi mã trong thân POST cùng miền đến `/api/v1/shared`. Không ghi thân yêu cầu vào log hoặc công cụ phân tích.
- `read_share` kiểm tra hạn, cây con, chủ nguồn, trạng thái và quyền mỗi lần đọc. Chỉ người có quyền sở hữu hoặc quyền phân phối được xác nhận mới có thể chia sẻ. Nguồn được cấp phép học riêng chưa đủ điều kiện. Khách chỉ nhận tiêu đề, nguồn, nội dung và thông số phát. Phát qua cookie HttpOnly giới hạn đường dẫn theo liên kết trong hai giờ. Mở lại liên kết còn hiệu lực để nhận phiên mới. Máy chủ kiểm tra phiên bản, hỗ trợ Range và dùng RLS giới hạn từng phần trong bucket riêng. Không chia sẻ tiến độ hay ghi hoạt động học của chủ.
- Bất kỳ người nhận nào cũng có thể chuyển tiếp liên kết hoặc lưu nội dung đã tải. Thu hồi chặn yêu cầu mới qua đúng liên kết. Chuyển một tệp về chế độ cá nhân để đồng thời xóa liên kết trực tiếp và ẩn nó khỏi mọi cây chia sẻ. Không hỗ trợ phòng đồng bộ hoặc tải lên ẩn danh.

### Cây bộ thẻ và vòng đời thẻ cá nhân · 28/12/2026

- Migration [26](../supabase/migrations/20261227165918_deck_tree.sql) và [27](../supabase/migrations/20261227171242_unfiled_cards.sql) bổ sung bộ cha cùng chủ, lưu trữ theo nhánh, lô nhập, thẻ tạm xóa và dấu nhận diện bộ chưa phân loại. Không đổi ID hay lập lại lịch. Không suy đoán bộ chưa phân loại dựa trên tên. Bộ mặc định cũ chưa gắn dấu vẫn mở được.
- `/on-the` lấy số lượng qua `deck_overview`. Cộng từ lá lên gốc, áp giới hạn thẻ mới một lần mỗi phiên chọn nhánh. Hàng đợi chính thức vẫn lấy từ máy chủ. `?all=1` ôn mọi bộ cá nhân, `?deck=…` ôn một nhánh. Các tham số `cap`, `bai`, `phan` chọn giáo trình, dùng cơ chế đồng bộ tiến độ từ vựng có sẵn.
- Migration [28](../supabase/migrations/20261227173413_purge_trashed_cards.sql) bổ sung RPC xóa vĩnh viễn. Server Action kiểm tra Zod, phiên và khóa máy chủ. PostgreSQL khóa hồ sơ, kiểm tra phiên bản bộ sưu tập, lọc chủ sở hữu và `trashed_at`, khóa ghi chú liên quan, đối chiếu lại phiên bản. Phạm vi `single`, `deck`, `account` loại trừ nhau. Nếu số dòng xóa khác số đã xác nhận thì giao dịch quay lui.
- Nhật ký ôn của thẻ bị xóa theo khóa ngoại. Thống kê và số thẻ mới đã học trong ngày dựa trên nhật ký còn lại. Chỉ dọn ghi chú không còn thẻ sau thao tác. Giữ các thẻ đang học, chiều còn lại, bộ con và tiến độ giáo trình độc lập. Không có lịch dọn tự động.

## Luyện N3 trực tuyến theo kỳ

- `/jlpt/n3/theo-ky` yêu cầu phiên Hanami. Trang đọc phần vừa học bằng `n3_progress`. Đường dẫn có `?ky=` ưu tiên kỳ chỉ định. Lựa chọn mở tệp cũ dùng vùng lưu trình duyệt riêng.
- `POST /api/v1/jlpt/n3` kiểm tra origin, tài khoản hiện tại, dữ liệu theo thao tác và trả về `private, no-store`. Chỉ thao tác `submit` với phiếu đúng cấu trúc đọc khóa đáp án. Học viên có thể nộp cả khi để trống câu. Đây là tự học, không dùng làm điểm thi có giám sát.
- `n3-sessions` là bucket riêng, mỗi phần, khóa, MP3 và ảnh có địa chỉ theo SHA-256. Máy chủ đối chiếu chỉ mục cố định và kiểm từng tệp trước khi trả. Chỉ chỉ mục được giữ trong bộ nhớ. RLS yêu cầu cả phiên còn hiệu lực, quyền học và chứng thực máy chủ riêng cho việc đọc. Chứng thực nhập chỉ có hiệu lực ở giai đoạn riêng tư có thời hạn. Không có quyền sửa, xóa hay URL công khai cho người học.
- `hanami_private.n3_drafts` lưu vị trí và lựa chọn theo tài khoản, kỳ và kỹ năng. Ghi tuần tự, gộp thay đổi nhanh, kiểm phiên bản khi ghi, báo 409 nếu sửa từ bản cũ. Xóa bài dở khi xóa tài khoản. Mở lại trang sẽ chọn phần vừa lưu. Tab đang học kiểm tra phiên bản của phần hiện tại khi lấy lại tiêu điểm, hiện lại, có mạng hoặc người học nhấn đồng bộ. Thao tác `progress` chỉ lấy bài dở. Bỏ qua phản hồi về trễ nếu người học đã sửa trong lúc chờ. Thao tác `submit` đối chiếu cả phiên bản và các lựa chọn với máy chủ, từ chối bản cũ trước khi đọc khóa đáp án. Không tự thay đổi bài đang xem kết quả. Xem [quy trình phục hồi](BACKUP_RESTORE.md) và [nguồn đề](JLPT_BANK.md).

## Thi thử N3 · JLT-03–08

- `src/features/jlpt/exam` dùng kho v1. `model.ts` chọn các kỳ đủ câu, kiểm tra trùng và cấu trúc bài đọc. `repository.ts` chỉ chạy trên máy chủ, kiểm đề và chuẩn bị đáp án. Khi bắt đầu, PostgreSQL kiểm tên và kích thước các đối tượng cần có trên Storage. Khi đọc tệp, lớp kho kiểm tra nội dung theo dấu vân tay.
- `POST /api/v1/jlpt/exam` kiểm origin, phiên, tài khoản và lệnh. RPC `n3_exam` yêu cầu phiên và khóa máy chủ, khóa giao dịch theo chủ sở hữu, kiểm phiên bản mỗi lần ghi. `hanami_private.n3_exams` dùng RLS, một lượt mở mỗi người. Bài dở không hẹn giờ, FSRS và bảng điểm khóa học độc lập.
- Hạn do PostgreSQL đặt. Máy khách đếm theo đồng hồ đơn điệu, cập nhật theo thời gian phản hồi. Khi hết giờ, kể cả khi rời trang, yêu cầu kế tiếp khóa phần trước khi xét thay đổi. Hai phần đầu chuyển sang nghỉ, phần cuối chấm trên máy chủ. Lượt mở quá 24 giờ được đánh dấu bỏ dở. Lỗi nghe có trạng thái kết thúc riêng, không chấm.
- Chỉ gửi nội dung phần đang mở. Trong phần nghe chỉ cấp tệp câu hiện tại. Đáp án chỉ trả sau khi hoàn tất. Chặn xem điểm chi tiết lượt cũ, chấm luyện trực tuyến và phát lại qua kho trực tuyến cùng kỳ khi đang thi. Không kiểm soát được tài liệu người dùng đã giữ trên máy. Luyện lại trong bộ nhớ trang, không ghi ngược vào kết quả.

### Bản bổ sung cho thi thử N3

Migration 42 thêm bucket riêng `n3-exam`. Quy tắc đọc kiểm phiên, quyền học v1, quyền học v2 và chứng thực máy chủ dành riêng cho v2. Chỉ cho thêm khi có cửa sổ nhập tạm. `edition.ts` chỉ chứa thông tin cấu trúc và chỉ mục toàn vẹn. `storedBook(config, period)` đọc phần bổ sung cho 14 kỳ, giữ khóa chấm tách riêng, dùng lại tệp gốc ở các phần không thay đổi. Ở bản 42, `storedBook(config)` chỉ đọc v1. Máy chủ và ứng dụng dùng biên câu theo kỳ. Giữ nguyên các bản ghi v1, không đổi mã câu đã lưu trong chế độ luyện.

### Đính chính theo phiên bản

Migration 43 tách sáu đối tượng bất biến trong bucket riêng `n3-errata`. Quyền đọc yêu cầu phiên, xác thực máy chủ v3 và cả hai quyền học v1, v3 đang mở. Chỉ mục có dấu kiểm SHA-256, chứa hai phần ngữ pháp và ba khóa chấm. `session/errata.ts` giới hạn đúng năm đường dẫn có thể thay thế. Thiếu tệp hoặc sai dấu kiểm thì dừng đọc. Không chuyển sang khóa cũ khi gặp lỗi.

Máy chủ đánh dấu `edition=3` khi bắt đầu thi một trong ba kỳ đã sửa. Hàm `n3_exam` lưu phiên bản trong cùng giao dịch với khóa chấm. Khi đọc lại, phiên bản thuộc về lượt thi, máy khách không thể đổi. Lượt cũ giữ nguyên vị trí ★, khóa và điểm. Phần bổ sung v2 vẫn được ghép theo kỳ. Trình luyện từ chối yêu cầu từ tab cũ ở ba phần có thay đổi. Với tệp cá nhân, xác thực chỉ mục của từng bản và tách nháp cục bộ ở đúng phần đã đính chính.

### Đợt 15.3 · Cuộn theo phần và phiên bản đọc 12/2020

`WrittenPaper` hiển thị toàn bộ phần viết, dùng chỉ số tuyệt đối trong đề cho điểm nhảy, vị trí và cờ, chỉ số trong phần cho mảng lựa chọn. Một đoạn đọc chung chỉ hiện một lần cho các câu liền nhau có cùng nội dung và bảng. Cuộn cập nhật chỉ báo cục bộ. Chọn, đánh dấu hoặc nhảy câu đi qua hàng đợi lưu hiện có. Thời hạn do máy chủ quản lý. Nghe giữ quy tắc mỗi lần một câu.

Migration 44 bổ sung `n3-reading` với quyền phiên, xác thực máy chủ riêng và quyền học v1, v4. Kỳ 12/2020 mới ghép R từ v4 và L từ v2 khi thi. Phiên bản 1 và 3 vẫn đọc theo phiên bản đã chốt. Phiếu luyện R mới có khóa riêng theo người, kỳ, kỹ năng và phiên bản. Phiếu cũ được giữ với phiên bản 1. Yêu cầu từ tab cũ không thể ghi lên phiếu mới. Máy chủ chỉ trả khóa khi được phép xem.

### Đợt 15.4 · Lời giải và lỗi thi thử N3

- API POST `/api/v1/jlpt/review` kiểm tra nguồn, phiên và tài khoản. Thao tác đọc gọi lại `n3_exam`, chỉ nhận bài của chính người học đã nộp đủ và không bị khóa bởi lượt thi cùng kỳ. Mỗi lần đọc tệp v5 cần phiên và quyền học còn hiệu lực. Máy chủ xác thực SHA-256, phiên bản và toàn bộ khóa chấm trước khi trả lời. Chỉ lưu đệm chỉ mục bất biến. Phản hồi riêng có `no-store`.
- `n3_errors` gom các câu sai và bỏ trống trên phiếu đã chốt theo tài khoản, kỳ, phiên bản và chỉ số tuyệt đối. Dòng mới nhất quyết định lựa chọn gốc và tiến độ. Không ghi sao đề hoặc nhân bản lỗi mỗi lần tải. Lệnh `question` khi luyện chỉ trả câu hỏi. Sau khi chấm, lời giải tải riêng từng câu. Giao diện báo cáo tải một lượt cho cả bài.
- RPC `n3_review` dùng khóa theo chủ tài khoản của `n3_exam`, đối chiếu phiên bản lần lưu, kiểm tra lựa chọn và múi giờ hồ sơ, mặc định Asia/Ho_Chi_Minh. Bảng riêng `n3_retries` chỉ lưu tiến độ luyện của từng vị trí trên phiếu, xóa theo phiếu. Lượt luyện không sửa điểm và không tác động lịch thẻ.

### Đợt 15.5 · Công cụ chữa bài N3

- `StudyTools` đặt ngữ cảnh đọc cho các phần đề và lời giải đã mở. Không đặt trong phòng thi. Lượt luyện mới ẩn công cụ đến khi chấm. Web Worker dùng chung Kuromoji trên thiết bị theo từng màn hình, tải khi bật một trong hai tùy chọn. Đối chiếu văn bản trước khi hiển thị token, ưu tiên ruby gốc và giữ nguyên văn bản nếu phân tích thất bại.
- POST `/api/v1/jlpt/review` với thao tác `lookup` kiểm tra phiên, chủ phiếu, trạng thái đã nộp và khóa cùng kỳ qua `n3_exam`. Chỉ gửi mục từ, dạng gốc, cách đọc và định danh câu về máy chủ Hanami. Tra kho từ theo cấp và các dòng chú giải đủ ba trường ở đúng vị trí câu. Phân biệt khớp chính xác với gợi ý liên quan.
- Trình soạn thẻ nhận giá trị điền sẵn có thể sửa. Đối chiếu tài khoản khi mở trình soạn và lưu từ màn hình chữa bài. Vẫn dùng `save_note` cho thẻ tự tạo, khóa trùng theo chữ, cách đọc và nghĩa. Ví dụ mang nhãn nguồn trong trường dịch, có thể sửa như các ví dụ cá nhân khác. Xuất TSV bằng chức năng quản lý bộ thẻ hiện có.
- Báo cáo tính trên phiếu gốc theo kỹ năng và loại câu, giữ chỉ số tuyệt đối khi lọc. Câu bỏ trống không tham gia mẫu số tỷ lệ sai và không thay đổi số câu sai. Trường hợp bằng tỷ lệ, ưu tiên số lần sai rồi số câu bỏ trống. Chưa có thời gian từng dạng nên chỉ hiển thị đồng hồ gốc theo phần.

### Đợt 15.6 · Năng lực N3 và buổi luyện

- `/jlpt/n3/nang-luc` đọc qua POST `/api/v1/jlpt/coach`. RPC `n3_coach` kiểm phiên, khóa theo tài khoản với trình thi và chặn khi đang thi. Tổng quan trả trạng thái đúng, sai, bỏ trống theo vị trí của lượt đã nộp còn quyền mở. Không trả lựa chọn hay khóa chấm trong tổng quan.
- `coach/stats.ts` vẽ từng lần nộp. Khi thống kê kỹ năng và 17 dạng, lấy lần nộp mới nhất mỗi kỳ, cộng số câu trước khi chia. Xếp theo số kỳ có lỗi, tỷ lệ sai trong số câu đã trả lời, số sai rồi số trống. Lặp lại cần ít nhất hai kỳ. Chênh lệch trên biểu đồ tính bằng điểm phần trăm giữa hai lượt liên tiếp.
- `coach/plan.ts` ghép khối nguyên vẹn của cùng dạng trong một kỳ khác. Máy chủ tự tính lại danh sách, loại các kỳ có lịch thi hoặc bản nháp và các vị trí từng luyện kể cả đã bỏ. `coach/repository.ts` so dạng, định danh, phần, số câu và khóa chấm giữa đề hiện hành và lời giải v5. Từ chối nếu có cảnh báo, lệch dữ liệu hoặc thiếu tham chiếu âm thanh cần thiết.
- Migration 46 lưu buổi trong `hanami_private.n3_drills` theo bài nguồn, xóa theo bài nguồn, chỉ một buổi mở hợp lệ. Ghi với `revision` để tránh đè lựa chọn từ thiết bị khác. Hình và âm thanh giới hạn theo buổi. Chỉ chấm khi đủ lựa chọn. Sau nộp mới trả khóa, mở tra từ và lời giải theo chỉ số tuyệt đối trong đề. Điểm luyện tách khỏi bài thi, sổ lỗi và lịch FSRS.

### Đợt 15.7 · Lịch ôn thi N3

- Trang `/jlpt/n3/lich-on` sử dụng POST `/api/v1/jlpt/planner`. Chỉ RPC `n3_planner` ghi thiết lập vào `hanami_private.n3_plans`. Mỗi tài khoản có một dòng. Kiểm tra phiên, ngày hiện tại theo múi giờ hồ sơ và phiên bản trước khi cập nhật. Dừng lịch giữ phiên bản để thiết bị cũ không vô tình bật lại. Xóa tài khoản xóa cả lịch.
- Máy chủ trả danh sách bài đã xuất bản và trạng thái hoàn thành, kèm tổng quan N3 từ `n3_coach`. Giao diện dựng lịch khi đọc và xem trước. Không lưu bản sao đề, lời giải hay lịch thẻ. Chỉ thao tác bắt đầu luyện mới yêu cầu máy chủ chọn khối câu theo quy tắc 15.6. Khi đang thi, tổng quan bị khóa.
- `planner/calendar.ts` tính ngày theo lịch, tuần từ thứ hai đến chủ nhật, không tính ngày thi. Ưu tiên bài đang học. Nếu vừa hoàn thành một bài lần đầu trong ngày, giữ vị trí đó tới hết ngày. Bài chưa xong vào ngày học tiếp theo. Dành buổi cuối tuần học cho ôn khi đủ chỗ. Lịch tương lai là dự kiến, tính lại từ danh sách đã xuất bản và việc đã làm, không tạo hàng trăm lượt luyện trước.
- Tính tỷ lệ đúng theo dạng từ lượt nộp gần nhất mỗi kỳ và các buổi luyện đã chấm trong 14 ngày lịch, kể cả hôm nay. Loại câu bỏ trống. Cần 5 câu đã trả lời để xếp hạng, ưu tiên tỷ lệ thấp rồi số câu lớn. Chỉ đề xuất dạng còn câu mới. Buổi đã nộp trong ngày và buổi dở chiếm chỗ trước. Chưa đưa quiz lớp, quiz cuối bài hoặc thẻ vào mẫu này.

### Đợt 15.8 · Ước tính thời gian luyện N3

- `pace/activity.ts` thu số mili giây ở câu đang xem khi thi và tổng thời gian của mỗi buổi luyện cùng dạng. Dùng đồng hồ đơn điệu. Loại khi ẩn tab, chờ xử lý, tạm dừng và thời gian vượt 90 giây không hoạt động. Khi thi nghe, tính cả lúc phát và chờ chốt. Không lưu nội dung phím bấm hay lịch sử duyệt. Chỉ gửi phần thời gian tăng thêm cùng thao tác lưu, chuyển câu nghe và nộp. Có thể thiếu khoảng cuối khi đóng đột ngột hoặc hết giờ.
- Migration 48 bổ sung `hanami_private.n3_pace`. RPC `n3_timed` dùng khóa tài khoản của phòng thi và chỉ gắn số đo khi tác vụ cũ chấp nhận đúng phiên bản. Giới hạn theo thời gian đã trôi qua thực tế. Chỉ trả dữ liệu cho chủ tài khoản, với lượt đã nộp còn quyền mở. Không thay đổi hạn nộp, khóa đáp án hoặc điểm. Máy chủ vẫn xử lý client cũ không gửi số đo.
- `pace/estimate.ts` lấy trung vị thời gian mỗi câu qua tối đa 5 lượt đo hợp lệ gần nhất theo dạng. Loại câu trống, nhóm đọc chưa trả lời đủ và thời lượng bất thường. Chia đều thời gian nhóm đọc chung. Dưới 3 câu có số đo, kết hợp dần với ước tính ban đầu. Phân biệt thời gian buổi luyện cũ, tổng thời gian phần thi có ít nhất 80% câu được trả lời và mức tham khảo do ứng dụng đặt. Không suy diễn từng câu cũ là đã đo trực tiếp.
- Lịch trừ các lượt đã làm hôm nay. Buổi dở được ưu tiên. Mỗi ngày có bài học dành 60% thời lượng, tối đa 10 phút cho bài đó. Phần còn lại xếp theo điểm yếu, mỗi dạng tối đa một lượt 1–5 câu trong ngày. Đổi dạng đầu tiên tính lại các lượt kế tiếp. Các giới hạn nhóm đọc được kiểm tra lại khi máy chủ chọn câu. Thời lượng chỉ phục vụ gợi ý cá nhân, không dùng chấm điểm hoặc xếp hạng.

### Đợt 15.9 · Báo cáo sẵn sàng N3

- Trang `/jlpt/n3/san-sang` dùng `POST /api/v1/jlpt/planner` với `op=readiness`. Máy chủ xác nhận phiên và tài khoản, lấy ngày địa phương từ `n3_planner(read)`, lấy lịch sử từ `n3_timed(overview)`. Trả 423 nếu còn thi. Chỉ trả số liệu tổng hợp, mã dạng và mã lượt liên quan, không trả chuỗi đúng sai, số đo từng câu, đề, đáp án hay lời giải. Phản hồi riêng tư, không lưu cache. Không thêm bảng, quyền hay tác vụ sao lưu.
- `readiness/model.ts` chọn tối đa 3 kỳ mới nhất, mỗi kỳ một lượt trong 60 ngày. `coach/stats` đếm bốn kỹ năng. Câu trống tính vào mẫu số tỷ lệ đúng nhưng không tính là câu sai khi xếp dạng cần ôn. `coach/plan` kiểm tra khả năng tạo buổi luyện từ toàn bộ lịch sử, kể cả các kỳ nằm ngoài cửa sổ đánh giá.
- `readiness/timing.ts` so phần làm lâu nhất với hạn thi. Bỏ số đo dưới 20% thời lượng và phần trả lời dưới 80%, ngoại trừ trường hợp sát giờ từ 95%. Cần hai số đo mỗi phần để xác nhận đạt mốc. Chỉ dự báo cho hai phần đầu khi ít nhất nửa số câu thuộc dạng có từ 3 mẫu đạt chuẩn của `pace/estimate`. Tính theo cấu trúc kỳ gần nhất. Phần nghe chỉ cảnh báo khi bỏ trống gần cuối giờ.
- Ba phương án dành 1/2/3 phút soát từ vựng và 3/5/7 phút soát ngữ pháp cùng đọc hiểu. Hai kỹ năng sau chia phần còn lại theo thời gian ước tính nhân với (1 + 0,25 × tỷ lệ sai trong các câu đã trả lời), giới hạn ngữ pháp 18–32 phút. Dùng mức tham khảo nếu thiếu số đo. Bộ chọn chỉ thay đổi mô phỏng trong giao diện.
