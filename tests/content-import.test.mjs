import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import { parseCsvBuffer } from "../src/features/content/import/parsers/csv.ts";
import { inspectXlsxZipSafety, parseXlsxBuffer } from "../src/features/content/import/parsers/excel.ts";
import { parseJsonBuffer } from "../src/features/content/import/parsers/json.ts";
import { parseImportFile, ImportParseError } from "../src/features/content/import/parsers/index.ts";
import { suggestColumnMapping } from "../src/features/content/import/mapping/aliases.ts";
import { applyColumnMapping } from "../src/features/content/import/mapping/apply-mapping.ts";
import {
  summarizeValidatedRows,
  validateLessonPackages,
  validateMappedRow,
} from "../src/features/content/import/validators/validate-rows.ts";
import {
  classifyInFileDuplicates,
  mergeDatabaseDuplicates,
} from "../src/features/content/import/duplicates/classify.ts";
import { generateTemplateBuffer } from "../src/features/content/templates/generate.ts";
import { exportContentItems, exportLessonsPackage } from "../src/features/content/export/serialize.ts";
import {
  buildSearchText,
  sanitizeSpreadsheetCell,
  stripVietnameseDiacritics,
  unsanitizeSpreadsheetCell,
} from "../src/features/content/shared/text.ts";
import lessonSeed from "../seed/LES-N5-001.json" with { type: "json" };

/** Build a tiny valid uncompressed ZIP archive (store method 0) for negative security tests. */
function buildSyntheticZip(entries) {
  const parts = [];
  const cdParts = [];
  let offset = 0;
  for (const { name, content, fakeUncompressedSize } of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const dataBuf = Buffer.from(content ?? "", "utf8");
    const uncompSize = fakeUncompressedSize ?? dataBuf.length;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt32LE(dataBuf.length, 18);
    lfh.writeUInt32LE(uncompSize, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    parts.push(lfh, nameBuf, dataBuf);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt32LE(dataBuf.length, 20);
    cd.writeUInt32LE(uncompSize, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    cdParts.push(cd, nameBuf);
    offset += 30 + nameBuf.length + dataBuf.length;
  }
  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...parts, cdBuf, eocd]));
}

test("CSV/TSV parser handles UTF-8 BOM, delimiters, quotes, newlines and leading zeros", () => {
  const csvComma = '\uFEFFsense_id,surface,reading,gloss_vi,level\r\n"0012","水","みず","nước, ""nước uống""\nngữ cảnh quán ăn","N5"\r\n';
  const parsedComma = parseCsvBuffer(Buffer.from(csvComma, "utf8"), "vocab.csv");
  assert.equal(parsedComma.format, "csv");
  assert.equal(parsedComma.sheets[0].rows[0].cells.sense_id, "0012");
  assert.equal(parsedComma.sheets[0].rows[0].cells.gloss_vi, 'nước, "nước uống"\nngữ cảnh quán ăn');

  const csvSemi = "sense_id;surface;reading;gloss_vi;level\n0005;茶;ちゃ;trà;N5\n";
  const parsedSemi = parseCsvBuffer(Buffer.from(csvSemi, "utf8"), "semi.csv");
  assert.equal(parsedSemi.sheets[0].rows[0].cells.sense_id, "0005");

  const tsv = "sense_id\tsurface\treading\tgloss_vi\tlevel\n0009\t本\tほん\tsách\tN5\n";
  const parsedTsv = parseCsvBuffer(Buffer.from(tsv, "utf8"), "words.tsv");
  assert.equal(parsedTsv.format, "tsv");
  assert.equal(parsedTsv.sheets[0].rows[0].cells.surface, "本");

  assert.throws(
    () => parseCsvBuffer(Buffer.from('a,b\n"unclosed,val', "utf8"), "bad.csv"),
    (err) => err instanceof ImportParseError && err.code === "UNCLOSED_QUOTE",
  );
  const tooManyCols = Array.from({ length: 65 }, (_, i) => `c${i}`).join(",") + "\n" + "1,".repeat(64) + "1";
  assert.throws(
    () => parseCsvBuffer(Buffer.from(tooManyCols, "utf8"), "wide.csv"),
    (err) => err instanceof ImportParseError && err.code === "TOO_MANY_COLUMNS",
  );
  const longCell = `a,b\n1,"${"x".repeat(4100)}"`;
  assert.throws(
    () => parseCsvBuffer(Buffer.from(longCell, "utf8"), "long.csv"),
    (err) => err instanceof ImportParseError && err.code === "CELL_TOO_LONG",
  );
  assert.throws(
    () => parseCsvBuffer(new Uint8Array(10 * 1024 * 1024 + 1), "big.csv"),
    (err) => err instanceof ImportParseError && err.code === "FILE_TOO_LARGE",
  );
});

test("XLSX security checks reject wrong magic, .xlsm, macros and zip bombs; flags formula cells", async () => {
  await assert.rejects(
    () => parseImportFile(new Uint8Array([1, 2, 3]), "macro.xlsm", "vocabulary"),
    (err) => err instanceof ImportParseError && err.code === "MACRO_FORMAT_BLOCKED",
  );
  await assert.rejects(
    () => parseImportFile(new Uint8Array([1, 2, 3]), "old.xls", "vocabulary"),
    (err) => err instanceof ImportParseError && err.code === "LEGACY_XLS",
  );
  assert.throws(
    () => inspectXlsxZipSafety(Buffer.from("not-a-zip-file-at-all-123456")),
    (err) => err instanceof ImportParseError && err.code === "INVALID_XLSX_MAGIC",
  );
  assert.throws(
    () => inspectXlsxZipSafety(buildSyntheticZip([{ name: "xl/vbaProject.bin", content: "macro" }])),
    (err) => err instanceof ImportParseError && err.code === "MACRO_REJECTED",
  );
  assert.throws(
    () =>
      inspectXlsxZipSafety(
        buildSyntheticZip([{ name: "xl/worksheets/sheet1.xml", content: "x", fakeUncompressedSize: 30 * 1024 * 1024 }]),
      ),
    (err) => err instanceof ImportParseError && err.code === "ZIP_BOMB_REJECTED",
  );

  // Formula cell must be flagged without executing.
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("TuVung");
  ws.addRow(["sense_id", "surface", "reading", "gloss_vi", "part_of_speech", "level"]);
  ws.addRow(["001", "水", "みず", { formula: "1+1", result: "nước" }, "noun", "N5"]);
  const buf = new Uint8Array(await wb.xlsx.writeBuffer());
  const parsed = await parseXlsxBuffer(buf, "formula.xlsx", "vocabulary");
  assert.equal(parsed.sheets[0].formula_cells, 1);
  assert.equal(parsed.sheets[0].rows[0].cells.sense_id, "001");
});

test("JSON parser rejects duplicate keys and accepts arrays, {items} and Lesson packages", () => {
  const dup = '[{"sense_id":"w1","gloss_vi":"a","gloss_vi":"b"}]';
  assert.throws(
    () => parseJsonBuffer(Buffer.from(dup, "utf8"), "dup.json", "vocabulary"),
    (err) => err instanceof ImportParseError && err.code === "INVALID_JSON",
  );

  const wrapped = JSON.stringify({ items: [{ sense_id: "w1", surface: "水", reading: "みず", gloss_vi: "nước", part_of_speech: "noun", level: "N5" }] });
  const ok = parseJsonBuffer(Buffer.from(wrapped, "utf8"), "ok.json", "vocabulary");
  assert.equal(ok.sheets[0].total_rows, 1);

  const pkg = parseJsonBuffer(Buffer.from(JSON.stringify(lessonSeed), "utf8"), "lesson.json", "lesson");
  assert.equal(pkg.lesson_packages?.length, 1);
  const checked = validateLessonPackages(pkg.lesson_packages);
  assert.equal(checked.ok, true);
  assert.equal(checked.lessons[0].status, "draft");
  assert.equal(checked.lessons[0].rights_status, "pending_editor_review");
});

test("Column mapping detects VI/EN/JA aliases, leaves ambiguous columns unmapped and skips marked example rows", () => {
  const suggestions = suggestColumnMapping(
    ["Từ vựng", "ふりがな", "Nghĩa tiếng Việt", "Cấp độ", "Cột nội bộ bất kỳ"],
    "vocabulary",
  );
  assert.equal(suggestions[0].field, "surface");
  assert.equal(suggestions[0].confidence, "high");
  assert.equal(suggestions[1].field, "reading");
  assert.equal(suggestions[1].confidence, "high");
  assert.equal(suggestions[2].field, "gloss_vi");
  assert.equal(suggestions[3].field, "level");
  assert.equal(suggestions[4].field, "");
  assert.equal(suggestions[4].confidence, "none");

  const mapped = applyColumnMapping(
    [
      { row_number: 2, cells: { Mã: "EXAMPLE-001", "Từ vựng": "水", "Cách đọc": "みず", Nghĩa: "nước" } },
      { row_number: 3, cells: { Mã: "VOC-001", "Từ vựng": "茶", "Cách đọc": "ちゃ", Nghĩa: "trà" } },
    ],
    { Mã: "sense_id", "Từ vựng": "surface", "Cách đọc": "reading", Nghĩa: "gloss_vi" },
    { level: "N5", part_of_speech: "noun" },
    "TuVung",
    true,
  );
  assert.equal(mapped[0].is_example, true);
  assert.equal(mapped[1].is_example, false);
  assert.equal(mapped[1].mapped.level, "N5");
});

test("Validation catches N6, romaji reading, duplicate quiz choices, invalid answer, particle notes and forces draft", () => {
  const badVocab = validateMappedRow("vocabulary", {
    row_number: 2,
    raw: {},
    mapped: { sense_id: "V1", surface: "水", reading: "mizu", gloss_vi: "nước", part_of_speech: "noun", level: "N6", status: "published", rights_status: "approved" },
    is_example: false,
  });
  assert.equal(badVocab.status, "error");
  assert.ok(badVocab.issues.some((i) => i.column === "level" && i.severity === "error"));
  assert.ok(badVocab.issues.some((i) => i.column === "reading" && i.severity === "error"));
  assert.ok(badVocab.issues.some((i) => i.column === "status" && i.severity === "warning"));
  assert.ok(badVocab.issues.some((i) => i.column === "rights_status" && i.severity === "warning"));

  const badQuiz = validateMappedRow("question", {
    row_number: 3,
    raw: {},
    mapped: {
      code: "Q1",
      question_type: "particle",
      level: "N5",
      prompt: "Chọn trợ từ",
      choice_a: "を",
      choice_b: "を",
      choice_c: "に",
      correct_option_id: "D",
      explanation_vi: "Giải thích",
      particle_sentence_ja: "",
      particle_sentence_vi: "",
      particle_role_vi: "",
      distractor_notes_raw: "",
    },
    is_example: false,
  });
  assert.equal(badQuiz.status, "error");
  assert.ok(badQuiz.issues.some((i) => i.column === "choices"));
  assert.ok(badQuiz.issues.some((i) => i.column === "correct_option_id"));
  assert.ok(badQuiz.issues.some((i) => i.column === "particle_role_vi"));

  const goodParticle = validateMappedRow("question", {
    row_number: 4,
    raw: {},
    mapped: {
      code: "Q2",
      question_type: "particle",
      level: "N5",
      prompt: "Chọn trợ từ",
      prompt_ja: "水＿飲みます。",
      choice_a: "を",
      choice_b: "に",
      choice_c: "で",
      correct_option_id: "A",
      explanation_vi: "を chỉ tân ngữ trực tiếp.",
      particle_sentence_ja: "水を飲みます。",
      particle_sentence_vi: "Tôi uống nước.",
      particle_role_vi: "Đánh dấu tân ngữ trực tiếp.",
      distractor_notes_raw: "B: chỉ đích đến | C: chỉ địa điểm",
    },
    is_example: false,
  });
  assert.equal(goodParticle.status, "valid");
});

test("Duplicate classification preserves homographs (生) and homophones (橋/箸), supports Vietnamese accent-insensitive search", () => {
  const rows = [
    validateMappedRow("vocabulary", { row_number: 2, raw: {}, mapped: { sense_id: "V-BRIDGE", surface: "橋", reading: "はし", gloss_vi: "cây cầu", part_of_speech: "noun", level: "N5" }, is_example: false }),
    validateMappedRow("vocabulary", { row_number: 3, raw: {}, mapped: { sense_id: "V-CHOP", surface: "箸", reading: "はし", gloss_vi: "đôi đũa", part_of_speech: "noun", level: "N5" }, is_example: false }),
    validateMappedRow("vocabulary", { row_number: 4, raw: {}, mapped: { sense_id: "V-RAW", surface: "生", reading: "なま", gloss_vi: "tươi sống", part_of_speech: "noun", level: "N4" }, is_example: false }),
    validateMappedRow("vocabulary", { row_number: 5, raw: {}, mapped: { sense_id: "V-LIFE", surface: "生", reading: "せい", gloss_vi: "sự sống", part_of_speech: "noun", level: "N3" }, is_example: false }),
    validateMappedRow("vocabulary", { row_number: 6, raw: {}, mapped: { sense_id: "V-BRIDGE", surface: "橋", reading: "はし", gloss_vi: "cây cầu", part_of_speech: "noun", level: "N5" }, is_example: false }),
  ];

  const classified = classifyInFileDuplicates(rows);
  assert.equal(classified[1].duplicate?.kind, "same_reading_diff_meaning");
  assert.equal(classified[1].status, "warning");
  assert.equal(classified[3].duplicate?.kind, "same_surface_diff_reading");
  assert.equal(classified[3].status, "warning");
  assert.equal(classified[4].duplicate?.kind, "exact_code");
  assert.equal(classified[4].status, "duplicate");

  const withDb = mergeDatabaseDuplicates(
    [
      validateMappedRow("vocabulary", { row_number: 10, raw: {}, mapped: { sense_id: "V-DB", surface: "水", reading: "みず", gloss_vi: "nước", part_of_speech: "noun", level: "N5" }, is_example: false }),
    ],
    [{ row_number: 10, match_kind: "exact_code", existing: { id: "id-1", code: "V-DB", primary_text: "水", reading_text: "みず", meaning_vi: "nước cũ", level: "N5", status: "draft", version: 1 } }],
  );
  const sum = summarizeValidatedRows(withDb);
  assert.equal(sum.duplicate_in_db, 1);

  assert.equal(stripVietnameseDiacritics("Đôi đũa"), "doi dua");
  assert.ok(buildSearchText(["水", "みず", "nước uống"]).includes("nuoc uong"));
});

test("Các mẫu dùng định dạng phù hợp và chặn CSV cho gói bài nhiều bảng", async () => {
  const types = ["vocabulary", "kanji", "grammar", "question", "dialogue", "lesson"];
  for (const t of types) {
    for (const fmt of ["xlsx", "csv", "json"]) {
      const out = await generateTemplateBuffer(t, fmt);
      assert.ok(out.buffer.length > 0, `${t}.${fmt} must be non-empty`);
      if (t === "lesson" && fmt === "csv") {
        await assert.rejects(parseImportFile(new Uint8Array(out.buffer), out.fileName, t), /Excel nhiều sheet/);
        continue;
      }
      const parsed = await parseImportFile(new Uint8Array(out.buffer), out.fileName, t);
      assert.ok(parsed.sheets.length >= 1, `${t}.${fmt} must parse back`);
      if (fmt === "xlsx") {
        const safety = inspectXlsxZipSafety(new Uint8Array(out.buffer));
        assert.ok(!safety.entries.some((e) => e.toLowerCase().includes("vba")));
      }
    }
  }
});

test("Export -> Re-import round-trip preserves leading zeros, Unicode and sanitizes formula injection (CWE-1236)", async () => {
  assert.equal(sanitizeSpreadsheetCell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(sanitizeSpreadsheetCell("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
  assert.equal(sanitizeSpreadsheetCell("-1+1"), "'-1+1");
  assert.equal(sanitizeSpreadsheetCell("@SUM(1)"), "'@SUM(1)");
  assert.equal(unsanitizeSpreadsheetCell("'=SUM(A1)"), "=SUM(A1)");

  const items = [
    {
      id: "00000000-0000-4000-8000-000000000001",
      item_type: "vocabulary",
      code: "0042",
      secondary_code: "0007",
      level: "N5",
      topic: "Ăn uống",
      subtype: "noun",
      primary_text: "水",
      reading_text: "みず",
      meaning_vi: "=1+1 nước uống",
      data: { part_of_speech: "noun", example_ja: "水をください。", example_vi: "Cho tôi nước." },
      audio_asset_id: null,
      image_asset_id: null,
      source: "Hanami",
      rights_status: "pending_editor_review",
      status: "draft",
      version: 1,
      content_hash: "0".repeat(64),
      created_at: "2026-12-26T00:00:00Z",
      updated_at: "2026-12-26T00:00:00Z",
    },
  ];

  for (const fmt of ["xlsx", "csv", "json"]) {
    const exp = await exportContentItems(items, fmt, { fileStem: "rt" });
    const parsed = await parseImportFile(new Uint8Array(exp.buffer), exp.fileName, "vocabulary");
    assert.equal(parsed.sheets[0].rows[0].cells.sense_id, "0042");
    assert.equal(parsed.sheets[0].rows[0].cells.word_code, "0007");
    if (fmt === "csv" || fmt === "xlsx") {
      assert.ok(parsed.sheets[0].rows[0].cells.gloss_vi.startsWith("'=1+1"), `${fmt} must neutralize formula`);
    }
  }

  // Multi-sheet Lesson round-trip
  const expLesson = await exportLessonsPackage([lessonSeed], "xlsx", "les-rt");
  const parsedLesson = await parseXlsxBuffer(new Uint8Array(expLesson.buffer), expLesson.fileName, "lesson");
  assert.equal(parsedLesson.lesson_packages?.length, 1);
  const check = validateLessonPackages(parsedLesson.lesson_packages);
  assert.equal(check.ok, true, check.issues[0]?.reason_vi);
});
