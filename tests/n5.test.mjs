import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { join } from "node:path";
import { checkLessonAudio, inspectLessonWave } from "../scripts/content/lesson-audio.mjs";
import { analyzeContentFile } from "../scripts/content/validate.mjs";

const lessons = Array.from({ length: 10 }, (_, i) =>
  JSON.parse(readFileSync("seed/LES-N5-" + String(i + 1).padStart(3, "0") + ".json", "utf8")));
const index = JSON.parse(readFileSync("seed/media/index.json", "utf8"));
const media = "seed/media";
const first = lessons[0].dialogue[0];

test("N5 · liên kết bài, cách đọc từ biến đổi và câu hỏi theo đúng ngữ cảnh", () => {
  const seen = new Set();
  for (const lesson of lessons) {
    assert.equal(lesson.level, "N5");
    assert.ok(lesson.source.includes(index.engine));
    assert.ok(!seen.has(lesson.id));
    for (const before of lesson.recommended_before ?? []) assert.ok(seen.has(before));
    seen.add(lesson.id);
    const words = new Map(lesson.vocabulary.map(v => [v.sense_id, v]));
    for (const line of lesson.dialogue) {
      for (const term of line.terms) {
        const base = words.get(term.sense_id);
        assert.ok(base && line.ja.includes(term.surface));
        if (term.surface !== base.surface) assert.match(term.reading, /^[ぁ-ゖァ-ヺー]+$/);
      }
    }
    const questions = lesson.quiz.questions;
    assert.equal(questions.length, 5);
    assert.equal(lesson.quiz.pass_min_correct, 4);
    assert.equal(questions.filter(q => q.particle).length, 1);
    for (const q of questions) {
      assert.equal(q.topic, lesson.topic);
      assert.equal(q.level, lesson.level);
      assert.equal(new Set(Object.values(q.choices)).size, 3);
      if (q.skill === "comprehension") {
        assert.ok(q.prompt_ja);
        for (const sentence of q.prompt_ja.split(" ")) assert.ok(lesson.dialogue.some(d => d.ja === sentence));
      }
      if (q.particle) {
        assert.equal(q.prompt_ja.replace("＿", q.choices[q.correct_option_id]), q.particle.sentence_ja);
        assert.deepEqual(Object.keys(q.particle.distractor_notes_vi).sort(),
          Object.keys(q.choices).filter(k => k !== q.correct_option_id).sort());
      }
    }
  }
});

test("N5 · đối chiếu 52 bản WAV với lời thoại, phát hiện tệp nhầm và câu đã sửa", () => {
  assert.deepEqual(checkLessonAudio(media, lessons, "N5"), []);
  const changed = structuredClone(lessons);
  changed[0].dialogue[0].ja += "。";
  changed[0].dialogue[1].audio_asset_id = first.audio_asset_id;
  const errors = checkLessonAudio(media, changed, "N5");
  assert.ok(errors.some(e => e.startsWith("LES-N5-001/s-01")));
  assert.ok(errors.some(e => e.startsWith("LES-N5-001/s-02")));
  const missing = structuredClone(lessons[0]);
  missing.dialogue[0].audio_asset_id = "absent.wav";
  assert.equal(analyzeContentFile(JSON.stringify(missing), { mediaDir: media }).summary.missing_audio, 1);
  const wav = readFileSync(join(media, "lesson-audio", first.audio_asset_id));
  assert.throws(() => inspectLessonWave(wav.subarray(0, -5)), /kích thước WAV/);
  wav.fill(0, wav.indexOf("data") + 8);
  assert.throws(() => inspectLessonWave(wav), /im lặng/);
});

test("N5 · giữ cách đọc theo ngữ cảnh của góc đường, câu hỏi, giờ và số đếm", () => {
  function kana(lesson, line) {
    const id = lessons[lesson - 1].dialogue[line - 1].audio_asset_id;
    return index.clips.find(c => c.file === id).reading.replace(/[^ァ-ヶー]/g, "");
  }
  assert.match(kana(4, 3), /カドオミギニ/);
  assert.match(kana(5, 2), /サンゼンエン/);
  assert.match(kana(6, 1), /ナンジ/);
  assert.match(kana(6, 4), /ジュウイチジヨンジュウゴフン/);
  assert.match(kana(7, 4), /サンバンセン/);
  assert.match(kana(9, 1), /ナンデスカ/);
  assert.match(kana(10, 4), /シブヤエキノヒガシグチ/);
});
