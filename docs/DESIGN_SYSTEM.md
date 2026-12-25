# Hanami

## Tài khoản và kho học liệu

Màn hình đăng nhập đặt quán ăn của mèo tam thể cạnh biểu mẫu. Trên điện thoại, tranh thu thành dải ngang. Tài khoản dùng cùng hoa anh đào, màu mực, màu nhấn và hai bộ chữ của màn hình học. Trang mục tiêu có một nhóm chọn cấp độ bằng bàn phím, vùng chạm cao 48 px và đường viền khi nhận tiêu điểm.

Hồ sơ thật đặt mục tiêu cạnh tranh Phú Sĩ. Khi kho trống, báo rõ cấp độ đang chờ bài. Không tạo chuỗi ngày hay số phút học giả. Kho học liệu tách nhập JSON và tải bản thu, trình bày các phiên bản theo hàng. Điều kiện chưa đạt và lỗi nhập có mô tả bằng chữ. Nút duyệt chỉ hiện với quản trị viên khi bản nháp qua kiểm tra.

## Học từng bước

Thanh điều hướng tài khoản có năm điểm đến. Dưới 720 px, biểu tượng nằm trên nhãn tiếng Việt. Bốn bước học có số, tên và nhãn Bắt buộc hoặc Tự chọn. Đường gạch chân cùng thuộc tính aria-current chỉ bước đang xem. Chỉ báo đám mây đi kèm chữ để phân biệt trạng thái đang lưu, đã lưu và lỗi.

Mỗi lần đọc tập trung vào một câu. Chữ Nhật dùng ba cỡ 1,22, 1,55 và 1,9 rem, có thêm khoảng cách cho ruby. Phần kana ở cuối từ chia được đặt ngoài phần kanji có chú thích. Từ có thể tra mang gạch chấm. Đóng bảng nghĩa đưa tiêu điểm về đúng từ. Bảng chữ có ô đang chọn, phần nghe và ví dụ. Trên máy tính, phần giải thích nằm cạnh bảng. Trên màn hình hẹp, phần này nằm trên bảng và có giới hạn chiều cao.

Nội dung câu chuyển nhẹ trong 180 ms khi cho phép chuyển động. Khi bật giảm chuyển động, câu và trạng thái chọn hiển thị ngay. Không hiển thị furigana trong quiz.

## Ghi nhớ

Màn ôn dùng một mặt giấy giữa trang. Nhãn bộ và trạng thái nằm trên cùng, từ cần nhớ chiếm vị trí chính. Khi mở đáp án, nội dung hiện trong vùng có chiều cao cố định. Có thể cuộn vùng này bằng bàn phím khi có nhiều ví dụ. Bốn nút chấm cao tối thiểu 54 px giữ nguyên vị trí khi lật, đi kèm tên và số phím tắt.

Hiệu ứng hiện đáp án kéo dài 160 ms và dịch tối đa 4 px, chỉ áp dụng khi người học cho phép chuyển động. Bộ thẻ dùng danh sách hai cột trên màn rộng và xếp dọc trên điện thoại. Màu hoa anh đào đánh dấu mục đang chọn và trạng thái có nhãn.

## Làm bài, luyện chữ và sổ lỗi

Thanh điều hướng học có 6 liên kết chính và nút **Công cụ** trên màn rộng. Từ 720 px trở xuống, thanh giữ 4 liên kết và nút **Thêm**. Khi mở bằng bàn phím, tiêu điểm vào mục đầu tiên. Dùng ↑, ↓, Home, End để chọn mục và Escape để về nút mở. Menu đang đóng ngừng nhận tương tác ngay.

- **Tạo bài luyện và JLPT N5 rút gọn** (`/luyen-tap`, `/luyen-tap/tro-tu`, `/jlpt`): dùng chung bộ chọn chế độ dạng segmented tab, các ô `select` (`setup-field`) căn thẳng hàng với nhóm nút chọn số câu `5 / 10 / 20`, hiển thị số câu thực có và thông báo rõ phạm vi bài luyện rút gọn (không quy đổi điểm JLPT chính thức).
- **Luyện nhận mặt chữ** (`/bang-chu?tab=luyen`): bố cục lưới 4×4 cho 16 hàng kana (2 cột trên màn hẹp), chọn nhiều hàng, có cảnh báo rõ khi số phương án khác nhau nhỏ hơn 4.
- **Màn làm bài (`QuizRunner`)**: thanh tiến độ dùng `transform: scaleX(...)`, các nút chuyển câu tối thiểu 44 × 44 px phân biệt bằng viền/gạch chân/nền (không dựa vào màu đơn thuần), lựa chọn radio giữ số thứ tự nằm giữa vòng tròn 32 px, tôn trọng `lang="ja"`, không hiển thị furigana `<rt>` và không đặt chuyển động trên thao tác chọn đáp án.
- **Kết quả và phân tích trợ từ (`QuizResultView`)** hiện phần đầu trong 220 ms, dịch tối đa 6 px. Danh sách câu hiện trong 200 ms, bắt đầu sau 40 ms. Khi bật giảm chuyển động, cả hai hiện ngay. Bốn chỉ số `Đúng`, `Sai`, `Bỏ trống`, `Tổng hợp lệ` dùng số tabular. Câu trợ từ nổi bật câu hoàn chỉnh trong hộp xanh chàm (`--sky`) và lý do loại phương án sai trong hộp nhấn (`--tint`).
- **Sổ lỗi (`/so-loi`)**: dòng lỗi gồm ô chọn 44 × 44 px, huy hiệu trạng thái có biểu tượng (`Cần ôn`, `Đang củng cố`, `Đã khắc phục`), nhãn riêng `Bỏ trống`, thông tin nguồn và số lần sai, cùng khối `Mở lại lời giải` và nút `Lưu từ` tái sử dụng hộp thoại Flashcard P0/C.

## Sẵn sàng mở thử P0/E (`src/app/ops.css`)

- **Điều hướng gom nhóm (`StudyNav`):** desktop hiển thị 6 mục chính (`Hôm nay`, `Bài học`, `Ôn thẻ`, `Luyện tập`, `Sổ lỗi`, `Thống kê`) cùng menu thả xuống `Công cụ` (`Bộ thẻ`, `JLPT N5 rút gọn`, `Bảng chữ`, `Tra từ`, `Ngữ pháp`, `Cài đặt`). Dưới `720 px` chuyển thành thanh 5 cột (`Hôm nay`, `Bài học`, `Ôn thẻ`, `Luyện tập`, `Thêm`) dễ thao tác một tay.
- **Trang Hôm nay (`TodayGoalCard`, `TodayActivityChart`):** ưu tiên CTA việc tiếp theo trong hero (tăng độ đậm lớp phủ nền ở màn `<= 610 px`), dải công cụ `.tool-chip` 44 px, vòng tiến độ ngày giữ nguyên số thực kể cả khi vượt mục tiêu (`18/15 phút`), nhãn trục Y không xuống dòng (`white-space: nowrap`) và nút trên thẻ Phú Sĩ dùng viền rõ nền sáng/tối.
- **Chỉ báo trạng thái lưu (`SaveStatusBadge`):** 8 trạng thái đồng bộ nhất quán (icon Lucide + nhãn chữ + `aria-live`), phân tách màu nhẹ `saved`, `busy`, `warn`, `error` và tương thích Dark mode.
- **Thống kê (`/thong-ke`):** thanh độ chính xác theo kỹ năng (`success`/`blue`/`accent`), checkbox ngang chuẩn `.ops-check`, thanh xu hướng ngày căn giữa cân đối khi ít ngày dữ liệu.
- **Quản trị & Cài đặt:** thanh điều hướng phụ `.admin-subnav` (`Kho học liệu`, `Báo lỗi học liệu`, `Giám sát hệ thống`), hộp cảnh báo `.removed-notice` cho nội dung đã gỡ, vùng nguy hiểm `.danger-zone` cho thao tác thu hồi/xóa tài khoản.
- **Trình biên tập học liệu CMS & trạng thái chờ (`src/app/ops.css`, `loading.tsx`, `error.tsx`):** danh mục lọc ngang căn thẳng hàng 44 px (`.cms-filter-bar`), lưới chỉ số kho (`.cms-metrics`), vùng kéo thả tệp (`.cms-dropzone`), bố cục biên tập hai cột với menu dính bên trái chuyển thành dải cuộn ngang ở `<= 820 px` (`.cms-editor-layout`), checklist 10 mục (`.cms-checklist-row`), dải báo xem trước bản nháp xanh chàm (`.cms-preview-banner`), và khung xương chờ (`.hanami-skeleton`) tôn trọng `prefers-reduced-motion`. Trang Hôm nay tài khoản thật bỏ hiển thị email thô ở header, thay bằng nhãn mục tiêu gọn kèm câu chữ Nhật tinh tế trong hero và thẻ onboarding 3 lối tắt khi kho trống.
- **Kho học liệu & Nhập hàng loạt (Đợt 1):** thanh điều hướng phụ cuộn ngang `.content-subnav` (`Bài học`, `Thư viện`, `Nhập hàng loạt`, `Lịch sử nhập`, `Tài nguyên`), bảng tổng quan thực tế `.lib-overview` (6 đếm loại + phân bổ JLPT + 5 lần nhập gần nhất), bảng dữ liệu cuộn ngang có tiêu đề dính `.lib-table-wrap` (`min-width: 0` chống tràn ở 360 px), trình hướng dẫn 5 bước `.wizard-steps`, hộp thoại so sánh trùng song song `.diff-grid`, hàng đợi tải media `.asset-queue-item`, và hộp thoại chọn học liệu `.lib-picker-row` (ghi đè `.account label` để giữ checkbox thẳng hàng ngang). Hỗ trợ đầy đủ Light/Dark mode.

## Bố cục

Dùng hai cột lệch nhau, nội dung học căn trái, chỉ số đặt cạnh việc có thể làm ngay. Điểm nhận diện là hoa anh đào và quán ăn của mèo tam thể. Giữ nét vẽ cho ngữ cảnh học, dùng Lucide cho thao tác. Bỏ phương án lưới chỉ số đồng dạng vì người học phải tìm bài đang dở trước khi bắt đầu.

```text
Hanami   Chào người học                   Chuỗi ngày   Hồ sơ
Menu     Gọi món + tranh quán ăn          Mục tiêu và ôn thẻ
         Truy cập nhanh                   Hoạt động
         Gợi ý cho bạn                    Tiến độ N5
```

Trên điện thoại, đưa hành động học và ôn lên trước, giữ năm điểm đến ở đáy. Bài học đặt hội thoại cạnh bảng tra từ trên máy tính. Màn hình hẹp mở nghĩa trong hộp thoại.

## Màu và chữ

Be Vietnam Pro dùng cho giao diện, Noto Sans JP cho ngữ liệu. Màu anh đào dành cho hành động chính và mục đang chọn. Xanh chàm dùng cho ví dụ, tiến độ JLPT và tiêu điểm. Tranh Gọi món có lớp phủ màu mận khi dùng chế độ tối.

| Token trong `src/app/globals.css` | Sáng | Tối | Công dụng |
| --- | --- | --- | --- |
| `--bg` / `--panel` | #F8F9FB / #FFFFFF | #121722 / #1A2130 | Nền và mặt đọc |
| `--ink` / `--muted` | #20283C / #596276 | #F2F4F8 / #B4BFD2 | Chữ chính và phụ |
| `--primary` / `--accent` | #C53D58 / #B52B47 | #C93B5B / #F395AB | Nút chính và chữ nhấn |
| `--tint` / `--line` | #FBECEF / #E6E8ED | #392433 / #2E394E | Mục đang chọn và đường phân cách |
| `--sakura` / `--blush` | #DB4D69 / #D48999 | #EB7690 / #BC7C8E | Cành hoa, nhấn biểu đồ và thanh tiến độ |
| `--success` / `--sage` | #0B7353 / #548573 | #64D9B2 / #7CC9AE | Kết quả đúng và đài hoa/trạng thái đạt |
| `--blue` / `--indigo` / `--sky` | #465B84 / #53658A / #EDF2F9 | #AEC8F4 / #A9BCE0 / #25344B | Ví dụ, tiến độ JLPT, sóng nước và tiêu điểm |

Nạp font cục bộ qua Fontsource. Tiêu đề 24–33 px, tên bài nổi bật 26–48 px, thân bài 16 px, điều hướng 12–15 px. Câu Nhật có `lang="ja"`, chiều cao dòng 2,2 lần cỡ chữ, `rt` 0,52 em. Câu hỏi không có `ruby`. Dùng biểu tượng kèm chữ cho kết quả. Có liên kết bỏ qua menu, vòng tiêu điểm 3 px và vùng bấm chính ít nhất 44 × 44 px.

Thanh bên 232 px, thu gọn còn 84 px. Ở 881–1100 px chỉ giữ cột biểu tượng. Từ 880 px trở xuống dùng điều hướng đáy với khoảng đệm an toàn. Từ 820 px trở xuống chuyển sang một cột và mở nghĩa trong hộp thoại. Từ 620 px trở xuống thu nhỏ tiêu đề và đặt thương hiệu vào hàng công cụ. Viền góc 12 px cho nút, 16 px cho dải công cụ, 18 px cho mặt đọc. Giữ bóng mỏng cho mặt đọc và bộ thẻ.

Mỗi lối tắt có một hình vẽ trong `src/features/dashboard/shortcut-art.tsx`. Các gợi ý xếp ngang ở màn hình rộng, thành danh sách khi còn 610 px trở xuống. Hình Phú Sĩ đánh dấu tiến độ N5. Màn hình tra từ dùng khung ô vuông có đường căn giữa để nhìn rõ cấu trúc chữ.

## 1. Hệ thống chuyển động và điểm nhấn đặc trưng

Token dùng chung được đồng bộ giữa [`src/lib/motion.ts`](../src/lib/motion.ts) (Motion for React) và [`src/app/globals.css`](../src/app/globals.css) + [`src/app/motion.css`](../src/app/motion.css) (CSS). Ba đường cong chính: `--ease-out: cubic-bezier(.23,1,.32,1)`, `--ease-soft: cubic-bezier(.22,1,.36,1)`, `--ease-expo: cubic-bezier(.16,1,.3,1)`; lò xo `snap` (bounce `0`), `settle` (bounce `0.08`), `flip` (`stiffness: 340, damping: 34, mass: 0.85`), `back` (`stiffness: 420, damping: 36`). Hàm `stagger(index)` sinh độ trễ không đều trong khoảng `30–60 ms`.

| Thành phần | Vai trò | Bắt đầu | Thời lượng | Chuyển động | Quan hệ |
| --- | --- | --- | --- | --- | --- |
| Chuyển trang (`.page-enter`) | Chính | 0 ms | 240 ms | Mờ + dịch 4 px | Tắt khi trang có `.today-dashboard` hoặc `.result-hero` (một lớp vào trang duy nhất) |
| Trang Hôm nay | wave | 0/50/90/125 ms | 260 ms | Mờ + dịch 6 px, khoảng cách giảm dần | `learning` dẫn trước, cột phải đi sau |
| **Sakura Progress** (`sakura-progress.tsx`) | Điểm nhấn | 0 ms | 480 ms | 7 bông 5 cánh sakura mở theo % phút học thật; 5 cánh rơi 1 lần khi vượt `<100 → ≥100%` | Lưu `sessionStorage` theo ngày học để không phát lại khi tải lại trang |
| **Flashcard 3D** (`flashcard.tsx`) | Chính | 0 ms | Lò xo `flip` / đổi thẻ 240 ms vào, 130 ms ra | Xoay `rotateY(180°)` có `perspective`, bóng đổi theo góc, xấp thẻ depth, vuốt ngang chỉ để **lật** | `AnimatePresence` + `useIsPresent()` + `inert`; giảm chuyển động chỉ hiện mặt phẳng |
| Chỉ báo điều hướng (`.nav-ink`) | Phụ | 0 ms | 280 ms | FLIP `translateX + scaleX` giữa trang trước và trang sau | Chỉ chạy khi có `data-pointer` và không giảm chuyển động |
| Ô bảng chữ (`.kana-mark`) | Phụ | 0 ms | Lò xo `snap` | `layoutId` trượt nền ô đang chọn + `clarify` chữ/ví dụ | Phản hồi tức thì khi dùng bàn phím |
| Quiz & **CompletionSeal** | Chính | 0–460 ms | Câu 220 ms theo hướng, vòng 560 ms, tích 360 ms, 4 chỉ số `200–335 ms` | Dấu tích trung tính khi chọn (không lộ đáp án), chuyển câu theo hướng `next/prev`; **JLPT tắt trang trí** (`data-motion="off"`) | Kết quả chỉ phát 1 lần trong 30 giây đầu (`sessionStorage`) |
| Sóng nước (`水`) & dạng sóng âm (`waveform.tsx`) | Phản hồi | 0 ms | Sóng 720 ms; waveform khi đang phát | Vòng mờ `--indigo` thu gọn trong `.kanji` / `.definition`; 4 cột tĩnh khi không phát | Chạy khi con trỏ tương tác / audio đang phát |
| Hộp thoại & menu công cụ | Chính | 0 ms | Hộp thoại 200/150 ms; menu 160/120 ms | Mờ và thu nhẹ `98%` từ `transform-origin` | Lớp nền đi cùng hộp thoại |
| Thanh thống kê (`.skill-bar-fill`, `.trend-bar`) | Phụ | 0 ms | 460 ms / chuyển lọc 220 ms | Lộ bằng `clip-path` (giữ nguyên kích thước layout) + `scaleX/Y` khi lọc | Trục và nhãn đứng yên |
| Biểu tượng đã lưu / bookmark | Phụ | 0 ms | 180 ms | Tăng từ `88%` lên `100%` | Nhãn trạng thái hiện ngay |

[`MotionProvider`](../src/components/ui/motion-provider.tsx) theo dõi cách nhập (`data-pointer`) và cài đặt giảm chuyển động cho cả tài khoản và bản xem trước. [`StepMarker`](../src/components/ui/step-marker.tsx) dùng chung cho hai màn đọc bài. Khi rê chuột chính xác (`(hover: hover) and (pointer: fine)`), `.tool-chip` nâng nhẹ `2 px` kèm `--shadow-lift`, ảnh gợi ý nhích `2 px`, biểu tượng lối tắt nhích `2 px` — không áp nâng thẻ đại trà lên mọi `.surface`. Không có `transition: all`, `scale(0)` hay `ease-in` trên UI.

*Ghi chú phạm vi:* chưa vẽ bản đồ nhiệt (heatmap) nhiều tháng vì schema P0 chưa lưu đủ chuỗi ngày dài hạn để hiển thị trung thực.

## 2. Phần đứng yên

Chữ đang đọc, trục biểu đồ và phím tự chấm giữ nguyên để người học dễ dò. Phím tắt phản hồi ngay. Khi bật giảm chuyển động, hộp thoại, menu, chỉ báo bước và đáp án đổi trạng thái ngay. Biểu tượng chờ đứng yên, nhãn vẫn báo tiến trình lưu hoặc chấm bài.

## 3. Kiểm tra cảm giác

Xem từng khung hình khi mở rồi đóng nhanh bảng tra. Lớp nền và bảng phải đổi hướng cùng nhau. Kiểm tra tay trên thiết bị cảm ứng để đánh giá lực nhấn.

Kiểm tra trên Chrome bằng `pnpm test:e2e` và `pnpm test:accounts`. Khi đo nút tự chấm, đặt con trỏ tại tâm nút để tránh thao tác cuộn tự động của trình chạy kiểm thử. Kiểm tra thêm thao tác cảm ứng trên điện thoại vật lý trước khi mở thử.

## Minh họa

Hai hình do công cụ ImageGen tích hợp tạo riêng, chuyển sang WebP. Biểu trưng hoa ở `src/app/icon.svg` và phong cảnh ở `public/fuji.svg` được vẽ bằng SVG. Hai prompt tạo tranh được ghi lại bên dưới.

<details>
<summary>public/goi-mon.webp · Tranh bài Gọi món</summary>

> A polished original Japanese stationery illustration for a very wide horizontal website lesson banner. Only the artwork, no typography or UI elements. Panoramic landscape aspect ratio 2.8:1, aim for 2.8x wider than tall. COMPOSITION CRITICAL: leave the entire LEFT 43 percent of canvas open nearly flat very light pale blush pink (#FFECE8) with only three tiny isolated drifting sakura petals. On the RIGHT HALF an immediately charming and memorable illustration of a happy small plump white Japanese calico cat with one cinnamon ear, and a dark charcoal ear, rosy cheeks, tiny smiling closed eyes and a red kerchief around its neck, sitting up at a low wooden counter about to eat a steaming bowl of ramen in a Japanese ramen stall. Cat is the star, large and clearly visible. Center its face at 70% across width and 42% down from top. It holds dark chopsticks lifting three golden noodles up just beside its face with a little white paw, other paw on counter. Beautiful large decorated ivory ceramic ramen bowl with red rim pattern, noodles, nori, scallions, egg and narutomaki. The whole bowl is visible. On far right hang a large red ribbed paper lantern and an indigo noren curtain with a simple white flower emblem, wood stall and condiments. Framing corner cluster of cherry blossoms in the top right, some light scattered petals. Behind the cat, through opening on left a simplified subtle scenic soft pink and dusty blue silhouette of small Japanese town roofs and Mt Fuji, with delicate pale cloud wisps dissolved into the blank blush on left. A little warmth and atmosphere, crisp and extremely beautifully art directed like a Japanese boutique illustrated postcard or a high end illustrated children's book. Contemporary hand-drawn flat gouache and subtle risograph paper grain, warm dark ink outlines, tactile rich vermilion red and peach against dark ink navy blue and cream. Clean clear well-composed simple shapes readable at small scale. Crop the stall to the right edge, fill full height. Entire composition continuous with no artificial divide, no borders, absolutely no writing, no symbols other than the white flower, no letters, no characters of text, no logos, no watermark. Not 3D, not a photo.

</details>

<details>
<summary>public/hanami.webp · Chân dung mẫu và hình gợi ý</summary>

> Produce a perfectly square asset sheet. Arrange four beautiful original Japanese editorial illustrations as a precise 2 by 2 grid of 4 equal SQUARE full bleed images with no white margins, no gutters, no borders and no spacing, divided exactly at middle horizontally and vertically. No text, no watermark, no icons, no graphic design elements. Charming Japanese contemporary hand-drawn gouache art print, tactile subtle paper grain, expressive anime, human warmth, flat colors, bold simplified shapes and fine dark ink outlines. Four individual visual images. TOP LEFT square: a close up anime portrait avatar of a friendly young Vietnamese man smiling, cute round black-rim glasses, warm light skin, tousled short black hair, hoodie in dark navy, cream pale peach flat backdrop. Centered head, visible shoulders. TOP RIGHT square: sunny Japanese rural railway crossing, beautiful golden yellow and cream train, blue summer sky with airy white clouds, sakura, power lines, distant mountains with forest in clear sage green. BOTTOM LEFT square: Japanese still life of a beautiful cold bright green iced matcha latte in clear glass next to a short blue ceramic cup of hot green tea, fresh tea leaves, simple warm wood table, delicate soft light green cafe background, light yellow sunlit ambiance. BOTTOM RIGHT square: close-up of a Japanese little meal on a wooden tray, two white triangular rice ball onigiri with dark nori and a tiny red umeboshi, brown lacquered bowl of miso soup, red chopsticks to one side, pink peach paper background with scattered sakura petals. Balanced centrally in each frame, simple generous objects, top-quality elegant Japanese illustrated stationery. No text or writing anywhere.

</details>
