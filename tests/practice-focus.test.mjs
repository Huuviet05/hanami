import test from "node:test";
import assert from "node:assert/strict";
import { practiceGuide, practiceWindow, rankTopics } from "../src/features/quiz/recommendations.ts";

const row = (topic, correct, total) => ({ topic, correct, total, percent: null });
const pool = (topic, count = 5, level = "N5") => ({ topic, count, level });
const filters = { ...practiceWindow, skill: null, topic: null, mode: null };

test("PLN-07 · require five graded items and sort by exact accuracy before sample size", () => {
  const scores = [row("A", 0, 4), row("B", 2, 6), row("C", 3, 9), row("D", 334, 1001), row("E", 0, 5)];
  const bank = scores.map(score => pool(score.topic));
  const result = rankTopics(scores, bank, "N5");
  assert.deepEqual(result.map(r => r.topic), ["E", "C", "B", "D"]);
  assert.deepEqual(rankTopics([...scores].reverse(), bank, "N5"), result);
  assert.deepEqual(result[0], { topic: "E", level: "N5", available: 5, correct: 0, total: 5 });
});

test("PLN-07 · prefer target then closest available level, break ties toward the easier one", () => {
  const scores = [row("A", 2, 6), row("B", 4, 10), row("C", 5, 5)];
  const bank = [pool("A", 1, "N3"), pool("A"), pool("B", 4, "N2"), pool("B", 3, "N4"), pool("C")];
  const rows = rankTopics(scores, bank, "N3");
  assert.deepEqual(rows.map(r => [r.level, r.available]), [["N3", 1], ["N4", 3], ["N5", 5]]);
  assert.deepEqual(rankTopics(scores, [...bank].reverse(), "N3"), rows);
});

test("PLN-07 · exclude unpublished, empty and invalid topics, never pad short sets", () => {
  const scores = [row("gone", 0, 6), row("empty", 0, 8), row("open", 1, 7), row("bad", 10, 9), row(" ", 0, 6)];
  const result = rankTopics(scores, [pool("empty", 0), pool("open", 2), pool("bad"), pool(" ")], "N5");
  assert.deepEqual(result, [{ topic: "open", correct: 1, total: 7, level: "N5", available: 2 }]);
});

test("PLN-07 · isolate 14-day first attempts without hints and distinguish missing history from service errors", () => {
  const bank = [pool("A")];
  const eligible = [row("A", 1, 5)];
  assert.deepEqual(practiceWindow, { days: 14, include_retry: false, include_hinted: false });
  const guide = (by_topic, extra = {}) => practiceGuide({ filters: { ...filters, ...extra }, by_topic }, bank, "N5").kind;
  assert.equal(guide(eligible), "topics");
  assert.equal(guide([]), "empty");
  assert.equal(guide([row("A", 0, 4)]), "empty");
  assert.equal(guide([row("B", 1, 6)]), "unavailable");
  assert.equal(practiceGuide(null, bank, "N5").kind, "error");
  for (const invalid of [{ days: 30 }, { include_hinted: true }, { include_retry: true }, { skill: "vocab" }]) {
    assert.equal(guide(eligible, invalid), "error");
  }
});
