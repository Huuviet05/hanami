# Tiến độ Đợt 1 — Kho học liệu & Nhập hàng loạt

Trạng thái cập nhật theo thời gian thực để bảo toàn tiến độ giữa các phiên làm việc.
Mốc P0 vẫn giữ nguyên **44/45** (`OPS-06` chờ hạ tầng sao lưu thực tế). Không đánh dấu hoàn thành `DEK-06`/`DEK-07`.

| Mốc | Phạm vi | Trạng thái | Ghi chú / Commit |
| --- | --- | --- | --- |
| M1 | Migration DB (#11–#13 trên Supabase `hanami`), `exceljs`, backup verify, SQL suite `content_import` | Hoàn thành | `279a56b` · `backup:sql` 6/6, `backup:drill` PASS, advisors 0 ERROR/WARN |
| M2 | Thư viện học liệu tập trung, Overview thật, CRUD + optimistic lock, Migration #14 (`commit_lesson_import_batch` + `code_stem` match) | Đang hoàn tất | Kiểm tra SQL & commit tiếp theo |
| M3 | Parsers (CSV/TSV, ExcelJS bảo mật, JSON), Column Mapping VI/EN/JA, Validation, Duplicate classifier | Chờ | — |
| M4 | 6 bộ template (`.xlsx`/`.csv`/`.json`) + Import Wizard 5 bước | Chờ | — |
| M5 | Bulk commit idempotent (<=500 dòng/chunk), Lịch sử nhập, Hoàn tác an toàn (admin) | Chờ | — |
| M6 | Xuất dữ liệu `.xlsx`/`.csv`/`.json` chống formula injection + round-trip | Chờ | — |
| M7 | Batch media upload/match/link & `"Chọn từ Kho học liệu"` trong LessonEditor | Chờ | — |
| M8 | Hoàn thiện UI/UX, mở rộng fixture E2E, benchmark 100/500/1000/5000/10000 dòng | Chờ | — |
| M9 | Unit test, Playwright E2E + rà ảnh chụp, kiểm thử đầy đủ, tài liệu & push `origin/main` | Chờ | — |
