import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { REQUIRED_TABLES, verifyBackupManifest } from "../scripts/backup-verify.mjs";
import { suggestColumnMapping } from "../src/features/content/import/mapping/aliases.ts";
import { applyColumnMapping } from "../src/features/content/import/mapping/apply-mapping.ts";
import { validateMappedRow } from "../src/features/content/import/validators/validate-rows.ts";
import { classifyInFileDuplicates } from "../src/features/content/import/duplicates/classify.ts";
import { buildPlacementFromFlatColumns } from "../src/features/content/shared/placements.ts";
import { generateTemplateBuffer } from "../src/features/content/templates/generate.ts";
import { buildHanamiTestWordRows, loadPublishedLessonVocabulary, reconcileWordRows } from "../scripts/content/reconcile-word-sets.mjs";

test("Word sets · cột phẳng (bao gồm N1 không có Bài) tương thích ngược với tệp cũ", () => {
  // Tệp cũ không có cột vị trí vẫn hợp lệ
  const legacyMapped = applyColumnMapping(
    [{
      row_number: 2,
      cells: { sense_id: "VOC-OLD-1", surface: "水", reading: "みず", gloss_vi: "nước", part_of_speech: "noun", level: "N5" },
    }],
    { sense_id: "sense_id", surface: "surface", reading: "reading", gloss_vi: "gloss_vi", part_of_speech: "part_of_speech", level: "level" },
  );
  const legacyResult = validateMappedRow("vocabulary", legacyMapped[0]);
  assert.equal(legacyResult.status, "valid");
  assert.equal(legacyResult.normalized?.data.placements, undefined);

  // Tệp phẳng kiểu N1 (không chia Bài)
  const n1 = buildPlacementFromFlatColumns({
    collection_name: "Bộ thử N1",
    edition: "1",
    unit_number: "1",
    group_name: "名詞A",
    lesson_number: "",
    source_order: "42",
    source_range: "1~100",
  });
  assert.ok(Array.isArray(n1) && n1.length === 1);
  assert.equal(n1[0].lesson, null);
  assert.equal(n1[0].position, 42);
  assert.equal(n1[0].source_range, "1~100");

  // Thiếu trường bắt buộc khi có điền cột phẳng phải trả null (báo lỗi rõ ràng)
  assert.equal(buildPlacementFromFlatColumns({ collection_name: "Bộ thử", unit_number: "1" }), null);
  // Số âm hoặc chữ ở số thứ tự gốc phải bị từ chối
  assert.equal(
    buildPlacementFromFlatColumns({
      collection_name: "Bộ thử",
      unit_number: "1",
      group_name: "A",
      source_order: "abc",
    }),
    null,
  );
});

test("Word sets · tự ánh xạ cột phẳng và phát hiện đồng âm/đồng hình/mơ hồ", () => {
  const headers = ["sense_id", "surface", "reading", "gloss_vi", "part_of_speech", "level", "source", "example_ja", "example_vi", "collection_name", "edition", "unit_number", "group_name", "lesson_number", "source_order"];
  const suggested = suggestColumnMapping(headers, "vocabulary");
  const map = Object.fromEntries(suggested.map((s) => [s.header, s.field]));
  assert.equal(map.collection_name, "collection_name");
  assert.equal(map.unit_number, "unit_number");
  assert.equal(map.source_order, "source_order");

  const rows = [
    { sense_id: "H1", surface: "橋", reading: "はし", gloss_vi: "cây cầu", part_of_speech: "noun", level: "N3", source: "Test", example_ja: "橋を渡る。", example_vi: "Qua cầu.", collection_name: "Test", edition: "1", unit_number: "1", group_name: "名詞A", lesson_number: "1", source_order: "1" },
    { sense_id: "H2", surface: "箸", reading: "はし", gloss_vi: "đôi đũa", part_of_speech: "noun", level: "N3", source: "Test", example_ja: "箸を使う。", example_vi: "Dùng đũa.", collection_name: "Test", edition: "1", unit_number: "1", group_name: "名詞A", lesson_number: "1", source_order: "2" },
    { sense_id: "K1", surface: "開く", reading: "あく", gloss_vi: "mở (tự động từ)", part_of_speech: "verb", level: "N3", source: "Test", example_ja: "ドアが開く。", example_vi: "Cửa mở.", collection_name: "Test", edition: "1", unit_number: "1", group_name: "動詞A", lesson_number: "1", source_order: "1" },
    { sense_id: "K2", surface: "開く", reading: "ひらく", gloss_vi: "mở ra (tha động từ)", part_of_speech: "verb", level: "N3", source: "Test", example_ja: "本を開く。", example_vi: "Mở sách.", collection_name: "Test", edition: "1", unit_number: "1", group_name: "動詞A", lesson_number: "1", source_order: "2" },
    { sense_id: "K3", surface: "開く", reading: "あく", gloss_vi: "bắt đầu (khác nghĩa)", part_of_speech: "verb", level: "N3", source: "Test", example_ja: "店が開く。", example_vi: "Cửa hàng mở.", collection_name: "Test", edition: "1", unit_number: "1", group_name: "動詞A", lesson_number: "1", source_order: "3" },
  ];
  const mapped = applyColumnMapping(
    rows.map((cells, i) => ({ row_number: i + 1, cells })),
    map,
  );
  const validated = classifyInFileDuplicates(mapped.map((m) => validateMappedRow("vocabulary", m)));
  assert.equal(validated[1].duplicate?.kind, "same_reading_diff_meaning");
  assert.equal(validated[3].duplicate?.kind, "same_surface_diff_reading");
  assert.equal(validated[4].duplicate?.kind, "same_surface_reading_diff_meaning");
});

test("Word sets · dry-run phân biệt số vị trí với số nghĩa, phát hiện thiếu số thứ tự và không tự duyệt", () => {
  const testRows = [
    { sense_id: "DR-1", surface: "犬", reading: "いぬ", gloss_vi: "con chó", part_of_speech: "noun", level: "N5", source: "Test", example_ja: "犬がいる。", example_vi: "Có con chó.", collection_name: "Test", edition: "1", unit_number: "1", group_name: "A", lesson_number: "1", source_order: "1" },
    { sense_id: "DR-2", surface: "猫", reading: "ねこ", gloss_vi: "con mèo", part_of_speech: "noun", level: "N5", source: "Test", example_ja: "猫が寝る。", example_vi: "Mèo ngủ.", collection_name: "Test", edition: "1", unit_number: "1", group_name: "A", lesson_number: "1", source_order: "3" },
  ];
  const report = reconcileWordRows(testRows, {
    lessonVocab: loadPublishedLessonVocabulary(),
    sourceLabel: "unit-test",
  });
  assert.equal(report.dry_run, true);
  assert.equal(report.linguistic_approval, false);
  assert.equal(report.summary.source_rows, 2);
  assert.equal(report.summary.total_placements, 2);
  assert.equal(report.summary.unique_senses, 2);
  assert.deepEqual(report.groups[0].missing_numbers, [2]);

  // Bộ trích từ 20 bài học đã xuất bản của Hanami phải có 170 dòng và không lỗi định dạng
  const hanamiRows = buildHanamiTestWordRows();
  assert.equal(hanamiRows.length, 170);
  const hanamiReport = reconcileWordRows(hanamiRows, {
    lessonVocab: loadPublishedLessonVocabulary(),
    sourceLabel: "hanami-lessons-test",
  });
  assert.equal(hanamiReport.errors.length, 0);
  assert.equal(hanamiReport.linguistic_approval, false);
  assert.ok(hanamiReport.chunks.length >= 1);
  assert.ok(hanamiReport.chunks.every((c) => c.length <= 500));
});

test("Word sets · xuất template Hanami_Vocabulary_Template giữ cột phẳng và manifest backup kiểm tra bảng mới", async () => {
  const xlsx = await generateTemplateBuffer("vocabulary", "xlsx");
  assert.ok(xlsx.buffer.length > 0);
  const csv = (await generateTemplateBuffer("vocabulary", "csv")).buffer.toString("utf8");
  assert.ok(csv.includes("collection_name"));
  assert.ok(csv.includes("lesson_number"));
  assert.ok(csv.includes("source_order"));

  const base = {
    format: 2,
    kind: "database",
    created_at: new Date().toISOString(),
    size_bytes: 10,
    checksum_sha256: createHash("sha256").update("ok").digest("hex"),
    storage_manifest: {
      object_count: 0,
      object_bytes: 0,
      size_bytes: 10,
      scope: "encrypted-files",
      checksum_sha256: createHash("sha256").update("media").digest("hex"),
    },
    firebase_export_note: "outside",
    row_counts: Object.fromEntries(REQUIRED_TABLES.map((t) => [t, 0])),
  };
  // Bản cũ không có 2 bảng mới vẫn hợp lệ
  assert.equal(verifyBackupManifest(base).ok, true);
  const course = { ...base, row_counts: { ...base.row_counts, course_progress: 12 } };
  assert.equal(verifyBackupManifest(course).ok, false);
  assert.equal(verifyBackupManifest({ ...course, course_digest: "a".repeat(64) }).ok, true);
  // Có 1 bảng mà thiếu bảng kia phải báo lỗi
  assert.equal(
    verifyBackupManifest({ ...base, row_counts: { ...base.row_counts, word_set_placements: 3 } }).ok,
    false,
  );
  // Đủ cả 2 bảng hợp lệ
  assert.equal(
    verifyBackupManifest({
      ...base,
      row_counts: { ...base.row_counts, word_set_placements: 3, word_set_progress: 1 },
    }).ok,
    true,
  );
});
