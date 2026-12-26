import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createCourse } from "../src/features/word-sets/course.ts";
import { sectionFor, sectionsFor } from "../src/features/word-sets/sections.ts";
import { choices, lessonQueue, readProgress } from "../src/features/word-sets/course-review.ts";

const read = name => JSON.parse(readFileSync("seed/bo-tu-vung-N5-N4-N3/" + name, "utf8"));
const index = read("mucluc.json");
const all = read("Tu-vung-N5-N4-N3.json");
const course = createCourse(index, all);

test("N3 · 63 bài chính, 3 phần tổng hợp, tra STT cũ không mất thẻ", () => {
  const units = course.contents.filter(u => u.level === "N3");
  assert.deepEqual(units.map(u => sectionsFor(u).length), [8, 9, 5, 7, 8, 1, 4, 4, 6, 8, 2, 4]);
  const sections = units.flatMap(sectionsFor);
  assert.equal(sections.length, 66);
  assert.deepEqual(sections.filter(s => s.summary).map(s => [s.from,s.to]), [[221,258],[299,310],[836,845]]);
  assert.deepEqual(sections.flatMap(s => Array.from({ length: s.to - s.from + 1 }, (_, i) => s.from + i)),
    Array.from({ length: 880 }, (_, i) => i + 1));
  assert.equal(sectionFor(units[0], 1, 18).part, 2);
  assert.equal(sectionFor(units[1], 1, 221).summary, true);
  assert.equal(sectionFor(units.at(-1), undefined, 880).part, 4);
});

test("Thẻ giáo trình · lịch hẹn FSRS bền qua lần tải lại, đến hạn trước thẻ mới", () => {
  const now = Date.parse("2026-12-27T09:00:00Z");
  const [a,b,c] = course.wordsFor(course.contents[0]);
  const result = choices(a, undefined, now);
  assert.deepEqual(result.map(x => x.label), ["Quên","Khó","Nhớ","Dễ"]);
  assert.equal(result[0].interval, "1 phút");
  const progress = readProgress(JSON.stringify({ [b.id]: choices(b, undefined, now)[0].entry, [a.id]: result[3].entry }));
  assert.equal(lessonQueue([a,b,c], progress, now).first.id, c.id);
  const due = now + 60000;
  assert.equal(lessonQueue([a,b,c], progress, due).first.id, b.id);
  assert.equal(choices(b, progress[b.id], due)[2].entry.schedule.reps, 2);
  const complete = lessonQueue([a,b], progress, now);
  assert.equal(complete.upcoming, due);
  assert.equal(complete.first, undefined);
});

test("Tất cả 62 bài khớp bản tổng và bản theo cấp, giữ nguyên id, thứ tự, cách đọc và nghĩa", () => {
  assert.equal(course.size, 2823);
  assert.equal(course.contents.length, 62);
  for (const [level, first, last, total] of [["N5", 1, 25, 1059], ["N4", 26, 50, 884], ["N3", 1, 12, 880]]) {
    const byLevel = read("levels/" + level + ".json");
    assert.equal(byLevel.length, total);
    assert.deepEqual(all.filter(x => x.level === level), byLevel);
    const units = course.contents.filter(x => x.level === level);
    assert.deepEqual(units.map(x => x.unit), Array.from({ length: last - first + 1 }, (_, i) => first + i));
    for (const u of units) {
      const file = index.find(x => x.level === level && x.unit === u.unit);
      const original = read(file.path);
      assert.deepEqual(original, byLevel.slice(u.stt_from - 1, u.stt_to));
      const published = course.wordsFor(u);
      for (const [i, term] of original.entries()) {
        const { book, unit_title_vi, source_url, ...publicFields } = term;
        assert.ok(!source_url || !Object.hasOwn(published[i], "source_url"));
        assert.equal(book, u.book);
        assert.equal(unit_title_vi, u.title_vi);
        assert.deepEqual(published[i], publicFields);
      }
    }
  }
});

test("Giữ riêng các lần xuất hiện, phần tổng hợp và dạng từ điển", () => {
  assert.deepEqual(course.search("います").filter(w => w.level === "N5" && w.unit === 11 && w.word === "います")
    .map(w => w.stt), [526, 527]);
  assert.deepEqual(course.contents.filter(u => u.matome_count).map(u => [u.unit, u.matome_count]), [[2, 38], [3, 12], [11, 10]]);
  assert.equal(course.search("#880").find(w => w.level === "N3").word, "つまり");
  for (const q of ["飾り", "かざり", "カザリ", "do trang tri", "#221"]) {
    assert.ok(course.search(q).some(t => t.id === "mimi-n3-u02-101" && t.section === "matome"), q);
  }
  assert.ok(course.search("見る").some(t => t.id === "minna-n4-u26-001"));
});

test("Không tự đánh lại số nếu dữ liệu thiếu, sai vị trí hoặc trùng mã", () => {
  assert.throws(() => createCourse(index, all.slice(1)), /Sai số/);
  assert.throws(() => createCourse(index, [...all, all[0]]), /mục từ/);
  assert.throws(() => createCourse(index, [{ ...all[0], stt: 100 }, ...all.slice(1)]), /Sai số/);
});
