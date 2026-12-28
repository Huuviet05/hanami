# Hanami · Học tiếng Nhật cho người Việt

**[Mở Hanami Beta](https://hanami-nihongo.vercel.app/dang-nhap)** · Chọn **Tiếp tục với Google** hoặc nhập email để nhận liên kết dùng một lần trong 15 phút. Đã có tài khoản thì dùng lại đúng địa chỉ email. Beta dùng dữ liệu thật. Google không dùng hạn mức 5 thư đăng nhập mỗi ngày của Firebase Spark.

Xem [hướng dẫn triển khai](./docs/DEPLOYMENT.md) và [kết quả kiểm thử Beta](./docs/PROGRESS.md#beta-wave-5). Chạy `pnpm beta:check` để kiểm tra trang công khai bằng Chrome mà không gửi thư hoặc tạo tài khoản.

**Hanami** dùng Firebase Authentication cho Google và Email Link, Supabase PostgreSQL cho hồ sơ, quyền và học liệu, Supabase Storage cho bản thu. Bản xem trước Gọi món và luồng ôn thẻ cục bộ tách riêng khỏi tài khoản.

## Học 10 bài N3 đầu tiên

Mở [lộ trình N3](https://hanami-nihongo.vercel.app/lo-trinh/n3) để học theo 5 chủ đề hoặc tiếp tục bài đang học. Chọn [Nghe và nhại](https://hanami-nihongo.vercel.app/luyen-nghe/LES-N3-001) để nghe liền mạch, nhắc lại trong khoảng nghỉ hoặc nói đuổi theo câu Nhật. Bạn có thể lặp một đoạn và tự so giọng mình với mẫu. Bản thu tối đa 30 giây chỉ ở trong trình duyệt.

[Luyện nhanh N3](https://hanami-nihongo.vercel.app/luyen-tap?level=N3) có 100 câu, gồm 50 câu cuối bài và 50 câu bổ sung. Dùng [bộ lọc nghe](https://hanami-nihongo.vercel.app/luyen-tap?level=N3&group=listening) để luyện với 30 đoạn khác nhau.

Bạn cũng có thể chọn **N3** trong [Bài học](https://hanami-nihongo.vercel.app/bai-hoc). Bắt đầu với **Đổi tàu để kịp họp** hoặc chọn một [tình huống trong danh sách](./seed/n3/README.md). Có 60 câu thoại dùng giọng tổng hợp **VOICEVOX Nemo**, 80 mục từ, 20 mẫu ngữ pháp và 50 câu kiểm tra cuối bài, trong đó có 10 câu nghe. Chạy `pnpm content:listen:n3` để mở bản nghe ngoại tuyến `out/nghe-n3.html`. Kiểm tra bộ N3 bằng `pnpm content:review:n3` và diễn tập trên Docker bằng `pnpm content:drill:n3`.

## Nghe thử 10 bài N5

Chạy `pnpm content:listen` rồi mở `out/nghe-n5.html`. Trang nghe ngoại tuyến có đủ 52 câu giọng tổng hợp **VOICEVOX Nemo**. Dùng `pnpm content:validate:all` để kiểm tra tệp nguồn, `pnpm content:review` để đối chiếu phiếu duyệt và `pnpm content:drill` để thử nhập và phục hồi cách ly. Đã xuất bản 10 bài N5 cùng 52 WAV trong kho riêng trên Supabase. Sau khi đăng nhập, chọn [Bài học](https://hanami-nihongo.vercel.app/bai-hoc) để học và lưu tiến độ. Xem [nguồn giọng và điều khoản](./seed/media/README.md) cùng [trạng thái duyệt](./docs/CONTENT_STATUS.md).

## Chạy Hanami

Dùng Node.js 24 và pnpm 12.30.1 từ thư mục gốc. Máy phát triển hiện tại đã có `.env.local`. Xem [thiết lập P0/A](./docs/ACCOUNT_SETUP.md) để cấu hình máy khác. Khi thiếu cấu hình, có thể xem trước mà không đăng nhập.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Mở [Đăng nhập](http://localhost:3000/dang-nhap) bằng trình duyệt sẽ dùng để mở thư. Sau khi chọn mục tiêu, [Hôm nay](http://localhost:3000) chỉ hiển thị bài đã duyệt. [Kho học liệu](http://localhost:3000/quan-tri/hoc-lieu) dành cho biên tập viên và quản trị viên. Đã cấp quyền cho một quản trị viên. Tài khoản mới mặc định là người học.

Khi cho phép xem trước, khách có thể dùng [Gọi món](http://localhost:3000/bai-hoc/goi-mon) và [Ôn thẻ](http://localhost:3000/on-the). Tiến độ mẫu nằm ở trình duyệt. Xem [kiến trúc](./docs/ARCHITECTURE.md), [giao diện](./docs/DESIGN_SYSTEM.md) và [tiến độ, kiểm thử](./docs/PROGRESS.md).

## Học từ vựng không cần đăng nhập

Mở [Từ vựng Nhật – Việt](http://localhost:3000/bo-tu-vung) và chọn cấp trong **Mục lục**. Với N3, mở Unit rồi chọn bài nhỏ hoặc phần tổng hợp. Tìm theo từ tiếng Nhật, cách đọc, nghĩa Việt không dấu hoặc số thứ tự như `#221`.

Chọn **Học bằng thẻ** để ôn thẻ đến hạn trước khi học từ mới. Nhấn phím cách để xem nghĩa rồi dùng 1–4 để chọn Quên, Khó, Nhớ hoặc Dễ. Có thể hoàn tác lần chấm cuối. **Luyện tự do** cho phép dùng mũi tên trái và phải để chuyển từ và giữ nguyên lịch ôn.

Khách lưu lịch ôn và vị trí học trên trình duyệt. Khi đăng nhập trên trình duyệt đã học, Hanami tự đồng bộ tiến độ từ vựng vào tài khoản. Thẻ còn thiếu được thêm với ngày hẹn ôn gốc. Thẻ đã có trong tài khoản giữ nguyên lịch cũ. Bản khách vẫn còn trên máy.

Khi có xác nhận đồng bộ, mở **Học tiếp** trên thiết bị khác bằng cùng tài khoản. Nếu mất mạng trong lúc chuyển tiến độ khách, Hanami tự thử lại khi có kết nối. Trên máy dùng chung, nên dùng hồ sơ trình duyệt khác nhau vì tiến độ khách mới sẽ được chuyển cho tài khoản đăng nhập tiếp theo.

Xem [cấu trúc dữ liệu và cách kiểm tra bản phát hành](./docs/WORD_SETS_IMPORT.md).

## Học bằng tài khoản

Mở [Bài học](http://localhost:3000/bai-hoc), [Tra từ](http://localhost:3000/tra-tu), [Ngữ pháp](http://localhost:3000/ngu-phap) hoặc [Bảng chữ](http://localhost:3000/bang-chu) sau khi đăng nhập và chọn mục tiêu. Có thể luyện kana ngay khi kho bài còn trống. Từ điển, ví dụ và bài nghe lấy từ bản đã xuất bản. Nút **Chữ Nhật** điều chỉnh furigana, rōmaji và kích thước chữ theo tài khoản. Giao diện áp dụng hệ thống màu/chuyển động Hanami (Sakura Progress theo tiến độ ngày thật, thẻ ôn 3D lật/vuốt chỉ lật không tự chấm, CompletionSeal khi đạt bài và hỗ trợ giảm chuyển động) — xem [DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md).

Khi học, dùng **Đã đọc** cho từng lời thoại và mở từ được gạch chân. Chuyển bước trực tiếp không đánh dấu hoàn thành. Chờ chỉ báo **Đã lưu** trước khi đổi thiết bị, sau đó chọn **Học tiếp**. Xem [quy trình duyệt và cấu trúc dữ liệu](./docs/ACCOUNT_SETUP.md).

### Bộ thẻ và lịch ôn

Sau khi đăng nhập, mở [Bộ thẻ](http://localhost:3000/bo-the) để tạo thẻ thủ công, kể cả khi kho bài học còn trống. Với bài đã duyệt, chọn **Lưu từ** trong hội thoại, phần từ vựng hoặc từ điển. Hai chiều Nhật → Việt và Việt → Nhật dùng chung nội dung và có hạn ôn riêng.

Vào [Ôn thẻ](http://localhost:3000/on-the), chọn **Xem đáp án**, rồi chấm bằng nút hoặc phím 1–4. Mặc định mỗi ngày có 10 thẻ mới. Chỉnh trong **Bộ thẻ → Nhịp học mỗi ngày**. Đặt 0 để tiếp tục ôn thẻ cũ. Khi mất phản hồi, chọn **Gửi lại** để kiểm tra đúng lượt vừa chấm.

### Luyện tập, ngân hàng JLPT và Sổ lỗi

Sau khi đăng nhập, mở [Luyện tập](http://localhost:3000/luyen-tap) để tạo bài luyện nhanh (5/10/20 câu, không lặp), [Bài tập trợ từ](http://localhost:3000/luyen-tap/tro-tu) để luyện điền trợ từ theo ngữ cảnh, hoặc [Tra cứu JLPT](http://localhost:3000/jlpt) để chọn kỳ, xem tuyển tập chính thức và dùng phiếu trả lời với tài liệu riêng. [Bài luyện Hanami](http://localhost:3000/jlpt?view=practice) có 1–20 câu theo cấp độ, kỹ năng, dạng và chủ đề. Các bài này không phải đề từng thi. Xem [danh mục và độ phủ](./docs/JLPT_BANK.md). Trong [Bảng chữ](http://localhost:3000/bang-chu?tab=luyen), chọn tab **Luyện nhận mặt chữ** để luyện Hiragana/Katakana theo hàng ngay cả khi kho bài còn trống.

Các câu sai hoặc bỏ trống khi nộp bài tự động vào [Sổ lỗi](http://localhost:3000/so-loi). Người học có thể mở lại lời giải, lưu từ liên kết vào bộ thẻ (giữ nguyên lịch FSRS nếu trùng) và chọn câu để luyện lại theo lộ trình `Cần ôn → Đang củng cố → Đã khắc phục` qua 2 ngày khác nhau không dùng gợi ý.

### Thống kê, báo lỗi, cài đặt và vận hành (P0/E · 45/45 P0)

Trang [Hôm nay](http://localhost:3000/) lấy toàn bộ dữ liệu thật từ Supabase và tự động đề xuất việc tiếp theo (thẻ đến hạn → lỗi cần ôn → bài học dở → bài học mới → thẻ mới → luyện chữ), hiển thị số phút thực tế kể cả khi vượt mục tiêu ngày. Trang [Thống kê](http://localhost:3000/thong-ke) tính tỷ lệ đúng có trọng số và tách riêng lượt luyện lại, câu có gợi ý, lỗi kỹ thuật và câu đã hủy. Người học có thể gửi báo lỗi học liệu ngay trong bài, quản lý mục tiêu/xóa tài khoản an toàn tại [Cài đặt](http://localhost:3000/cai-dat). Biên tập viên và quản trị viên quản lý báo lỗi tại `/quan-tri/bao-loi`, đính chính/thu hồi phiên bản và tải âm thanh/hình minh họa tại `/quan-tri/hoc-lieu`, và theo dõi sức khỏe hệ thống kèm cảnh báo sao lưu tại `/quan-tri/he-thong`. Đã chạy `OPS-06` trên máy Windows và phục hồi bản thật trong Docker. Dùng `pnpm backup:status` trên máy chạy lịch để đối soát. Xem [P0_AUDIT.md](./docs/P0_AUDIT.md), [DEPLOYMENT.md](./docs/DEPLOYMENT.md), [BACKUP_RESTORE.md](./docs/BACKUP_RESTORE.md), [MONITORING.md](./docs/MONITORING.md) và [RELEASE_CHECKLIST.md](./docs/RELEASE_CHECKLIST.md).

Lệnh kiểm tra mới: `pnpm backup:preflight -- --mode=drill`, `pnpm backup:retention -- --days=30` (dry-run mặc định, bảo vệ cặp phục hồi đầy đủ), `pnpm content:validate`, `pnpm content:report`, `pnpm content:validate:all`, `pnpm content:report:all` và `pnpm release:check`. Xem thêm [CONTENT_STATUS.md](./docs/CONTENT_STATUS.md) (10 bài N5 và 10 bài N3 đã xuất bản) và [BETA_READINESS.md](./docs/BETA_READINESS.md).

### Kho học liệu và nhập hàng loạt (Đợt 1)

Biên tập viên và quản trị viên quản lý tập trung **Từ vựng, Kanji, Ngữ pháp, Câu hỏi và Hội thoại** độc lập với bài học tại `/quan-tri/hoc-lieu/thu-vien`, nhập hàng loạt bằng `.xlsx`/`.csv`/`.tsv`/`.json` qua trình hướng dẫn 5 bước tại `/quan-tri/hoc-lieu/nhap` (tải 6 bộ tệp mẫu, tự ánh xạ cột VI/EN/JA, sửa nhanh lỗi inline, không tự gộp từ đồng âm/đồng hình, ép `draft` + `pending_editor_review`), xem lịch sử/hoàn tác an toàn (chỉ `admin`) tại `/quan-tri/hoc-lieu/lich-su-nhap`, tải media hàng loạt khớp theo mã tại `/quan-tri/hoc-lieu/tai-nguyen`, và chèn trực tiếp học liệu vào trình biên tập bài học qua **Chọn từ Kho học liệu**. Xem [hướng dẫn vận hành](./docs/CONTENT_IMPORT_GUIDE.md) và [mô hình dữ liệu & benchmark](./docs/CONTENT_DATA_MODEL.md).

## Bắt đầu

1. Đọc [bài Gọi món](./docs/Dac-ta-web-hoc-tieng-Nhat.md#p6) rồi mở [bước A trong danh sách công việc](./BACKLOG.md).
2. Giải nén toàn bộ trước khi dùng. Mở đúng thư mục đã giải nén có cả `AGENTS.md` và `.agents` trong Codex. Nếu đã có mã nguồn khác, xem hướng dẫn ghép bên dưới.
3. Nếu đã cài Node.js hỗ trợ mô-đun ES, chạy lệnh dưới đây từ thư mục chứa `check.mjs`. Không cần cài thêm thư viện.

```sh
node check.mjs
```

Kết quả mong đợi gồm 164 yêu cầu, 40 ca nghiệm thu được liên kết và ca mẫu T07 đạt 4/5, sai q-02. Lệnh đối chiếu mã, hành vi, phụ thuộc, tiêu chí và kịch bản giữa Markdown và JSON, đồng thời kiểm tra cách chấm minh họa. Các kịch bản nghiệm thu cần được thực hiện riêng.

## Dùng tệp nào

| Tệp | Công dụng |
| --- | --- |
| [Đặc tả](./docs/Dac-ta-web-hoc-tieng-Nhat.md) | Tra hành vi và nghiệm thu của phiên bản 2.0 theo mã. |
| [Rà soát database](./docs/DATABASE_REVIEW_V2.md) | Hiện trạng, thiết kế đích và trình tự migration an toàn. |
| [BACKLOG.md](./BACKLOG.md) | Đánh dấu từng đầu việc từ A–E của P0 đến các nhóm P1 và P2. |
| [requirements.json](./docs/requirements.json) | Danh sách theo thứ tự triển khai, có trường depends_on và acceptance. |
| [LES-N5-001.json](./seed/LES-N5-001.json) | Hai lượt thoại có WAV, năm mục từ, một mẫu ngữ pháp và năm câu hỏi có lời giải. |
| [acceptance.json](./tests/acceptance.json) | Bốn mươi kịch bản nghiệm thu, mỗi ca gắn với một mã yêu cầu chính. |
| [T07.json](./tests/T07.json) | Dữ liệu đầu vào và kết quả dự kiến để viết kiểm thử tích hợp. |

## Đưa vào ứng dụng

JSON nguồn dùng để nhập bản nháp. Trên Supabase, bản 1 của cả 10 bài đã xuất bản. Chỉ nạp tệp có đáp án ở phía máy chủ hoặc trong kiểm thử. API lấy câu hỏi trước khi nộp cần bỏ các trường `correct_option_id` và `explanation_vi`. Mã lựa chọn trong bài này cố định theo từng câu, kể cả khi giao diện thay thứ tự. Chuẩn bị âm thanh, kiểm tra tiếng Nhật và phê duyệt nguồn trước khi xuất bản.

## Flashcard đợt 9

Mở **Bộ thẻ → Cấu hình FSRS** để đặt mức ghi nhớ 70–97%, sao chép hoặc áp dụng cho nhiều bộ. Mặc định 90%. Hạn đã hẹn chỉ thay đổi khi chấm. Trong **Ôn thẻ**, dùng **Hoàn tác lần chấm** để khôi phục lịch. Trong **Bộ thẻ**, mở **Lịch sử** theo từng chiều, **Lịch sắp tới** hoặc **Luyện tự do**.

Xem [tiến độ đợt 9](./docs/PROGRESS.md#wave-9), [quy trình sao lưu](./docs/BACKUP_RESTORE.md) và [kế hoạch các đợt tiếp theo](./BACKLOG.md#waves-v2).

## Khi cập nhật

Dùng đặc tả làm căn cứ nghiệp vụ. Khi sửa một quy tắc, sửa mục tương ứng trong requirements.json, checklist và ca kiểm thử có liên quan, sau đó chạy lại lệnh kiểm tra.

## Dùng skill trong Codex

Mở thư mục gốc của dự án và gõ `$` trong một cuộc trò chuyện Codex mới. Có thể dùng thử yêu cầu sau.

> $frontend-design $ui-ux-pro-max $animate Thiết kế màn hình Hôm nay và bảng tra từ của bài Gọi món. Dùng chữ Nhật làm điểm nhấn, cho phép nghe từng câu và lưu từ vào thẻ. Thêm hiệu ứng nhẹ khi mở bảng nghĩa, hỗ trợ bàn phím và giảm chuyển động.

Với hiệu ứng tương tác dùng Motion for React, có thể thử yêu cầu sau.

> $motion-react Cho phép vuốt thẻ từ vựng để lật. Giữ nút lật và phím tắt, cố định vị trí các nút tự chấm và bỏ hiệu ứng xoay khi người học chọn giảm chuyển động.

Xem [hướng dẫn giao diện của dự án](./AGENTS.md) để chọn skill phù hợp. Hai skill chọn thư viện và rà soát chuyển động được đặt ở chế độ gọi trực tiếp. Thử `$review-animations` khi đã có mã giao diện.

### Nếu đang có thư mục code khác

Chép thư mục `.agents/skills/` vào `.agents/skills/` tại gốc dự án. Nếu đã có skill trùng tên, đối chiếu trước khi thay thế. Ghép phần hướng dẫn UI trong `AGENTS.md` vào tệp cùng tên hiện có và chỉnh đường dẫn tài liệu nếu cần. Mở thư mục gốc đó trong Codex.

Các skill dạng hướng dẫn dùng được ngay. Công cụ tìm kiếm đi kèm UI/UX Pro Max dùng Python 3 và thư viện chuẩn. Trên Windows có thể thử từ thư mục gốc bằng PowerShell.

```powershell
py -3 .agents/skills/ui-ux-pro-max/scripts/search.py "IME composition" --domain ux -n 1
```

Nếu máy dùng lệnh `python` thay cho `py`, thay `py -3` bằng `python`. Lệnh chạy cục bộ, không cần khóa API.

### Nguồn và phiên bản

| Skill | Nguồn |
| --- | --- |
| `frontend-design` | [Anthropic](https://github.com/anthropics/skills/tree/719bc4d770751e89b8937629f83a2f87bcdef070/skills/frontend-design) |
| `ui-ux-pro-max` | [Next Level Builder](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/5d580c32798bb449a667760551e4aeec8c257093/.claude/skills/ui-ux-pro-max) |
| `animate`, `choreograph`, `pick-ui-library`, `review-animations` | [Emil Kowalski](https://github.com/emilkowalski/skills/tree/82d613b20ae1ef6e8c1951232d8f8edabf784f95/skills) |
| `motion-react` | [Motion AI Kit](https://github.com/motiondivision/ai-kit/tree/293de53a125d2f1626a5a315fe33d99b0b5349a6/skills/animate) |

[Danh sách nguồn chi tiết](./docs/skill-sources.json) ghi phiên bản từng skill. Mỗi thư mục có thông tin giấy phép và nhãn hiển thị cho Codex. Hai tùy chọn chỉ gọi thủ công được chuyển sang cấu hình Codex. Bộ tra cứu giữ dữ liệu và chương trình cần chạy, bỏ bộ kiểm thử nội bộ của nhà phát triển.

Dự án đổi tên skill `animate` của Motion thành `motion-react` để dùng cùng `animate` của Emil Kowalski. Bản này dùng tài liệu trực tiếp và thư viện `motion` có sẵn để tạo đường cong đàn hồi cho CSS, không cần máy chủ MCP.

## Quản lý và ôn bộ thẻ đợt 10

- Ở [Bộ thẻ](https://hanami-nihongo.vercel.app/bo-the), chọn bộ rồi **Nhập tệp** CSV hoặc TSV UTF-8. Ghép ba cột bắt buộc Chữ, Cách đọc, Nghĩa. Xem trước 10 dòng, tải danh sách lỗi và chọn bỏ qua hoặc gộp ví dụ, nhãn khi trùng. Mỗi tệp tối đa 1 MB và 1.000 dòng. Chia nhỏ nếu dữ liệu sau xử lý vượt 850.000 byte.
- Tìm theo nội dung, nhãn, trạng thái hoặc hạn. Chọn ghi chú để sửa cả nhóm thẻ con. **Mẫu nâng cao** tạo thẻ nghe, ảnh hoặc điền khuyết. **Xuất TSV** áp dụng cho phần đã chọn hoặc kết quả đang lọc. Trong Anki chọn tab, tắt HTML, ghép cột 1–5 với nội dung, cột 6 với Tags. Bản TSV không mang tệp đính kèm, mẫu, lịch ôn hay lịch sử.
- Ôn riêng một bộ hoặc vào [Ôn thẻ](https://hanami-nihongo.vercel.app/on-the) để ôn chung. Lật thẻ để xem bốn khoảng hẹn do FSRS tính. Khi chọn Quên với hẹn 1 phút, hãy giữ trang mở. Thẻ sẽ trở lại khi đủ 60 giây. Nếu bạn đang trả lời thẻ khác, hãy hoàn tất thẻ đó trước. **Luyện tự do** không ghi lịch.

Xem [kết quả kiểm thử và sao lưu đợt 10](./docs/PROGRESS.md#wave-10).

## Nghe chép chính tả và lưu câu N3

Trong [lộ trình N3](https://hanami-nihongo.vercel.app/lo-trinh/n3), chọn **Chép chính tả** để nghe mà chưa thấy lời. Viết câu bằng tiếng Nhật, dùng nút **Kiểm tra** hoặc Ctrl + Enter. Enter khi chuyển đổi kanji không nộp câu. Mỗi câu cho biết cần đúng chữ, có thể dùng kana hay được phép dùng biến thể. Kết quả lần đầu chỉ được tính trong phiên.

Trong **Nghe và nhại**, chọn cụm gạch chân hoặc **Tra từ và lưu câu**. Khi đóng bảng, nhấn **Tiếp tục** để giữ tốc độ và đoạn lặp. Chọn bộ, lưu từ hoặc cả câu. Trong **Bộ thẻ**, phát đúng câu đã lưu hoặc chọn **Về câu thoại** để mở lại đoạn đó. Nếu phiên bản hoặc quyền phát thay đổi, liên kết sẽ ngừng phát.

Xem [tiến độ và kiểm thử đợt 11](./docs/PROGRESS.md#wave-11).

## Cây bộ thẻ và thùng rác

- Tại [Ôn thẻ](https://hanami-nihongo.vercel.app/on-the), mở mũi tên để xem bộ con, chọn tên để ôn cả nhánh hoặc dùng menu ba chấm để quản lý. Giáo trình N5–N1 dùng lịch học từ vựng riêng. Tạo bộ, nhập CSV/TSV và xuất TSV áp dụng cho thẻ cá nhân.
- **Xóa thẻ này** đưa một chiều vào thùng rác. Chọn **Khôi phục** để lấy lại lịch cũ hoặc **Xóa vĩnh viễn** để bỏ thẻ và lịch sử ôn của chiều đó. Ghi chú bị xóa khi không còn chiều nào.
- **Xóa tất cả** trong thùng rác của bộ chỉ dọn thẻ đã bỏ trực tiếp trong bộ đó. [Thùng rác chung](https://hanami-nihongo.vercel.app/bo-the?action=trash) áp dụng cho mọi bộ của tài khoản, kể cả bộ lưu trữ. Kiểm tra số lượng, phạm vi và nhập **XÓA** để xác nhận dọn. Không thể hoàn tác sau khi xóa vĩnh viễn.

## Thư viện cá nhân

### Tạo thư mục, nhập nhiều tệp và gửi liên kết chỉ xem

1. Vào [Thư viện cá nhân](https://hanami-nihongo.vercel.app/thu-vien), chọn **Tạo thư mục** rồi mở thư mục đó. Dùng menu **Quản lý** cạnh tên để đổi tên hoặc di chuyển. Chỉ xóa được thư mục trống.
2. Chọn **Tải nhiều tệp** hoặc kéo thả vào trang. Đặt cùng tên cho các cặp như `Bài 01.mp3` và `Bài 01.srt`. Phụ đề đứng riêng cũng nhập được. Giữ trang mở đến khi có kết quả từng nguồn. Mục trùng vẫn ở vị trí cũ. Giới hạn tài khoản là 100 nguồn và tổng 200 MB.
3. Mặc định tệp chỉ để học cá nhân. Với tệp đã có, mở **Quản lý → Quyền phân phối**. Chỉ xác nhận nếu bạn có quyền chia sẻ cả tệp lẫn phụ đề. Nếu được cấp phép phân phối, điền căn cứ cấp phép. Khi đang ở trong thư mục đã chia sẻ, tệp đủ quyền sẽ hiện với người nhận ngay.
4. Chọn **Chia sẻ thư mục** hoặc biểu tượng chia sẻ cạnh một tệp. Kiểm tra nội dung, chọn thời hạn, xác nhận rồi **Tạo liên kết → Sao chép liên kết**. Gửi nguyên đường dẫn gồm cả phần sau dấu `#`. Người nhận không cần tài khoản và có thể mở bất cứ lúc nào trong thời hạn, kể cả khi bạn đã đăng xuất.
5. **Đã chia sẻ** liệt kê các liên kết trực tiếp. Mở bảng chia sẻ của mục tương ứng để **Thu hồi liên kết**. Nếu muốn ẩn hẳn một tệp khỏi cả thư mục đã chia sẻ, đặt lại quyền **Chỉ học cá nhân**.

Người có liên kết thư mục thấy tên các thư mục con và tất cả nguồn đủ quyền, kể cả nguồn mới thêm. Liên kết riêng của tệp hoạt động độc lập. Người nhận có thể chuyển tiếp đường dẫn. Thu hồi chặn lượt đọc mới, không xóa được bản đã lưu trên thiết bị của người khác.

### Tự tạo lời Nhật, dịch Việt và furigana

1. Vào **Thư viện cá nhân → Thêm học liệu → Tệp trên máy**. Chọn MP3 hoặc MP4, giữ **Tự tạo lời Nhật và dịch Việt**, xác nhận quyền rồi bấm **Tạo phụ đề và nhập**. WAV, M4A và MOV được chuyển sang MP3 tại máy nếu trình duyệt giải mã được. Với MOV, chỉ lưu âm thanh.
2. Giữ tab mở trong lúc tải mô hình và xử lý. Lần đầu có thể cần hơn 310 MB gồm mô hình, bộ chạy và từ điển. Máy tính dùng Chrome được khuyến nghị. Nhận diện và dịch cục bộ không cần khóa. Tệp được lưu riêng trong Supabase như khi nhập thủ công.
3. Trên nguồn cũ còn trống, chọn **Tạo phụ đề tự động**. Nếu đã có câu tiếng Nhật, chọn **Dịch câu còn thiếu**. Kiểm tra câu và mốc trước khi lưu. Bật **Furigana** để đọc chữ nhỏ trên kanji. Tắt **Dịch Việt** để luyện nghe.
4. Với video YouTube, chọn **YouTube**, dán liên kết rồi nhấn **Đồng ý và tạo phụ đề**. Dành cho người đủ 18 tuổi có quyền xử lý video công khai cho phép nhúng, tối đa 30 phút. Máy chủ kiểm tra video, tạo lời Nhật và dịch Việt qua Google. Trình duyệt thêm furigana. Không cần khóa cá nhân. Khi nguồn không được hỗ trợ hoặc hết lượt miễn phí, chọn **Dán bản chép lời có sẵn** để nhập lời kèm mốc và dịch tại máy.

5. Với video YouTube dài hơn 5 phút, giữ nguyên cửa sổ nhập. Hanami xử lý lần lượt từng phần và dùng nhiều lượt miễn phí. Khi bị ngắt sau một phần đã xong, chọn **Tiếp tục phần đang dở** trong vòng 15 phút. Nếu đóng hoặc tải lại trang, bạn cần tạo lại. Hanami chỉ thêm bài vào thư viện khi đã ghép đủ các phần.

Nhãn **Ước tính** chỉ những câu Hanami đã chia lại mốc. Các mốc còn lại do máy nhận diện cũng có thể lệch. Khi bạn bấm liên tiếp nhiều câu, Hanami ưu tiên câu chọn sau cùng. Nếu YouTube tải chậm, bạn có thể chọn **Mở trên YouTube** ở mốc đang chọn. Khi cần, Hanami thử kết nối lại một lần. Nếu trình duyệt chặn tự phát, nhấn nút phát trong video. Nếu vẫn lỗi, chọn **Tải lại trình phát**. Mở video trên trang YouTube không đồng bộ tiến độ ngược về Hanami.

Máy có thể nhận sai giọng nói, cách đọc tên riêng, nghĩa câu và thời điểm chuyển câu. Chọn **Chỉnh phụ đề** để sửa. Xem [giới hạn đã kiểm tra](./docs/PROGRESS.md#wave-12-3) và [cấu hình máy chủ](./docs/ARCHITECTURE.md#phụ-đề-youtube--122).

### Nhập thủ công

Sau khi đăng nhập, vào **Công cụ → [Thư viện cá nhân](https://hanami-nihongo.vercel.app/thu-vien) → Thêm học liệu**. Chọn tệp bạn có quyền dùng, ghi nguồn và xác nhận học riêng. Bạn có thể nhập MP3 hoặc MP4 kèm phụ đề, nhập phụ đề độc lập hoặc thêm lời sau.

- Giới hạn mỗi tệp nghe hoặc xem là 100 MB và 30 phút. Phụ đề SRT, WebVTT dùng UTF-8, tối đa 1 MB và 1.200 câu. Đặt lời Nhật trước, bản dịch Việt ở dòng tiếp theo.
- Giữ trang mở trong lúc tải. Nếu bị ngắt, chọn **Thử lại** và dùng đúng tệp gốc. Nhập lại cùng tệp sẽ mở nguồn đã có. Chọn **Chỉnh phụ đề** để thay lời, căn mốc và nghe thử.
- Chọn một câu để tua, lặp, đánh dấu hoặc lưu câu song ngữ vào bộ thẻ mặc định. Có thể xuất lại SRT hoặc WebVTT. Khi thay lời hoặc xóa nguồn, thẻ cũ vẫn giữ lịch ôn và liên kết nghe cũ ngừng hoạt động.

Xem [kiểm thử, sao lưu và giới hạn đợt 12](./docs/PROGRESS.md#wave-12).
