# Từ vựng Nhật – Việt

Trang [`/bo-tu-vung`](../src/app/bo-tu-vung/page.tsx) mở cho mọi người, kể cả khách. Có 5.153 mục, gồm 1.059 N5, 884 N4, 880 N3, 1.160 N2 và 1.170 N1. Giữ nguyên mã và số thứ tự theo cấp. Mỗi thẻ có đường dẫn như `/bo-tu-vung?cap=N3&bai=2&tu=221`. Trình duyệt lưu vị trí học theo khách hoặc tài khoản.

Máy chủ đọc `Tu-vung-N5-N4-N3.json` và `mucluc.json` trong `seed/bo-tu-vung-full-N5-N1` khi build. Khi cập nhật dữ liệu, đồng bộ bản tổng, bản theo cấp và từng bài. Chạy `pnpm test` để đối chiếu, sau đó build và phát hành lại. Kiểm tra hai tệp JSON này có trong danh sách tệp gửi lên Vercel. Trang chỉ hiển thị các trường học tập của bài đang mở hoặc kết quả tìm kiếm.

### Cây mục lục và lịch ôn

Trang có 242 phần học từ 89 tệp bài gốc. N5 và N4 mỗi cấp có 25 bài. N3 có 63 bài chính và 3 phần tổng hợp trong 12 Unit. N2 có 13 Unit và N1 có 14 Unit. Mỗi cấp mới có 63 phần, tối đa 20 từ mỗi phần. Phần tổng hợp bắt đầu nhóm mới, giữ liên tục số thứ tự. [Mốc kết thúc từng bài](../src/features/word-sets/sections.ts) dùng số thứ tự trong dữ liệu gốc. Ví dụ `/bo-tu-vung?cap=N3&bai=1&phan=2` mở Unit 01, bài 2, từ số 18 đến 34. Tham số `tu` được ưu tiên để các liên kết cũ vẫn mở đúng bài.

Khi học, dùng `R` để nghe từ và `Shift + R` để nghe câu ở mặt sau nếu có ví dụ. Dùng `Ctrl + Z` để hoàn tác lần chấm gần nhất khi nút Hoàn tác khả dụng. Trong ô tìm kiếm, phím này chỉ sửa nội dung nhập.

Mỗi thẻ được lập lịch theo `id`. Với khách, lịch FSRS và vị trí học lưu trong trình duyệt. Xóa dữ liệu trang web sẽ xóa lịch khách. Khi đăng nhập, Hanami lưu trên máy chủ. Trang tải lại các thay đổi khi mở bài, quay lại tab, có mạng trở lại và mỗi phút khi tab đang hiển thị.

Áp dụng [migration đồng bộ](../supabase/migrations/20261226160923_vocabulary_course_progress.sql) và [mở rộng mã thẻ N2, N1](../supabase/migrations/20261226211247_vocabulary_course_n2_n1.sql) trước khi phát hành. `POST /api/v1/course-progress` xác minh tài khoản, đối chiếu mã từ và tính lịch FSRS. Hàm `sync_course_progress` lấy chủ sở hữu từ phiên Hanami, kiểm tra phiên bản thẻ và ghi cả lịch lẫn vị trí trong một giao dịch. Gửi lại cùng thao tác sau lỗi mạng không chấm thêm lần nữa. Khi hai thiết bị cùng chấm, phiên bản đã lưu trước được giữ. Hoàn tác khôi phục lịch trước đó và giữ phiên bản để thiết bị cũ không nhập lại thẻ đã hoàn tác.

Hanami tự nhập tiến độ khách khi người học đăng nhập trên trình duyệt đã học. Sau đăng nhập bằng Google hoặc email, trang Hôm nay hoặc trang đặt mục tiêu lần đầu thực hiện bước này. Trang từ vựng cũng kiểm tra tiến độ còn thiếu. Nếu kết nối bị gián đoạn, trang tự gửi lại. Các thẻ đang chờ xác nhận và vị trí học tương ứng vẫn gắn với tài khoản đã bắt đầu nhận dữ liệu.

Thứ tự ưu tiên là bản trên máy chủ, bản của chính tài khoản từng lưu ở trình duyệt, sau đó là bản khách. Thao tác nhập giữ nguyên lịch FSRS và không tạo lượt chấm mới. Máy chủ chỉ nhận vị trí học nếu tài khoản chưa có tiến độ. Sau khi máy chủ xác nhận, trình duyệt đánh dấu các lượt khách đã xử lý để tránh chuyển lại khi đăng nhập tài khoản khác. Bản khách vẫn tồn tại độc lập. Chạy `tests/course-sync.account.ts` và `supabase/tests/course_progress.sql` để xác minh.

## Bài bổ sung qua CMS

Nội dung dưới đây mô tả luồng nhập và báo cáo thử nghiệm trước đây của CMS. Học liệu đã xuất bản qua CMS nằm tại [`/bo-tu-vung/bo-sung`](../src/app/bo-tu-vung/bo-sung/page.tsx), yêu cầu tài khoản. Dữ liệu 89 bài gốc N5–N1 được đóng gói cùng ứng dụng.

> **Nguyên tắc trung thực và bản quyền:** Hanami **không** chép nội dung từ trang web có bản quyền, **không** tự bịa danh sách từ hay số thứ tự Mimi Kara, **không** gắn nhãn Mimi Kara cho dữ liệu thử hoặc từ vựng tự soạn, **không** tự cấp quyền quản trị và **không** tự xác nhận quyền sử dụng hay xuất bản khi chưa có phê duyệt.

---

## 1. Kiến trúc đã triển khai (Migration #20)

Migration [20261226140000_shared_vocabulary_sets.sql](../supabase/migrations/20261226140000_shared_vocabulary_sets.sql) đã áp dụng trên Supabase `hanami` (`xhpdijlcdhuoyyinxwxj`, **20/20** migration, Advisors bảo mật `0 ERROR / 0 WARN`, không phát sinh khóa ngoại thiếu chỉ mục trên 2 bảng mới).

| Thành phần | Chức năng chính |
| --- | --- |
| `hanami_private.word_set_placements` | Lưu quan hệ độc lập giữa `content_items.id` (`sense_id`) và vị trí trong bộ: `collection_name`, `edition`, `level`, `unit_number`, `group_name`, `lesson_number` (cho phép `NULL` khi nguồn không chia Bài), `source_order`, `source_range`. Chỉ mục duy nhất theo khe vị trí chưa lưu trữ; hỗ trợ một nghĩa xuất hiện ở nhiều bộ/bài với cùng mã ổn định. |
| `hanami_private.word_set_progress` | Lưu tiến độ xem thẻ riêng của từng người học (`owner_id`, `placement_id`, `seen_count`, `last_seen_at`). Mở bộ chung và lật thẻ **không** tự thêm thẻ vào `/bo-the` hay `/on-the`. |
| Mở rộng CMS & kiểm tra trùng | `detect_content_duplicates()` đối chiếu cả `content_items` (`match_source='library'`) lẫn bài học đã xuất bản (`match_source='lesson'`), tách `same_surface_reading_diff_meaning`. Bổ sung RPC `review_content_items`, `publish_content_items` (chỉ `admin`, kiểm tra đủ điều kiện toàn lô), `unpublish_content_items` (chỉ `admin`) qua `POST /api/v1/admin/content/workflow`. |
| Tích hợp FSRS (`save_note`) | Hỗ trợ lưu từ từ kho chung (`content_item` + `placement` tùy chọn; bắt buộc `published` và `approved`). Lưu lại cùng nghĩa/hướng giữ nguyên thẻ, lịch sử và hạn ôn FSRS hiện có. |
| Giao diện & RPC người học | `list_word_sets`, `get_word_set_cards`, `mark_word_set_progress` qua `/api/v1/word-sets*` và trang [`/bo-tu-vung/bo-sung`](../src/app/bo-tu-vung/bo-sung/page.tsx). Sắp xếp cố định `N5 → N4 → N3 → N2 → N1`, tìm kiếm Kanji/hiragana/katakana/tiếng Việt không dấu, chỉ phát `<audio>` khi có tệp thật dung lượng > 0 (ngược lại báo `"Chưa có âm thanh"`), tôn trọng `AGENTS.md` (`lang="ja"`, `ruby`/`rt`, `>= 44×44 px`, chặn `Enter` khi ghép chữ IME, 360 px và 200%). |
| Sao lưu `OPS-06` | `backup_coverage()` và các script [snapshot.mjs](../scripts/backup/snapshot.mjs), [restore.mjs](../scripts/backup/restore.mjs), [backup-verify.mjs](../scripts/backup-verify.mjs) đã hỗ trợ `word_set_placements`, `word_set_progress`, tương thích ngược với bản sao cũ. |
| Mẫu & kiểm tra nhập | `Hanami_Vocabulary_Template` (`.xlsx`/`.csv`/`.json`) đã bổ sung các cột vị trí phẳng tùy chọn (`collection_name`, `edition`, `unit_number`, `group_name`, `lesson_number`, `source_order`, `source_range`) hoặc mảng JSON `placements`; tương thích với tệp cũ không có cột vị trí. |

---

## 2. Trạng thái thực tế trên Supabase `hanami` (`xhpdijlcdhuoyyinxwxj`)

Truy vấn chỉ đọc trực tiếp ngày 26/12/2026:

- **Số migration:** `20`
- **Bài học đã xuất bản:** `20` (`N5`: 10 bài = **90** từ vựng trong bài; `N3`: 10 bài = **80** từ vựng trong bài; tổng **170** mục từ trong bài)
- **Từ vựng độc lập (`content_items`, `item_type='vocabulary'`):**
  - `draft`: **0**
  - `published` (`rights_status='approved'`): **0**
  - `archived` (`rights_status='pending_editor_review'`): **40** (từ đợt nhập đã hoàn tác bên dưới)
- **Vị trí bộ từ đang hoạt động (`word_set_placements`):** **0**
- **Bản ghi tiến độ xem (`word_set_progress`):** **0**

### Lịch sử đợt nhập thực tế (`hanami_private.import_batches`)

| Mã lô | Loại | Định dạng | Tệp | Số dòng | Trạng thái | Thời điểm (UTC) | Ghi chú |
| --- | --- | --- | --- | ---: | --- | --- | --- |
| `IMP-854D670892` | `vocabulary` | `json` | `hanami-N3.json` | 40 | `undone` | `2026-12-26 12:33:11` (hoàn tác `12:34:59`) | Lý do hoàn tác: *"Lưu trữ bộ tự soạn theo chủ đề, không thuộc mục lục Mimi Kara."* |
| `IMP-A97D82FE` | `lesson` | `json` | `hanami-n3-v1.json` | 10 | `completed` | `2026-12-26 09:42:45` | 10 bài học N3 đã xuất bản (80 mục từ trong bài) |
| `IMP-01460858` | `lesson` | `json` | `hanami-n5-v1.json` | 10 | `completed` | `2026-12-26 02:59:17` | 10 bài học N5 đã xuất bản (90 mục từ trong bài) |

---

## 3. Tình trạng từng cấp độ (tách rõ nguồn và phần thiếu)

| Cấp | Từ trong bài học đã xuất bản | Từ độc lập đã kiểm chứng (live) | Từ độc lập nháp (live) | Từ độc lập đã xuất bản (live) | Nguồn Mimi Kara trong workspace | Trạng thái |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| **N5** | 90 (10 bài) | 0 | 0 | 0 | Chưa có mục lục hoặc tệp nguồn Mimi Kara | Đang chờ nguồn được phép (hiện chỉ có từ trong bài học Hanami) |
| **N4** | 0 | 0 | 0 | 0 | Chưa có mục lục hoặc tệp nguồn Mimi Kara | Đang chờ nguồn được phép |
| **N3** | 80 (10 bài) | 0 | 0 *(40 mục tự soạn đã lưu trữ ở `IMP-854D670892`)* | 0 | Chỉ có mục lục URL `out/catalog-n3.json` (**66** mục: `Unit 01`–`Unit 12` + `まとめ`, từ `Unit 01 – 名詞A – Bài 1` đến `まとめ 連用名詞`) — **không có danh sách từ có bản quyền** | Chưa hoàn tất; thiếu tệp nguồn từng Unit/Bài |
| **N2** | 0 | 0 | 0 | 0 | Chỉ có mục lục URL `out/catalog-n2.json` (**89** mục: `Unit 01`–`Unit 13`, từ `Unit 01 – 名詞A – Bài 1` đến `Unit 13 – 副詞＋連体詞 – Bài 5`) — **không có danh sách từ có bản quyền** | Chưa có nguồn từ vựng |
| **N1** | 0 | 0 | 0 | 0 | Chỉ có mục lục URL `out/catalog-n1.json` (**14** Unit, khoảng số từ `1~100` đến `1111~1170`, không chia Bài) — **không có danh sách từ có bản quyền** | Chưa có nguồn từ vựng |

> Ghi chú: `out/jmdict-review.json` và `out/jlpt-reference.json` chỉ dùng làm từ điển đối chiếu chính tả/cách đọc/cấp tham khảo cục bộ, **không** thay thế nguồn Mimi Kara hoặc phê duyệt ngôn ngữ.

---

## 4. Tệp chạy thử (dry-run), báo cáo lỗi và SHA-256

Các tệp đầu ra nằm trong `out/word-sets/` (đã nằm trong `.gitignore`, không commit lên GitHub):

| Bộ chạy thử | Tệp báo cáo | Kết quả | `batch_digest_sha256` |
| --- | --- | --- | --- |
| `seed/word-sets/N3.tsv` *(40 từ tự soạn theo chủ đề, KHÔNG phải Mimi Kara)* | `hanami-n3-topics-reconciliation.json`, `hanami-n3-topics-error-report.json`, `hanami-n3-topics-batch-1.json` (1 lô, 30.901 byte) | 40/40 hợp lệ định dạng · 40 nghĩa mới · 0 dùng lại · 0 lỗi · 0 mục `review_queue` · 40/40 khớp JMdict · `linguistic_approval: false` | `8cfa54953fccfa8b3bafb31f9187e7530e0ecbae9a95713c37ba9e6336ab2abc` |
| 20 bài học đã xuất bản Hanami *(môi trường thử, KHÔNG phải Mimi Kara)* | `hanami-lessons-test-reconciliation.json`, `hanami-lessons-test-error-report.json`, `hanami-lessons-test-batch-1.json` (1 lô, 141.397 byte) | 170/170 hợp lệ định dạng (`N5: 90`, `N3: 80`) · 1 nghĩa mới · 169 dùng lại (`matches_published_lesson`) · 0 lỗi · **194** mục `review_queue` (`matches_published_lesson: 169`, `dictionary_mismatch: 23`, `same_surface_reading_diff_meaning: 1`, `lesson_meaning_conflict: 1`) · 147/170 khớp JMdict · `linguistic_approval: false` | `3d8ea115eb787b79bf2676885f7029915aa60b774a5ff6a7678a66e240149858` |

Ví dụ xung đột thực tế đã được bộ đối soát phát hiện để đưa vào hàng duyệt:

- **`乗り換え` (`のりかえ`)** giữa `LES-N5-007` (*"sự chuyển tàu/xe"*) và `LES-N3-001` (*"việc đổi tuyến, chuyển tàu"*) → gắn cờ `same_surface_reading_diff_meaning` và `lesson_meaning_conflict`, không tự gộp.

### Lệnh chạy lại

```powershell
# Kiểm tra bộ từ tự soạn N3 (không ghi DB)
pnpm words:check N3

# Đối soát dry-run cho seed/word-sets/N3.tsv
pnpm words:dry-run

# Đối soát dry-run trên 170 từ từ 20 bài học đã xuất bản Hanami
node --import ./tests/fixtures/ts-resolve.mjs scripts/content/reconcile-word-sets.mjs --dry-run --from-hanami-lessons

# Diễn tập toàn luồng trên PostgreSQL 17 cách ly trong Docker (cần Docker Desktop)
pnpm words:drill N3
pnpm backup:sql
pnpm backup:drill
```

---

## 5. Kết quả kiểm thử

| Bộ kiểm thử | Kết quả | Ghi chú |
| --- | --- | --- |
| `pnpm lint` | **Đạt** (`0` lỗi, `0` cảnh báo) | ESLint toàn bộ `src`, `tests`, `scripts/*` |
| `pnpm typecheck` | **Đạt** (`0` lỗi) | Sau khi khôi phục kiểu `string \| null` cho `save_bookmark` (`read_line`, `sense`) khớp SQL và thu hẹp kiểu `savedRes.body.id` trong `tests/fixtures/auth-server.ts` |
| `pnpm build` | **Đạt** (`62/62` trang tĩnh) | Bao gồm `/bo-tu-vung`, `/api/v1/word-sets/*`, `/api/v1/admin/content/workflow` |
| `pnpm test` | **Đạt** (`101/101` ca Node + `check.mjs` 164 yêu cầu / 40 ca nghiệm thu) | Bao gồm `tests/word-sets.test.mjs` kiểm tra template, alias, parser, validate vị trí và round-trip export |
| `TEST_PRODUCTION=1 pnpm test:e2e` | **Đạt** (`15/15` Chrome, `16,8s`) | Khách, xem trước, âm thanh N5 (52 WAV) & N3 (60 WAV) |
| `pnpm test:accounts` | **Đạt** (`46/46` Chrome, `3,8m`) | Gồm `tests/word-sets.account.ts`: chặn khách (`401` + chuyển hướng `/dang-nhap`), nhập 2 lần không trùng, ẩn bản nháp, duyệt → xác nhận quyền → xuất bản, thứ tự `N5→N4→N3→N2→N1`, tìm kiếm Kanji/kana/VN không dấu, `lang="ja"`, vùng chạm `>= 44×44 px`, chặn `Enter` khi IME đang ghép chữ, phím mũi tên/`Space`, `360×780` & `640×400` không tràn ngang, 2 tài khoản A/B cách ly, lưu thẻ FSRS không trùng và RBAC `403` |
| `pnpm backup:sql` | **Đạt** (`10/10` bộ SQL trên Docker PostgreSQL 17) | Bao gồm `supabase/tests/word_sets.sql`, `FSRS_UPGRADE_AND_CONCURRENT_EDIT`, `CONCURRENT_UNDO` *(chạy trong cùng phiên trước 2 chỉnh sửa selector test)* |
| `pnpm words:drill N3` | **Đạt** | Nhập, idempotency, hoàn tác, duyệt, xác nhận quyền, xuất bản, cách ly 2 tài khoản & FSRS trong Docker *(chạy trong cùng phiên)* |
| `pnpm backup:drill` | **Đạt** (`ok: true`, `4.696 ms`, Storage 2 tệp, `purged_count: 1`) | Xác minh tương thích sao lưu/phục hồi với 2 bảng mới *(chạy trong cùng phiên)* |

---

## 6. Hướng dẫn nhập tệp Mimi Kara hợp lệ (khi bạn có nguồn được phép)

1. **Chuẩn bị tệp theo đúng mẫu** tại `/quan-tri/hoc-lieu/nhap` → chọn **Từ vựng** → tải `Hanami_Vocabulary_Template` (`.xlsx`, `.csv` UTF-8 BOM, hoặc `.json`). Bắt đầu kiểm thử trọn 1 bài đầu tiên: **Mimi Kara N3 · Unit 01 · 名詞A · Bài 1**.
2. **Điền đúng các cột bắt buộc và vị trí gốc:**
   - Nội dung: `word_code`, `sense_id` (ổn định theo nghĩa), `surface`, `reading` (kana thuần), `gloss_vi`, `part_of_speech` (đúng mã schema), `level` (`N5`–`N1`), `topic`, `example_ja`, `example_vi`, `note_vi`, `source` (ghi rõ ấn bản & nguồn quyền sử dụng), `audio_asset_id` (để trống nếu chưa có tệp thu thật).
   - Vị trí gốc: `collection_name` (chỉ ghi `Mimi Kara` khi đã đối chiếu đúng ấn bản), `edition`, `unit_number`, `group_name`, `lesson_number` (để trống đối với N1 hoặc mục `まとめ` không chia Bài), `source_order` (giữ nguyên số thứ tự gốc, không tự điền số thiếu), `source_range` (ví dụ `1~100` cho N1).
   - Nếu một nghĩa xuất hiện ở nhiều vị trí, giữ cùng `sense_id` và điền mảng JSON `placements`.
3. **Chạy đối soát thử (không ghi DB)** bằng `scripts/content/reconcile-word-sets.mjs` để soát lại `review_queue` (từ trùng bài học, sai lệch từ điển, từ đồng âm `橋`/`箸`, cùng mặt chữ khác cách đọc `開く` `あく`/`ひらく`).
4. **Nhập bản nháp qua CMS:** mở `/quan-tri/hoc-lieu/nhap`, tải tệp (mỗi lô tối đa **500 dòng**), ánh xạ cột, sửa lỗi nếu có và bấm **Xác nhận nhập bản nháp**. Toàn bộ bản nhập luôn ở `draft` + `pending_editor_review`, **chưa** hiển thị cho người học.
5. **Duyệt, xác nhận quyền và xuất bản:** mở `/quan-tri/hoc-lieu/thu-vien`, kiểm tra từng mục (nhất là hàng `review_queue`), thực hiện lần lượt **Duyệt nội dung** → **Xác nhận quyền** (nhập căn cứ quyền sử dụng ≥ 5 ký tự) → **Xuất bản** (tài khoản `admin`). Ngay sau đó người học đã đăng nhập sẽ thấy đúng thứ tự cấp → bộ → Unit → Bài → từng thẻ tại `/bo-tu-vung/bo-sung`.
6. **Chưa hoàn tất cấp nào** cho tới khi đối chiếu đủ toàn bộ Unit/Bài/số thứ tự gốc với nguồn đúng ấn bản và được người duyệt xác nhận ngôn ngữ + quyền sử dụng.
