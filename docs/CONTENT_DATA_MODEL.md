# Mô hình dữ liệu Kho học liệu & Nhập hàng loạt (CONTENT_DATA_MODEL.md)

Đã đối chiếu **20/20 migration** trên Supabase `hanami` ngày 26/12/2026 (cập nhật Migration #20 `20261226140000_shared_vocabulary_sets.sql` bổ sung `word_set_placements`, `word_set_progress`, duyệt/xuất bản CMS và đường đọc `/bo-tu-vung` phía người học). Migration 16 bổ sung quyền đọc cho tác vụ sao lưu, giữ nguyên cấu trúc 6 bảng học liệu cốt lõi. Đường nhập được kiểm tra trên PostgreSQL cách ly với hai kết nối ghi đồng thời.

---

## 1. Mục tiêu kiến trúc

- Quản lý tập trung **Từ vựng, Kanji, Ngữ pháp, Câu hỏi và Hội thoại** độc lập với bài học.
- **Tương thích tuyệt đối với P0:** không thay đổi `lessonSchema`, không làm ảnh hưởng lịch FSRS, điểm quiz cũ, từ đã lưu hay lượt học đang dở.
- **Cô lập phiên bản đã xuất bản (Snapshot Isolation):** `lesson_revisions.body` luôn giữ bản chụp độc lập tại thời điểm tạo/xuất bản bài học; `lesson_content_links` chỉ lưu dấu vết tham chiếu (và chặn xóa/hoàn tác mục đang liên kết). Vì vậy sửa một từ trong Kho học liệu **không bao giờ âm thầm thay đổi bài học đã xuất bản**.
- **Bảo mật:** toàn bộ 6 bảng mới nằm trong schema `hanami_private`, bật **RLS**, `revoke all` khỏi `public`, `anon`, `authenticated`, chỉ truy cập qua RPC `SECURITY INVOKER` (`public.*`) gọi `SECURITY DEFINER set search_path = ''` (`hanami_private.*`) có kiểm tra `require_staff()` / `require_admin()`. Mọi khóa ngoại tới `hanami_private.accounts` dùng `ON DELETE SET NULL` để xóa tài khoản (`ACC-08`) không bị chặn.

---

## 2. Sơ đồ quan hệ dữ liệu (ERD)

```mermaid
erDiagram
    content_items ||--o{ content_item_revisions : "saves snapshots"
    content_items ||--o{ lesson_content_links : "referenced by (RESTRICT)"
    lesson_revisions ||--o{ lesson_content_links : "tracks links"
    import_batches ||--o{ import_batch_items : "records outcomes"
    content_items ||--o{ import_batch_items : "target item (SET NULL)"
    lesson_revisions ||--o{ import_batch_items : "target lesson (SET NULL)"
    accounts ||--o{ import_batches : "actor (SET NULL)"
    accounts ||--o{ import_mapping_presets : "owner (SET NULL)"
    content_audit_log ||--|| import_batches : "logs bulk/undo"

    content_items {
        uuid id PK
        text item_type "vocabulary|kanji|grammar|question|dialogue"
        text code "UNIQUE (item_type, code)"
        text secondary_code "word_code / dialogue_code / ref"
        text level "N5..N1"
        text topic
        text primary_text
        text reading_text
        text meaning_vi
        text search_text "NFKC + Hiragana + VN folded"
        jsonb data "entity-specific payload"
        text audio_asset_id
        text image_asset_id
        text rights_status "default pending_editor_review"
        text status "draft|reviewed|published|archived"
        int version "optimistic lock"
        text content_hash "SHA-256"
        uuid last_import_batch_id
    }

    content_item_revisions {
        uuid id PK
        uuid item_id FK
        int version "UNIQUE (item_id, version)"
        text action "create|update|import_*|archive|restore|undo_*"
        jsonb snapshot
        uuid actor_id FK
        uuid import_batch_id
        text reason
    }

    lesson_content_links {
        uuid id PK
        uuid lesson_revision_id FK
        uuid item_id FK
        text item_type
        int sort_order
        int linked_version
    }

    import_batches {
        uuid id PK
        text batch_code "UNIQUE IMP-XXXXXXXX"
        text idempotency_key "UNIQUE (actor_id, idempotency_key)"
        uuid actor_id FK
        text entity_type
        text source_format "xlsx|csv|tsv|json"
        text duplicate_strategy "skip|update_draft|create_new|correction_draft"
        text status "processing|completed|partial|failed|undone"
        int total_rows
        int created_count
        int updated_count
        int skipped_count
        int error_count
        int duration_ms
        jsonb summary "includes chunks[]"
        timestamptz undone_at
        text undo_reason
    }

    import_batch_items {
        uuid id PK
        uuid batch_id FK
        int row_number
        text item_code
        text action "created|updated|skipped|error"
        uuid target_item_id FK
        int previous_version
        int resulting_version
        text column_name
        text error_message_vi
        text guidance_vi
    }

    import_mapping_presets {
        uuid id PK
        text name "UNIQUE (created_by, entity_type, name)"
        text entity_type
        jsonb mapping
        jsonb defaults
        uuid created_by FK
    }
```

---

## 3. Lịch sử migration và RPC

| Migration | Nội dung |
| --- | --- |
| `20261225224414_content_library_tables.sql` | Mở rộng ràng buộc `content_audit_log`; tạo 6 bảng, chỉ mục, RLS và hàm `content_item_snapshot`, `require_staff`, `require_admin`. |
| `20261225224446_content_library_rpcs.sql` | RPC 1–7: `content_library_overview`, `list_content_items`, `get_content_item`, `upsert_content_item`, `archive_content_items`, `detect_content_duplicates`, `commit_content_import`. |
| `20261225224518_content_import_ops_and_grants.sql` | RPC 8–16: `list_import_batches`, `get_import_batch`, `preview_undo_import_batch`, `undo_import_batch`, `sync_lesson_content_links`, `list_mapping_presets`, `save_mapping_preset`, `match_unlinked_assets`, `link_assets_to_content` + `public.*` wrappers & grants. |
| `20261225224955_content_import_lesson_and_asset_match.sql` | RPC 17: `commit_lesson_import_batch` (atomic với `import_lessons`, ghi nhận `IMP-...`) + nâng cấp `match_unlinked_assets` gợi ý khớp theo `code_stem`. |
| `20261225235648_content_import_integrity.sql` | Thêm `stop_content_import`, ngừng cấp quyền gọi `sync_lesson_content_links` riêng, đối soát khi lưu bài và bảo vệ ghi theo phiên bản. |
| `20261226140000_shared_vocabulary_sets.sql` | Thêm `word_set_placements` (cấu trúc Bộ/Ấn bản/Cấp/Unit/Nhóm/Bài tùy chọn/Số thứ tự gốc + unique slot index), `word_set_progress` (tiến độ xem riêng từng người), cập nhật `backup_coverage()`, `audio_visible()`, `detect_content_duplicates()` (đối chiếu cả bài học đã xuất bản), mở rộng `save_note` cho `content_item`, thêm RPC duyệt/xuất bản CMS (`review_content_items`, `publish_content_items`, `unpublish_content_items`) và RPC đọc phía người học (`list_word_sets`, `get_word_set_cards`, `mark_word_set_progress`). |

Mỗi đợt có khóa theo người thực hiện. `summary.chunks` lưu dấu kiểm tra theo thứ tự lô để phân biệt gửi lại với thay nội dung. Chỉ nhận lô mới khi đang xử lý. Lô đã hoàn tất có thể trả lại kết quả khi gửi lại nguyên trạng. Đợt đã dừng hay đã hoàn tác không được mở lại. Gói bài học ghi khóa phiên bản đích và số thứ tự trong gói, không dùng số này làm số dòng vật lý của Excel.

Xuất dữ liệu kiểm tra danh sách ID và phiên bản của tập đã lọc ở từng trang. Phạm vi toàn kho gồm cả mục đã lưu trữ. Bản xuất là dữ liệu nghiệp vụ, không thay cho bản sao lưu chứa lịch sử phiên bản và tệp.

Tất cả 6 bảng mới đã được bổ sung vào `REQUIRED_TABLES` trong [scripts/backup-verify.mjs](../scripts/backup-verify.mjs) để quy trình sao lưu/phục hồi `OPS-06` kiểm tra đầy đủ.

---

## 4. Theo dõi hiệu năng

Sau migration 15, Supabase ghi nhận trên toàn dự án 12 gợi ý về khóa ngoại thiếu chỉ mục và 27 chỉ mục chưa ghi nhận sử dụng. Các gợi ý đều ở mức thông tin. Kho thật chưa có học liệu. Cần đo lại truy vấn tìm kiếm, xuất nhiều trang, hoàn tác và xóa tài khoản trên bản sao có dữ liệu đại diện trước khi quyết định thêm hoặc bỏ chỉ mục.

### Số đo ở mốc M9 trước migration 15

Đo trực tiếp trên Node.js `v24.15.0` (Windows) bằng `tests/import-perf.test.mjs` và trên PostgreSQL 17 trong Docker cách ly (`scripts/backup/sandbox.mjs`):

| Quy mô | Xuất CSV | Đọc CSV | Kiểm tra + trùng nội bộ | Xuất XLSX | Đọc XLSX | Round-trip JSON | Heap Node |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **100 dòng** | 4 ms | 6 ms | 44 ms | 147 ms | 99 ms | 9 ms | 32 MB |
| **500 dòng** | 3 ms | 11 ms | 52 ms | 186 ms | 278 ms | 79 ms | 45 MB |
| **1.000 dòng** | 15 ms | 32 ms | 219 ms | 483 ms | 350 ms | 114 ms | 74 MB |
| **5.000 dòng** | 64 ms | 129 ms | 872 ms | 1.071 ms | 424 ms | 129 ms | 113 MB |
| **10.000 dòng** | 29 ms | 101 ms | 522 ms | **837 ms** | **402 ms** | 162 ms | 249 MB (XLSX) / 161 MB (CSV/JSON) |

*Ghi chú tệp XLSX 10.000 dòng:* dung lượng xuất **`581.840 bytes`** (~568 KB), tổng xuất + đọc = **`1.239 ms`**.

**Hiệu năng ghi database thực tế (`public.commit_content_import` trong Docker PostgreSQL 17 cách ly — KHÔNG chèn dữ liệu thử vào Supabase thật):**

| Quy mô lô | Cách chia | Thời gian thực đo | Bản ghi tạo |
| ---: | --- | ---: | ---: |
| **500 dòng** | 1 lô × 500 | **`180 ms`** | 500 |
| **1.000 dòng** | 2 lô × 500 | **`564 ms`** | 1.000 |

Các giới hạn bảo vệ máy chủ: tệp ≤ **10 MB**, giải nén ZIP ≤ **25 MB**, ≤ **12 sheet**, ≤ **10.000 dòng/sheet**, ≤ **60 cột**, ≤ **4.000 ký tự/ô**, mỗi lô commit ≤ **500 dòng**.
