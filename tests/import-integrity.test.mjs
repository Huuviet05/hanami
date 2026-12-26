import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import ExcelJS from "exceljs";
import { exportContentItems, exportLessonsPackage } from "../src/features/content/export/serialize.ts";
import { parseXlsxBuffer } from "../src/features/content/import/parsers/excel.ts";
import { validateLessonPackages } from "../src/features/content/import/validators/validate-rows.ts";

import { readExportPages } from "../src/features/content/export/read-pages.ts";
import { importPlan } from "../src/features/content/import/duplicates/plan.ts";

const seed = new URL("../seed/", import.meta.url);
const lessons = await Promise.all((await readdir(seed)).filter(n => /^LES-N5-.*\.json$/.test(n))
  .map(async n => JSON.parse(await readFile(new URL(n, seed), "utf8"))));

test("Excel giữ nguyên 10 bài, câu trợ từ, cách viết tiếng Nhật và tệp của câu hỏi", async () => {
  const original = structuredClone(lessons);
  assert.equal(original.length, 10);
  const q = original[0].quiz.questions[0];
  q.image_asset_id = "Q-01.png";
  q.audio_asset_id = "Q-01.mp3";
  const file = await exportLessonsPackage(original, "xlsx", "lessons");
  const parsed = await parseXlsxBuffer(file.buffer, file.fileName, "lesson");
  const result = validateLessonPackages(parsed.lesson_packages);
  assert.equal(result.ok, true, result.issues[0]?.reason_vi);
  assert.deepEqual(result.lessons, original);
});



function pageOf(total, page) {
  return {
    total, snapshot: "v1",
    items: Array.from({ length: Math.min(100, total - (page - 1) * 100) }, (_, i) => ({
      id: `12345678-0000-4000-8000-${String(page * 100 + i).padStart(12, "0")}`,
      code: "V-" + page + "-" + i, item_type: "vocabulary", secondary_code: null, level: "N5",
      topic: "Mẫu", subtype: null, primary_text: "水", reading_text: "みず", meaning_vi: "nước",
      data: {}, audio_asset_id: null, image_asset_id: null, source: "test", created_at: "", updated_at: "",
      rights_status: "pending_editor_review", status: "draft", version: 1, content_hash: "a".repeat(64),
    })),
  };
}

test("Xuất đủ 5.001 và 10.000 dòng, chặn trang hỏng, trùng, thiếu hoặc đổi phiên bản", async () => {
  for (const n of [0, 103, 5001, 10000]) {
    assert.equal((await readExportPages(async p => pageOf(n, p))).length, n);
  }
  for (const bad of [null, pageOf(250, 1), pageOf(249, 2), { ...pageOf(250, 2), snapshot: "v2" },
    { ...pageOf(250, 2), items: [] }]) {
    await assert.rejects(readExportPages(async p => p === 2 ? bad : pageOf(250, p)));
  }
  await assert.rejects(readExportPages(async () => pageOf(1, 1), []));
});

test("Kế hoạch nhập phân biệt bỏ qua, cập nhật và giữ riêng các mã trùng", () => {
  const rows = [{ normalized: { code: "A" } }, { normalized: { code: "B" }, duplicate: { kind: "exact_content" } }];
  assert.deepEqual(importPlan(rows, "skip"), { create: 1, update: 0, skip: 1, conflict: "" });
  assert.equal(importPlan(rows, "create_new").create, 2);
  rows[1].normalized.code = "A";
  assert.ok(importPlan(rows, "update_draft").conflict);
});
test("Excel từ chối khóa trùng, dòng mồ côi và đích tài nguyên sai trước khi ghép bài", async () => {
  const file = await exportLessonsPackage(lessons.slice(0, 1), "xlsx", "lesson");
  for (const [sheet, column, change] of [
    ["LuaChon", "option_key", r => { r[3] = "Một phương án khác"; }],
    ["TuVung", "lesson_id", r => { r[0] = "LES-N5-999"; }],
    ["LuaChon", "question_id", r => { r[1] = "Q-999"; }],
    ["LienKet", "source_id", r => { r[2] = "S-999"; }],
    ["TaiNguyen", "target_id", r => r.push(lessons[0].id, "Q-999", "image", "q.png")],
  ]) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(file.buffer);
    const ws = wb.getWorksheet(sheet);
    const row = ws.getRow(2).values.slice(1);
    change(row);
    const line = ws.addRow(row).number;
    const data = await wb.xlsx.writeBuffer();
    await assert.rejects(parseXlsxBuffer(data, file.fileName, "lesson"),
      err => err.message.includes(sheet) && err.message.includes(column) && err.message.includes("dòng " + line));
  }
});

test("CSV nhiều loại giữ đầy đủ cột riêng và loại của từng dòng", async () => {
  const base = { level: "N5", meaning_vi: "nước", primary_text: "水", source: "Mẫu", data: {} };
  const out = await exportContentItems([
    { ...base, code: "V01", item_type: "vocabulary" },
    { ...base, code: "K01", item_type: "kanji", data: { han_viet: "Thủy" } },
  ], "csv");
  const csv = out.buffer.toString();
  for (const label of ["item_type", "vocabulary", "kanji", "han_viet", "Thủy", "V01", "K01"])
    assert.ok(csv.includes(label), label);
});
