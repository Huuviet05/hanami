import test from "node:test";
import assert from "node:assert/strict";
import seed from "../seed/LES-N5-001.json" with { type: "json" };
import t07 from "./T07.json" with { type: "json" };
import { parsePackage } from "../src/features/content/schema.ts";
import {
  advanceMistakeState,
  computeScore,
  isImeComposing,
  localDayInTimezone,
  selectDistinctQuestions,
  shuffleOptionOrder,
} from "../src/features/quiz/engine.ts";
import { generateKanaQuestions } from "../src/features/study/kana-data.ts";
import {
  formatPercent,
  mistakeItem,
  quizItemOpen,
  quizItemReviewed,
  saveAnswerInput,
  submitAttemptInput,
} from "../src/features/quiz/model.ts";

test("Sổ lỗi và bài luyện · câu đang dùng có removed=null, câu bị gỡ không còn đáp án", () => {
  for (const schema of [mistakeItem, quizItemOpen, quizItemReviewed]) {
    const flag = schema.shape.removed;
    assert.equal(flag.parse(null), false);
    assert.equal(flag.parse(false), false);
    assert.equal(flag.parse(true), true);
    assert.equal(flag.safeParse("false").success, false);
  }
  assert.equal(quizItemReviewed.shape.correct_option_id.parse(null), undefined);
  assert.equal(quizItemReviewed.shape.correct_option_id.parse("A"), "A");
});

function deterministicRng(seedNum = 42) {
  let s = seedNum;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test("QUI-02 & QUI-03 · T07 chấm theo mã cố định bất kể thứ tự hiển thị, 3/1/1 = 60%, 0 câu = Chưa có dữ liệu", () => {
  const choices = t07.choices;
  const items = seed.quiz.questions.map((q) => ({
    question_code: q.id,
    choices: q.choices,
    correct_option_id: q.correct_option_id,
    selected_option_id: choices[q.id] ?? null,
  }));
  const res = computeScore(items);
  assert.equal(res.correct, 4);
  assert.equal(res.wrong, 1);
  assert.equal(res.blank, 0);
  assert.equal(res.total, 5);
  assert.equal(res.percent, 80);
  assert.deepEqual(res.mistake_item_ids, ["q-02"]);

  // Shuffle option order does not change grading result.
  const order = shuffleOptionOrder(["A", "B", "C"], deterministicRng(7));
  assert.equal(order.length, 3);
  assert.deepEqual([...order].sort(), ["A", "B", "C"]);

  // 3 right, 1 wrong, 1 blank = 3/5 and 60%
  const mixed = computeScore(
    items.map((it) => (it.question_code === "q-01" ? { ...it, selected_option_id: null } : it)),
  );
  assert.deepEqual([mixed.correct, mixed.wrong, mixed.blank, mixed.total, mixed.percent], [3, 1, 1, 5, 60]);
  assert.equal(mixed.outcomes["q-01"], "blank");

  // Rounding to 1 decimal place
  const twoThirds = computeScore([
    { question_code: "1", choices: { A: "a", B: "b" }, correct_option_id: "A", selected_option_id: "A" },
    { question_code: "2", choices: { A: "a", B: "b" }, correct_option_id: "A", selected_option_id: "A" },
    { question_code: "3", choices: { A: "a", B: "b" }, correct_option_id: "A", selected_option_id: "B" },
  ]);
  assert.equal(twoThirds.percent, 66.7);
  assert.equal(formatPercent(twoThirds.percent, twoThirds.total), "66.7%");

  // 0 valid questions
  const empty = computeScore([]);
  assert.equal(empty.percent, null);
  assert.equal(formatPercent(empty.percent, empty.total), "Chưa có dữ liệu");
});

test("QUI-01 · yêu cầu 10 khi chỉ có 7 câu, không bao giờ lặp câu", () => {
  const pool = Array.from({ length: 7 }, (_, i) => ({ id: `q-${i + 1}` }));
  const blocked = selectDistinctQuestions(pool, 10, false, deterministicRng(1));
  assert.deepEqual(blocked, { ok: false, reason: "INSUFFICIENT_QUESTIONS", available: 7, requested: 10 });

  const allowed = selectDistinctQuestions(pool, 10, true, deterministicRng(1));
  assert.equal(allowed.ok, true);
  if (allowed.ok) {
    assert.equal(allowed.items.length, 7);
    assert.equal(new Set(allowed.items.map((x) => x.id)).size, 7);
  }

  // Deduplicates duplicate entries in source pool too
  const withDup = [...pool, pool[0], pool[1]];
  const deduped = selectDistinctQuestions(withDup, 10, true, deterministicRng(2));
  assert.equal(deduped.ok, true);
  if (deduped.ok) {
    assert.equal(deduped.items.length, 7);
  }

  const none = selectDistinctQuestions([], 5, true);
  assert.deepEqual(none, { ok: false, reason: "NO_QUESTIONS", available: 0, requested: 5 });
});

test("KAN-02 · chọn hàng K chỉ dùng chữ hàng K, không lặp phương án, báo lỗi khi quá ít lựa chọn", () => {
  const rowK = generateKanaQuestions({
    script: "hiragana",
    rows: ["ka"],
    direction: "char_to_sound",
    count: 5,
    rng: deterministicRng(9),
  });
  assert.equal(rowK.ok, true);
  if (rowK.ok) {
    assert.equal(rowK.items.length, 5);
    const allowedRomaji = new Set(["ka", "ki", "ku", "ke", "ko"]);
    const allowedChars = new Set(["か", "き", "く", "け", "こ"]);
    const seenIds = new Set();
    for (const q of rowK.items) {
      assert.ok(!seenIds.has(q.question_id));
      seenIds.add(q.question_id);
      assert.ok(allowedChars.has(q.prompt_ja));
      const vals = Object.values(q.choices);
      assert.equal(new Set(vals).size, 4);
      for (const v of vals) assert.ok(allowedRomaji.has(v));
    }
  }

  // Katakana sound -> char
  const kata = generateKanaQuestions({
    script: "katakana",
    rows: ["ka"],
    direction: "sound_to_char",
    count: 5,
    rng: deterministicRng(11),
  });
  assert.equal(kata.ok, true);
  if (kata.ok) {
    const allowedKata = new Set(["カ", "キ", "ク", "ケ", "コ"]);
    for (const q of kata.items) {
      assert.equal(q.prompt_ja, null);
      for (const v of Object.values(q.choices)) assert.ok(allowedKata.has(v));
    }
  }

  // Too few choices (row "n" only has 1 letter, row "ya" only has 3 letters)
  const tooFew = generateKanaQuestions({
    script: "hiragana",
    rows: ["ya"],
    direction: "char_to_sound",
    count: 5,
  });
  assert.equal(tooFew.ok, false);
  if (!tooFew.ok) assert.equal(tooFew.reason, "TOO_FEW_OPTIONS");

  // Insufficient count when fewer than requested
  const insuff = generateKanaQuestions({
    script: "hiragana",
    rows: ["ka"],
    direction: "char_to_sound",
    count: 10,
  });
  assert.equal(insuff.ok, false);
  if (!insuff.ok) assert.equal(insuff.reason, "INSUFFICIENT_QUESTIONS");

  // No duplicate choice values even when mixing za and da (じ/ぢ = ji, ず/づ = zu)
  const mixed = generateKanaQuestions({
    script: "hiragana",
    rows: ["za", "da"],
    direction: "char_to_sound",
    count: 8,
    allowFewer: true,
    rng: deterministicRng(13),
  });
  assert.equal(mixed.ok, true);
  if (mixed.ok) {
    for (const q of mixed.items) {
      assert.equal(new Set(Object.values(q.choices)).size, 4);
    }
  }
});

test("GRM-02 · kiểm tra cấu trúc câu trợ từ bắt buộc đủ ghi chú cho mọi phương án sai", () => {
  const validLesson = structuredClone(seed);
  validLesson.quiz.questions[1].particle = {
    sentence_ja: "水をください。",
    sentence_vi: "Cho tôi nước với ạ.",
    role_vi: "を đánh dấu tân ngữ trực tiếp.",
    distractor_notes_vi: {
      A: "に chỉ hướng hoặc thời điểm, không làm tân ngữ.",
      B: "で chỉ nơi diễn ra hành động hoặc phương tiện.",
    },
  };
  assert.ok("lessons" in parsePackage(validLesson));

  const missingNote = structuredClone(validLesson);
  delete missingNote.quiz.questions[1].particle.distractor_notes_vi.B;
  assert.match(parsePackage(missingNote).error, /thiếu lý do loại trừ.*B/);

  const badKey = structuredClone(validLesson);
  badKey.quiz.questions[1].particle.distractor_notes_vi.Z = "không hợp lệ";
  assert.match(parsePackage(badKey).error, /distractor_notes_vi\.Z/);
});

test("ERR-03 · T08 đầy đủ 6 quy tắc khắc phục lỗi và múi giờ người học", () => {
  // 1. Wrong -> needs_review, streak 0, wrong_count 1
  let s = advanceMistakeState(null, { outcome: "wrong", used_hint: false, local_day: "2026-12-26" });
  assert.deepEqual(s, {
    status: "needs_review",
    correct_day_streak: 0,
    last_correct_local_day: null,
    wrong_count: 1,
  });

  // 2. Correct #1 today (no hint) -> consolidating, streak 1
  s = advanceMistakeState(s, { outcome: "correct", used_hint: false, local_day: "2026-12-26" });
  assert.equal(s.status, "consolidating");
  assert.equal(s.correct_day_streak, 1);

  // 3. Correct #2 same day -> STILL consolidating, streak 1
  s = advanceMistakeState(s, { outcome: "correct", used_hint: false, local_day: "2026-12-26" });
  assert.equal(s.status, "consolidating");
  assert.equal(s.correct_day_streak, 1);

  // 4. Correct on next day WITH hint -> does NOT advance
  s = advanceMistakeState(s, { outcome: "correct", used_hint: true, local_day: "2026-12-27" });
  assert.equal(s.status, "consolidating");
  assert.equal(s.correct_day_streak, 1);

  // 5. Correct on next day WITHOUT hint -> resolved, streak 2
  s = advanceMistakeState(s, { outcome: "correct", used_hint: false, local_day: "2026-12-27" });
  assert.equal(s.status, "resolved");
  assert.equal(s.correct_day_streak, 2);

  // 6. Wrong again -> reopened needs_review, streak 0, wrong_count 2
  s = advanceMistakeState(s, { outcome: "wrong", used_hint: false, local_day: "2026-12-28" });
  assert.equal(s.status, "needs_review");
  assert.equal(s.correct_day_streak, 0);
  assert.equal(s.wrong_count, 2);

  // Blank also counts as failure
  s = advanceMistakeState(s, { outcome: "blank", used_hint: false, local_day: "2026-12-29" });
  assert.equal(s.status, "needs_review");
  assert.equal(s.wrong_count, 3);

  // Timezone day calculation
  const utc = "2026-12-26T20:00:00.000Z"; // 2026-12-27 03:00 in Asia/Ho_Chi_Minh, 2026-12-26 15:00 in America/New_York
  assert.equal(localDayInTimezone(utc, "Asia/Ho_Chi_Minh"), "2026-12-27");
  assert.equal(localDayInTimezone(utc, "America/New_York"), "2026-12-26");
});

test("QUI-02 · DTO trước khi nộp không chứa đáp án/lời giải và kiểm tra IME + payload validation", () => {
  const safe = quizItemOpen.parse({
    item_id: "00000000-0000-4000-8000-000000000001",
    position: 0,
    question_code: "q-01",
    level: "N5",
    topic: "Ăn uống",
    skill: "grammar",
    jlpt_group: "grammar",
    source_label: "Gọi món",
    prompt: "Điền trợ từ",
    choices: { A: "に", B: "を" },
    option_order: ["B", "A"],
    selected_option_id: null,
    answer_sequence: 0,
    correct_option_id: "B",
    explanation_vi: "SECRET",
    particle: { sentence_ja: "SECRET", sentence_vi: "SECRET", role_vi: "SECRET", distractor_notes_vi: {} },
  });
  assert.ok(!("correct_option_id" in safe));
  assert.ok(!("explanation_vi" in safe));
  assert.ok(!("particle" in safe));

  assert.equal(isImeComposing({ isComposing: true }), true);
  assert.equal(isImeComposing({ keyCode: 229 }), true);
  assert.equal(isImeComposing({ isComposing: false, keyCode: 13 }), false);

  assert.equal(
    saveAnswerInput.safeParse({
      item_id: "00000000-0000-4000-8000-000000000001",
      option_id: "A",
      sequence: 0,
    }).success,
    false,
  );
  assert.equal(submitAttemptInput.safeParse({ request_id: "" }).success, false);
});
