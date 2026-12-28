import assert from "node:assert/strict";
import test from "node:test";
import { advance, previewIntervals, intervalLabel } from "../src/features/cards/fsrs.ts";
import { readFileSync } from "node:fs";
import { columns, readTable, exportNotes, prepare, tsv } from "../src/features/cards/transfer.ts";
import { cloze, operation } from "../src/features/cards/operations.ts";
import { matching, initialFilters, totalCards } from "../src/features/cards/collection.ts";
import { practiceSet } from "../src/features/cards/plan.ts";
import { queue } from "../src/features/cards/model.ts";

const deck = "10000000-0000-4000-8000-000000000001";
const at = "2026-12-26T16:59:59Z";
const water = { surface: "水", reading: "みず", gloss: "nước", deck, manual: true, tags: ["N5"],
  examples: [{ ja: '「水」と言う。', vi: 'Nói "nước".' }, { ja: "水です。", vi: "Nước." }],
  cards: [{ id: deck, direction: "ja", state: "learning", due_at: at, version: 1 }] };

test("FSRS · xem 4 mốc khớp lần ghi, Quên đúng 60 giây, qua ngày vẫn giữ bước học", () => {
  let snapshot = { at, due_at: at, schedule: null };
  assert.deepEqual(previewIntervals(snapshot).slice(0, 3), ["1 phút", "5 phút 30s", "10 phút"]);
  for (const rating of [1, 3, 3, 1, 3, 4]) {
    const predicted = previewIntervals(snapshot);
    const change = advance(snapshot, rating);
    const ms = change.after.due.getTime() - Date.parse(change.at);
    if (snapshot.schedule === null) assert.equal(ms, 60000);
    assert.equal(intervalLabel(ms), predicted[rating - 1]);
    const schedule = JSON.parse(JSON.stringify(change.after));
    snapshot = { at: schedule.due, due_at: schedule.due, schedule };
  }
});

test("DEK-06 · 20 dòng, 2 lỗi, 3 trùng, 15 mới, ánh xạ không phụ thuộc vị trí cột", () => {
  const rows = Array.from({ length: 15 }, (_, i) => ["ví dụ " + i, "もじ", "文字" + i]);
  const bytes = Buffer.from(tsv([["Nghĩa", "Cách đọc", "Chữ"], ...rows, rows[0], rows[1], ["nước", "みず", "水"],
    ["", "あ", "A"], ["B", "", "び"]]));
  const sheet = readTable(bytes, "sample.tsv", true);
  const plan = prepare(sheet, sheet.mapping, [water]);
  assert.equal(plan.preview.length, 10);
  assert.equal(plan.duplicates + plan.repeated, 3);
  assert.equal(plan.rows.length - plan.duplicates, 15);
  assert.deepEqual(plan.errors.map(([line]) => line), ["20", "21"]);
  assert.equal(prepare(sheet, [0, 1, 1, -1, -1, -1], []).valid, false);
  assert.throws(() => readTable(Uint8Array.of(255), "bad.tsv", true), /UTF-8/);
  assert.throws(() => readTable(Buffer.from('a,b,c\n"unclosed'), "bad.csv", true));
  const csv = readTable(Buffer.from('\uFEFF生,なま,"sống, tươi"\r\n生,せい,học sinh'), "test.csv", false);
  const parsed = prepare(csv, csv.mapping, []);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].gloss, "sống, tươi");
});

test("DEK-07 · TSV hai chiều, không lộ lịch hoặc nhận công thức bảng tính", () => {
  const output = exportNotes([water]);
  const sheet = readTable(Buffer.from(output), "Hanami.tsv", true);
  const row = prepare(sheet, sheet.mapping, []).rows[0];
  assert.deepEqual(row.examples, water.examples);
  assert.equal(row.gloss, water.gloss);
  assert.deepEqual(row.tags, water.tags);
  assert.ok(!output.includes(at) && !output.includes(deck));
  assert.match(tsv([["=1+2"]]), /^'=/);
});

test("DEK-04 · tìm không dấu, nhãn, lọc đúng ngày theo múi giờ, luyện theo nhãn", () => {
  const filters = { ...initialFilters, q: "nuoc", tag: "N5", date: "2026-12-26", state: "learning" };
  assert.equal(totalCards(matching([water], filters, "Asia/Ho_Chi_Minh")), 1);
  assert.equal(totalCards(matching([water], filters, "Asia/Tokyo")), 0);
  const data = { decks: [{ id: deck }], notes: [water] };
  assert.equal(practiceSet(data, deck, false, "N3").length, 0);
  assert.equal(practiceSet(data, deck, false, "N5").length, 1);
});

test("DEK-05 · 2 chỗ trống độc lập, hàng đợi không có đáp án, chặn media sai", () => {
  assert.equal(cloze("[[]]"), null);
  assert.equal(cloze("[[a]][[b]][[c]]"), null);
  const { surface, cues } = cloze("[[水]]と[[火]]");
  assert.deepEqual(cues, ["［…］と火", "水と［…］"]);
  const card = queue.shape.cards.element.parse({ ...water.cards[0], deck, kind: "cloze", front: cues[0], surface, cues });
  assert.equal(card.front, cues[0]);
  assert.ok(!("surface" in card || "cues" in card));
  const payload = { action: "template", deck, revision: "c".repeat(64), kind: "audio" };
  assert.equal(operation.safeParse(payload).success, false);
  assert.equal(operation.safeParse({ ...payload, media: "https://example.org/a.wav" }).success, false);
  assert.equal(operation.safeParse({ ...payload, media: "a.wav" }).success, true);
  assert.equal(operation.safeParse({ ...payload, media: "a.wav", schedule: {} }).success, false);
});

test("TSV · tiêu đề Việt, Anh và Nhật nhập lại đúng cột, giữ nguyên nội dung và nhãn", () => {
  for (const locale of ["vi", "en", "ja"]) {
    const labels = locale === "vi" ? {} : JSON.parse(readFileSync(new URL("../src/i18n/" + locale + ".json", import.meta.url), "utf8"));
    const headers = columns.map((name) => labels[name] ?? name);
    const sheet = readTable(Buffer.from(exportNotes([water], true, headers)), "Hanami.tsv", true);
    assert.deepEqual(sheet.headers, headers);
    assert.deepEqual(sheet.mapping, [0, 1, 2, 3, 4, 5]);
    const { rows, errors } = prepare(sheet, sheet.mapping, []);
    assert.deepEqual(errors, []);
    assert.equal(rows[0].surface, water.surface);
    assert.equal(rows[0].gloss, water.gloss);
    assert.deepEqual(rows[0].examples, water.examples);
    assert.deepEqual(rows[0].tags, water.tags);
  }
});
