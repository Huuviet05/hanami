# Đặc tả chức năng web học tiếng Nhật cho người Việt

**Phiên bản 2.0 · 26/12/2026** · 164 yêu cầu trong 18 nhóm, 40 kịch bản nghiệm thu xuyên suốt.

## Mục lục

- [Đối chiếu năm nền tảng và phạm vi 2.0](#v2)
- [Phạm vi sản phẩm](#p3)
- [Vai trò và điều hướng](#p4)
- [Sáu luồng học chính](#p5)
- [Bài mẫu N5 để chạy thử](#p6)
- [ACC · Tài khoản và mục tiêu](#p7)
- [PLN · Hôm nay và lộ trình](#p8)
- [KAN · Kana, kanji và luyện viết](#p9)
- [VOC · Từ điển và từ vựng](#p10)
- [GRM · Ngữ pháp và chia thể](#p11)
- [LES · Bài học và đọc hiểu](#p12)
- [DEK · Bộ thẻ và ghi chú](#p13)
- [SRS · Ôn tập ngắt quãng](#p14)
- [MED · Nghe và nhại theo câu](#p15)
- [OUT · Luyện nói và viết](#p16)
- [QUI · Quiz và cách chấm](#p17)
- [JLT · Luyện thi JLPT từ N5 đến N1](#p18)
- [ERR · Sổ lỗi và tiến bộ](#p19)
- [LIV · Thi đấu và phòng học chung](#p20)
- [CLS · Lớp học và giao bài](#p21)
- [CMS · Biên soạn và kiểm duyệt](#p22)
- [OPS · Đồng bộ và vận hành](#p23)
- [AID · Trợ giảng AI và tự động hóa](#p24)
- [Lịch ôn và ngày học](#p25)
- [Chấm bài và khắc phục lỗi](#p26)
- [Đồng hồ và kết quả JLPT](#p27)
- [Học bằng âm thanh và phụ đề](#p28)
- [Dữ liệu cần lưu](#p29)
- [Giao diện lập trình cốt lõi](#p30)
- [Hai giao dịch dễ phát sinh lỗi](#p31)
- [Nghiệm thu bản đầu](#p32)
- [Kiểm thử các phần mở rộng](#p33)
- [Chất lượng trước khi mở web](#p34)
- [Thứ tự làm bản đầu](#p35)
- [Nguồn tham khảo và giới hạn](#p36)

**Gợi ý bắt đầu** — Đọc [bài mẫu N5](#p6) và [thứ tự làm bản đầu](#p35). Các mốc A–E thuộc P0. Tiêu chí dưới từng mã là kết quả cần kiểm tra sau khi triển khai.

<a id="p3"></a>

## 03. Phạm vi sản phẩm

Mục tiêu của bản đầu là giúp một người mới học xong một bài N5, tự ôn từ vừa lưu và biết mình cần sửa lỗi gì trong buổi sau.

### Kết quả học tập cần quan sát

Người học nhận ra chữ, hiểu nghĩa trong câu, nhớ lại khi được hỏi và biết cách dùng ở một câu khác. Hệ thống lưu riêng kết quả mỗi hoạt động để chỉ ra chỗ cần luyện thêm.

| Giai đoạn | Trải nghiệm chính | Điều kiện chuyển tiếp |
| --- | --- | --- |
| P0 · 45 mục | Bài N5, kana, tra từ, nghe câu, thẻ nhớ, quiz, sổ lỗi, tiến độ và quản trị tối thiểu. | Một người dùng thật hoàn thành trọn buổi, quay lại đúng chỗ và nhận lịch ôn đã lưu. |
| P1 · 84 mục | Cấu hình FSRS, thẻ nâng cao, đọc, kanji, chia thể, phụ đề, ghi âm, quiz, thi thử, nhiệm vụ và trợ lý tùy chọn. | Mở từng cấp sau khi đủ nội dung đã duyệt. Học thủ công vẫn chạy nếu dịch vụ AI ngừng. |
| P2 · 35 mục | Phòng thi đấu, nhiệm vụ cùng bạn, lớp học, giao bài, báo cáo, hội thoại và góp ý bài nói hoặc viết. | Kiểm tra phân quyền nhóm, độ ổn định khi nhiều người thi cùng lúc và cơ chế thu hồi chia sẻ. |

### Cách giữ bản đầu vừa sức

Làm một bài mẫu chạy xuyên suốt trước. Người biên soạn nhập dữ liệu bằng tệp có kiểm tra. Dùng âm thanh thu sẵn và câu đã gắn từ, tránh phụ thuộc nhận dạng giọng nói, dịch tự động hay trình soạn phức tạp ở P0.

### Cách kết hợp các công cụ tham khảo

Từ Anki [1–2], lấy cơ chế tự nhớ và hẹn ngày ôn. Từ Miraa [3], lấy cách nghe và nhại từng câu. Từ Quizizz/Wayground [4] và Ôn JLPT [5], lấy cách luyện theo phiên và xem lại kết quả. Điểm kết nối là sổ lỗi có đường dẫn về đúng từ, câu và đoạn nghe.

<a id="v2"></a>

### Đọc bản 2.0 theo nhu cầu người học

Mốc đối chiếu là [Beta đợt 7](./PROGRESS.md#n3-wave-7). Giữ 144 mã và 20 ca cũ, bổ sung 20 mã cùng T21–T40. [Đợt 9](./PROGRESS.md#wave-9) đã triển khai SRS-05–11. [BACKLOG](../BACKLOG.md) ghi tình trạng từng mã. [Bản rà soát PostgreSQL](./DATABASE_REVIEW_V2.md) phân biệt các bảng đã có với thiết kế cần kiểm chứng.

| Cơ chế đã đối chiếu | Hanami hiện làm được | Đích của bản 2.0 và cách kiểm tra |
| --- | --- | --- |
| Anki có [tự chấm](#ref1), [cấu hình dùng chung và hoãn thẻ liên quan](#ref2), [lịch sử, dự báo](#ref8). | Hai hướng thẻ, bốn mức, FSRS mặc định 90%, cấu hình theo bộ, hoãn, hoàn tác và giới hạn thẻ mới chung. | [Cấu hình](#srs-09), [lịch sử](#srs-10), [dự báo](#srs-11) cùng SRS-05–08. Thử hai thiết bị, hoàn tác và đổi ngày ở T21–T23. |
| [Miraa](#ref3) có phụ đề song ngữ, nhại theo câu, chuyển giọng nói thành chữ, dịch và giải thích bằng AI. | Nghe 10 bài N3, lời Nhật và bản dịch có sẵn, lặp, nhại, nói đuổi, thu tạm. Tra từ nằm ở màn hình bài học. | [Tra tại chỗ](#med-09), [lưu thẻ theo đoạn](#med-08), [thư viện cá nhân](#med-10), chép chính tả, trợ lý tùy chọn. Kiểm tra quyền nguồn và quyền AI ở T17, T24–T25, T36. |
| Quizizz/Wayground có [hai cách điều phối](#ref9) và [báo cáo](#ref4) cho phiên trực tiếp, bài giao. | Luyện cá nhân, chấm tại máy chủ, bài đã nộp, sổ lỗi. Chưa đo thời gian từng câu. | [Thời gian](#qui-09), [phân tích cá nhân](#qui-10), [phòng](#liv-09), [báo cáo trận](#liv-10) và [báo cáo lớp](#cls-09). T26–T27, T37–T39 kiểm tra cả mẫu số và quyền xem. |
| Duolingo kết hợp [lộ trình](#ref10), [luyện theo kỹ năng và lỗi](#ref11), [chuỗi hoạt động](#ref12), [thành tích](#ref13), [nhiệm vụ cùng bạn](#ref14). | Có mục tiêu phút, chuỗi ngày, bài nên học tiếp và 5 chặng N3. Huy hiệu PLN-08 còn mở. | [XP](#pln-09), [nhiệm vụ](#pln-10), [khu luyện](#pln-11), [mục tiêu chung](#liv-11). Chống nhận thưởng trùng và giữ riêng tư ở T31–T33, T40. |
| [Ôn JLPT](#ref5) giới thiệu luyện nhanh theo cấp, luyện đề và phòng học có hẹn giờ tập trung. | Luyện nhanh với dữ liệu N5 và N3. Màn JLPT chỉ có N5 rút gọn 5 hoặc 10 câu. | [Danh mục dạng](#jlt-09), [kiểm tra trước thi](#jlt-10), [luyện lại](#jlt-11), [phòng tập trung](#liv-07). T14–T16, T28–T30 kiểm tra hạn, học liệu và quyền xem lời giải. |

**Quyết định riêng của Hanami.** Việc gắn thẻ với đoạn nghe, ngưỡng FSRS cho phép chỉnh, cách cộng XP, thời lượng phòng, quy tắc tính hoạt động và hạn lưu là đề xuất của dự án. Nguồn tham khảo không cung cấp thuật toán độc quyền hoặc giấy phép tái sử dụng học liệu. Quyền phát hành và dấu vết vận hành có hai ca riêng [CMS-09](#cms-09) và [OPS-09](#ops-09), tương ứng T34 và T35.

**Điều kiện mở tính năng.** Đọc [mục 35](#p35) cùng [kế hoạch đợt 9–19](../BACKLOG.md#waves-v2). Mỗi cấp cần kiểm tra độ phủ theo dạng, chưa đủ thì ghi số thiếu. Với kho hiện tại, 52 WAV hội thoại N5 chưa tạo ra câu hỏi nghe nào. N3 có 30 câu nghe nhưng chưa có mẫu đề hoàn chỉnh được duyệt. Chỉ rõ tính năng khả dụng trong từng ngữ cảnh và để người học tự chọn hướng khác khi thiếu dữ liệu.

### Đối tượng và giả định

Ưu tiên người Việt tự học trên điện thoại và máy tính. Giao diện tiếng Việt, ngữ liệu tiếng Nhật. Các ngưỡng mặc định trong tài liệu là đề xuất có thể cấu hình. Chưa đặt yêu cầu thu phí, ứng dụng di động riêng hay chứng nhận năng lực.

> **Cách đọc mã yêu cầu**
>
> P0 là bản khả dụng đầu tiên, chia thành các bước A–E. P1 và P2 là các đợt mở rộng. Mã như SRS-03 dùng để đặt tên công việc, nhánh mã nguồn và ca kiểm thử.

<a id="p4"></a>

## 04. Vai trò và điều hướng

Màn hình Hôm nay dẫn người học vào công việc đang chờ. Người dùng có nhiều vai trò phải chọn đúng không gian trước khi thao tác với dữ liệu lớp.

| Vai trò | Phạm vi được phép | Giới hạn cần kiểm tra |
| --- | --- | --- |
| Khách | Xem giới thiệu. P1 cho học bài mẫu và lưu cục bộ nếu đồng ý. | Không đọc tiến độ cá nhân hoặc kho bài riêng. |
| Người học | Quản lý thẻ, lượt làm, ngữ liệu riêng, mục tiêu và chia sẻ của mình. | Chỉ xem học liệu đã xuất bản hoặc nội dung đã được cấp quyền. |
| Giáo viên | P2 cho quản lý lớp mình phụ trách, giao bài, xem bài nộp và chấm theo tiêu chí. | Không xem toàn bộ sổ lỗi, bản ghi âm hoặc nhật ký riêng của học viên. |
| Biên tập viên | Nhập, sửa bản nháp, chạy kiểm tra và gửi yêu cầu duyệt. | Không cấp vai trò hoặc thay điểm học viên. |
| Quản trị viên | Duyệt, thu hồi, quản lý vai trò và xử lý báo cáo có nhật ký. | Quyền quản trị nội dung không tự cấp quyền đọc dữ liệu học riêng. |

### Điều hướng trên điện thoại

Thanh dưới có Hôm nay, Học, Ôn thẻ, Luyện đề và Cá nhân. Đặt tra cứu trên đầu màn hình học. Sổ lỗi mở từ kết quả hoặc Cá nhân. Khi làm bài có giờ, thay thanh điều hướng bằng tiến độ phần thi, bộ đếm và nút nộp.

### Điều hướng trên máy tính

Giữ cùng tên mục trong thanh bên. Trang đọc có bảng tra cứu bên phải. Trang nghe đặt trình phát cạnh lời thoại. Từ P2, phòng học và lớp nằm trong mục Học. Khu quản trị có đường dẫn riêng.

> **Quy tắc chung**
>
> Giao diện ẩn thao tác không khả dụng. Máy chủ xác minh người dùng, vai trò, quan hệ sở hữu hoặc tư cách thành viên mỗi khi đọc và ghi. Khi từ chối, không trả nội dung riêng trong thông báo lỗi.

<a id="p5"></a>

## 05. Sáu luồng học chính

Mỗi luồng có điểm bắt đầu, điều kiện hoàn thành và cách tiếp tục khi bị gián đoạn. Dùng các luồng này để chia kịch bản kiểm thử xuyên suốt.

### 01    Người mới học bài đầu tiên    P0

Đăng nhập → chọn N5 và 15 phút → mở bài Gọi món → nghe và tự đọc → chạm 水 → lưu thẻ → làm 5 câu. Nếu đạt 4/5 và xong các bước bắt buộc, đánh dấu hoàn thành. Nếu thiếu điểm, mở câu sai và cho làm lượt khác.

### 02    Ôn sau khi rời web    P0

Mở Hôm nay → chọn Ôn thẻ → tự nhớ → lật → chọn mức → nhận lịch tiếp theo. Nếu ngắt mạng giữa lúc chấm, giữ mã thao tác để gửi lại. Khi hết thẻ đến hạn, chuyển tới lỗi chưa sửa hoặc bài gần nhất.

### 03    Học từ một đoạn hội thoại    P1

Chọn bài nghe → nghe không nhìn chữ → mở phụ đề Nhật → lặp một câu → nhại và tự nghe lại → tra một từ → lưu thẻ kèm mốc phát. Nếu không có quyền mic, giữ nguyên phần nghe và luyện nhại.

### 04    Từ thi thử đến kế hoạch ôn    P1

Chọn cấp và đề → thử loa → làm từng phần → nộp → xem kết quả theo kỹ năng → chữa một câu → luyện câu khác cùng dạng. Lỗi phát âm thanh nghiêm trọng được gắn cờ để tách khỏi thống kê năng lực.

### 05    Từ luyện cá nhân đến duy trì thói quen    P1

Hoàn tất một lượt → xem câu sai và thời gian → chọn bài luyện khác cùng dạng → nhận tiến độ nhiệm vụ → ôn thẻ đúng hạn ngày sau. Học lại một lượt không xóa kết quả gốc. Người tắt XP vẫn dùng đủ lộ trình và ôn tập.

### 06    Từ phòng trực tiếp đến bài giao    P2

Giáo viên chọn phiên bản quiz → chọn điều phối hoặc tự làm → khóa danh sách → mở phòng → chốt kết quả → xem câu thường sai → giao bài bổ sung cho nhóm đã chọn. Người rời phòng giữ kết quả đã xác nhận. Quyền chủ phòng không tự cấp quyền xem lớp.

### Trợ giúp theo ngữ cảnh

| Trạng thái | Được phép | Bị khóa ở cả giao diện và máy chủ |
| --- | --- | --- |
| Học và nghe tự do | Tua, lặp, tra cụm, dịch, tạo thẻ nếu còn quyền. | Nội dung chưa duyệt của người khác và dịch vụ AI chưa được đồng ý. |
| Chép chính tả | Nghe lại và nhập qua IME. Xin xem lời chuyển lượt thành có trợ giúp. | Lời gốc, bản dịch gợi đáp án và dữ liệu phụ đề trước khi nộp hoặc xin xem. |
| Ôn thẻ | Mặt trước rồi lật để tự chấm. | Dữ liệu mặt sau trước khi lật, chấm trùng và chấm khi thẻ đã đổi phiên bản. |
| Quiz tự luyện | Lưu nháp, gợi ý theo QUI-07 nếu cấu hình cho phép. | Khóa đúng, lời giải và furigana làm lộ cách đọc trước thời điểm được xem. |
| Thi thử, phòng thi đấu | Tệp và câu đã mở, tiến độ của mình, trạng thái cho phép của phòng. | Dữ liệu phần sau, bản dịch, tra cứu, gợi ý, tạo thẻ từ đề, lời giải và thống kê lựa chọn có thể lộ đáp án. |
| Chữa bài | Nội dung đã mở khóa, còn quyền và thuộc lượt được xem. | Sửa điểm gốc, mở lại phần đã khóa hoặc xem ghi chú riêng của bạn học. |

Khi chuyển từ học tự do sang thi, dùng dữ liệu trả về riêng cho lượt thi. Không tái sử dụng gói bài học chứa toàn bộ lời thoại rồi ẩn bằng CSS. Khi cần giữ kín đề, dùng nguồn riêng cho thi, tách khỏi thư viện học tự do. Lỗi mạng chỉ khôi phục trạng thái đã được máy chủ xác nhận.

| Khi quay lại | Khôi phục | Không tự thay đổi |
| --- | --- | --- |
| Đang học bài | Bước và câu đang xem, phiên bản bài. | Không hoàn thành bài khi chỉ mở trang. |
| Đang ôn thẻ | Hàng đợi tính lại từ các lần chấm đã xác nhận. | Không tự chấm thẻ vừa lật. |
| Đang thi | Câu đã lưu, thứ tự cố định và hạn máy chủ. | Không cộng lại thời gian đã trôi. |
| Đang chữa bài | Lần nộp gốc và lời giải tương ứng. | Không sửa điểm hoặc lịch thẻ. |

<a id="p6"></a>

## 06. Bài mẫu N5 để chạy thử

Mã LES-N5-001, chủ đề Gọi món. Sau bài này, người học có thể xin nước một cách lịch sự và nhận ra trợ từ を trong câu đơn.

### Ngữ liệu do nhóm dự án chuẩn bị

Khách nói すみません。水をください。 — Xin lỗi, cho tôi nước với ạ. Nhân viên đáp はい、どうぞ。 — Vâng, mời bạn. Gắn 水 với cách đọc みず và nghĩa “nước”. Mẫu danh từ + をください dùng khi muốn xin một thứ gì đó.

### Ba bước bắt buộc

Đọc hai lượt thoại, mở một mục từ và hoàn thành quiz dưới đây. Cho nghe lại tùy ý. Bản thu âm cần được chuẩn bị riêng trước khi phát hành. Lưu thẻ là thao tác tự chọn để người đã biết từ không phải tạo thẻ trùng.

| Câu hỏi | Lựa chọn | Khóa và lời giải sau khi nộp |
| --- | --- | --- |
| 01. 水 đọc thế nào trong câu trên? | A. みず<br>B. ひ<br>C. き | A. 水 ở đây đọc là みず, nghĩa là nước. |
| 02. Điền 水＿ください。 | A. に<br>B. で<br>C. を | C. を đánh dấu thứ được yêu cầu trong mẫu này. |
| 03. Khách muốn gì? | A. Trà<br>B. Nước<br>C. Cà phê | B. Khách đã nói 水をください。 |
| 04. Cụm nào giúp gọi nhân viên lịch sự? | A. すみません<br>B. またね<br>C. おやすみ | A. すみません có thể dùng để thu hút sự chú ý một cách lịch sự. |
| 05. Muốn xin trà, chọn câu nào? | A. 水をください。<br>B. お茶をください。<br>C. 水です。 | B. Thay 水 bằng お茶 và giữ mẫu yêu cầu. |

> **Dữ liệu kiểm thử xuyên suốt**
>
> Gửi lần lượt A, B, B, A, B. Kỳ vọng 4/5, hoàn thành bài nếu đã đọc và tra từ, một lỗi trợ từ ở câu 02. Chọn “Luyện lại” mở lượt độc lập. Lịch thẻ 水 chỉ thay đổi khi người học thực sự chấm thẻ.

<a id="p7"></a>

## 07. Tài khoản và mục tiêu

Cho người mới bắt đầu ngay cả khi chưa biết mình đang ở cấp độ nào. Thông tin học tập mặc định chỉ chủ tài khoản được xem.

**Người sử dụng** — Khách, người học.  
**Đường dẫn gợi ý** — `/welcome`, `/settings`

<a id="acc-01"></a>

### ACC-01 · Học thử không đăng ký (P1)

Khách mở một bài mẫu và làm quiz. Lưu tạm trên máy, hỏi trước khi nhập kết quả vào tài khoản.

**Nghiệm thu** — Nhập cùng phiên thử hai lần chỉ tạo một lượt. Từ chối nhập vẫn đăng nhập được.

**Cần trước** — [QUI-03](#qui-03).

<a id="acc-02"></a>

### ACC-02 · Đăng nhập bằng email (P0 / A)

Gửi liên kết dùng một lần, hết hạn sau 15 phút. Đăng xuất thu hồi phiên hiện tại.

**Nghiệm thu** — Mở lại liên kết đã dùng sẽ thấy nút xin liên kết mới. Phiên đã thoát không đọc được hồ sơ.

<a id="acc-03"></a>

### ACC-03 · Chọn mục tiêu ban đầu (P0 / A)

Chọn mới học hoặc N5–N1, số phút mỗi ngày và múi giờ. Cho bỏ qua với mặc định 15 phút, N5.

**Nghiệm thu** — Người chọn N3 vẫn thấy cấp mong muốn khi đăng nhập lại. Báo rõ nếu chưa có bài N3.

**Cần trước** — [ACC-02](#acc-02).

<a id="acc-04"></a>

### ACC-04 · Kiểm tra đầu vào (P1)

Đề xuất 12 câu theo mục tiêu. Tách kết quả chữ, từ, ngữ pháp và nghe. Cho tự chọn lại lộ trình.

**Nghiệm thu** — Bỏ phần nghe thì hiện “Chưa đánh giá” cho kỹ năng đó. Không tự hạ cấp của người học.

**Cần trước** — [QUI-03](#qui-03).

<a id="acc-05"></a>

### ACC-05 · Tùy chọn chữ Nhật (P0 / B)

Bật hoặc tắt furigana, rōmaji hỗ trợ kana và đổi cỡ chữ. Áp dụng theo tài khoản khi học.

**Nghiệm thu** — Tắt furigana vẫn có thể mở cách đọc từng từ. Câu kiểm tra cách đọc luôn ẩn gợi ý.

**Cần trước** — [ACC-02](#acc-02).

<a id="acc-06"></a>

### ACC-06 · Phân quyền dữ liệu (P0 / A)

Phân biệt người học, giáo viên, biên tập và quản trị. Kiểm tra vai trò cùng quyền trên từng tài nguyên ở máy chủ.

**Nghiệm thu** — Tài khoản B không xem, sửa hoặc xóa được thẻ của A dù biết đúng mã thẻ.

**Cần trước** — [ACC-02](#acc-02).

<a id="acc-07"></a>

### ACC-07 · Quản lý thiết bị (P1)

Liệt kê phiên còn hoạt động, thời điểm dùng gần nhất và thao tác đăng xuất ở thiết bị khác.

**Nghiệm thu** — Thu hồi phiên máy tính từ điện thoại khiến yêu cầu tiếp theo ở máy tính phải đăng nhập lại.

**Cần trước** — [ACC-02](#acc-02).

<a id="acc-08"></a>

### ACC-08 · Xóa tài khoản (P0 / E)

Yêu cầu xác thực lại. Nêu dữ liệu bị xóa, cho phép hủy trước khi xác nhận và cấp mã theo dõi sau khi gửi.

**Nghiệm thu** — Sau xác nhận, mọi phiên hết hiệu lực. Tác vụ chạy lại không phục hồi hoặc xóa nhầm dữ liệu.

**Cần trước** — [ACC-06](#acc-06).

> Mặc định dùng múi giờ trình duyệt. Nếu không xác định được, đề xuất Asia/Ho_Chi_Minh và cho sửa. Cấp JLPT là mục tiêu tự chọn.

<a id="p8"></a>

## 08. Hôm nay và lộ trình

Mỗi lần mở web, người học thấy một việc tiếp theo có thể làm ngay và hiểu vì sao việc đó được gợi ý.

**Người sử dụng** — Người học.  
**Đường dẫn gợi ý** — `/today`, `/plan`

<a id="pln-01"></a>

### PLN-01 · Việc tiếp theo (P0 / E)

Ưu tiên thẻ đến hạn, lỗi cần ôn rồi đến bài dở và bài mới. Cho người học tự chọn việc khác.

**Nghiệm thu** — Có 8 thẻ đến hạn và 1 bài dở thì nút chính là “Ôn 8 thẻ”. Sau khi ôn hết, gợi ý kế tiếp thay đổi.

**Cần trước** — [SRS-01](#srs-01), [ERR-01](#err-01), [LES-02](#les-02).

<a id="pln-02"></a>

### PLN-02 · Danh sách bài theo cấp (P0 / B)

Lọc cấp độ, chủ đề và trạng thái. Ghi rõ bài khuyến nghị học trước, cho phép mở bài độc lập.

**Nghiệm thu** — Bộ lọc không có kết quả hiện nút xóa lọc. Bài đã ẩn không xuất hiện cho người mới.

**Cần trước** — [ACC-03](#acc-03), [CMS-02](#cms-02).

<a id="pln-03"></a>

### PLN-03 · Lập lịch theo ngày thi (P1)

Nhận ngày đích và các thứ rảnh. Chia bài chưa học vào các ngày này, giữ một buổi ôn mỗi tuần nếu đủ chỗ.

**Nghiệm thu** — Ngày thi đã qua bị từ chối. Khi thiếu buổi, hiện số bài còn thiếu và cho đổi mục tiêu.

**Cần trước** — [PLN-02](#pln-02).

<a id="pln-04"></a>

### PLN-04 · Điều chỉnh khi bỏ buổi (P1)

Chuyển bài chưa xong sang buổi trống kế tiếp. Cho xem thay đổi trước khi lưu kế hoạch.

**Nghiệm thu** — Dời buổi thứ ba sang thứ năm giữ nguyên bài đã xong và ngày đến hạn của thẻ.

**Cần trước** — [PLN-03](#pln-03).

<a id="pln-05"></a>

### PLN-05 · Tiến độ trong ngày (P0 / E)

Cộng thời gian học chủ động từ các phiên. Hiện số phút đã học và mục tiêu kể cả khi vượt kế hoạch.

**Nghiệm thu** — Học 18 phút với mục tiêu 15 hiện 18/15. Mở hai tab đồng thời không tăng gấp đôi.

**Cần trước** — [OPS-01](#ops-01), [ACC-03](#acc-03).

<a id="pln-06"></a>

### PLN-06 · Nhắc học theo giờ (P1)

Người học tự bật nhắc, chọn khung giờ và kênh. Bỏ lần gửi nếu đã đạt mục tiêu hoặc đang trong giờ yên lặng.

**Nghiệm thu** — Đổi múi giờ trước lịch gửi sẽ tính lại giờ địa phương. Cùng một nhắc chỉ gửi một lần.

**Cần trước** — [PLN-05](#pln-05).

<a id="pln-07"></a>

### PLN-07 · Bài tập theo điểm yếu (P1)

Chọn chủ đề có ít nhất 5 câu đã chấm trong 14 ngày, ưu tiên tỷ lệ đúng thấp nhất. Cho đổi chủ đề.

**Nghiệm thu** — Nếu chưa đủ mẫu, gợi ý bài đang học. Có dữ liệu thì hiển thị lý do như “Trợ từ đúng 2/6 câu”.

**Cần trước** — [ERR-05](#err-05), [QUI-01](#qui-01).

<a id="pln-08"></a>

### PLN-08 · Nhịp học và huy hiệu (P2)

Tặng mốc 7 và 30 ngày có hoạt động liên tiếp. Cho tắt huy hiệu và luôn giữ lịch sử trước khi ngắt chuỗi.

**Nghiệm thu** — Học hai phiên trong một ngày chỉ cộng một ngày. Tắt huy hiệu vẫn giữ số phút học.

**Cần trước** — [PLN-05](#pln-05).

<a id="pln-09"></a>

### PLN-09 · Điểm kinh nghiệm từ hoạt động đã xác nhận (P1)

Máy chủ cấp XP theo sự kiện học hợp lệ, ghi phiên bản quy tắc, lý do và ngày địa phương. Điểm chỉ phản ánh hoạt động. Chấm lại, hoàn tác hoặc hủy kết quả phải có bút toán điều chỉnh liên kết với sự kiện gốc. Cho ẩn điểm.

**Nghiệm thu** — Nộp lại cùng lượt không tăng XP. Hoàn tác lấy lại đúng XP đã cấp, không giảm hai lần. Điểm không tác động FSRS, điểm kiến thức, quyền truy cập hay kết quả JLPT.

**Cần trước** — [PLN-05](#pln-05), [SRS-03](#srs-03), [QUI-03](#qui-03).

<a id="pln-10"></a>

### PLN-10 · Nhiệm vụ ngày và tuần (P1)

Chọn nhiệm vụ từ hoạt động có sẵn như ôn thẻ đến hạn, nghe trọn một đoạn hoặc sửa lỗi. Hiện điều kiện, tiến độ và ngày hết hạn theo múi giờ hồ sơ. Cho đổi nhiệm vụ không thể thực hiện. Chốt tuần từ thứ Hai và khóa quy tắc trong kỳ.

**Nghiệm thu** — Người chưa có thẻ không nhận mục tiêu ôn thẻ bắt buộc. Một sự kiện hợp lệ chỉ tính một lần trong từng nhiệm vụ. Tắt nhắc nhở không xóa thành tích.

**Cần trước** — [PLN-09](#pln-09).

<a id="pln-11"></a>

### PLN-11 · Lộ trình theo chặng và khu luyện cá nhân (P1)

Mỗi chặng có mục tiêu, bài được duyệt, điều kiện hoàn thành và đường vào học lại. Đề xuất một hoạt động theo hạn ôn, lỗi hoặc bài dở. Khu luyện cho chọn nghe, từ vựng hoặc sửa sai, nêu lý do và cho đổi lựa chọn.

**Nghiệm thu** — Thiếu dữ liệu thì hiện bài dở hoặc hành động tạo thẻ đầu tiên. Thay thứ tự chặng không đặt lại tiến độ. Chỉ nghe và xem trước không tự đánh dấu học xong.

**Cần trước** — [PLN-02](#pln-02), [PLN-07](#pln-07), [ERR-03](#err-03).

> Ví dụ cho buổi 15 phút gồm 5 phút ôn thẻ, 6 phút học một đoạn hội thoại và 4 phút làm quiz. Thời lượng này chỉ để lập kế hoạch.

<a id="p9"></a>

## 09. Kana, kanji và luyện viết

Học chữ qua âm, hình dạng và từ có ngữ cảnh. Tách kỹ năng nhận diện chữ khỏi khả năng viết và đọc trong câu.

**Người sử dụng** — Người học.  
**Đường dẫn gợi ý** — `/kana`, `/kanji`

<a id="kan-01"></a>

### KAN-01 · Bảng chữ tương tác (P0 / B)

Chọn hiragana hoặc katakana theo hàng âm, mở ô để nghe âm, xem rōmaji và ví dụ đã duyệt.

**Nghiệm thu** — Chọn し hiển thị shi, đổi sang katakana được シ. Lỗi âm thanh vẫn xem được ví dụ.

**Cần trước** — [CMS-02](#cms-02), [ACC-05](#acc-05).

<a id="kan-02"></a>

### KAN-02 · Luyện nhận mặt chữ (P0 / D)

Chọn các hàng đã học để tạo quiz chữ → âm hoặc âm → chữ. Không sinh lựa chọn trùng.

**Nghiệm thu** — Khi chọn hàng K, câu hỏi chỉ lấy chữ trong hàng đó. Thiếu phương án thì yêu cầu chọn thêm.

**Cần trước** — [KAN-01](#kan-01), [QUI-02](#qui-02).

<a id="kan-03"></a>

### KAN-03 · Âm ghép và trường âm (P1)

Tách bài về chữ nhỏ, âm đục, âm ngắt và kéo dài. Cho nghe hai mẫu cạnh nhau rồi chọn mẫu vừa phát.

**Nghiệm thu** — きて và きって là hai đáp án khác nhau. Giải thích chỉ rõ vị trí của っ sau khi chấm.

**Cần trước** — [KAN-01](#kan-01), [MED-01](#med-01).

<a id="kan-04"></a>

### KAN-04 · Phân biệt chữ gần giống (P1)

Ghép cặp シ/ツ, ソ/ン hoặc ぬ/め. Sau khi chọn, tô phần nét giúp phân biệt và cho luyện lại.

**Nghiệm thu** — Lượt luyện lại đảo vị trí lựa chọn nhưng giữ nguyên khóa chấm của từng chữ.

**Cần trước** — [KAN-02](#kan-02).

<a id="kan-05"></a>

### KAN-05 · Tra một chữ kanji (P1)

Hiện nghĩa Việt, âm Hán Việt nếu có, on, kun, bộ thủ, số nét và từ ví dụ có cách đọc riêng.

**Nghiệm thu** — Trang 生 liên kết đến 学生 và 生きる. Hiện lần lượt せい và い cho phần chữ đang xét.

**Cần trước** — [VOC-01](#voc-01).

<a id="kan-06"></a>

### KAN-06 · Xem và tô theo nét (P1)

Dùng dữ liệu nét có nguồn cho phép. Cho phát từng nét, dừng, lùi, vẽ đè bằng chuột hoặc cảm ứng.

**Nghiệm thu** — Quay lại một nét giữ các nét trước. Chữ thiếu dữ liệu có ô viết tự do và nhãn báo thiếu.

**Cần trước** — [KAN-05](#kan-05).

<a id="kan-07"></a>

### KAN-07 · Tự kiểm tra chữ viết (P2)

Ẩn mẫu, cho viết từ trí nhớ rồi đặt cạnh mẫu. Người học tự đánh dấu cần luyện thêm.

**Nghiệm thu** — Xóa bản vẽ chỉ xóa nét cá nhân. Bản mẫu và các bài đã hoàn thành vẫn còn.

**Cần trước** — [KAN-06](#kan-06).

<a id="kan-08"></a>

### KAN-08 · Tìm theo bộ và thành phần (P2)

Kết hợp nhiều thành phần để thu hẹp danh sách kanji. Cho bỏ từng bộ và chuyển sang tra theo cách đọc.

**Nghiệm thu** — Chọn hai thành phần chỉ trả chữ chứa cả hai. Không có kết quả thì giữ bộ lọc để người học sửa.

**Cần trước** — [KAN-05](#kan-05).

> Một từ có thể chứa nhiều chữ. Khi tạo thẻ từ 学生, gợi ý đọc cả từ là がくせい, tránh ghép máy móc các âm riêng của 学 và 生.

<a id="p10"></a>

## 10. Từ điển và từ vựng

Tra từ ngay trong lúc đọc hoặc nghe. Mỗi nghĩa có mã riêng để thẻ ôn giữ được đúng cách dùng đã chọn.

**Người sử dụng** — Người học.  
**Đường dẫn gợi ý** — `/search`, `/words/:id`

<a id="voc-01"></a>

### VOC-01 · Tìm bằng tiếng Nhật hoặc Việt (P0 / B)

Tìm trong kho đã duyệt theo mặt chữ, kana và nghĩa Việt. Ưu tiên khớp chính xác rồi đến tiền tố.

**Nghiệm thu** — Với mục 水 đã xuất bản, gõ 水, みず hoặc “nước” đều tìm được mục này.

**Cần trước** — [CMS-02](#cms-02).

<a id="voc-02"></a>

### VOC-02 · Xem nghĩa trong ngữ cảnh (P0 / B)

Hiện chữ viết, cách đọc, loại từ, nghĩa, ví dụ Nhật–Việt và nút nghe nếu có âm thanh.

**Nghiệm thu** — Mở はし cho phép phân biệt 橋 và 箸. Đổi mục từ cập nhật cả nghĩa và ví dụ.

**Cần trước** — [VOC-01](#voc-01).

<a id="voc-03"></a>

### VOC-03 · Tra ngay trong câu (P0 / B)

Mở bảng nghĩa khi chạm một cụm đã gắn mã từ. Đóng bảng sẽ trở về vị trí đọc hoặc thời điểm nghe.

**Nghiệm thu** — Chạm 飲みます dẫn đến 飲む. Câu chưa gắn từ vẫn cho sao chép cụm để tìm thủ công.

**Cần trước** — [VOC-02](#voc-02), [LES-01](#les-01).

<a id="voc-04"></a>

### VOC-04 · Lưu từ kèm câu gốc (P0 / C)

Chọn nghĩa, hướng kiểm tra và bộ đích. Điền sẵn câu gốc, bản dịch cùng liên kết về bài học.

**Nghiệm thu** — Lưu cùng mục và hướng hai lần sẽ mở thẻ hiện có và đề xuất thêm ví dụ. Không tạo lịch ôn thứ hai.

**Cần trước** — [VOC-03](#voc-03), [DEK-03](#dek-03).

<a id="voc-05"></a>

### VOC-05 · Tìm theo dạng chia (P1)

Phân tích thể phủ định, quá khứ, て và kính ngữ thường gặp. Cho sửa cách tách nếu có nhiều khả năng.

**Nghiệm thu** — Tìm 食べなかった gợi ý 食べる kèm nhãn phủ định quá khứ. Luôn cho tìm chuỗi ban đầu.

**Cần trước** — [VOC-01](#voc-01).

<a id="voc-06"></a>

### VOC-06 · Tìm không dấu và rōmaji (P1)

Cho nhập tiếng Việt không dấu hoặc rōmaji và xem gợi ý chuyển sang kana trước khi tra.

**Nghiệm thu** — Gõ mizu gợi ý みず. Kết quả khớp dấu đứng trước kết quả gần đúng nếu có cả hai.

**Cần trước** — [VOC-01](#voc-01).

<a id="voc-07"></a>

### VOC-07 · So sánh từ dễ nhầm (P1)

Đặt hai mục từ cạnh nhau theo nghĩa, trợ từ đi kèm, sắc thái và một cặp câu đối chiếu.

**Nghiệm thu** — Cặp 開く và 開ける hiển thị ドアが開く cùng ドアを開ける với bản dịch tương ứng.

**Cần trước** — [VOC-02](#voc-02).

<a id="voc-08"></a>

### VOC-08 · Sổ cụm từ và cao độ (P2)

Ghi lại kết hợp từ, ngữ vực và mẫu cao độ có ghi nguồn. Cho nghe biến thể nếu có bản thu.

**Nghiệm thu** — Khi chưa có dữ liệu cao độ, chỉ hiện cách đọc. Biến thể theo vùng có nhãn nguồn riêng.

**Cần trước** — [VOC-02](#voc-02).

> Ví dụ mục từ 飲む có cách đọc のむ, nghĩa “uống”. Với câu 水を飲みます。người học có thể lưu thẻ hỏi cách đọc hoặc điền động từ.

<a id="p11"></a>

## 11. Ngữ pháp và chia thể

Từ một mẫu câu, người học biết cách kết hợp, lúc nào nên dùng và lỗi nào dễ mắc khi chuyển từ tiếng Việt.

**Người sử dụng** — Người học.  
**Đường dẫn gợi ý** — `/grammar`, `/conjugation`

<a id="grm-01"></a>

### GRM-01 · Trang mẫu ngữ pháp (P0 / B)

Hiện cấu trúc, ý nghĩa, ngữ cảnh, lưu ý, ví dụ Nhật–Việt và các bài có sử dụng mẫu.

**Nghiệm thu** — Trang ～てもいいです có công thức động từ thể て + もいいです và một câu xin phép.

**Cần trước** — [CMS-02](#cms-02).

<a id="grm-02"></a>

### GRM-02 · Bài tập trợ từ (P0 / D)

Điền một trợ từ vào câu có ngữ cảnh cụ thể. Lời giải nêu vai trò của lựa chọn đúng và lý do loại đáp án đã chọn.

**Nghiệm thu** — Với 水＿飲みます。và ba lựa chọn に, で, を, đáp án đúng là を. Chọn に hiển thị giải thích về tân ngữ.

**Cần trước** — [GRM-01](#grm-01), [QUI-02](#qui-02).

<a id="grm-03"></a>

### GRM-03 · So sánh cấu trúc (P1)

Mở hai mẫu dễ nhầm, xem phần giống, điểm khác về nghĩa và ngữ cảnh dùng tự nhiên.

**Nghiệm thu** — Với ～ている và ～てある, người học chuyển qua lại giữa các cặp ví dụ mà không mất mẫu đã chọn.

**Cần trước** — [GRM-01](#grm-01).

<a id="grm-04"></a>

### GRM-04 · Bảng chia thể (P1)

Từ dạng từ điển, hiển thị nhóm động từ và các dạng ます, て, ない, た, khả năng và ý chí.

**Nghiệm thu** — 行く chuyển thành 行って theo dữ liệu ngoại lệ. Từ chưa xác định được nhóm cần được kiểm tra.

**Cần trước** — [VOC-02](#voc-02).

<a id="grm-05"></a>

### GRM-05 · Tự luyện chia động từ (P1)

Chọn nhóm, dạng đích, hướng chuyển đổi và số câu. Chấm theo tập đáp án biên tập viên xác nhận.

**Nghiệm thu** — Yêu cầu thể て của 書く chấp nhận 書いて. Với câu bắt buộc kanji, かいて chưa đạt.

**Cần trước** — [GRM-04](#grm-04), [QUI-04](#qui-04).

<a id="grm-06"></a>

### GRM-06 · Sắp xếp thành câu (P1)

Kéo thả hoặc bấm chọn từng cụm theo thứ tự. Hỗ trợ nhiều trật tự đúng được duyệt và dạng chọn vị trí sao.

**Nghiệm thu** — Thao tác bằng bàn phím tạo được cùng chuỗi như kéo thả. Hai mảnh trùng chữ vẫn có mã riêng.

**Cần trước** — [QUI-03](#qui-03).

<a id="grm-07"></a>

### GRM-07 · Tạo thẻ điền khuyết (P1)

Tô phần cần nhớ trong ví dụ. Xem trước câu có chỗ trống và mặt sau nêu công thức lẫn nghĩa Việt.

**Nghiệm thu** — Ẩn もいい trong 入ってもいいですか。 không để lộ cụm đó qua furigana ở mặt trước.

**Cần trước** — [GRM-01](#grm-01), [DEK-05](#dek-05).

<a id="grm-08"></a>

### GRM-08 · Viết câu với mẫu đã học (P2)

Giao đề theo tình huống, lưu bản nháp và cho đối chiếu với câu tham khảo sau khi nộp.

**Nghiệm thu** — Người học xem lại câu đầu và bản sửa. Bài mở chưa được nhận xét có trạng thái chờ phản hồi.

**Cần trước** — [OUT-05](#out-05), [GRM-01](#grm-01).

> Ví dụ giải thích cho người Việt với 図書館で勉強します。và 図書館にいます。Mẫu đầu nói nơi diễn ra hành động, mẫu sau nói nơi có mặt.

<a id="p12"></a>

## 12. Bài học và đọc hiểu

Một bài có mục tiêu cụ thể, ví dụ sử dụng, phần tự kiểm tra và đường dẫn để tiếp tục học sau khi đóng trình duyệt.

**Người sử dụng** — Người học.  
**Đường dẫn gợi ý** — `/learn/:id`, `/reader`

<a id="les-01"></a>

### LES-01 · Bài học theo từng bước (P0 / B)

Ghép đoạn Nhật–Việt, từ vựng, mẫu ngữ pháp và hoạt động theo thứ tự. Phân biệt bước bắt buộc với tự chọn.

**Nghiệm thu** — Không hoàn thành bước tự chọn vẫn có thể kết thúc bài. Bước bắt buộc chưa xong có đường dẫn quay lại.

**Cần trước** — [PLN-02](#pln-02).

<a id="les-02"></a>

### LES-02 · Lưu chỗ học dở (P0 / B)

Ghi bước vừa xem, phiên bản bài và vị trí cuối sau mỗi lần chuyển bước. Hiện nút tiếp tục ở danh sách bài.

**Nghiệm thu** — Tải lại tại bước 3 mở đúng bước đó. Nếu bài bị gỡ, chỉ ra bài thay thế hoặc quay về danh sách.

**Cần trước** — [LES-01](#les-01).

<a id="les-03"></a>

### LES-03 · Ẩn và hiện bản dịch (P0 / B)

Hiện tiếng Nhật trước, mở bản dịch từng câu khi cần. Chữ có furigana dùng chú thích phía trên kanji.

**Nghiệm thu** — Mở nghĩa câu 2 không làm lộ câu 3. Tăng cỡ chữ vẫn thấy đủ chú thích và không che dòng trên.

**Cần trước** — [LES-01](#les-01), [ACC-05](#acc-05).

<a id="les-04"></a>

### LES-04 · Kiểm tra cuối bài (P0 / D)

Yêu cầu hoàn tất bước bắt buộc và đạt ít nhất 4/5 câu đúng trong một lượt. Cho làm lại bằng lượt mới.

**Nghiệm thu** — Đạt 3/5 thì được xem lỗi và thử lại. Đạt 4/5 mở trạng thái hoàn tất, kết quả cũ vẫn còn.

**Cần trước** — [LES-02](#les-02), [QUI-03](#qui-03).

<a id="les-05"></a>

### LES-05 · Kho bài đọc phân cấp (P1)

Chọn độ dài, cấp tham khảo, chủ đề và thể loại như thông báo, email hoặc truyện ngắn.

**Nghiệm thu** — Chọn email N4 chỉ hiện bài đúng cả hai tiêu chí. Có thể mở tiếp bài đang đọc từ cùng màn hình.

**Cần trước** — [LES-01](#les-01).

<a id="les-06"></a>

### LES-06 · Đọc và tìm bằng chứng (P1)

Sau khi trả lời câu hỏi, cho xem vùng văn bản làm căn cứ và giải thích vì sao loại phương án nhiễu.

**Nghiệm thu** — Bấm “Xem dẫn chứng” cuộn đến đúng câu theo phiên bản bài dùng khi làm bài.

**Cần trước** — [LES-05](#les-05), [QUI-03](#qui-03).

<a id="les-07"></a>

### LES-07 · Đọc văn bản cá nhân (P1)

Dán đoạn tiếng Nhật được phép sử dụng. Đánh dấu từ đã lưu và đề xuất tra từ mới. Mặc định giữ riêng tư.

**Nghiệm thu** — Đoạn có thẻ HTML được hiển thị như văn bản thuần. Người khác mở đường dẫn riêng không xem được.

**Cần trước** — [VOC-05](#voc-05), [ACC-06](#acc-06).

<a id="les-08"></a>

### LES-08 · Đo tốc độ đọc (P2)

Đếm ký tự tiếng Nhật có nghĩa theo cấu hình, loại chú thích và khoảng trắng. Ghép tốc độ với kết quả hiểu bài.

**Nghiệm thu** — Đọc 300 ký tự trong 120 giây chủ động cho 150 ký tự/phút. Thời gian bằng 0 hiện “Chưa đủ dữ liệu”.

**Cần trước** — [LES-06](#les-06), [OPS-01](#ops-01).

> Bài “Gọi món” dạy cách gọi đồ uống. Người học nghe câu, chạm vào 水 để lưu nghĩa, sau đó chọn từ trong tình huống mới.

<a id="p13"></a>

## 13. Bộ thẻ và ghi chú

Một ghi chú lưu kiến thức gốc. Mỗi hướng hỏi là một thẻ có lịch ôn riêng. Người học có thể đổi bộ mà vẫn giữ lịch sử.

**Người sử dụng** — Người học.  
**Đường dẫn gợi ý** — `/decks`, `/notes/:id`

<a id="dek-01"></a>

### DEK-01 · Tổ chức bộ thẻ (P0 / C)

Tạo bộ mặc định “Từ đã lưu”, thêm bộ riêng, đổi tên và lưu trữ. Cho chuyển thẻ trước khi xóa bộ.

**Nghiệm thu** — Khi lưu trữ một bộ, thẻ trong bộ được ẩn khỏi hàng đợi. Khôi phục bộ giữ nguyên ngày ôn và lịch sử.

**Cần trước** — [ACC-06](#acc-06).

**Bổ sung cây bộ thẻ** — Ôn một bộ gồm cả các bộ con đang hoạt động. Quản lý nội dung từng bộ riêng. Xóa thẻ lần đầu chuyển vào thùng rác, có thể khôi phục từng chiều. Xóa vĩnh viễn một thẻ cần xác nhận. Dọn thùng rác yêu cầu nhập XÓA và kiểm tra số lượng. Trong một bộ chỉ dọn thẻ trực tiếp. Ở thùng rác chung dọn mọi thẻ đã đưa vào thùng rác của tài khoản, kể cả bộ lưu trữ. Xóa luôn lịch sử ôn của thẻ đã chọn và chỉ xóa ghi chú khi không còn chiều nào. Hủy nếu dữ liệu thay đổi trong lúc xác nhận.

<a id="dek-02"></a>

### DEK-02 · Tạo và sửa ghi chú (P0 / C)

Nhập từ, cách đọc, nghĩa Việt và ví dụ tùy chọn. Chọn hướng Nhật → Việt hoặc Việt → Nhật để tạo thẻ.

**Nghiệm thu** — Tạo cả hai hướng sinh hai thẻ dùng chung một ghi chú. Sửa nghĩa cập nhật cả hai, lịch ôn độc lập.

**Cần trước** — [DEK-01](#dek-01).

<a id="dek-03"></a>

### DEK-03 · Phát hiện trùng (P0 / C)

So chủ sở hữu, mã nghĩa và hướng. Với thẻ tự nhập, dùng chữ viết, cách đọc và nghĩa đã chuẩn hóa để cảnh báo.

**Nghiệm thu** — Hai cách đọc khác nhau của 生 không bị gộp. Khi trùng hoàn toàn, cho mở thẻ cũ để thêm ví dụ.

**Cần trước** — [DEK-02](#dek-02).

<a id="dek-04"></a>

### DEK-04 · Tìm và sửa hàng loạt (P1)

Lọc theo nhãn, bộ, trạng thái hoặc ngày đến hạn. Xem trước số thẻ sẽ đổi bộ, thêm nhãn hay tạm ngưng.

**Nghiệm thu** — Chọn 12 thẻ và chuyển bộ chỉ tác động 12 mã đã chọn. Hủy hộp xác nhận không đổi bộ.

**Cần trước** — [DEK-02](#dek-02).

<a id="dek-05"></a>

### DEK-05 · Mẫu thẻ nâng cao (P1)

Tạo thẻ nghe → chữ, điền khuyết hoặc gợi nhớ bằng ảnh. Xem thử hai mặt và kiểm tra trường bắt buộc.

**Nghiệm thu** — Thẻ nghe thiếu âm thanh không được kích hoạt. Mẫu có hai vùng trống có thể tạo hai thẻ con.

**Cần trước** — [DEK-02](#dek-02), [MED-01](#med-01).

<a id="dek-06"></a>

### DEK-06 · Nhập từ tệp văn bản (P1)

Nhận UTF-8 CSV hoặc TSV, ánh xạ cột, xem 10 dòng mẫu và chọn bỏ qua hoặc cập nhật bản trùng.

**Nghiệm thu** — Tệp 20 dòng có 2 lỗi và 3 trùng tách biệt sẽ thêm 15 mục nếu bỏ qua trùng. Xuất được số dòng lỗi.

**Cần trước** — [DEK-03](#dek-03).

<a id="dek-07"></a>

### DEK-07 · Xuất để học nơi khác (P1)

Xuất TSV gồm chữ, cách đọc, nghĩa, ví dụ và nhãn. Hiện hướng dẫn ghép trường khi nhập vào Anki.

**Nghiệm thu** — Mở lại tệp vẫn giữ dấu Việt và chữ Nhật. Nêu rõ bản xuất này chỉ mang nội dung, không có lịch ôn.

**Cần trước** — [DEK-02](#dek-02).

<a id="dek-08"></a>

### DEK-08 · Chia sẻ bản sao bộ thẻ (P2)

Xem trước trường công khai, loại ghi chú riêng và nội dung thiếu quyền. Người nhận sao chép thành bộ độc lập.

**Nghiệm thu** — Người nhận bắt đầu với thẻ mới. Gỡ liên kết chặn bản sao mới, không sửa bản đã sao chép.

**Cần trước** — [DEK-03](#dek-03), [CMS-03](#cms-03).

> Lưu câu 私は水を飲みます。vào ghi chú 水. Nếu người học chỉ quên chiều Việt → Nhật, lịch của chiều Nhật → Việt vẫn giữ nguyên.

Tham khảo [nguồn 1](#ref1).

<a id="p14"></a>

## 14. Ôn tập ngắt quãng

Giúp người học tự nhớ trước khi xem lời giải. Dùng thư viện FSRS có khóa phiên bản để lên lịch cho từng thẻ.

**Người sử dụng** — Người học.  
**Đường dẫn gợi ý** — `/review`, `/review/settings`

<a id="srs-01"></a>

### SRS-01 · Hàng đợi ôn tập (P0 / C)

Ưu tiên thẻ học lại đã đến hạn, thẻ ôn đến hạn rồi thẻ mới. Cùng nhóm xếp theo hạn, sau đó theo mã.

**Nghiệm thu** — Với 2 thẻ đến hạn, 1 thẻ tương lai và 3 thẻ mới, giới hạn mới 1, phiên ban đầu có 3 thẻ.

**Cần trước** — [DEK-02](#dek-02).

<a id="srs-02"></a>

### SRS-02 · Lật và tự đánh giá (P0 / C)

Ẩn mặt sau đến khi bấm “Xem đáp án”. Bốn nút Quên, Khó, Nhớ, Dễ hỗ trợ phím 1–4 sau khi lật.

**Nghiệm thu** — Nhấn 3 trước khi lật không ghi kết quả. Gõ số khi con trỏ đang trong ô nhập không chấm thẻ.

**Cần trước** — [SRS-01](#srs-01).

<a id="srs-03"></a>

### SRS-03 · Ghi lịch mới bằng FSRS (P0 / C)

Máy chủ nhận mức nhớ, thời điểm và phiên bản thẻ, ghi nhật ký và lịch mới trong một giao dịch.

**Nghiệm thu** — Gửi cùng mã thao tác hai lần chỉ có một nhật ký. Lỗi giữa chừng không được đổi hạn ôn.

**Cần trước** — [SRS-02](#srs-02).

<a id="srs-04"></a>

### SRS-04 · Giới hạn thẻ mới (P0 / C)

Mặc định 10 thẻ mới mỗi ngày trên toàn tài khoản, cho đổi từ 0 đến 50. Thẻ đã chấm mới tính vào hạn mức.

**Nghiệm thu** — Đặt mức 0 vẫn ôn được thẻ cũ. Thẻ mới chấm Quên rồi học lại trong ngày chỉ chiếm một suất.

**Cần trước** — [SRS-03](#srs-03).

<a id="srs-05"></a>

### SRS-05 · Hoàn tác lần chấm cuối (P1)

Khôi phục trạng thái trước lần chấm mới nhất trong phiên. Từ chối nếu thẻ đã có lượt chấm sau đó ở máy khác.

**Nghiệm thu** — Hoàn tác một lần khôi phục hạn cũ và số thẻ mới còn lại. Nhật ký gốc được đánh dấu đã hủy.

**Cần trước** — [SRS-03](#srs-03).

<a id="srs-06"></a>

### SRS-06 · Tạm ẩn thẻ liên quan (P1)

Khi vừa học một hướng, hoãn các thẻ cùng ghi chú đến ngày học kế tiếp nếu đã bật tùy chọn này.

**Nghiệm thu** — Chấm thẻ hỏi nghĩa sẽ ẩn thẻ hỏi cách đọc cùng ghi chú. Qua ngày, thẻ đủ điều kiện lại xuất hiện.

**Cần trước** — [SRS-03](#srs-03), [SRS-09](#srs-09).

<a id="srs-07"></a>

### SRS-07 · Xử lý thẻ hay quên (P1)

Sau 4 lần Quên liên tiếp, gợi ý thay ví dụ, tách nghĩa hoặc tạm ngưng. Cho bỏ qua đề nghị.

**Nghiệm thu** — Thẻ tạm ngưng biến mất khỏi hàng đợi. Bật lại giữ lịch sử và xếp theo hạn hiện có.

**Cần trước** — [SRS-03](#srs-03).

<a id="srs-08"></a>

### SRS-08 · Ôn ngoài lịch (P1)

Tạo phiên luyện riêng theo nhãn, lỗi hoặc bộ thẻ. Hiển thị rõ chế độ luyện tự do trước khi bắt đầu.

**Nghiệm thu** — Kết thúc 10 thẻ tự do có thống kê riêng. Hạn FSRS và hạn mức thẻ mới không thay đổi.

**Cần trước** — [SRS-03](#srs-03).

<a id="srs-09"></a>

### SRS-09 · Cấu hình ôn theo bộ thẻ (P1)

Cho tạo, sao chép và gán một cấu hình cho nhiều bộ. Mặc định ghi nhớ 90%, đề xuất cho chỉnh từ 70% đến 97% và bật hoãn thẻ cùng ghi chú. Trước khi lưu, liệt kê các bộ bị ảnh hưởng và cảnh báo mức nhớ cao thường tăng số lượt ôn. Giữ giới hạn thẻ mới toàn tài khoản.

**Nghiệm thu** — Đổi từ 90% lên 92% chỉ tác động lần chấm kế tiếp của các bộ dùng chung. Lịch đã chốt và lịch sử cũ giữ nguyên. Hai thiết bị sửa cùng phiên bản chỉ có một lần lưu thành công.

**Cần trước** — [SRS-03](#srs-03), [DEK-01](#dek-01).

<a id="srs-10"></a>

### SRS-10 · Lịch sử và hoàn tác trên từng thẻ (P1)

Trong thông tin thẻ, hiện từng lần chấm, mức nhớ, hạn trước và sau, phiên bản cấu hình nếu có. Đánh dấu lượt đã hoàn tác và giải thích khi không còn quyền hoàn tác. Hai hướng của cùng ghi chú có lịch riêng.

**Nghiệm thu** — Hoàn tác khôi phục hạn và suất thẻ mới, tăng phiên bản hiện tại, giữ dấu vết lần chấm cũ. Nhật ký của hướng còn lại không thay đổi.

**Cần trước** — [SRS-05](#srs-05).

<a id="srs-11"></a>

### SRS-11 · Dự báo số thẻ đến hạn (P1)

Hiện thẻ quá hạn riêng và số thẻ đang hẹn trong từng ngày của 7 hoặc 30 ngày tới, theo múi giờ tài khoản và bộ đang hoạt động. Giải thích đây là ảnh chụp lịch hiện tại, không dự đoán các lần chấm trong tương lai.

**Nghiệm thu** — Thẻ mới chưa học, thẻ tạm ngưng và bộ lưu trữ không vào dự báo. Tổng khi mở một ngày phải khớp danh sách tại cùng thời điểm.

**Cần trước** — [SRS-01](#srs-01), [SRS-04](#srs-04).

> Nhãn “Khó” dùng khi nhớ đúng nhưng phải suy nghĩ lâu. Nếu không nhớ hoặc trả lời sai, chọn “Quên” để thuật toán nhận tín hiệu phù hợp.

Tham khảo [nguồn 1](#ref1), [nguồn 2](#ref2) và [nguồn 8](#ref8).

<a id="p15"></a>

## 15. Nghe và nhại theo câu

Người mới có thể luyện ngay với âm thanh và lời thoại đã duyệt. Công cụ xử lý tệp cá nhân và nhận dạng tự động được bổ sung sau.

**Người sử dụng** — Người học.  
**Đường dẫn gợi ý** — `/listen/:id`, `/shadow`

<a id="med-01"></a>

### MED-01 · Nghe theo câu có sẵn (P0 / B)

Phát, tạm dừng, phát lại một câu và bật lời Nhật hoặc bản dịch Việt. Lấy âm thanh từ bài đã xuất bản.

**Nghiệm thu** — Nhấn phát lại luôn về đầu câu. Mất tệp thì hiện nút thử lại, lời thoại và báo lỗi nội dung.

**Cần trước** — [LES-01](#les-01).

<a id="med-02"></a>

### MED-02 · Nhập tệp và phụ đề (P1)

Nhận MP3, MP4, WebVTT hoặc SRT của người dùng. Kiểm tra loại, kích thước và thời gian từng câu trước khi lưu.

**Nghiệm thu** — Câu kết thúc trước lúc bắt đầu bị báo đúng số dòng. Cho sửa tệp rồi thử lại, không tạo bản trùng.

**Cần trước** — [ACC-06](#acc-06).

<a id="med-03"></a>

### MED-03 · Dòng phụ đề đồng bộ (P1)

Tô sáng câu đang phát, cuộn theo âm thanh và cho nhảy đến mốc bằng cách chọn một câu. Được chỉnh lệch giờ.

**Nghiệm thu** — Chọn câu bắt đầu ở 12,5 giây đưa trình phát về mốc đó với sai số mục tiêu tối đa 0,25 giây.

**Cần trước** — [MED-01](#med-01).

<a id="med-04"></a>

### MED-04 · Lặp đoạn và đổi tốc độ (P1)

Đặt A–B, chọn 1–10 lần lặp, tốc độ 0,5–1,5× và khoảng nghỉ. Nút dừng hủy cả lịch phát tiếp.

**Nghiệm thu** — Với A = 4, B = 7 và 3 lượt, chỉ phát đoạn 3 giây đó 3 lần. Từ chối B nhỏ hơn hoặc bằng A.

**Cần trước** — [MED-03](#med-03).

<a id="med-05"></a>

### MED-05 · Nhại sau hoặc nói đuổi (P1)

Chế độ nhại sau chèn khoảng trống bằng thời lượng câu vừa nghe. Chế độ nói đuổi phát liên tục kèm chữ.

**Nghiệm thu** — Đổi từ nhại sau sang nói đuổi hủy khoảng nghỉ cũ. Người từ chối mic vẫn dùng được cả hai chế độ.

**Cần trước** — [MED-04](#med-04).

<a id="med-06"></a>

### MED-06 · Ghi âm và đối chiếu (P1)

Xin quyền mic khi bấm ghi. Lưu tạm tại máy, cho nghe luân phiên bản mẫu và giọng mình, ghi lại hoặc bỏ.

**Nghiệm thu** — Từ chối quyền vẫn nghe mẫu được. Bỏ bản thu giải phóng mic và xóa bản tạm, không gửi lên máy chủ.

**Cần trước** — [MED-05](#med-05).

<a id="med-07"></a>

### MED-07 · Nghe chép chính tả (P1)

Ẩn lời, phát câu và nhận văn bản tiếng Nhật. Tô vị trí sai, phân biệt khác chữ viết với sai âm nếu có dữ liệu.

**Nghiệm thu** — きって và きて hiển thị khác biệt ở っ. Lời gốc chỉ mở sau khi nộp hoặc chủ động xin xem.

**Cần trước** — [MED-03](#med-03), [QUI-04](#qui-04).

<a id="med-08"></a>

### MED-08 · Tạo thẻ từ phụ đề (P1)

Chọn từ hoặc cả câu đang phát để lưu văn bản, mã nguồn, thời điểm và liên kết trở lại đoạn nghe.

**Nghiệm thu** — Mở từ thẻ phát đúng đoạn nếu còn quyền. Nếu nguồn bị gỡ, thẻ văn bản cá nhân vẫn dùng được khi được phép.

**Cần trước** — [MED-03](#med-03), [VOC-04](#voc-04), [MED-09](#med-09).

<a id="med-09"></a>

### MED-09 · Tra từ và cấu trúc ngay trong phụ đề (P1)

Chọn cụm bằng chạm hoặc bàn phím để tạm dừng, xem dạng gốc, cách đọc, nghĩa theo câu và mẫu ngữ pháp đã gắn. Cho tìm thủ công nếu thiếu liên kết. Đóng bảng trả tiêu điểm về cụm vừa chọn và giữ vị trí, tốc độ, vòng lặp.

**Nghiệm thu** — Một cụm xuất hiện hai lần mở đúng nghĩa theo vị trí trong câu. Giữ nguyên ngữ liệu gốc. Không cấp dữ liệu tra cứu của câu thi đang bị khóa.

**Cần trước** — [MED-03](#med-03), [VOC-02](#voc-02), [GRM-01](#grm-01).

<a id="med-10"></a>

### MED-10 · Thư viện riêng và chỉnh mốc phụ đề (P1)

Lưu nguồn riêng cùng phiên bản văn bản Nhật, bản dịch, mốc mili giây và vị trí nghe cuối. Cho sửa mốc, xem thử trước khi xác nhận, tìm đoạn theo chữ và tiếp tục trên thiết bị khác. Giữ tệp riêng tư theo mặc định. Đổi phiên bản phải xử lý con trỏ từ thẻ cũ.

**Nghiệm thu** — Chặn khoảng âm, đảo mốc hoặc vượt độ dài. Cảnh báo chồng lấn. Sửa cùng phiên bản trên hai thiết bị báo xung đột và giữ bản chưa gửi. Không tự chuyển thẻ sang đoạn khác.

**Cần trước** — [MED-02](#med-02), [MED-03](#med-03).

**Bổ sung 12.7 và 12.8** — Tạo, đổi tên, di chuyển thư mục lồng nhau và chỉ xóa khi trống. Nhập nhiều nguồn, ghép SRT hoặc VTT với tệp cùng tên, cho thử lại theo kết quả từng nguồn. Chủ sở hữu có thể xác nhận quyền phân phối và tạo liên kết chỉ xem cho một tệp hoặc cả cây thư mục. Người có liên kết xem được khi chủ ngoại tuyến, không cần đăng nhập. Thư mục phản ánh nội dung đủ quyền tại thời điểm mở, gồm cả mục thêm sau. Luôn ẩn nội dung chỉ dùng cá nhân. Không cung cấp quyền ghi, lịch sử học hoặc quyền duyệt kho lưu trữ. Khi hết hạn hay thu hồi, chặn lượt đọc mới qua liên kết đó. Các liên kết khác hoạt động độc lập.

> Trong bài nghe thi thử, tắt lặp, chỉnh tốc độ, phụ đề, tra cứu và thu âm. Chỉ bật các trợ giúp này khi người học chuyển sang chữa bài.

Tham khảo [nguồn 3](#ref3).

<a id="p16"></a>

## 16. Luyện nói và viết

Tạo cơ hội dùng tiếng Nhật trong tình huống đời thường. Bài mở được tự đánh giá hoặc nhận góp ý theo từng tiêu chí.

**Người sử dụng** — Người học, giáo viên.  
**Đường dẫn gợi ý** — `/speak`, `/write`

<a id="out-01"></a>

### OUT-01 · Hội thoại phân vai (P1)

Chọn vai trong kịch bản gọi món, mua vé hay hỏi đường. Lượt của người học dừng lại chờ nói hoặc gõ.

**Nghiệm thu** — Chọn vai khách thì chỉ nghe lời của nhân viên trước lượt trả lời. Có thể mở câu mẫu sau khi thử.

**Cần trước** — [MED-01](#med-01).

<a id="out-02"></a>

### OUT-02 · Luyện phản xạ (P1)

Hiện tranh hoặc yêu cầu bằng tiếng Việt, đếm ngược tùy chọn rồi mở mẫu tiếng Nhật và cách nói khác.

**Nghiệm thu** — Tắt đồng hồ cho phép suy nghĩ không giới hạn. Bỏ qua một câu không được tính là đã nói đúng.

**Cần trước** — [OUT-01](#out-01).

<a id="out-03"></a>

### OUT-03 · Tự đánh giá bài nói (P1)

Chọn mức cho phát âm, độ trôi chảy và hoàn thành ý. Đính kèm ghi chú về điểm muốn luyện lại.

**Nghiệm thu** — Lưu hai lần luyện cùng chủ đề có hai mốc riêng. Các điểm tự chấm có nhãn phân biệt với giáo viên.

**Cần trước** — [OUT-01](#out-01).

<a id="out-04"></a>

### OUT-04 · Bài tập theo ngữ vực (P2)

Đổi câu từ thân mật sang lịch sự hoặc ngược lại, nêu rõ quan hệ giữa người nói và người nghe.

**Nghiệm thu** — Với đề gửi email cho cấp trên, hiển thị tiêu chí xưng hô và mức lịch sự cùng nhiều cách diễn đạt.

**Cần trước** — [GRM-01](#grm-01).

<a id="out-05"></a>

### OUT-05 · Nhật ký bằng tiếng Nhật (P1)

Lưu nháp tự động, gắn chủ đề và đếm ký tự. Mặc định riêng tư, cho sửa, sao chép và xóa.

**Nghiệm thu** — Đóng rồi mở lại phục hồi bản đã lưu. Đăng nhập bằng tài khoản khác không đọc được tiêu đề riêng.

**Cần trước** — [ACC-06](#acc-06).

<a id="out-06"></a>

### OUT-06 · Nhận xét theo đoạn (P2)

Người học chia sẻ đúng một phiên bản cho giáo viên được chọn. Nhận xét bám vào vùng văn bản gốc.

**Nghiệm thu** — Sửa đoạn sau khi gửi không làm nhận xét trỏ sai. Thu hồi chia sẻ chặn lần truy cập tiếp theo.

**Cần trước** — [OUT-05](#out-05), [CLS-01](#cls-01).

<a id="out-07"></a>

### OUT-07 · So sánh hai bản viết (P1)

Giữ bản gốc, lưu bản chỉnh và đánh dấu phần thêm, bớt hoặc thay đổi. Cho ghi lý do sửa.

**Nghiệm thu** — Khôi phục bản đầu tạo phiên bản tiếp theo và vẫn xem lại được những thay đổi đã có.

**Cần trước** — [OUT-05](#out-05).

<a id="out-08"></a>

### OUT-08 · Hồ sơ năng lực cá nhân (P2)

Chọn bài nói hoặc bài viết tiêu biểu, ghi mục tiêu và điều học được. Chỉ chia sẻ từng mục sau khi xác nhận.

**Nghiệm thu** — Một mục chưa được chia sẻ không xuất hiện trong đường dẫn xem. Xóa liên kết chặn lượt mở mới.

**Cần trước** — [OUT-03](#out-03), [OUT-05](#out-05).

> Kịch bản quán ăn có yêu cầu “Xin một cốc nước”. Mẫu 水を一杯ください。là một cách đáp. Bài nói tự do chấp nhận nhiều cách diễn đạt phù hợp.

<a id="p17"></a>

## 17. Quiz và cách chấm

Tạo bài luyện từ nội dung đã duyệt. Lưu đúng thứ tự câu, lựa chọn và phiên bản lời giải để người học có thể xem lại.

**Người sử dụng** — Người học, biên tập.  
**Đường dẫn gợi ý** — `/quiz/new`, `/attempts/:id`

<a id="qui-01"></a>

### QUI-01 · Tạo bài luyện nhanh (P0 / D)

Chọn chủ đề, cấp và 5, 10 hoặc 20 câu. Lấy câu không lặp trong cùng lượt, cho xem số câu thực có.

**Nghiệm thu** — Yêu cầu 10 khi chỉ có 7 thì cho chọn làm 7 hoặc đổi lọc. Không lặp 3 câu để đủ số lượng.

**Cần trước** — [CMS-02](#cms-02).

<a id="qui-02"></a>

### QUI-02 · Câu hỏi một đáp án (P0 / D)

Hỗ trợ đề chữ, ảnh hoặc âm thanh. Xáo trộn lựa chọn bằng mã cố định, lưu lựa chọn mới nhất trước khi nộp.

**Nghiệm thu** — Thay đổi vị trí hiển thị của đáp án đúng không làm đổi kết quả chấm. Chỉ chọn được một phương án.

**Cần trước** — [QUI-01](#qui-01).

<a id="qui-03"></a>

### QUI-03 · Nộp và xem lời giải (P0 / D)

Chấm tại máy chủ. Hiện đúng, sai, bỏ trống, giải thích tiếng Việt và nút làm lại bằng lượt khác.

**Nghiệm thu** — Nộp 2 lần cùng lượt trả cùng kết quả. Với 3 đúng, 1 sai, 1 bỏ trống hiện 3/5 và 60%.

**Cần trước** — [QUI-02](#qui-02).

<a id="qui-04"></a>

### QUI-04 · Nhập đáp án tiếng Nhật (P1)

Cho tác giả chọn so khớp chữ, cách đọc hoặc tập biến thể. Chờ kết thúc chuyển đổi của bộ gõ tiếng Nhật.

**Nghiệm thu** — Nhấn Enter để xác nhận chữ qua IME không nộp bài. Câu hỏi katakana từ chối hiragana nếu yêu cầu đúng hệ chữ.

**Cần trước** — [QUI-03](#qui-03).

<a id="qui-05"></a>

### QUI-05 · Chọn nhiều đáp án (P1)

Chấm khi tập phương án đã chọn khớp chính xác tập đúng. Ghi riêng lựa chọn thiếu và chọn dư trong lời giải.

**Nghiệm thu** — Với khóa A và C, chọn C rồi A vẫn đúng. Chọn thêm B được 0 điểm và hiện lý do sau khi nộp.

**Cần trước** — [QUI-03](#qui-03).

<a id="qui-06"></a>

### QUI-06 · Ghép cặp từ và nghĩa (P1)

Chọn hai ô bằng chạm hoặc bàn phím. Mỗi ô chỉ thuộc một cặp. Cho tháo cặp trước khi xác nhận.

**Nghiệm thu** — Ghép đúng 3/4 cặp hiện chi tiết từng cặp, cả câu tính sai. Không có hai nghĩa giống nhau gây mơ hồ.

**Cần trước** — [QUI-03](#qui-03).

<a id="qui-07"></a>

### QUI-07 · Chế độ luyện có gợi ý (P1)

Cho xem gợi ý từng bước và phản hồi ngay khi đã khóa lựa chọn. Ghi cờ đã dùng gợi ý khi tính tiến bộ.

**Nghiệm thu** — Câu đúng nhờ gợi ý được ghi riêng, không được tính vào chuỗi tự sửa lỗi. Chế độ thi ẩn toàn bộ gợi ý.

**Cần trước** — [QUI-03](#qui-03).

<a id="qui-08"></a>

### QUI-08 · Tạo quiz từ bộ thẻ (P1)

Chọn bộ, hướng kiểm tra và số câu. Chỉ lấy mục có đáp án rõ, tạo phương án nhiễu cùng loại từ.

**Nghiệm thu** — Hai từ đồng nghĩa gây nhiều đáp án đúng bị loại khỏi phương án nhiễu. Quiz không thay đổi lịch FSRS.

**Cần trước** — [DEK-02](#dek-02), [QUI-03](#qui-03).

<a id="qui-09"></a>

### QUI-09 · Thời gian trả lời theo từng câu (P1)

Ghi khoảng xem chủ động từ khi câu hiển thị đến khi rời câu, ẩn trang, nộp hoặc hết hạn. Dùng mốc máy chủ, loại sự kiện trùng và gộp khoảng giao nhau của cùng người trên cùng câu. Tách thời gian tải, mất kết nối và thời gian chờ chủ phòng. Không dùng số đo này để kéo dài giờ thi.

**Nghiệm thu** — Xem 8 giây, ẩn 12 giây rồi xem thêm 5 giây được 13 giây. Dữ liệu thiếu hiển thị chưa đo được. Giờ thi vẫn trôi khi tab ẩn.

**Cần trước** — [QUI-03](#qui-03), [OPS-01](#ops-01).

<a id="qui-10"></a>

### QUI-10 · Phân tích lượt luyện và phương án sai (P1)

Sau khi được phép xem kết quả, hiển thị từng câu, lựa chọn đã lưu, đúng, sai, bỏ trống, thời gian chủ động và liên kết về lời giải. Cho lọc theo kỹ năng hoặc dạng, chuyển sang bài sửa sai. Lượt nộp gốc bất biến.

**Nghiệm thu** — Ba đúng, một sai, một trống cho 60%. Một câu không đo được thời gian không làm giảm thời gian trung bình. Lượt chưa nộp không trả khóa hay lời giải qua API.

**Cần trước** — [QUI-09](#qui-09), [ERR-01](#err-01).

> Tách điểm kiến thức khỏi điểm trò chơi. Người học làm chậm vẫn nhận đủ điểm kiến thức nếu chọn đúng trước hạn.

Tham khảo [nguồn 4](#ref4).

<a id="p18"></a>

## 18. Luyện thi JLPT từ N5 đến N1

Tách bài luyện theo dạng, bài rút gọn và thi thử đủ phần. Chỉ mở cấp có dữ liệu đã kiểm duyệt và công bố rõ phạm vi.

**Người sử dụng** — Người học.  
**Đường dẫn gợi ý** — `/jlpt`, `/exam/:id`

<a id="jlt-01"></a>

### JLT-01 · Bài luyện N5 rút gọn (P0 / D)

Chọn 5 hoặc 10 câu một chủ đề, dùng câu hỏi có nhãn cấp và dạng. Hiện nhãn luyện tập ngay từ lúc chọn bài.

**Nghiệm thu** — Người học mở N5, chọn từ vựng và nhận đúng nhóm. Màn kết quả chỉ ghi số câu đúng và tỷ lệ luyện tập.

**Cần trước** — [QUI-03](#qui-03).

<a id="jlt-02"></a>

### JLT-02 · Luyện theo dạng câu (P1)

Lọc theo cấp, kỹ năng và dạng như đọc kanji, điền từ, sắp xếp câu, đọc thông báo hoặc nghe ý chính.

**Nghiệm thu** — Chọn đọc thông báo N3 giữ cả đoạn văn và các câu liên quan. Đề chưa đủ dữ liệu hiển thị lý do.

**Cần trước** — [JLT-01](#jlt-01), [JLT-09](#jlt-09).

<a id="jlt-03"></a>

### JLT-03 · Thi thử đủ phần (P1)

Chọn đề đã xuất bản có phiên bản cấu trúc, danh sách phần và thời lượng. Kiểm tra loa trước khi bắt đầu.

**Nghiệm thu** — N5 tạo ba phần có giờ riêng. N2 tạo hai phần. Đề thiếu tệp nghe không được khởi động.

**Cần trước** — [JLT-02](#jlt-02), [CMS-05](#cms-05), [JLT-10](#jlt-10).

<a id="jlt-04"></a>

### JLT-04 · Đồng hồ và chuyển phần (P1)

Máy chủ đặt hạn cho từng phần. Cho đánh dấu xem lại, nhảy câu khi phần còn mở và xác nhận trước lúc kết thúc sớm.

**Nghiệm thu** — Tải lại không tăng thời gian. Qua hạn, phần cũ bị khóa. Đổi đồng hồ máy cá nhân không kéo dài bài thi.

**Cần trước** — [JLT-03](#jlt-03).

<a id="jlt-05"></a>

### JLT-05 · Phần nghe trong chế độ thi (P1)

Phát theo thứ tự đã định, khóa tua và phụ đề trong giao diện thi. Ghi mốc đã phát và lỗi kỹ thuật.

**Nghiệm thu** — Lỗi tải kéo dài mở lựa chọn kết thúc do sự cố hoặc làm lại lượt mới. Kết quả sự cố được ghi riêng.

**Cần trước** — [JLT-04](#jlt-04), [MED-03](#med-03).

<a id="jlt-06"></a>

### JLT-06 · Khôi phục lượt thi (P1)

Tự lưu mỗi lựa chọn kèm số thứ tự cập nhật. Hiện lần lưu thành công gần nhất và cảnh báo khi mất mạng.

**Nghiệm thu** — Kết nối lại trước hạn khôi phục câu đã lưu. Sau hạn chỉ dùng bản máy chủ đã nhận đúng lúc.

**Cần trước** — [JLT-04](#jlt-04).

<a id="jlt-07"></a>

### JLT-07 · Báo cáo theo kỹ năng (P1)

Tách từ vựng, ngữ pháp, đọc, nghe và nhóm báo cáo theo cấp. Hiện đúng/tổng, bỏ trống và thời gian.

**Nghiệm thu** — Đúng 8/10 từ vựng và 3/5 đọc cho tổng 11/15 trên hai nhóm. Không hiển thị điểm quy đổi chính thức.

**Cần trước** — [JLT-03](#jlt-03), [QUI-09](#qui-09).

<a id="jlt-08"></a>

### JLT-08 · Chữa đề theo câu (P1)

Sau khi nộp hết bài, mở lời giải, từ mới, bản dịch và đoạn âm thanh có liên quan. Cho thêm vào sổ lỗi.

**Nghiệm thu** — Khi phần nghe chưa kết thúc, không lấy được đáp án phần trước. Chữa đề không làm thay đổi điểm cũ.

**Cần trước** — [JLT-07](#jlt-07), [ERR-01](#err-01).

<a id="jlt-09"></a>

### JLT-09 · Danh mục dạng câu theo cấp và phiên bản (P1)

Tách cấp, phần thi, kỹ năng, dạng bài và kiểu trả lời. Mỗi dạng có mã ổn định, tên Nhật và Việt, tài liệu đối chiếu, năm áp dụng và ràng buộc về đoạn đọc, lượt nghe, thứ tự câu. Không dùng riêng số thứ tự Mondai làm định danh.

**Nghiệm thu** — Cùng số thứ tự ở N5 và N3 có thể trỏ tới hai dạng khác nhau. Câu cũ chưa phân loại vẫn dùng được khi luyện nhanh, không tự đưa vào mẫu đề theo dạng.

**Cần trước** — [JLT-01](#jlt-01), [CMS-02](#cms-02).

<a id="jlt-10"></a>

### JLT-10 · Kiểm tra điều kiện mở đề và thử loa (P1)

Hiện danh mục đề theo cấp và năm, số phần, thời lượng và trạng thái sẵn sàng. Đối chiếu từng định mức với câu đã duyệt, quyền sử dụng, tệp nghe và cấu trúc đoạn văn. Thử loa bằng tệp mẫu độc lập trước lúc tính giờ.

**Nghiệm thu** — Thiếu tệp, trùng câu hoặc khối đọc không đủ câu sẽ chặn bắt đầu và nêu vị trí cho biên tập. Lỗi thử loa không tạo lượt tính điểm. Không đưa âm thanh đề thật ra trước giờ.

**Cần trước** — [CMS-05](#cms-05), [CMS-08](#cms-08), [JLT-02](#jlt-02).

<a id="jlt-11"></a>

### JLT-11 · Từ kết quả thi đến bài luyện cùng dạng (P1)

Từ báo cáo đã mở khóa, chọn dạng cần củng cố để luyện câu khác cùng cấp và dạng. Tránh dùng câu vừa thi, giữ nguyên khối đọc. Nêu rõ số câu thực có và gợi ý xem lại lời giải nếu thiếu.

**Nghiệm thu** — Không đổi điểm, thời hạn hay thứ tự đề gốc. Bài luyện mới có nguồn liên kết đến lượt thi. Tài khoản khác không mở được báo cáo bằng mã lượt.

**Cần trước** — [JLT-08](#jlt-08), [ERR-07](#err-07).

> Đề luyện do nhóm tự biên soạn hoặc có quyền sử dụng. Bài rút gọn không mang nhãn “thi thử đủ phần” dù có đồng hồ đếm ngược.

Tham khảo [nguồn 5](#ref5), [nguồn 6](#ref6), [nguồn 7](#ref7).

<a id="p19"></a>

## 19. Sổ lỗi và tiến bộ

Biến mỗi lần trả lời sai thành một cơ hội luyện tập cụ thể. Phân biệt học thuộc đáp án cũ với biết áp dụng trong câu mới.

**Người sử dụng** — Người học.  
**Đường dẫn gợi ý** — `/mistakes`, `/progress`

<a id="err-01"></a>

### ERR-01 · Ghi lỗi tự động (P0 / D)

Khi chấm, thêm câu sai và bỏ trống vào sổ. Gộp theo người học và phiên bản câu hỏi, giữ số lần sai, lần gần nhất và nguồn.

**Nghiệm thu** — Sai cùng một câu ở hai lượt tạo một dòng có hai lần sai. Gửi lại yêu cầu nộp không tăng số lần.

**Cần trước** — [QUI-03](#qui-03).

<a id="err-02"></a>

### ERR-02 · Mở lại lời giải (P0 / D)

Hiện câu gốc, lựa chọn đã nộp, đáp án và lời giải. Từ lời giải, cho lưu mục từ đã liên kết vào bộ thẻ.

**Nghiệm thu** — Câu bỏ trống có nhãn riêng. Lưu từ đã có sẽ mở thẻ cũ, giữ lịch ôn và nguồn câu hỏi.

**Cần trước** — [ERR-01](#err-01), [VOC-04](#voc-04).

<a id="err-03"></a>

### ERR-03 · Luyện lại câu sai (P0 / D)

Cho chọn từ một lỗi trở lên để tạo lượt mới. Sau hai lượt đúng liên tiếp, khác ngày và không dùng gợi ý, chuyển sang đã khắc phục.

**Nghiệm thu** — Đúng hai lần cùng ngày chỉ ghi một ngày. Sai lại đặt số ngày đúng về 0 và mở lại lỗi.

**Cần trước** — [ERR-01](#err-01).

<a id="err-04"></a>

### ERR-04 · Ghi nguyên nhân sai (P1)

Gắn nhãn quên nghĩa, nhầm âm, đọc thiếu, hết giờ hoặc lý do khác. Cho thêm ghi chú cá nhân.

**Nghiệm thu** — Lọc “nhầm âm” chỉ hiện các lỗi có nhãn đó. Nhãn và ghi chú không xuất hiện trong báo cáo lớp.

**Cần trước** — [ERR-01](#err-01).

<a id="err-05"></a>

### ERR-05 · Thống kê theo kỹ năng (P0 / E)

Thống kê đúng/tổng theo kỹ năng, chủ đề và khoảng ngày. Tách lượt luyện lại, có gợi ý và lượt thi lỗi kỹ thuật.

**Nghiệm thu** — Nhóm có 1/2 và 8/8 hiển thị tổng 9/10. Không có câu hợp lệ hiển thị “Chưa có dữ liệu”.

**Cần trước** — [ERR-01](#err-01).

<a id="err-06"></a>

### ERR-06 · Biểu đồ thời gian học (P1)

Hiện lịch ngày học, phút thực học, số thẻ ôn và số câu hoàn tất. Cho chuyển giữa 7 và 30 ngày.

**Nghiệm thu** — Mở một ngày xem được các phiên tạo ra số liệu. Phiên qua nửa đêm được chia đúng cho hai ngày.

**Cần trước** — [OPS-01](#ops-01).

<a id="err-07"></a>

### ERR-07 · Kiểm tra bằng ngữ cảnh mới (P1)

Lấy một câu khác cùng kỹ năng hoặc mã điểm ngữ pháp. Đánh dấu riêng kết quả vận dụng sau khi làm lại.

**Nghiệm thu** — Nếu kho chỉ có câu cũ thì nêu rõ chưa có câu tương đương. Không tính lần lặp lại là vận dụng thành công.

**Cần trước** — [ERR-03](#err-03), [JLT-02](#jlt-02).

<a id="err-08"></a>

### ERR-08 · Báo cáo tuần cá nhân (P2)

Tóm tắt nội dung đã học, thẻ sắp đến hạn, lỗi tái diễn và ba việc nên làm tiếp. Cho xuất bản riêng tư.

**Nghiệm thu** — Tuần đầu chưa có mốc so sánh thì không hiện mức tăng giảm. Từng việc đề xuất có đường dẫn đến bài.

**Cần trước** — [ERR-05](#err-05), [PLN-07](#pln-07).

> Một câu sai do hết giờ và một câu sai do nhầm nghĩa cần cách ôn khác nhau. Sổ lỗi giữ lý do người học tự chọn để lần sau lọc đúng bài.

<a id="p20"></a>

## 20. Thi đấu và phòng học chung

Giúp nhóm bạn học cùng nhau. Mỗi phòng có người điều phối, điều kiện tham gia và thời điểm kết thúc rõ ràng.

**Người sử dụng** — Người chơi, chủ phòng.  
**Đường dẫn gợi ý** — `/rooms`, `/join/:code`

<a id="liv-01"></a>

### LIV-01 · Tạo phòng bằng mã (P2)

Chủ phòng chọn quiz, tối đa 30 người, thời gian mỗi câu và chế độ cá nhân hoặc đội. Sinh mã tham gia có hạn.

**Nghiệm thu** — Mã hết hạn hoặc phòng đầy hiển thị lý do phù hợp. Mở lại cùng tài khoản không chiếm thêm chỗ.

**Cần trước** — [QUI-03](#qui-03), [ACC-06](#acc-06).

<a id="liv-02"></a>

### LIV-02 · Sảnh chờ và điều phối (P2)

Chủ phòng duyệt tên hiển thị, khóa sảnh, mời ra và bắt đầu. Người vào sau khi khóa chỉ nhận thông báo. Người chơi được đổi linh vật và phụ kiện của mình trước trận, chọn từng món hoặc mặc trọn bộ mà vẫn giữ linh vật. Tài khoản lưu một bộ mặc định để dùng khi tạo phòng, xin vào phòng hoặc tái đấu trên mọi thiết bị. Khách chỉ chọn tạm. Trong sảnh, người chơi có thể mặc bộ đã lưu từ thiết bị khác. Chủ phòng có thể sửa số giây mỗi câu và luật thưởng trong sảnh, che mã mời trên màn hình đang chiếu, tạm dừng, gia hạn và ẩn xếp hạng giữa các câu.

**Nghiệm thu** — Chỉ chủ phòng chuyển được trạng thái. Người bị mời ra không thể gửi đáp án trong phiên đó. Lựa chọn cũ không được ghi đè bộ mới hơn từ thiết bị khác. Đổi trang phục không làm thay đổi trận đã bắt đầu hoặc báo cáo cũ.

**Cần trước** — [LIV-01](#liv-01).

<a id="liv-03"></a>

### LIV-03 · Đồng bộ câu trực tiếp (P2)

Máy chủ phát mã câu và hạn trả lời cho cả phòng. Chốt đáp án hợp lệ đầu tiên của mỗi người theo câu.

**Nghiệm thu** — Gửi trùng không cộng điểm lần hai. Kết nối lại trong hạn thấy đúng câu, thời gian và trạng thái đã gửi.

**Cần trước** — [LIV-02](#liv-02).

<a id="liv-04"></a>

### LIV-04 · Tính điểm trò chơi (P2)

Mỗi câu đúng được 100 điểm. Từ đợt 13.6, phòng mới mặc định bật thưởng tốc độ. Nếu bật thưởng, trong 5 giây đầu kể từ lúc mở câu, người trả lời đúng nhận thêm 20 điểm. Từ giây thứ 5, hiện thanh thưởng và giảm tuyến tính theo thời gian còn lại trên khoảng từ giây thứ 5 tới hạn gốc, làm tròn xuống. Thời gian đếm ngược trước câu và tạm dừng không tính. Khi chủ phòng gia hạn một lần 10 giây, hạn thưởng không đổi. Tách bảng kiến thức khỏi bảng thi đua. Chỉ hiện hiệu ứng đúng, sai hoặc bỏ trống khi phòng công bố đáp án. Kết quả cuối trận phân biệt thắng cá nhân, đồng hạng và kết quả theo đội. Giữ lời nhận xét và điểm khi giảm chuyển động.

**Nghiệm thu** — Tắt thưởng thì hai người đúng bằng nhau đồng hạng. Trả lời sai hoặc sau hạn luôn nhận 0 điểm. Không chúc mừng chiến thắng nếu cả phòng đều 0 điểm.

**Cần trước** — [LIV-03](#liv-03).

<a id="liv-05"></a>

### LIV-05 · Thi theo đội (P2)

Chia đội cân bằng, khóa thành viên khi bắt đầu. Điểm đội là trung bình điểm thành viên theo danh sách đã khóa.

**Nghiệm thu** — Người rời giữa chừng giữ số điểm đã có và vẫn nằm trong mẫu số. Thêm thành viên sau giờ bị từ chối.

**Cần trước** — [LIV-04](#liv-04).

<a id="liv-06"></a>

### LIV-06 · Cùng chữa sau trận (P2)

Chủ phòng xem tỷ lệ chọn từng phương án và mở lại câu khó. Người học xem lỗi của mình sau khi kết thúc.

**Nghiệm thu** — Bảng chung ẩn câu trả lời cá nhân. Chữa lại một câu không đổi bảng điểm đã chốt.

**Cần trước** — [LIV-04](#liv-04), [ERR-01](#err-01).

<a id="liv-07"></a>

### LIV-07 · Phòng cùng tập trung (P2)

Chọn phiên học 25 phút và nghỉ 5 phút hoặc tùy biến. Chỉ chia sẻ tên hiển thị và trạng thái đang học nếu đồng ý.

**Nghiệm thu** — Vào muộn thấy thời gian còn lại theo giờ phòng. Đứng yên trong phòng không tự tăng thời gian thực học.

**Cần trước** — [LIV-01](#liv-01), [OPS-01](#ops-01).

<a id="liv-08"></a>

### LIV-08 · Thử thách với bạn (P2)

Gửi lời mời làm cùng một đề trong thời hạn. Ẩn kết quả đối phương đến khi cả hai nộp hoặc hết giờ.

**Nghiệm thu** — Từ chối lời mời không trừ điểm. Không hiện tên trên bảng công khai khi người học chưa đồng ý.

**Cần trước** — [QUI-03](#qui-03), [ACC-06](#acc-06).

<a id="liv-09"></a>

### LIV-09 · Phòng tự làm hoặc do chủ phòng điều khiển (P2)

Khóa chế độ trước khi bắt đầu. Phòng đồng bộ chờ người điều phối mở câu. Phòng tự làm giữ tiến độ từng thành viên và cùng hạn kết thúc. Cả hai chế độ chốt theo giờ máy chủ, không trả đáp án trong lúc còn người được phép làm.

**Nghiệm thu** — Mất kết nối rồi quay lại không khởi động lại đồng hồ hay mở khóa câu đã chốt. Đổi chế độ khi trận đã bắt đầu bị từ chối.

**Cần trước** — [LIV-03](#liv-03).

<a id="liv-10"></a>

### LIV-10 · Báo cáo phiên trực tiếp theo người và câu (P2)

Chủ phòng xem tiến độ trong trận và báo cáo sau trận theo người, câu, tỷ lệ đúng, tỷ lệ hoàn thành, phân bố lựa chọn và thời gian được đo. Điểm tốc độ hiển thị riêng. Người tham gia chỉ thấy phần cá nhân và dữ liệu tổng hợp cho phép.

**Nghiệm thu** — Xếp hạng theo điểm trò chơi không làm đổi số câu đúng. Người rời trận vẫn thuộc danh sách ban đầu. Chưa đóng trận chỉ trả trạng thái tiến độ được phép.

**Cần trước** — [LIV-04](#liv-04), [LIV-09](#liv-09), [QUI-10](#qui-10).

<a id="liv-11"></a>

### LIV-11 · Nhiệm vụ tuần cùng bạn học (P2)

Hai người cùng đồng ý tham gia một mục tiêu tuần, chốt múi giờ và hạn khi bắt đầu. Chỉ chia sẻ tên hiển thị và mức đóng góp cho mục tiêu chung. Cho từ chối, rời nhóm, ẩn tên và tắt lời mời.

**Nghiệm thu** — Không tự công bố điểm, sổ lỗi, thông tin liên lạc hay lịch học. Sự kiện trùng không tăng tiến độ. Rời nhiệm vụ ngăn truy cập mới và giữ thành tích cá nhân.

**Cần trước** — [LIV-08](#liv-08), [PLN-10](#pln-10).

> Hạn trả lời do máy chủ quyết định. Khi mất kết nối, ưu tiên khôi phục trạng thái đã được xác nhận và hiển thị rõ câu nào đã hết giờ.

Tham khảo [nguồn 4](#ref4), [nguồn 5](#ref5).

<a id="p21"></a>

## 21. Lớp học và giao bài

Giáo viên quản lý lớp, nội dung đã giao và kết quả liên quan. Học viên vẫn giữ độc lập sổ lỗi, bộ thẻ và nhật ký cá nhân.

**Người sử dụng** — Giáo viên, học viên.  
**Đường dẫn gợi ý** — `/classes/:id`, `/assignments`

<a id="cls-01"></a>

### CLS-01 · Tạo lớp và mời học viên (P2)

Giáo viên tạo lớp, phát mã có hạn, duyệt tham gia và đóng nhận thành viên. Người học có thể tự rời.

**Nghiệm thu** — Học viên chờ duyệt chưa thấy bài riêng. Mã bị thu hồi không còn thêm được thành viên.

**Cần trước** — [ACC-06](#acc-06).

<a id="cls-02"></a>

### CLS-02 · Giao bài có thời hạn (P2)

Chọn bài, nhóm nhận, giờ mở, giờ đóng, số lần nộp và chính sách giữ điểm cao nhất hoặc gần nhất.

**Nghiệm thu** — Mở đúng giờ địa phương của học viên. Người ngoài danh sách không tải được bài dù biết đường dẫn.

**Cần trước** — [CLS-01](#cls-01), [QUI-03](#qui-03).

<a id="cls-03"></a>

### CLS-03 · Nộp muộn và gia hạn (P2)

Cho phép từng học viên có hạn riêng, đánh dấu nộp trễ khi chính sách cho phép và lưu người đã thay đổi.

**Nghiệm thu** — Gia hạn cho A không đổi hạn của B. Nộp sau hạn khi cấm nộp muộn nhận thông báo đã đóng.

**Cần trước** — [CLS-02](#cls-02).

<a id="cls-04"></a>

### CLS-04 · Bảng kết quả lớp (P2)

Xem tỷ lệ nộp, điểm kiến thức và thống kê từng câu. Tách chưa làm, đang làm, đã nộp và chờ chấm.

**Nghiệm thu** — Một học viên rời lớp không làm thay đổi sĩ số ghi nhận khi giao bài. Không lộ tiến độ ngoài bài được giao.

**Cần trước** — [CLS-02](#cls-02), [QUI-10](#qui-10).

<a id="cls-05"></a>

### CLS-05 · Chấm bài nói và viết (P2)

Đặt tiêu chí chấm, nhận bài nộp được chia sẻ và gửi nhận xét riêng. Lưu lịch sử lần chấm lại.

**Nghiệm thu** — Học viên chỉ thấy nhận xét của mình sau khi công bố. Gỡ quyền giáo viên chặn truy cập bản nộp.

**Cần trước** — [OUT-06](#out-06), [CLS-02](#cls-02).

<a id="cls-06"></a>

### CLS-06 · Giao bài bổ sung (P2)

Tạo nhóm theo lỗi phổ biến trong bài giao, xem trước người nhận rồi chọn bài củng cố.

**Nghiệm thu** — Hai học viên sai cùng dạng được gợi ý vào nhóm. Danh sách lý do phân nhóm không công khai với lớp.

**Cần trước** — [CLS-04](#cls-04).

<a id="cls-07"></a>

### CLS-07 · Xuất báo cáo lớp (P2)

Chọn lần giao, cột thông tin và tải tệp kết quả. Chỉ người quản lý lớp đang có quyền được xuất.

**Nghiệm thu** — Báo cáo không đưa ghi chú riêng hay email vào mặc định. Số lượt khớp danh sách đã chốt.

**Cần trước** — [CLS-04](#cls-04).

<a id="cls-08"></a>

### CLS-08 · Kho học liệu của giáo viên (P2)

Tạo bộ câu riêng cho lớp, sao chép bản được cấp phép và lưu các phiên bản theo lần giao.

**Nghiệm thu** — Sửa câu hôm nay không đổi câu và điểm của lần giao hôm qua. Kho của lớp khác không xuất hiện.

**Cần trước** — [CLS-01](#cls-01), [CMS-03](#cms-03).

<a id="cls-09"></a>

### CLS-09 · Báo cáo lượt giao và bài bổ sung theo dạng (P2)

Giáo viên lọc theo lần giao, dạng, câu và tình trạng nộp. Hiện số học viên, số lượt hợp lệ, phương án sai phổ biến và thời gian trung bình có mẫu số. Chọn nhóm cần luyện rồi xem trước danh sách nhận bài bổ sung.

**Nghiệm thu** — Lượt làm lại không tăng sĩ số. Mặc định dùng lượt hợp lệ cuối đã nộp của từng người. Chuyển lớp hoặc thu hồi quyền phải kiểm tra lại quyền xem, tải báo cáo và giao thêm bài.

**Cần trước** — [CLS-04](#cls-04), [CLS-06](#cls-06), [QUI-10](#qui-10), [JLT-09](#jlt-09).

> Nếu có 20 học viên khi giao, 16 người đã nộp và 1 người rời sau đó, tỷ lệ của lần giao vẫn là 16/20. Ghi riêng thay đổi thành viên.

Tham khảo [nguồn 4](#ref4).

<a id="p22"></a>

## 22. Biên soạn và kiểm duyệt

Duy trì kho tiếng Nhật có thể truy nguồn. Chỉ nội dung đã xuất bản mới xuất hiện trong bài học hoặc quiz công khai.

**Người sử dụng** — Biên tập, quản trị.  
**Đường dẫn gợi ý** — `/admin/content`, `/admin/reports`

<a id="cms-01"></a>

### CMS-01 · Nhập học liệu có cấu trúc (P0 / A)

Tạo bản nháp từ tệp dữ liệu theo mẫu. Mỗi mục có mã ổn định, cấp tham khảo, nguồn, quyền dùng và người phụ trách.

**Nghiệm thu** — Trùng mã hoặc thiếu trường bắt buộc trả lỗi kèm vị trí. Không nhập dở một gói bị lỗi.

**Cần trước** — [ACC-06](#acc-06).

<a id="cms-02"></a>

### CMS-02 · Kiểm tra và xuất bản (P0 / A)

Kiểm tra liên kết, cách đọc, nghĩa, tệp âm thanh, quyền dùng và lời giải. Quản trị duyệt một phiên bản mới trước khi mở.

**Nghiệm thu** — Câu một đáp án có hai khóa đúng bị chặn. Lượt làm đã bắt đầu tiếp tục dùng phiên bản cũ khi có bản mới.

**Cần trước** — [CMS-01](#cms-01).

<a id="cms-03"></a>

### CMS-03 · Trình soạn trực quan (P1)

Nhập nội dung song ngữ, đánh dấu furigana theo cụm, gán từ và nghe thử. Xem trước như người học trên điện thoại.

**Nghiệm thu** — Bản nháp chỉ hiển thị cho người có quyền. Chuyển sang xem trước không làm mất chỉnh sửa chưa gửi.

**Cần trước** — [CMS-02](#cms-02).

<a id="cms-04"></a>

### CMS-04 · Quy trình phản biện (P1)

Chuyển nháp sang chờ duyệt, yêu cầu sửa, duyệt và xuất bản. Người duyệt khác người viết khi bật kiểm tra chéo.

**Nghiệm thu** — Từ chối bắt buộc có lý do. Người viết xem được phần cần sửa, phiên bản công khai giữ nguyên.

**Cần trước** — [CMS-03](#cms-03).

<a id="cms-05"></a>

### CMS-05 · Lắp ráp đề hoàn chỉnh (P1)

Thiết lập mẫu đề theo cấp, phần, dạng câu, số lượng và thời lượng. Kiểm tra khối đọc và thứ tự tệp nghe.

**Nghiệm thu** — Thiếu một phần, tệp chưa sẵn sàng hoặc câu trùng đều chặn xuất bản. Hiện chính xác vị trí cần sửa.

**Cần trước** — [CMS-03](#cms-03), [JLT-09](#jlt-09), [CMS-09](#cms-09).

<a id="cms-06"></a>

### CMS-06 · Báo lỗi học liệu (P0 / E)

Người học chọn lý do và gửi mã nội dung cùng phiên bản. Quản trị xem, phân loại, đánh dấu đã xử lý và ghi phản hồi.

**Nghiệm thu** — Gửi lỗi sai cách đọc từ một câu lưu đúng phiên bản. Không tự đính kèm bản ghi âm hay ghi chú riêng.

**Cần trước** — [CMS-02](#cms-02).

<a id="cms-07"></a>

### CMS-07 · Đính chính và thu hồi (P0 / E)

Cho ẩn khẩn cấp nội dung sai, tạo bản sửa rồi xuất bản lại. Lưu người thao tác, thời điểm và lý do.

**Nghiệm thu** — Câu bị thu hồi không vào lượt mới. Nếu buộc gỡ hoàn toàn, thay nội dung cũ bằng thông báo và giữ số liệu được phép.

**Cần trước** — [CMS-02](#cms-02).

<a id="cms-08"></a>

### CMS-08 · Theo dõi độ phủ (P1)

Đếm theo cấp, dạng, kỹ năng và trạng thái duyệt. Cảnh báo câu thiếu ví dụ, thiếu âm thanh hoặc đang có lỗi mở.

**Nghiệm thu** — Khi cần 10 câu nghe và chỉ có 7 câu đã duyệt, báo thiếu 3. Bản nháp không tính vào số sẵn sàng.

**Cần trước** — [CMS-02](#cms-02), [JLT-09](#jlt-09).

<a id="cms-09"></a>

### CMS-09 · Quyền sử dụng và nguồn gốc từng tài nguyên (P1)

Gắn phiên bản câu, đoạn đọc, hình và âm thanh với nguồn, người duyệt, bằng chứng quyền sử dụng, phạm vi, hạn và yêu cầu ghi công. Phân biệt tự biên soạn, được cấp phép và nguồn cá nhân. Chặn chia sẻ hoặc gửi AI khi quyền chỉ cho học riêng.

**Nghiệm thu** — Hết quyền giữa hai lượt thì chặn phát mới, ngừng phân phối gói có tệp đó và báo liên kết bị ảnh hưởng. Giữ điểm cũ, xử lý văn bản theo quyền còn lại.

**Cần trước** — [CMS-02](#cms-02), [CMS-07](#cms-07).

> Bản đầu có thể nhập bằng lệnh quản trị thay cho màn hình biên tập. Cùng một bộ kiểm tra áp dụng cho lệnh nhập, biểu mẫu và tác vụ tự động.

<a id="p23"></a>

## 23. Đồng bộ và vận hành

Giữ tiến độ tin cậy khi học trên nhiều thiết bị. Chủ động báo phần chưa lưu, cho khôi phục và kiểm tra được tác vụ lỗi.

**Người sử dụng** — Người học, quản trị.  
**Đường dẫn gợi ý** — `/settings/data`, `/admin/health`

<a id="ops-01"></a>

### OPS-01 · Đo thời gian hoạt động (P0 / B)

Gửi nhịp mỗi 15 giây khi tab hiển thị và có tương tác trong 60 giây gần nhất hoặc đang phát bài nghe. Gộp khoảng giao nhau.

**Nghiệm thu** — Hai thiết bị học trùng hoàn toàn 5 phút chỉ cộng 5 phút. Tab ẩn ngừng gửi nhịp.

**Cần trước** — [ACC-02](#acc-02).

<a id="ops-02"></a>

### OPS-02 · Tiếp tục trên thiết bị khác (P0 / E)

Dữ liệu đã xác nhận lưu theo tài khoản. Cảnh báo bản quá cũ và cho tải lại khi có xung đột tiến độ hoặc lịch thẻ.

**Nghiệm thu** — Chấm cùng một phiên bản thẻ ở hai nơi chỉ ghi một thao tác hợp lệ. Máy chậm phải nhận lịch mới.

**Cần trước** — [SRS-03](#srs-03), [LES-02](#les-02).

<a id="ops-03"></a>

### OPS-03 · Hiển thị trạng thái lưu (P0 / E)

Cạnh thao tác quan trọng hiện đang lưu, đã lưu hoặc thử lại. Giữ bản chưa gửi trong phiên và cảnh báo trước khi đóng.

**Nghiệm thu** — Mất mạng sau khi bấm nộp hiển thị chưa xác nhận. Thử lại với cùng mã thao tác nhận lại kết quả nếu đã lưu.

**Cần trước** — [QUI-03](#qui-03), [SRS-03](#srs-03).

<a id="ops-04"></a>

### OPS-04 · Học ngoại tuyến có giới hạn (P1)

Cho tải bài và bộ thẻ đã chọn. Xếp thao tác vào hàng đợi cục bộ, đồng bộ khi có mạng, cho xóa gói đã tải.

**Nghiệm thu** — Hai lần kết nối lại không nhân đôi lịch sử. Thi thử có giờ và phòng thi đấu chỉ mở khi trực tuyến.

**Cần trước** — [OPS-02](#ops-02), [OPS-03](#ops-03).

<a id="ops-05"></a>

### OPS-05 · Xuất dữ liệu cá nhân (P1)

Tạo gói gồm ghi chú, lịch sử ôn, tiến độ và lượt làm của chủ tài khoản. Thông báo trạng thái và hạn tải.

**Nghiệm thu** — Liên kết hết hạn sau 24 giờ. Người khác mở đường dẫn không tải được. Gói loại trừ học liệu hạn chế sao chép.

**Cần trước** — [ACC-06](#acc-06).

<a id="ops-06"></a>

### OPS-06 · Sao lưu và phục hồi (P0 / E)

Sao lưu hằng ngày, theo dõi lần thành công cuối. Thử phục hồi vào môi trường riêng và đối soát lượt ôn, điểm, yêu cầu xóa.

**Nghiệm thu** — Bản thử khôi phục khớp số lượt đã chốt tại mốc sao lưu. Danh sách xóa được áp dụng trước khi mở truy cập.

**Cần trước** — [ACC-08](#acc-08).

<a id="ops-07"></a>

### OPS-07 · Quản lý tác vụ nền (P1)

Theo dõi nhập tệp, dịch và xuất dữ liệu. Phân biệt chờ, đang xử lý, xong, hủy hoặc lỗi. Cho chạy lại theo mã tác vụ.

**Nghiệm thu** — Thử lại một lần xuất đã xong chỉ trả kết quả còn hiệu lực. Tác vụ lỗi hiển thị lý do có thể xử lý.

**Cần trước** — [ACC-06](#acc-06).

<a id="ops-08"></a>

### OPS-08 · Giám sát lỗi học tập (P0 / E)

Đo tỷ lệ lỗi đăng nhập, phát âm thanh, chấm thẻ và nộp bài. Dùng mã sự cố để tra cứu, loại bỏ nội dung riêng.

**Nghiệm thu** — Mô phỏng lỗi chấm bài tạo cảnh báo có mã truy vết. Bản ghi giám sát không chứa email, câu trả lời hay bản thu.

**Cần trước** — [QUI-03](#qui-03), [SRS-03](#srs-03).

<a id="ops-09"></a>

### OPS-09 · Nhật ký phát hành ngoài phiên ứng dụng (P1)

Mỗi đợt nhập vận hành có mã lô, nguồn thao tác, định danh người hoặc dịch vụ thực thi, tham chiếu phê duyệt, dấu kiểm tra gói, thời điểm, số bản ghi và mã bản sao. Phân biệt phê duyệt với thực thi. Không ghi khóa, phiên hoặc nội dung trả lời vào nhật ký.

**Nghiệm thu** — Thiếu phê duyệt hoặc sai dấu kiểm tra phải dừng toàn lô. Cùng mã và gói trả kết quả cũ. Lịch sử thiếu danh tính được ghi nhận là chưa xác định, không gán cho người dùng khác.

**Cần trước** — [CMS-02](#cms-02), [OPS-06](#ops-06).

> Ở P0, chưa có xác nhận từ máy chủ thì giao diện không được báo đã lưu. Học ngoại tuyến đầy đủ cần xử lý thêm xung đột và dung lượng lưu trên thiết bị.

<a id="p24"></a>

## 24. Trợ giảng AI và tự động hóa

Giảm công sức tra cứu và tạo bản nháp. Người học tự quyết định nội dung nào được gửi tới dịch vụ xử lý. Luôn có đường học thủ công.

**Người sử dụng** — Người học, biên tập.  
**Đường dẫn gợi ý** — `/assistant`, `/media/jobs`

<a id="aid-01"></a>

### AID-01 · Tạo phụ đề tự động (P1)

Sau khi người học đồng ý, gửi tệp được chọn để nhận diện tiếng Nhật. Cho nghe và sửa từng câu có mốc thời gian.

**Nghiệm thu** — Hủy trước khi gửi không tiêu hạn mức. Nếu nhận dạng lỗi, người học vẫn có thể nhập phụ đề thủ công.

**Cần trước** — [MED-02](#med-02), [OPS-07](#ops-07), [AID-08](#aid-08).

<a id="aid-02"></a>

### AID-02 · Dịch phụ đề theo ngữ cảnh (P1)

Dịch câu đã chọn, giữ mốc và tên riêng do người học khóa. Hiện nhãn dịch máy và cho sửa từng câu.

**Nghiệm thu** — Sửa một câu không ghi đè câu khác. Chạy lại không thay bản người học đã sửa nếu chưa xác nhận.

**Cần trước** — [MED-03](#med-03), [AID-08](#aid-08).

<a id="aid-03"></a>

### AID-03 · Giải thích một câu (P1)

Đưa ra cách đọc, từ gốc, cấu trúc, nghĩa tự nhiên và ví dụ gần với cấp đã chọn. Ưu tiên mục đã kiểm duyệt.

**Nghiệm thu** — Câu mơ hồ hiển thị các khả năng và yêu cầu ngữ cảnh. Trích dẫn chỉ trỏ tới mục thực có trong kho.

**Cần trước** — [VOC-02](#voc-02), [GRM-01](#grm-01), [AID-08](#aid-08).

<a id="aid-04"></a>

### AID-04 · Đối thoại theo tình huống (P2)

Chọn vai và cấp độ, giới hạn độ dài lượt. Cho yêu cầu nói chậm hơn, gợi ý hoặc xem nhận xét cuối hội thoại.

**Nghiệm thu** — Thoát giữa chừng dừng gửi yêu cầu. Tắt lưu lịch sử thì nội dung không xuất hiện ở phiên học mới.

**Cần trước** — [OUT-01](#out-01), [AID-08](#aid-08).

<a id="aid-05"></a>

### AID-05 · Gợi ý sửa bài viết (P2)

Hiện câu gốc, đề xuất sửa, lý do tiếng Việt và sắc thái. Người học chấp nhận từng thay đổi hoặc giữ nguyên.

**Nghiệm thu** — Từ chối gợi ý giữ nguyên bản gốc. Chấp nhận một mục chỉ sửa vùng chữ đã chọn và tạo bản mới.

**Cần trước** — [OUT-07](#out-07), [AID-08](#aid-08).

<a id="aid-06"></a>

### AID-06 · Phản hồi bản nói (P2)

Xin phép riêng trước khi gửi bản thu. Hiện bản nhận dạng, cụm có thể nghe sai và đề nghị luyện lại với mẫu.

**Nghiệm thu** — Âm thanh quá nhiễu cho kết quả “Chưa đủ âm thanh rõ”. Không gán điểm phát âm từ độ trùng văn bản.

**Cần trước** — [MED-06](#med-06), [AID-08](#aid-08).

<a id="aid-07"></a>

### AID-07 · Tạo nháp bài tập (P2)

Biên tập viên chọn nguồn hợp lệ, cấp và dạng câu. Lưu đề, đáp án, giải thích cùng nguồn ở trạng thái nháp.

**Nghiệm thu** — Câu chưa được người duyệt chấp thuận không vào kho chung. Khóa chấm mâu thuẫn bị bộ kiểm tra từ chối.

**Cần trước** — [CMS-04](#cms-04), [AID-08](#aid-08).

<a id="aid-08"></a>

### AID-08 · Đồng ý và hạn mức AI (P1)

Nêu dữ liệu gửi đi, bên xử lý, thời gian lưu và chi phí dự kiến. Kiểm tra hạn mức trước tác vụ và ghi mức dùng theo mã.

**Nghiệm thu** — Từ chối, hết hạn mức hoặc nhà cung cấp lỗi đều không chặn học thủ công. Thử lại cùng mã không tính phí hai lần.

**Cần trước** — [ACC-06](#acc-06), [OPS-07](#ops-07).

<a id="aid-09"></a>

### AID-09 · Quản lý phiên bản kết quả AI và xóa dữ liệu (P1)

Ghi rõ đoạn nguồn, ngôn ngữ, phiên bản bản dịch hoặc giải thích và nhãn máy tạo. Cho so sánh với bản tự sửa, khôi phục, báo sai và yêu cầu xóa. Thu hồi đồng ý phải ngăn yêu cầu mới và chặn lưu kết quả đến muộn ngoài phạm vi cho phép.

**Nghiệm thu** — Không tự thay nội dung đã duyệt, đáp án, lịch ôn hay bản dịch cá nhân. Xóa kết quả riêng không ảnh hưởng câu chung. Trạng thái lưu tại nhà cung cấp phải phản ánh đúng cam kết đã công bố.

**Cần trước** — [AID-08](#aid-08), [AID-03](#aid-03).

> Trợ giảng không được sửa đáp án hay lịch FSRS. Nội dung do máy tạo có nhãn riêng, có nút báo sai và không tự động xuất bản.

Tham khảo [nguồn 3](#ref3).

<a id="p25"></a>

## 25. Lịch ôn và ngày học

SRS-01 đến SRS-04 dùng chung một lịch do máy chủ quản lý. Tách dữ liệu gốc của thẻ, trạng thái học của từng người và lịch sử đánh giá.

| Trạng thái | Điều kiện chọn | Tác động khi thao tác |
| --- | --- | --- |
| Mới | Chưa có lần chấm, còn suất học mới và bộ đang hoạt động. | Lần chấm hợp lệ đầu tiên trừ một suất. Chỉ xem trước không trừ. |
| Đang học | Đã bắt đầu, còn trong bước học ngắn và đã tới hạn. | Dùng kết quả bộ lập lịch để tiếp tục học hoặc chuyển sang ôn. |
| Đang ôn | Có lịch ôn dài hơn, hạn không muộn hơn giờ máy chủ. | Nhớ đúng cập nhật lịch. Quên có thể chuyển sang học lại. |
| Học lại | Thẻ đã ôn nhưng vừa quên và đã tới hạn học lại. | Ưu tiên khi đến hạn. Không trừ suất thẻ mới. |
| Tạm dừng | Người học tạm ngưng thẻ hoặc lưu trữ bộ. | Loại khỏi hàng đợi mà vẫn giữ trạng thái trước khi dừng. |

### Cách ghi một lượt ôn

Ánh xạ Quên = 1, Khó = 2, Nhớ = 3, Dễ = 4. Khởi tạo mức ghi nhớ mục tiêu 0,90. Lưu phiên bản thư viện, tham số, trạng thái trước và sau cùng thời điểm đánh giá. Kết quả lịch lấy từ thư viện đã kiểm thử [2]. Không tự gán mỗi nút một số ngày cố định.

### Lịch ôn khi đổi cấu hình

- Khi chưa có cấu hình riêng, dùng mục tiêu 0,90 và tham số hiện hành. Cấu hình theo bộ được lưu theo phiên bản. Trước khi áp dụng cho nhiều bộ phải xem danh sách ảnh hưởng. Chỉ tính lịch trong lần chấm đã xác nhận, không viết lại hàng loạt ngày đến hạn.
- SRS-06 hoãn các thẻ cùng ghi chú đến nửa đêm kế tiếp theo ngày học tại thời điểm chấm. Thẻ đang học trong ngày giữ bước ngắn đã hẹn. Hoàn tác chỉ bỏ lần hoãn do sự kiện đó tạo nếu không có nguyên nhân hoãn khác.
- Thẻ bị tạm ngưng, thẻ hoãn và thẻ trong bộ lưu trữ có lý do riêng. Khi mở lại, kiểm tra toàn bộ lý do trước khi đưa vào hàng đợi. Luyện tự do và quiz từ thẻ không gọi thao tác chấm FSRS.
- Khi chuyển một thẻ giữa hai bộ, giữ lịch đã có. Lần chấm kế tiếp dùng cấu hình đích. Mất mạng sau khi gửi sẽ truy vấn lại cùng mã, không tính lại lịch với tham số mới.

### Tránh chấm trùng

Xác thực quyền → tra mã thao tác → so phiên bản → tính lịch → ghi sự kiện và cập nhật thẻ trong cùng giao dịch. Nếu cùng mã và nội dung, trả kết quả trước. Nếu khác mã nhưng cùng phiên bản đã cũ, trả lỗi xung đột và lịch hiện tại.

> **Ranh giới ngày học**
>
> Lưu thời điểm theo UTC. Dùng múi giờ hồ sơ để xác định ngày từ 00 giờ đến trước 00 giờ hôm sau. Lưu ngày địa phương tại thời điểm chấm. Đổi múi giờ áp dụng cho sự kiện mới, không viết lại lịch sử.

<a id="p26"></a>

## 26. Chấm bài và khắc phục lỗi

Quy tắc áp dụng cho QUI, GRM, KAN, ERR và phần luyện JLPT. Loại câu và biến thể hợp lệ được lưu cùng phiên bản câu hỏi.

| Chế độ | Quy tắc so khớp | Ví dụ kiểm thử |
| --- | --- | --- |
| Đúng hệ chữ | Chuẩn hóa Unicode NFC và bỏ khoảng trắng hai đầu. Giữ kana, chữ nhỏ, dấu kéo dài và trường âm. | Nếu yêu cầu katakana, ミズ đúng, みず sai. |
| Theo cách đọc | Chuẩn hóa độ rộng kana, đổi katakana sang hiragana nếu tác giả cho phép. So với danh sách cách đọc. | ミズ có thể khớp みず. きて vẫn khác きって. |
| Theo nghĩa Việt | Chuẩn hóa hoa thường và khoảng trắng. Chỉ nhận biến thể đã duyệt. Không tự xóa dấu tiếng Việt. | “Nước” khớp “nước”. “nuoc” chỉ đúng nếu được khai báo. |
| Theo mã | Dùng mã lựa chọn, tập mã, cặp mã hay trật tự được duyệt. Đảo vị trí không đổi đáp án. | Câu nhiều đáp án thiếu một mã tính sai cả câu. |
| Tự luận | Ghi nhận nộp, tách tự đánh giá và chờ chấm. Không đưa vào tỷ lệ trắc nghiệm. | Bài viết đang chờ không làm giảm tỷ lệ đúng. |

### Điểm và tỷ lệ đúng

Mỗi câu khách quan hợp lệ có 1 điểm. Tổng câu bằng đúng + sai + bỏ trống. Tỷ lệ đúng = số đúng / tổng câu hợp lệ × 100, làm tròn một chữ số thập phân khi cần. Nếu mẫu số bằng 0, hiển thị “Chưa có dữ liệu”. Không tính trung bình cộng các tỷ lệ của từng nhóm.

### Mẫu số báo cáo

| Chỉ số | Quy tắc của Hanami | Ví dụ |
| --- | --- | --- |
| Hoàn thành lần giao | Số người có ít nhất một bài nộp hợp lệ chia sĩ số lúc giao. Hiện tổng lượt riêng. | 16 người nộp, 3 người nộp lại trong lớp 20 người vẫn là 80%. |
| Chính xác theo câu | Đúng trên số lượt hợp lệ được giao câu đó, gồm bỏ trống. Bỏ câu đã hủy, lượt sự cố và bài chưa nộp. Mỗi người trong lớp dùng một lượt theo CLS-09. | 6 đúng, 2 sai, 2 trống cho 60%. Tỷ lệ không tính người chưa nhận câu. |
| Thời gian trả lời | Trung bình số giây chủ động ở những câu đã trả lời có số đo hợp lệ. Hiện số mẫu bên cạnh. Giữ riêng thời gian xem câu bỏ trống. | Hai câu trả lời mất 5 và 9 giây, một câu không đo được cho trung bình 7 giây trên 2 mẫu. |
| Phân bố phương án | Đếm số người chọn từng mã trên cùng tập lượt. Ghi riêng bỏ trống và trả lời nhiều lựa chọn. | Một người chọn A và C được đếm ở cả hai cột, tổng tỷ lệ có thể vượt 100%. |

**Ba loại điểm.** Kiến thức dùng đúng trên tổng. Thi đua dựa trên quy tắc LIV-04 và thời điểm máy chủ nhận câu trả lời, không lấy thời gian tự báo của trình duyệt. XP phản ánh hoạt động học đã xác nhận. Không dùng thứ hạng hay XP để đánh giá năng lực. Báo cáo lớp và trận công bố sau khi đóng hoặc theo lịch trả bài. Dữ liệu xuất tệp phải kiểm tra quyền lại lúc tải.

### Trạng thái của lỗi

Sai hoặc bỏ trống → cần ôn. Đúng không gợi ý một ngày → đang củng cố. Đúng thêm ở lượt khác ngày → đã khắc phục. Lặp đúng trong cùng ngày hoặc đúng nhờ gợi ý không tăng số ngày. Sai mới mở lại lỗi, đặt chuỗi về 0.

> **Báo cáo đáng tin cậy**
>
> Giữ điểm ban đầu tách khỏi lượt luyện lại. Xếp loại hoạt động ngay khi mở lượt. Loại lượt hỏng do kỹ thuật và câu bị hủy khỏi thống kê so sánh, ghi rõ số mẫu bị loại.

<a id="p27"></a>

## 27. Đồng hồ và kết quả JLPT

Mẫu thời lượng dưới đây dựa trên hướng dẫn JLPT 2026 [6]. Đơn vị là phút. Thứ tự và thời lượng cần gắn phiên bản để cập nhật khi cấu trúc thay đổi.

| Cấp | Phần đầu | Phần tiếp theo | Nghe | Tổng phút |
| --- | --- | --- | --- | --- |
| N5 | Từ vựng 20 | Ngữ pháp và đọc 40 | 30 | 90 |
| N4 | Từ vựng 25 | Ngữ pháp và đọc 55 | 35 | 115 |
| N3 | Từ vựng 30 | Ngữ pháp và đọc 70 | 40 | 140 |
| N2 | Từ vựng, ngữ pháp và đọc 105 | Gộp ở phần đầu | 50 | 155 |
| N1 | Từ vựng, ngữ pháp và đọc 110 | Gộp ở phần đầu | 55 | 165 |

### Danh mục dạng và điều kiện mở

Tài liệu [mục đích từng dạng N5 và N3](#ref15) giúp phân loại học liệu. Bảng dưới là ví dụ cho biên tập viên. Phải rà lại từng cấp và năm trước khi chốt mẫu đề.

| Nhóm | Dạng ví dụ | Dữ liệu bắt buộc khi lắp đề |
| --- | --- | --- |
| Từ vựng | 漢字読み · đọc kanji | Từ đích trong câu, vị trí cần hỏi, phương án cách đọc. Không gửi furigana của từ đích. |
| Ngữ pháp | 文の組み立て · sắp câu | Mảnh câu có mã, vị trí cần trả lời và thứ tự được duyệt. |
| Đọc | 情報検索 · tìm thông tin | Một bản thông báo cùng các câu liên quan, giữ thành một khối khi rút đề. |
| Nghe | 即時応答 · phản hồi nhanh | Đoạn dẫn, âm thanh và quy tắc hiển thị lựa chọn kèm thứ tự phát. Không tiết lộ lời thoại trước khi chữa. |

Thiết lập bộ lọc theo cấp → kỹ năng → dạng bài. Phân biệt cấu trúc câu hỏi với kiểu trả lời. Một bài đọc có thể chứa nhiều câu một đáp án. Một câu nhiều đáp án trong kho luyện không tự trở thành câu thi JLPT.

1. Chọn phiên bản mẫu và khóa nguồn theo quyền sử dụng. Tính phần thiếu sau khi loại trùng, câu đang lỗi, khối không hoàn chỉnh và học liệu bị thu hồi. Không lấy câu khác dạng để bù.
2. Trước khi mở lượt, kiểm tra lại quyền và thử loa. Khi bắt đầu, chụp thứ tự, quy tắc, phiên bản đề và giới hạn phát. Một phiên bản xuất bản sau đó chỉ áp dụng cho lượt mới.
3. Trong phần nghe, xác thực tệp theo lượt và phần đang mở. Ghi nhận lỗi tải riêng với lỗi trả lời. Khi sự cố nghiêm trọng, cho kết thúc với trạng thái sự cố hoặc tạo lượt mới, không nhân đôi điểm hay lỗi học tập.
4. Khi hết tất cả phần mới mở báo cáo. Tách lượt thi, lượt luyện lại và câu cần chữa. Bản quyền hết hạn có thể làm mất liên kết nghe, điểm đã chốt vẫn giữ nguyên.

### Cách mô phỏng giờ thi

Tổng trên không tính giờ nghỉ. Trước mỗi phần, hiển thị hướng dẫn và nút bắt đầu. Khi bắt đầu, máy chủ ghi hạn chót. Khi hết giờ, khóa phần và chuyển sang hướng dẫn tiếp theo. Không cho quay lại phần đã khóa. Quy tắc nghỉ giữa các phần là cấu hình riêng của website.

### Khi trình duyệt bị đóng

Nếu lần truy cập lại đã quá hạn, máy chủ khóa phần đang làm bằng câu trả lời hợp lệ cuối cùng. Phần chưa bắt đầu vẫn chờ xác nhận. Hết 24 giờ kể từ lúc tạo lượt mà chưa hoàn thành thì đánh dấu bỏ dở và loại khỏi báo cáo thi đủ phần.

### Phần thi và nhóm báo cáo [7]

N5–N4 có ba phần làm bài nhưng báo cáo đối chiếu theo hai nhóm gồm kiến thức ngôn ngữ kết hợp đọc và nghe. N3–N1 tách kiến thức ngôn ngữ, đọc và nghe thành ba nhóm. Vẫn lưu kỹ năng chi tiết ở mỗi câu để gợi ý ôn.

> **Giới hạn khi báo điểm [7]**
>
> JLPT dùng điểm chuẩn hóa dựa trên mẫu trả lời. Website chỉ báo số câu đúng trên tổng số và tỷ lệ nội bộ. Ví dụ 36/50 là 72% trên đề luyện. Không nhân 72% với 180 hoặc kết luận đỗ kỳ thi thật.

<a id="p28"></a>

## 28. Học bằng âm thanh và phụ đề

Mục tiêu là nghe, tự nói và quay lại đúng câu cần học. Các ngưỡng sau là cấu hình khởi đầu để kiểm thử chi phí và độ ổn định.

| Bước | Xử lý chính | Khi có lỗi |
| --- | --- | --- |
| Nhập nguồn | Mặc định tệp riêng tối đa 100 MB và 30 phút. Kiểm tra loại thật của tệp. Chỉ dùng nguồn được phép. | Từ chối trước khi chạy AI. Hướng dẫn chọn đoạn ngắn hơn hoặc nhập văn bản. |
| Tách phụ đề | Mỗi câu có mã, mốc đầu và cuối theo mili giây, tiếng Nhật và bản dịch tùy chọn. | Chặn mốc âm, đảo đầu cuối hoặc vượt độ dài. Cảnh báo mốc chồng lấn để sửa. |
| Luyện nghe | Khoảng phát tính từ mốc đầu đến trước mốc cuối. Đổi câu hủy vòng lặp cũ và giữ tùy chọn hiển thị. | Thiếu lời Việt vẫn phát được tiếng Nhật. Tệp không phát được cho báo lỗi. |
| Ghi âm | Nút bấm chủ động mở mic. Khi dừng, giải phóng mic. Bản tạm tồn tại trong phiên hiện tại. | Không có mic cho phép nhại miệng. Cảnh báo trước khi bỏ bản chưa lưu. |
| Tạo thẻ | Lưu câu và con trỏ tới đoạn nguồn nếu được phép. Kiểm tra quyền phát tại lần mở tiếp theo. | Mất quyền thì bỏ liên kết phát và hiển thị trạng thái nguồn không còn khả dụng. |

### Ví dụ lặp một câu

Phụ đề 水をください。từ 12.500 đến 15.500 mili giây dài 3 giây. Ở tốc độ 0,75×, âm thanh kéo dài 4 giây. Nếu chọn nhại sau với khoảng nghỉ bằng thời lượng vừa nghe, dành 4 giây cho người học rồi mới phát câu tiếp theo.

> **Quyền riêng tư và chi phí**
>
> Tách quyền dùng mic khỏi quyền gửi dữ liệu sang dịch vụ AI. Trước lần gửi, hiển thị bên nhận, loại dữ liệu, thời gian lưu và hạn mức. Có nút hủy và phương án nhập phụ đề thủ công. Mọi tác vụ có mã riêng để chống gửi trùng.

<a id="p29"></a>

## 29. Dữ liệu cần lưu

Mô hình quan hệ đề xuất cho nhóm phát triển. [Rà soát database 2.0](./DATABASE_REVIEW_V2.md) nêu rõ tài nguyên hiện có, thứ tự thay đổi và cách kiểm tra phục hồi. Tên thực thể có thể đổi theo công nghệ đã chọn. Mỗi bản ghi quan trọng có mã ổn định và thời điểm tạo.

| Thực thể | Trường cốt lõi | Ràng buộc |
| --- | --- | --- |
| User, Profile, Role | user_id, timezone, target_level, daily_minutes, role, scope_id | Một hồ sơ mỗi người. Vai trò theo phạm vi. |
| Lesson, Revision, Step | lesson_id, revision_id, position, kind, required, published_at | Mỗi bước thuộc một phiên bản. Duy nhất vị trí trong phiên bản. |
| Lexeme, Sense, Token | surface, reading, lemma, sense_id, vi, sentence_id, span | Một từ có nhiều nghĩa. Mỗi cụm trỏ đến nghĩa được chọn. |
| Deck, Note, Card | owner_id, deck_id, note_id, sense_id, template, source_id | Một ghi chú sinh nhiều thẻ. Mỗi hướng có lịch riêng. |
| ReviewState, ReviewLog | card_id, version, due_at, state, rating, event_id, before, after | Một lịch hiện tại mỗi thẻ. Duy nhất mã sự kiện theo người. |
| QuestionRevision, Option | skill, format, prompt, option_id, key, explanation, source | Khóa và giải thích chỉ gửi sau thời điểm cho phép. |
| Attempt, Item, Answer | user_id, mode, revision_id, deadline, sequence, answer, status | Chốt thứ tự khi bắt đầu. Một đáp án hiện tại cho từng mục. |
| Mistake, Progress | user_id, question_revision_id, streak, last_day, step_id | Gộp lỗi theo người và phiên bản. Tách khỏi tiến độ bài. |
| Media, Segment, Job | owner_id, start_ms, end_ms, text_ja, text_vi, consent_id | Mốc đầu nhỏ hơn mốc cuối. Kiểm tra quyền ở từng lần phát. |
| Class, Assignment, Room | teacher_id, members, attempt_id, opens_at, closes_at | Chụp danh sách tại thời điểm giao hoặc bắt đầu trận. |

> **Chỉ mục nên có trước khi tăng dữ liệu**
>
> Ưu tiên tra lịch theo chủ sở hữu và hạn ôn, tìm từ theo chữ và cách đọc, tra lượt làm theo người và giờ nộp. Đặt ràng buộc duy nhất cho mã thao tác và cặp lượt làm – vị trí câu.

<a id="p30"></a>

## 30. Giao diện lập trình cốt lõi

Đề xuất API JSON dưới đường dẫn /api/v1. Máy chủ lấy danh tính từ phiên đăng nhập. Ký hiệu {id} là mã tài nguyên, mọi thao tác riêng đều phải kiểm quyền.

| Phương thức và đường dẫn | Dữ liệu gửi | Kết quả mong đợi |
| --- | --- | --- |
| POST /auth/link | email, redirect nội bộ | 202 kèm thông báo chung. Không báo email có tồn tại. |
| GET /today | Ngày tính theo hồ sơ | 200 gồm số thẻ đến hạn, lỗi cần ôn, bài dở, phút học. |
| GET /lessons/{id} | Phiên bản nếu đang học dở | 200 gồm bước, liên kết từ và ngữ liệu cho phép. |
| GET /words | q, level, cursor | Danh sách nghĩa kèm cách đọc, ví dụ và con trỏ trang sau. |
| POST /notes | deck_id, sense_id, templates, source, request_id | 201 nếu tạo mới, 200 nếu trả thẻ đã có theo quy tắc gộp. |
| GET /reviews/queue | deck_id tùy chọn, limit | Danh sách có thứ tự, mã thẻ và phiên bản trạng thái. |
| POST /reviews | event_id, card_id, version, rating | 200 trả hạn và phiên bản mới. 409 nếu có thay đổi đồng thời. |
| POST /attempts | mode, filters hoặc test_id, request_id | 201 trả mã lượt, thứ tự câu và giờ đóng nếu có. |
| PUT /attempts/{id}/answers | item_id, option_ids hoặc text, sequence | Lưu lựa chọn mới nhất. 409 nếu thứ tự cũ hoặc lượt đã khóa. |
| POST /attempts/{id}/submit | request_id, section_id nếu có | Khóa và chấm một lần. Trả trạng thái hoặc kết quả đã chốt. |
| GET /mistakes | status, skill, cursor | Danh sách lỗi thuộc tài khoản, liên kết tới câu khi được xem. |

### Hợp đồng mở rộng cho P1 và P2

Các đường dẫn dưới đây là đề xuất cho các đợt sau. Khi bắt đầu triển khai, kiểm tra route, Server Action và RPC đang có để dùng chung nghiệp vụ. Mã thao tác thuộc người dùng và loại thao tác. Gửi trùng với dữ liệu giống nhau trả cùng biên nhận. Cùng mã nhưng nội dung khác trả 409.

| Thao tác đề xuất | Dữ liệu chính | Điều kiện và phản hồi |
| --- | --- | --- |
| PATCH /review-presets/{id} | version, retention, bury_siblings | Trả bản mới và danh sách bộ bị ảnh hưởng. Cấm gán bộ của người khác. |
| POST /reviews/{event_id}/undo | request_id, card_version, session_id | Trả hạn, phiên bản mới và số suất còn lại. Từ chối nếu đã chấm tiếp hoặc hết phiên ôn. |
| POST /notes/from-segment | request_id, deck_id, revision_id, segment_id, sense_id tùy chọn | Kiểm tra quyền tại nguồn, lấy chữ và mốc chuẩn từ máy chủ. Trả ghi chú mới hoặc liên kết đã gộp. |
| POST /attempts/{id}/intervals | event_id, item_id, sequence, trạng thái hiển thị | Xác nhận khoảng đo hợp lệ. Không nhận số giây do máy khách tự cộng làm hạn thi. |
| POST /exams/{id}/start-section | request_id, section_id, version | Trả giờ máy chủ, hạn chót và nội dung được phép của đúng phần. Gọi lại không cấp thêm thời gian. |
| GET /practice/next | level, skill tùy chọn | Trả hành động, lý do, số mẫu và lựa chọn thay thế. Đọc gợi ý không cấp XP. |
| POST /assistant/jobs | request_id, consent_id, revision_id, segment_id, mục đích | Kiểm tra quyền, đồng ý và hạn mức. Trả mã tác vụ hoặc lý do từ chối cùng cách tiếp tục học thủ công. |
| POST /rooms/{id}/answers | request_id, round_id, answer, sequence | Xác thực thành viên, vòng và hạn. Trả trạng thái nhận, chưa gửi khóa đúng khi phòng còn mở. |
| GET /assignments/{id}/report | lớp, dạng và lần giao theo quyền | Chỉ giáo viên của đúng phạm vi được xem báo cáo lớp. Người học dùng báo cáo cá nhân của mình. |

### Quy tắc nghiệm thu liên dịch vụ

- **Nhiệm vụ và XP.** Chỉ sự kiện học có biên nhận từ máy chủ mới được xét thưởng. Khi hai tác vụ cùng chốt, mỗi nguồn chỉ tạo một dòng thưởng. Sửa sai nghiệp vụ tạo bút toán bù. Cuối ngày theo múi giờ đã chốt, không lấy ngày do thiết bị gửi. Học tự do vẫn có ích khi ẩn chỉ số trò chơi.
- **AI và quyền riêng tư.** Trước khi bật một nhà cung cấp, công bố loại dữ liệu, hạn lưu tại hai phía, đơn vị tính hạn mức và cách xóa. Chưa có thông tin này thì giữ chức năng gửi ở trạng thái tắt. Khi hủy, phân biệt chưa gửi, đã gửi và phí đã xác nhận. Tránh tự động thử lại nếu chưa biết kết quả thanh toán. Chỉ gửi phần tối thiểu đã chọn.
- **Phiên và quyền xem.** Máy chủ quyết định lúc mở, khóa và công bố. Kết nối lại nhận bản chụp hiện tại cùng số thứ tự gần nhất. Kênh phòng không mang đáp án đúng hoặc dữ liệu sổ lỗi. Mọi đường xuất và tải tệp đều kiểm tra quyền hiện tại.

> **Lỗi nhất quán giữa các màn hình**
>
> 401 yêu cầu đăng nhập. 403 hoặc 404 khi không có quyền. 409 báo xung đột, 422 chỉ rõ trường chưa hợp lệ, 429 nêu thời gian thử lại. Mỗi lỗi có code, message_vi và trace_id để tra sự cố.

<a id="p31"></a>

## 31. Hai giao dịch dễ phát sinh lỗi

Dùng các ví dụ này làm dữ liệu giả cho kiểm thử tích hợp. Thời điểm lịch ôn là kết quả minh họa của bộ lập lịch giả lập.

### Chấm thẻ một lần, kể cả khi phải gửi lại

```http
POST /api/v1/reviews
{"event_id":"ev-491","card_id":"card-21","version":7,"rating":3}

200 OK
{"event_id":"ev-491","card_id":"card-21","version":8,
 "due_at":"2026-12-28T02:00:00Z","state":"review"}
```

### Thử ở hai thiết bị

Điện thoại đã gửi ev-491 nhưng chưa nhận phản hồi. Gửi lại nguyên yêu cầu trả bản kết quả đã lưu. Một yêu cầu khác có mã ev-492 vẫn dùng phiên bản 7 phải nhận 409 và phiên bản 8. Dùng lại mã cũ với nội dung khác cũng trả 409.

### Hoàn tác và phiên bản thẻ ở P1

Giả sử ev-491 là lần chấm mới nhất của phiên hiện tại. Yêu cầu hoàn tác nhắm vào ev-491 và phiên bản 8. Máy chủ khôi phục lịch trước chấm nhưng cấp phiên bản **9**, ghi sự kiện đảo và trả lại suất nếu ev-491 là lần giới thiệu thẻ mới trong ngày. Cùng mã hoàn tác trả lại biên nhận cũ. Nếu thẻ đã được chấm tiếp trên thiết bị khác, từ chối và tải lại lịch. Gửi lại ev-491 không tái áp dụng lần chấm đã hủy.

### Chốt quiz trong bài Gọi món

```http
POST /api/v1/attempts/at-05/submit
{"request_id":"submit-05"}

200 OK
{"attempt_id":"at-05","status":"submitted","correct":4,
 "wrong":1,"blank":0,"total":5,"percent":80,
 "mistake_item_ids":["q-02"],"lesson_completed":true}
```

### Điều kiện trước khi chốt

Đã lưu đủ bước đọc và tra từ. Các đáp án hiện tại là A, B, B, A, B theo thứ tự hiển thị ở bài mẫu. Máy chủ đối chiếu mã phương án cố định. Khóa lượt làm, ghi điểm, cập nhật sổ lỗi và tiến độ trong cùng giao dịch.

> **Khôi phục sau sự cố**
>
> Nếu mất phản hồi sau khi chốt, trả đúng kết quả đã lưu. Nếu chưa ghi xong, hoàn tác toàn bộ rồi cho gửi lại. Khóa nội dung lượt đã nộp ngay cả khi một yêu cầu lưu đáp án cũ tới sau.

<a id="p32"></a>

## 32. Nghiệm thu bản đầu

Chạy trên tài khoản mới và tài khoản đã có lịch sử. Các ca dưới đây kiểm tra sự phối hợp giữa nhiều chức năng, bổ sung cho tiêu chí riêng của từng mã.

| Mã và liên kết | Dữ liệu và thao tác | Kết quả phải quan sát được |
| --- | --- | --- |
| T01   ACC-02 | Dùng một liên kết đăng nhập hai lần rồi đăng xuất. | Chỉ lần đầu tạo phiên. Truy cập sau khi thoát yêu cầu đăng nhập. |
| T02   CMS-02 | Nhập tệp có hai phương án đúng cho câu một lựa chọn. | Chặn xuất bản và chỉ ra mã câu. Kho công khai giữ nguyên. |
| T03   LES-02 | Mở bước 2 trên điện thoại, chuyển sang bước 3 rồi tải lại ở máy tính. | Mở đúng bước cuối đã lưu và đúng phiên bản, không tự đánh dấu xong. |
| T04   VOC-04 | Lưu 水 hai lần từ cùng câu, sau đó tạo chiều hỏi ngược. | Một ghi chú, hai thẻ khác hướng. Không sinh bản sao chiều đầu. |
| T05   SRS-04 | Đặt mức mới bằng 0 khi còn thẻ cũ đến hạn và 3 thẻ mới. | Vẫn thấy thẻ cũ. Không đưa ba thẻ mới vào phiên. |
| T06   SRS-03 | Chấm thẻ, ngắt phản hồi và gửi lại cùng mã sự kiện. | Phiên bản tăng đúng một lần, một nhật ký, một hạn mới. |
| T07   LES-04 | Hoàn tất bước bắt buộc rồi nộp bài mẫu với A, B, B, A, B. | Hiện 4/5, bài hoàn thành. Sổ lỗi chỉ có câu 02. Nộp lại không tăng lỗi. |
| T08   ERR-03 | Sửa đúng cùng lỗi hai lượt trong ngày, đúng lại ngày sau, rồi sai. | Ngày đầu đang củng cố, ngày sau đã khắc phục. Lần sai tiếp theo mở lại. |
| T09   ACC-06 | Đăng nhập B, mở đường dẫn thẻ và lượt học của A. | Ứng dụng từ chối, không có trường riêng tư trong nội dung trả về. |
| T10   OPS-01 | Học ở hai tab cùng lúc 5 phút rồi để tab ẩn 2 phút. | Tổng bằng 5 phút khi có đủ nhịp theo mô phỏng. Phút ẩn không được cộng. |

> **Điều kiện nghiệm thu**
>
> T01–T10 là các ca cần chạy trước mỗi lần phát hành P0. Lưu thông tin bản dựng, thiết bị, dữ liệu đầu vào và kết quả thực tế. Các kết quả trên là kỳ vọng kiểm thử của dự án.

<a id="p33"></a>

## 33. Kiểm thử các phần mở rộng

Ưu tiên ca mất mạng, chấm nhầm ký tự, rò rỉ lời giải, quyền riêng tư và tính nhất quán giữa các thiết bị.

| Mã và liên kết | Dữ liệu và thao tác | Kết quả phải quan sát được |
| --- | --- | --- |
| T11   QUI-04 | Nhập qua bộ gõ Nhật, nhấn Enter khi đang chọn kanji rồi mới xác nhận nộp. | Lần Enter đầu chỉ chốt ký tự. Gửi đúng một lần sau khi hoàn tất nhập. |
| T12   MED-04 | Đặt vòng A–B từ giây 4 đến 7, lặp 3 lần, đổi câu khi đang phát. | Sau khi đổi câu, vòng cũ bị hủy. Không có hai luồng âm thanh cùng phát. |
| T13   MED-06 | Từ chối mic, sau đó bật lại và xóa bản thu vừa ghi. | Vẫn nghe được khi từ chối. Sau xóa, mic tắt và không có bản thu trên máy chủ. |
| T14   JLT-04 | Làm đề N5, tải lại sau 7 phút của phần đầu rồi chỉnh đồng hồ máy. | Còn khoảng 13 phút theo giờ máy chủ, không tự thêm giờ. |
| T15   JLT-06 | Chọn đáp án khi mất mạng và nối lại sau hạn. | Chỉ chấm đáp án máy chủ nhận đúng hạn. Báo rõ lựa chọn chưa được lưu. |
| T16   JLT-08 | Mở báo cáo khi đang ở phần nghe. Kiểm tra cả dữ liệu API. | Chưa có khóa đúng hoặc lời giải. Sau khi nộp hết, báo cáo mới có thể mở. |
| T17   AID-08 | Hết hạn mức ngay trước khi yêu cầu dịch. Thử gửi lại với cùng mã. | Không tạo chi phí trùng. Cho nhập bản dịch thủ công và vẫn nghe được. |
| T18   LIV-03 | Một người chơi gửi hai lần, ngắt mạng rồi vào lại. | Một câu chỉ có một đáp án được chốt, một lần cộng điểm, giờ giữ theo phòng. |
| T19   CLS-04 | Giao cho 20 người, 16 nộp rồi một người rời lớp. | Báo cáo lần giao vẫn là 16/20, không cho đọc sổ lỗi ngoài bài. |
| T20   OUT-06 | Chia sẻ một bản nhật ký để giáo viên nhận xét rồi thu hồi. | Giáo viên không thể đọc ở lần mở tiếp. Các bản khác chưa từng xuất hiện. |

### Ca bổ sung cho phiên bản 2.0

T21–T36 thuộc P1, T37–T40 thuộc P2. Mỗi dòng là kịch bản nghiệm thu cần thực hiện khi xây tính năng. Riêng T24 kiểm tra cả MED-09 và MED-08.

| Mã và liên kết | Dữ liệu và thao tác | Kết quả phải quan sát được |
| --- | --- | --- |
| T21   SRS-09 | Gán bộ A và B dùng chung cấu hình 90%, sao chép cho C. Đổi cấu hình chung thành 92% rồi chấm thẻ ở B và C. | B dùng 92%, C vẫn 90%. Nhật ký ghi phiên bản và tham số thực dùng. Không đổi hạn thẻ chưa chấm. |
| T22   SRS-10 | Chấm một thẻ mới, hoàn tác rồi chấm lại. Dùng thiết bị khác gửi lệnh từ phiên bản cũ. | Thẻ chỉ tiêu một suất mới. Từ chối phiên bản cũ, không xóa lịch sử hay tạo hai lần chấm có hiệu lực. |
| T23   SRS-11 | Ở giờ Việt Nam, tạo thẻ đến hạn lúc 23 giờ 59 và 0 giờ 01, một thẻ quá hạn và một thẻ mới. | Hai thẻ có lịch thuộc hai cột khác nhau. Quá hạn có mục riêng. Xem biểu đồ không đổi lịch. |
| T24   MED-09 | Tra một từ đã chia thể khi đang lặp, lưu vào thẻ rồi mở lại sau đăng nhập. Thu hồi nguồn trước lần mở tiếp. | Khi còn quyền, thẻ phát đúng đoạn. Khi mất quyền, chặn cả yêu cầu phát, giữ phần chữ được phép và báo nguồn không khả dụng. |
| T25   MED-10 | Nhập một tệp có ba đoạn, đánh dấu đoạn hai, sửa thời gian trên hai thiết bị và thử mở từ tài khoản khác. | Chỉ chủ sở hữu đọc được tệp. Mốc hợp lệ lưu một lần, bản cũ không ghi đè bản mới. Khi xóa nguồn, đường phát cũ hết hiệu lực theo chính sách quyền. |
| T26   QUI-09 | Mở cùng câu ở hai tab trong khoảng giây 0–8 và 3–10. Gửi lại sự kiện đóng, rồi ẩn tab. | Ghi nhận 10 giây chủ động, không nhân đôi. Khoảng không có bằng chứng được đánh dấu thiếu. |
| T27   QUI-10 | Nộp 5 câu, lần lượt có 3 câu đúng, 1 sai và 1 trống. Chỉ 4 câu có thời gian hợp lệ, tổng 48 giây. Luyện lại câu sai. | Báo cáo gốc vẫn 3/5 và trung bình 12 giây trên 4 câu đo được. Bài luyện lại có mã riêng. |
| T28   JLT-09 | Gắn một thông báo với hai câu hỏi N3 và một câu N5 chưa phân dạng. Đổi số thứ tự dạng ở mẫu năm sau. | Hai câu N3 giữ chung một thông báo theo đúng thứ tự. Mẫu cũ giữ mã và năm. Câu N5 nằm trong danh sách chờ phân loại. |
| T29   JLT-10 | Đặt định mức 10 câu nghe, cung cấp 7 câu đã duyệt, 2 nháp và một câu bị thu hồi. Thử vào đề bằng URL trực tiếp. | Báo thiếu 3, chặn cả giao diện và máy chủ. Luyện nhanh riêng với 7 câu vẫn được phép. |
| T30   JLT-11 | Sai hai câu đọc thông báo trong một đề. Kho chỉ còn một khối khác có ba câu hợp lệ. Yêu cầu luyện năm câu. | Đề xuất ba câu trong khối mới, không lặp câu cũ để bù số lượng. Kết quả lượt thi vẫn giữ nguyên. |
| T31   PLN-09 | Thiết lập thưởng 10 XP cho lần hoàn thành bài đầu tiên. Gửi hai lần từ hai máy và mở lại kết quả cũ. | Tổng tăng 10 XP, một dòng nguồn. Xem kết quả và làm lại cùng bài đã hoàn thành không cấp lại thưởng lần đầu. |
| T32   PLN-10 | Đặt mục tiêu ôn 5 thẻ khác nhau. Chấm 4 thẻ và gửi lại một lần, sau đó chấm thẻ thứ năm qua nửa đêm. | Ngày cũ dừng ở 4/5. Ngày mới nhận sự kiện mới. Nhiệm vụ tuần cùng kỳ tính đủ 5 thẻ, thưởng một lần. |
| T33   PLN-11 | Đang học dở bài 004 thì người biên tập chuyển vị trí bài trong lộ trình. Có thêm 2 thẻ đến hạn. Đăng nhập trên máy khác. | Ưu tiên ôn 2 thẻ, vẫn mở đúng lượt 004 từ lộ trình. Bài bị ẩn không xuất hiện trong gợi ý mới. |
| T34   CMS-09 | Dùng một tệp trong hai bản đề và một thẻ. Thu hồi quyền phát nhưng vẫn cho phép giữ văn bản. | Cả hai đề đều ngừng cho bắt đầu. Đường phát từ thẻ cũng bị chặn. Chữ được phép và điểm cũ còn nguyên. |
| T35   OPS-09 | Nhập 50 câu, thử gửi lại rồi đổi một lựa chọn trong gói và gửi cùng mã. Đối chiếu nhật ký và bản sao phục hồi. | Đúng 50 câu và 50 liên kết nhật ký về cùng lô. Gói khác bị từ chối, không cấp thêm quyền và không làm đổi lượt cũ. |
| T36   AID-09 | Rút đồng ý khi yêu cầu đang chờ, sau đó dịch vụ trả kết quả hai lần. Thử tra từ thủ công. | Không lưu kết quả vào thư viện, không tính phí hai lần. Hiện trạng thái xử lý và vẫn tra được nghĩa đã duyệt. |
| T37   LIV-09 | Hai người ở câu 2 và câu 5 trong phòng tự làm. Người thứ nhất kết nối lại rồi cố chuyển sang phòng đồng bộ bằng cùng mã lượt. | Khôi phục câu 2 và hạn cũ. Không thay nhịp làm bài của người thứ hai, không mở lời giải sớm. |
| T38   LIV-10 | Ba người cùng nhận một câu. Hai người trả lời đúng trong 5 và 9 giây, người còn lại bỏ trống và rời trận. | Kết quả kiến thức chung 2/3. Trung bình 7 giây trên hai câu trả lời có số đo. Không coi người bỏ trống trả lời trong 0 giây. |
| T39   CLS-09 | Giao cho 20 người, 16 người nộp, 3 người trong số đó nộp lại. Thu hồi vai trò giáo viên khi trang báo cáo đang mở. | Trước thu hồi báo 16/20 và 19 lượt nộp. Sau thu hồi không thể tải tệp, đọc chi tiết hoặc giao bài từ trang đã mở. |
| T40   LIV-11 | Hai người đạt tổng 9/10. Cả hai cùng hoàn thành hoạt động cuối rồi một người rút khỏi nhóm. | Chỉ phát thưởng hoàn thành một lần cho mỗi người đủ điều kiện. Sau khi rút, liên kết cũ không đọc được đóng góp cá nhân. |

> **Cách chạy theo đợt**
>
> P1 chạy T11–T17 và T21–T36 cùng toàn bộ ca P0. P2 chạy bổ sung T18–T20 và T37–T40. Mỗi yêu cầu vẫn phải đạt tiêu chí riêng trong mục tương ứng.

<a id="p34"></a>

## 34. Chất lượng trước khi mở web

Các con số dưới đây là mục tiêu kỹ thuật đề xuất cho bản thử nghiệm. Đo lại theo thiết bị, lưu lượng thực và khả năng vận hành của nhóm.

| Hạng mục | Tiêu chí đề xuất | Cách kiểm tra |
| --- | --- | --- |
| Hiệu năng | 95% yêu cầu mở Hôm nay hoặc tra từ dưới 500 ms ở máy chủ khi 50 người cùng học. | Chạy tải 10 phút với 10.000 mục từ, ghi riêng thời gian tra cứu và tỷ lệ lỗi. |
| Di động | Dùng được ở chiều rộng 360 px, không cuộn ngang nội dung, nút chấm cao tối thiểu 44 px. | Kiểm tra trên Chrome Android, Safari iOS và trình duyệt máy tính. Thử cả bàn phím ảo. |
| Khả năng tiếp cận | Nhãn đọc màn hình, vùng lấy nét rõ, có văn bản thay cho màu đúng sai. Gắn ngôn ngữ ja cho chữ Nhật. | Hoàn tất bài bằng bàn phím. Phóng to 200% vẫn thấy nút nộp, chữ nhỏ và furigana. |
| Dữ liệu riêng | Kiểm tra quyền trên mỗi tài nguyên. Dùng kết nối mã hóa. Không ghi token, email hoặc bản thu vào nhật ký lỗi. | Kiểm tra chéo với hai tài khoản, quyền bị thu hồi và liên kết hết hạn. |
| Xóa dữ liệu | Khóa truy cập ngay khi xác nhận. Đề xuất xóa dữ liệu hoạt động trong 7 ngày, sao lưu hết vòng đời trong 30 ngày. | Thử xóa với dữ liệu mẫu, xác minh mốc xử lý và bảo đảm bản phục hồi tôn trọng yêu cầu xóa. |
| Khả năng phục hồi | Sao lưu mỗi ngày. Mục tiêu mất tối đa 24 giờ dữ liệu khi có sự cố lớn và phục hồi trong 4 giờ. | Diễn tập phục hồi trên bản riêng. Đối chiếu lịch ôn, lượt làm, học liệu và nhật ký yêu cầu xóa. |
| Học liệu | Mọi câu xuất bản có khóa đúng, giải thích Việt, nguồn và quyền sử dụng. Cách đọc phải khớp ngữ cảnh. | Chạy kiểm tra tự động, sau đó người biết tiếng Nhật duyệt toàn bộ bài mẫu trước khi mở. |

> **Số đo sau khi có người học**
>
> Theo dõi tỷ lệ hoàn tất bài đầu trong 24 giờ, số người quay lại ôn thẻ vào ngày thứ 7 và tỷ lệ sửa được lỗi sau 7 ngày. Công bố số người đủ thời gian quan sát cùng mỗi tỷ lệ.

<a id="p35"></a>

## 35. Thứ tự làm bản đầu

Chia 45 yêu cầu P0 thành năm bước có thể trình diễn. Mỗi bước kế thừa dữ liệu của bước trước. Chỉ mở cho người học khi các ca bắt buộc đã đạt.

| Bước | Mã công việc theo thứ tự | Kết quả để trình diễn |
| --- | --- | --- |
| A. Tài khoản và học liệu | ACC-02, ACC-03, ACC-06, CMS-01, CMS-02 | Đăng nhập, chọn mục tiêu, kiểm tra quyền và xuất bản được gói dữ liệu thử. |
| B. Học một bài | ACC-05, PLN-02, VOC-01, GRM-01, OPS-01, KAN-01, VOC-02, LES-01, VOC-03, LES-02, LES-03, MED-01 | Mở bài, nghe câu, tra từ, đổi cỡ chữ và tiếp tục sau khi tải lại. |
| C. Ghi nhớ | DEK-01, DEK-02, DEK-03, SRS-01, VOC-04, SRS-02, SRS-03, SRS-04 | Lưu 水, lật thẻ, chấm và kiểm tra lại hạn ôn trên thiết bị khác. |
| D. Làm bài và sửa sai | QUI-01, QUI-02, KAN-02, GRM-02, QUI-03, LES-04, JLT-01, ERR-01, ERR-02, ERR-03 | Nộp quiz mẫu, xem giải thích, mở lỗi và luyện lại bằng lượt mới. |
| E. Sẵn sàng mở thử | ACC-08, PLN-01, PLN-05, ERR-05, CMS-06, CMS-07, OPS-02, OPS-03, OPS-08, OPS-06 | Kết nối Hôm nay, thống kê, xử lý lỗi mạng, xóa dữ liệu và thử phục hồi. |

### Gói dữ liệu thử nghiệm

Bắt đầu bằng bài N5 ở [mục 06](#p6). Trước khi mời nhóm học thử, đề xuất có 3 bài theo chủ đề, 30 từ, 5 mẫu ngữ pháp, 30 câu quiz có lời giải, hai bảng kana cơ bản và 6 câu thoại có âm thanh. Giữ tối thiểu 10 câu cùng một chủ đề để thử chọn số câu.

### Tiêu chuẩn hoàn thành một mã

Có giao diện và xử lý dữ liệu cần thiết, trạng thái trống hoặc lỗi, kiểm tra quyền và ca tự động cho quy tắc quan trọng. Chạy tiêu chí nghiệm thu với một trường hợp thành công và một trường hợp biên.

> **Áp dụng từ đợt 8**
>
> Dùng bài Gọi món và kết quả 4/5 để kiểm tra hồi quy. Trước khi mở rộng, kiểm tra lại trên tài khoản được đồng ý sử dụng và thiết bị thật. Giữ các ca thất bại, xung đột, thu hồi quyền và khôi phục dữ liệu trong cùng đợt với luồng thành công. Mỗi thay đổi phải có bằng chứng trong [tiến độ](./PROGRESS.md).

<a id="p36"></a>

## 36. Nguồn tham khảo và giới hạn

Đối chiếu nguồn công khai ngày 26/12/2026. Các liên kết dưới đây mô tả cơ chế tham khảo và cấu trúc thi. Những con số về hạn mức sử dụng, số câu luyện, thời gian lưu hay lộ trình P0–P2 là quyết định thiết kế đề xuất.

<a id="ref1"></a>

**[1]** [Anki Manual — Studying](https://docs.ankiweb.net/manual/studying)  
Các nút tự đánh giá, hiển thị đáp án và hàng đợi ôn thẻ.

<a id="ref2"></a>

**[2]** [Anki Manual — Deck Options](https://docs.ankiweb.net/manual/deck-options)  
FSRS, mức ghi nhớ mong muốn và tùy chọn cho thẻ liên quan.

<a id="ref3"></a>

**[3]** [Miraa — AI Bilingual Subtitles & Learning](https://miraa.app/)  
Phụ đề hai ngôn ngữ, nhại theo câu, dịch và giải thích khi học.

<a id="ref4"></a>

**[4]** [Wayground — Reports on Wayground](https://help.wayground.com/support/solutions/articles/158000404058-reports-on-wayground)  
Báo cáo phiên trực tiếp và bài giao, tỷ lệ đúng, tiến độ và thời gian mỗi câu.

<a id="ref5"></a>

**[5]** [Ôn JLPT — Trang học và luyện đề](https://onjlpt.com/)  
Tham khảo luyện nhanh theo cấp, phòng học chung và hoạt động nhóm.

<a id="ref6"></a>

**[6]** [JLPT — Guide 2026, trang 2](https://www.jlpt.jp/reference/pdf/guide_2026.pdf#page=2)  
Thứ tự phần thi và thời lượng từng phần từ N5 đến N1.

<a id="ref7"></a>

**[7]** [JLPT — Scaled scores](https://www.jlpt.jp/e/about/pdf/scaledscore_e.pdf)  
Cơ sở phân biệt điểm chuẩn hóa chính thức với tỷ lệ đúng của đề luyện.

<a id="ref8"></a>

**[8]** [Anki Manual — Card Info, Graphs and Statistics](https://docs.ankiweb.net/manual/stats)
mô tả lịch sử ôn trên một thẻ và biểu đồ số thẻ đến hạn.

<a id="ref9"></a>

**[9]** [Wayground — Live Session Modes](https://help.wayground.com/support/solutions/articles/158000404918-live-session-modes-on-wayground)
phân biệt nhịp do giáo viên điều khiển và nhịp riêng từng người.

<a id="ref10"></a>

**[10]** [Duolingo — How to Use Duolingo for Language Learning](https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo/)
mô tả học theo lộ trình xen kẽ luyện tập.

<a id="ref11"></a>

**[11]** [Duolingo — Practice tab](https://blog.duolingo.com/guide-to-duolingo-practice-hub/)
mô tả cách chọn luyện kỹ năng, từ và lỗi đã gặp.

<a id="ref12"></a>

**[12]** [Duolingo — How the streak builds a habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit/)
giải thích cách dùng chuỗi ngày để duy trì thói quen.

<a id="ref13"></a>

**[13]** [Duolingo — Achievement badges](https://blog.duolingo.com/achievement-badges/)
cho ví dụ về XP, cột mốc và kỷ lục cá nhân.

<a id="ref14"></a>

**[14]** [Duolingo — Friends Quests](https://blog.duolingo.com/friends-quests/)
giới thiệu thử thách chung theo tuần. Hanami đề xuất cả hai chủ động đồng ý tham gia.

<a id="ref15"></a>

**[15]** JLPT — Purposes of test items, [N5](https://jlpt.jp/e/guideline/pdf/n5_e_revised.pdf) và [N3](https://www.jlpt.jp/e/guideline/pdf/n3_e.pdf).
Đối chiếu mục đích từng dạng câu. Các tài liệu này không quyết định số câu hay thời lượng của một đề Hanami. Khi cập nhật mẫu theo năm cần rà soát lại tài liệu hiện hành.

### Giải thích tên nền tảng

“Quizz” được hiểu là quiz tương tác theo hướng Quizizz/Wayground. “Onljipt” được hiểu là Ôn JLPT trên onjlpt.com. Đây là giả định để xác định nhóm chức năng cần tham khảo.

> **Trước khi phát hành**
>
> Kiểm tra lại tài liệu kỳ thi theo năm áp dụng và quyền sử dụng từng nguồn. Cần tự biên soạn hoặc có quyền dùng câu hỏi, bản thu, ảnh và bộ thẻ. Bản đặc tả không kèm kho đề thi, tệp âm thanh hay khóa dịch vụ AI.
