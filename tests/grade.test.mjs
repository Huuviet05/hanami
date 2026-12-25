import { test } from "node:test";
import assert from "node:assert/strict";
import { grade } from "../src/features/lesson/grade.ts";
import seed from "../seed/LES-N5-001.json" with { type: "json" };
import fixture from "./T07.json" with { type: "json" };

const items = seed.quiz.questions;

test("T07 và thứ tự lựa chọn", () => {
  const shuffled = items.map((q) => ({
    ...q,
    choices: Object.fromEntries(Object.entries(q.choices).reverse()),
  }));
  for (const qs of [items, shuffled]) {
    const result = grade(qs, fixture.choices);
    assert.equal(result.correct, fixture.expected.correct);
    assert.equal(result.percent, fixture.expected.percent);
    assert.deepEqual(result.missed, fixture.expected.mistake_item_ids);
    assert.equal(result.details[1].explanation, items[1].explanation_vi);
  }
});

test("Phân biệt sai, bỏ trống và dữ liệu không hợp lệ", () => {
  const answers = { ...fixture.choices };
  delete answers["q-01"];
  const { correct, wrong, blank, percent } = grade(items, answers);
  assert.deepEqual([correct, wrong, blank, percent], [3, 1, 1, 60]);
  assert.equal(grade(items, {}).blank, 5);
  for (const invalid of [null, [], { "q-10": "A" }, { "q-01": "X" }, { "q-01": ["A"] }]) {
    assert.equal(grade(items, invalid), null);
  }
});
