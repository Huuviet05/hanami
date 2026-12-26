import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { reviewedN5 } from "./review.mjs";

export function checkLearner(account) {
  if (account?.role !== "learner" || !/^[a-f0-9-]{36}$/.test(account.id) ||
      account.email !== "n5-run-" + account.id + "@example.invalid")
    throw Error("Chỉ cho phép tài khoản học viên kiểm thử tạm thời.");
}

export function noKeys(value, docs) {
  // Grammar has a public explanation_vi too. Look for the private texts and quiz keys.
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (/correct_option_id|distractor_notes_vi/.test(text)
      || docs.some(d => d.quiz.questions.some(q => text.includes(q.explanation_vi))))
    throw Error("Dữ liệu trước khi nộp có đáp án hoặc lời giải");
}

// Only the operator's disposable learner is allowed to write practice data.
export async function exerciseLessons(db, { approved } = reviewedN5()) {
  async function rpc(name, params = {}) {
    const { data, error } = await db.rpc(name, params);
    if (error) throw Error(name + " " + error.code + " " + error.message.slice(0, 80));
    return data;
  }
  checkLearner(await rpc("current_account"));
  const level = approved[0].level;
  const ids = new Set(approved.map(l => l.id));
  const refs = await rpc("references_for_study");
  noKeys(refs, approved);
  assert.deepEqual(await rpc("list_cms_revisions"), []);
  for (const lesson of approved) {
    const item = refs.find(r => r.code === lesson.id);
    assert.ok(item && item.lines.length === lesson.dialogue.length &&
      item.words.length === lesson.vocabulary.length && item.grammar.length === lesson.grammar.length);
  }
  const available = async payload => (await rpc("question_bank_count", { payload })).available;
  assert.ok(await available({ mode: "quick", level }) >= 50);
  assert.ok(await available({ mode: "particle", level }) >= 10);
  const catalog = async () => (await rpc("catalog")).filter(d => ids.has(d.lesson_id));
  const before = await catalog();
  assert.equal(before.length, 10);
  for (const doc of approved) {
    if (before.some(b => b.lesson_id === doc.id && b.completed)) continue;
    const first = await rpc("start_lesson", { code: doc.id });
    const read = attempt_id => rpc("read_attempt", { attempt_id });
    const opened = await read(first);
    noKeys(opened.questions, [doc]);
    for (const q of opened.questions) {
      assert.ok(!["answer", "note", "explanation_vi", "particle"].some(key => Object.hasOwn(q, key)));
    }
    assert.equal(opened.questions.length, 5);
    assert.deepEqual(opened.questions.map(q => q.audio_asset_id).filter(Boolean).sort(),
      doc.quiz.questions.map(q => q.audio_asset_id).filter(Boolean).sort());
    assert.equal(opened.title, doc.title_vi);
    let version = opened.version;
    async function save(step_no, position_no, read_line, sense) {
      const result = await rpc("save_bookmark", {
        attempt_id: first, expected: version, step_no, position_no, read_line, sense,
      });
      assert.equal(result, ++version);
    }
    for (const [i, line] of doc.dialogue.entries()) await save(0, i, line.id, null);
    const term = doc.dialogue.flatMap(l => l.terms)[0];
    await save(1, 0, null, term.sense_id);
    const resume = await rpc("start_lesson", { code: doc.id });
    assert.equal(resume, first);
    assert.equal((await read(resume)).seen.length, doc.dialogue.length);
    async function grade(attempt_id, score) {
      const answers = Object.fromEntries(doc.quiz.questions.map((q, i) => [q.id,
        i < score ? q.correct_option_id : Object.keys(q.choices).find(k => k !== q.correct_option_id)]));
      const payload = { attempt_id, request_id: randomUUID(), answers };
      const result = await rpc("grade_attempt", { payload });
      assert.equal(result.result?.correct, score);
      assert.equal(result.result.lesson_completed, score >= 4);
      assert.ok((await rpc("grade_attempt", { payload })).replayed);
    }
    if (doc.id === approved[1].id) {
      await grade(first, 3);
      const retry = await rpc("retry_lesson", { code: doc.id });
      assert.notEqual(retry, first);
      await grade(retry, 4);
      assert.equal((await read(first)).score, 3);
    } else {
      await grade(first, 5);
    }
  }
  assert.equal((await catalog()).filter(x => x.completed).length, 10);
  console.log("PASS catalog, references, 10 completed lessons, 3/5 then 4/5 and idempotent grading");
}
