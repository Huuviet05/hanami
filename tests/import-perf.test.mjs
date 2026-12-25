import { test } from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { parseCsvBuffer } from "../src/features/content/import/parsers/csv.ts";
import { parseXlsxBuffer } from "../src/features/content/import/parsers/excel.ts";
import { parseJsonBuffer } from "../src/features/content/import/parsers/json.ts";
import { suggestColumnMapping } from "../src/features/content/import/mapping/aliases.ts";
import { applyColumnMapping } from "../src/features/content/import/mapping/apply-mapping.ts";
import { validateMappedRow } from "../src/features/content/import/validators/validate-rows.ts";
import { classifyInFileDuplicates } from "../src/features/content/import/duplicates/classify.ts";
import { exportContentItems } from "../src/features/content/export/serialize.ts";

function buildVocabRows(count) {
  return Array.from({ length: count }, (_, idx) => {
    const n = String(idx + 1).padStart(5, "0");
    return {
      id: `p-${n}`,
      item_type: "vocabulary",
      code: `VOC-${n}`,
      secondary_code: `W-${n}`,
      level: ["N5", "N4", "N3", "N2", "N1"][idx % 5],
      topic: "Tổng hợp",
      subtype: "noun",
      primary_text: `言葉${n}`,
      reading_text: "ことば",
      meaning_vi: `từ vựng số ${n}`,
      data: { part_of_speech: "noun", example_ja: "言葉を使います。", example_vi: "Tôi dùng từ." },
      audio_asset_id: null,
      image_asset_id: null,
      source: "Benchmark",
      rights_status: "pending_editor_review",
      status: "draft",
      version: 1,
      content_hash: "0".repeat(64),
      created_at: "2026-12-26T00:00:00Z",
      updated_at: "2026-12-26T00:00:00Z",
    };
  });
}

test("import/export performance benchmark (100, 500, 1000, 5000, 10000 rows)", async () => {
  const sizes = [100, 500, 1000, 5000, 10000];
  const results = [];

  for (const n of sizes) {
    const items = buildVocabRows(n);
    const tExpCsv = performance.now();
    const csvOut = await exportContentItems(items, "csv", { fileStem: `bench-${n}` });
    const expCsvMs = Math.round(performance.now() - tExpCsv);

    const tParseCsv = performance.now();
    const parsedCsv = parseCsvBuffer(new Uint8Array(csvOut.buffer), `bench-${n}.csv`);
    const parseCsvMs = Math.round(performance.now() - tParseCsv);

    const tVal = performance.now();
    const map = Object.fromEntries(
      suggestColumnMapping(parsedCsv.sheets[0].headers, "vocabulary")
        .filter((s) => s.field)
        .map((s) => [s.header, s.field]),
    );
    const mapped = applyColumnMapping(parsedCsv.sheets[0].rows, map, {}, "DuLieu", true);
    const validated = classifyInFileDuplicates(mapped.map((r) => validateMappedRow("vocabulary", r)));
    const validateMs = Math.round(performance.now() - tVal);

    assert.equal(validated.length, n);
    assert.equal(validated.filter((r) => r.status === "error").length, 0);

    let expXlsxMs = -1;
    let parseXlsxMs = -1;
    let jsonMs = -1;
    if (n <= 5000) {
      const tExpXlsx = performance.now();
      const xlsxOut = await exportContentItems(items, "xlsx", { fileStem: `bench-${n}` });
      expXlsxMs = Math.round(performance.now() - tExpXlsx);

      const tParseXlsx = performance.now();
      const parsedXlsx = await parseXlsxBuffer(new Uint8Array(xlsxOut.buffer), `bench-${n}.xlsx`, "vocabulary");
      parseXlsxMs = Math.round(performance.now() - tParseXlsx);
      assert.equal(parsedXlsx.sheets[0].total_rows, n);
    }

    const tJson = performance.now();
    const jsonOut = await exportContentItems(items, "json", { fileStem: `bench-${n}` });
    const parsedJson = parseJsonBuffer(new Uint8Array(jsonOut.buffer), `bench-${n}.json`, "vocabulary");
    jsonMs = Math.round(performance.now() - tJson);
    assert.equal(parsedJson.sheets[0].total_rows, n);

    results.push({
      rows: n,
      csv_export_ms: expCsvMs,
      csv_parse_ms: parseCsvMs,
      validate_dup_ms: validateMs,
      xlsx_export_ms: expXlsxMs,
      xlsx_parse_ms: parseXlsxMs,
      json_roundtrip_ms: jsonMs,
      heap_mb: Math.round(process.memoryUsage().heapUsed / (1024 * 1024)),
    });
  }

  console.log("BENCHMARK_RESULTS:", JSON.stringify(results));
  assert.ok(results.every((r) => r.validate_dup_ms < 15000), "validation within 15s budget");
});
