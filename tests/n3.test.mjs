import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { checkLessonAudio } from "../scripts/content/lesson-audio.mjs";
import { applyReview, reviewedN3, reviewedN5 } from "../scripts/content/review.mjs";

const pack = reviewedN3();
const index = JSON.parse(readFileSync("seed/n3/media/index.json", "utf8"));
const review = JSON.parse(readFileSync("seed/n3/review/n3-v1.json", "utf8"));

test("N3 · đủ hội thoại, từ điển, mẫu câu, bài đọc và bài nghe theo từng bài", () => {
  const ids = new Set();
  for (const lesson of [...reviewedN5().approved, ...pack.approved]) {
    for (const id of [lesson.id, lesson.quiz.id, ...lesson.vocabulary.map(v => v.sense_id),
      ...lesson.grammar.map(g => g.id), ...lesson.quiz.questions.map(q => q.id)]) {
      assert.ok(!ids.has(id), id);
      ids.add(id);
    }
  }
  for (const [i, doc] of pack.approved.entries()) {
    assert.deepEqual(doc.recommended_before, i ? [pack.approved[i - 1].id] : []);
    assert.equal(doc.rights_status, "approved");
    assert.equal(pack.drafts[i].rights_status, "pending_editor_review");
    assert.equal(doc.dialogue.length, 6);
    assert.equal(doc.grammar.length, 2);
    assert.equal(doc.vocabulary.length, 8);
    assert.equal(doc.quiz.pass_min_correct, 4);
    assert.ok(doc.dialogue.every(l => l.terms.length && l.terms.every(t => l.ja.includes(t.surface))));
    assert.deepEqual(new Set(doc.dialogue.flatMap(l => l.terms.map(t => t.sense_id))),
      new Set(doc.vocabulary.map(v => v.sense_id)));
    const qs = doc.quiz.questions;
    assert.deepEqual(qs.map(q => q.jlpt_group), ["vocab", "grammar", "grammar", "reading", "listening"]);
    for (const q of qs) {
      assert.equal(q.level, "N3");
      assert.equal(new Set(Object.values(q.choices)).size, 3);
      assert.ok(q.choices[q.correct_option_id]);
    }
    const [kana, particle, grammar, reading, listening] = qs;
    const word = doc.vocabulary.find(v => v.sense_id === kana.sense_id);
    assert.equal(word.surface, kana.prompt_ja);
    assert.equal(word.reading, kana.choices[kana.correct_option_id]);
    assert.equal(particle.prompt_ja.replace("＿", particle.choices[particle.correct_option_id]), particle.particle.sentence_ja);
    assert.ok(doc.grammar.some(g => g.id === grammar.grammar_id));
    assert.ok(reading.prompt_ja.length > 20);
    assert.ok(doc.dialogue.some(l => l.audio_asset_id === listening.audio_asset_id));
    assert.equal(listening.prompt_ja, undefined);
  }
});

test("N3 · chặn thay đổi đề, sai tệp hoặc sai cấp sau duyệt", () => {
  const altered = structuredClone(pack.drafts);
  altered[5].quiz.questions[4].choices.A = "Đã đổi";
  assert.throws(() => applyReview(review, altered, index, "N3"), /N3 số 6/);
  const clips = structuredClone(index.clips);
  clips[0].sha256 = "0".repeat(64);
  assert.throws(() => applyReview(review, pack.drafts, { ...index, clips }, "N3"), /danh mục/);
  altered[0].dialogue[0].audio_asset_id = altered[1].dialogue[0].audio_asset_id;
  assert.ok(checkLessonAudio("seed/n3/media", altered, "N3").length);
  assert.ok(checkLessonAudio("seed/n3/media", pack.drafts, "N5").length);
});
