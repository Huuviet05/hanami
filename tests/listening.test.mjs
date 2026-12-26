import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { reviewedN3 } from "../scripts/content/review.mjs";
import { courseFor, isCourse } from "../src/features/listening/course.ts";
import { plan, frame, validRange, cueAt } from "../src/features/listening/timeline.ts";

const settings = { rate: 1, repeat: 3, gap: 1, mode: "listen" };
const range = { a: 4, b: 7 };
const starts = [0, 5, 12.5, 15];

test("MED-03/04 · mốc câu, lặp đúng A–B, không nghỉ sau lượt cuối", () => {
  assert.equal(cueAt(starts, 12.499), 1);
  assert.equal(cueAt(starts, 12.5), 2);
  const slices = plan(starts, range, settings);
  assert.deepEqual(slices.map(s => [s.at, s.start, s.end]), [[0,4,7], [4,4,7], [8,4,7]]);
  assert.equal(frame(slices, 3, 1).phase, "gap");
  assert.equal(frame(slices, 4, 1).position, 4);
  assert.equal(frame(slices, 10, 1).turn, 3);
  assert.equal(frame(slices, 11, 1), null);
  for (const [a, b] of [[-1,2], [0,0], [2,1], [0,16], [NaN,4], [1,Infinity]]) {
    assert.equal(validRange({ a, b }, 15), false);
    assert.deepEqual(plan(starts, { a, b }, settings), []);
  }
  for (const invalid of [{ rate: 0.49 }, { rate: 1.51 }, { repeat: 0 }, { repeat: 11 }, { repeat: 1.2 }, { gap: -1 }])
    assert.deepEqual(plan(starts, range, { ...settings, ...invalid }), []);
});

test("MED-05 · thời gian nhại tính theo tốc độ, nói đuổi liền mạch", () => {
  const options = { ...settings, repeat: 1, rate: 0.5 };
  const echo = plan(starts, range, { ...options, mode: "echo" });
  assert.deepEqual(echo.map(s => [s.at, s.soundEnd, s.echoEnd]), [[0,2,4], [4,8,12]]);
  assert.equal(frame(echo, 2, options.rate).phase, "echo");
  assert.equal(frame(echo, 3, options.rate).position, 5);
  const shadow = plan(starts, range, { ...options, mode: "shadow" });
  assert.equal(shadow.length, 1);
  assert.equal(frame(shadow, 3, options.rate).position, 5.5);
  assert.equal(frame(shadow, 6, options.rate), null);
});

test("Lộ trình N3 · đủ 5 chặng, không thêm bài ẩn và ưu tiên bài đang học", () => {
  const entries = Array.from({ length: 10 }, (_, i) => ({
    lesson_id: "LES-N3-" + String(i + 1).padStart(3, "0"), level: "N3", completed: i === 0, active: i === 4,
  }));
  const course = courseFor(entries);
  assert.equal(course.groups.length, 5);
  assert.ok(course.groups.every(g => g.items.length === 2));
  assert.deepEqual(new Set(course.lessons), new Set(entries));
  assert.ok(entries.every(e => isCourse(e.lesson_id)));
  assert.equal(course.next, entries[4]);
  assert.equal(course.done, 1);
  const subset = courseFor([entries[0], entries[1], { lesson_id: "LES-N5-001", level: "N5" }]);
  assert.deepEqual(subset.lessons, entries.slice(0, 2));
  assert.equal(subset.next, entries[1]);
  assert.equal(courseFor(entries.slice(0, 1)).next, undefined);
  for (const id of ["LES-N5-001", "LES-N3-011", "LES-N3-000", undefined]) assert.equal(isCourse(id), false);
});

test("CMS · 50 câu luyện N3 khớp đúng 10 bản v1, 30 đoạn nghe riêng biệt, giữ nguyên đề cũ", () => {
  const batch = JSON.parse(readFileSync("seed/n3/practice/n3-v1.json", "utf8"));
  const digest = createHash("sha256").update(JSON.stringify(batch)).digest("hex");
  const sql = readdirSync("supabase/migrations").find(s => s.endsWith("_n3_practice.sql"));
  for (const file of ["supabase/migrations/" + sql, "src/app/quan-tri/hoc-lieu/luyen-n3/page.tsx"])
    assert.ok(readFileSync(file, "utf8").includes(digest));
  const { approved } = reviewedN3();
  assert.equal(batch.length, 10);
  const ids = new Set(), audio = new Set();
  for (const [i, lesson] of approved.entries()) {
    const { code, revision, questions } = batch[i];
    assert.equal(code, lesson.id);
    assert.equal(revision, lesson.revision);
    assert.equal(lesson.quiz.questions.length, 5);
    assert.deepEqual(questions.map(q => q.jlpt_group), ["vocab","grammar","reading","listening","listening"]);
    for (const [n, q] of questions.entries()) {
      assert.equal(q.id, "n3-" + code.slice(-3) + "-p" + (n + 1));
      assert.deepEqual(Object.keys(q.choices), ["A", "B", "C"]);
      assert.equal(new Set(Object.values(q.choices).map(x => x.trim()).filter(Boolean)).size, 3);
      assert.ok(q.choices[q.correct_option_id] && q.prompt.trim() && q.explanation_vi.trim());
      if (q.jlpt_group === "listening") {
        assert.ok(q.audio_asset_id);
        assert.equal(q.prompt_ja, undefined);
      } else assert.ok(q.prompt_ja.trim());
    }
    for (const q of [...questions, ...lesson.quiz.questions]) {
      ids.add(q.id);
      if (q.audio_asset_id) {
        assert.ok(lesson.dialogue.some(x => x.audio_asset_id === q.audio_asset_id));
        audio.add(q.audio_asset_id);
      }
    }
  }
  assert.equal(ids.size, 100);
  assert.equal(audio.size, 30);
});
