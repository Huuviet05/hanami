# Tiến độ Đợt 1 — Kho học liệu & Nhập hàng loạt

**Cập nhật 26/12/2026.** Đã sửa 8 lỗi phát hiện sau M9 và áp dụng migration 15 trên Supabase thật. [Báo cáo kiểm thử và đối soát](./PROGRESS.md#ổn-định-luồng-học-liệu--26122026) ghi nhận các giới hạn còn lại. Bảng dưới đây lưu mốc triển khai ban đầu trước đợt sửa.
Mốc M9 ghi nhận 44/45 yêu cầu P0. Đã hoàn tất `OPS-06` sau đó, xem [tiến độ hiện tại](./PROGRESS.md). `DEK-06` và `DEK-07` thuộc P1.

| Mốc | Phạm vi | Trạng thái | Ghi chú / Commit |
| --- | --- | --- | --- |
| M1 | Migration DB (#11–#13 trên Supabase `hanami`), `exceljs`, backup verify, SQL suite `content_import` | Hoàn thành | `279a56b` · `backup:sql` 6/6, `backup:drill` PASS, advisors 0 ERROR/WARN |
| M2 | Thư viện học liệu tập trung, Overview thật, CRUD + optimistic lock, Migration #14 (`commit_lesson_import_batch` + `code_stem` match) | Hoàn thành | `2ed30a8` · `backup:sql` 6/6, preserves legacy `/quan-tri/hoc-lieu` buttons |
| M3 | Parsers (CSV/TSV, ExcelJS bảo mật, JSON), Column Mapping VI/EN/JA, Validation, Duplicate classifier | Hoàn thành | `04e0ac3` · không tự gộp từ đồng âm/đồng hình |
| M4 | 6 bộ template (`.xlsx`/`.csv`/`.json`) + Import Wizard 5 bước | Hoàn thành | `9353f17` · sửa nhanh inline, diff trùng song song, preset ánh xạ |
| M5 | Bulk commit idempotent (≤500 dòng/lô), Lịch sử nhập, Hoàn tác an toàn (`admin`) | Hoàn thành | `1d002b7` · chặn hoàn tác khi đã xuất bản/đang liên kết/bị sửa |
| M6 | Xuất dữ liệu `.xlsx`/`.csv`/`.json` chống formula injection (CWE-1236) + round-trip | Hoàn thành | `29a71f1` · hỗ trợ multi-sheet lesson export |
| M7 | Batch media upload/match/link & `"Chọn từ Kho học liệu"` trong `LessonEditor` | Hoàn thành | `9d88e1f` · snapshot isolation giữ nguyên |
| M8 | Fixture E2E 17 RPC, Node 24 TS resolver hook, benchmark 100–10.000 dòng & Docker DB 500/1.000 dòng | Hoàn thành | `1f5d707` · 10k XLSX export+parse = 1.24s, DB 500 = 180ms, 1000 = 564ms |
| M9 | Unit test (`8/8`), Playwright E2E (`3/3`), sửa lỗi ESLint/UI/360px từ ảnh chụp, toàn bộ suite kiểm thử & tài liệu | Hoàn thành | Xem 2 commit `test(import): ...` và `docs(content): ...` ở `git log` |

## Kết quả tại mốc M9

- `pnpm lint`: 0 lỗi, 0 cảnh báo.
- `pnpm typecheck`: PASS.
- `pnpm test`: **61/61 PASS** (`3,04 s`) + `node check.mjs` (144 yêu cầu, 20 ca nghiệm thu, T07 4/5).
- `pnpm build`: **54/54 route** PASS (Next.js 16.5.3 Turbopack).
- `TEST_PRODUCTION=1 pnpm test:e2e`: **12/12 PASS** (`16,1 s`).
- `TEST_ACCOUNTS=1 pnpm exec playwright test`: **33/33 PASS** (`1,6 phút`).
- `pnpm content:validate:all` / `content:report:all`: 10/10 bản nháp hợp lệ, 0/10 đủ điều kiện xuất bản (thiếu 52 bản thu thật & quyền).
- `pnpm backup:preflight -- --mode=drill`: PASS. `pnpm backup:sql`: **6/6 PASS**. `pnpm backup:drill`: PASS (`4.956 ms`, Storage verified).
- `pnpm release:check`: `PASS=8 · WARNING=1 · BLOCKED=2 · NOT VERIFIED=3` (giữ trung thực 2 mục chặn).
