import test from "node:test";
import assert from "node:assert/strict";
import { openAsBlob } from "node:fs";
import { openSessions } from "../src/features/jlpt/session/cache.ts";
import { sections } from "../src/features/jlpt/workbook/plan.ts";
import { periods, range, minutes, clock, stats, sliceSheet, validatePaper } from "../src/features/jlpt/exam/model.ts";

test("N3 mock exams only cover complete dated sets and preserve section boundaries", () => {
  assert.equal(periods.length, 13);
  assert.ok(!periods.includes("2025-12"));
  assert.deepEqual(minutes, [30, 70, 40]);
  assert.deepEqual(range("2024-12", 1), [35, 73]);
  assert.deepEqual(range("2019-12", 2), [74, 102]);
  assert.equal(clock(4200), "70:00");
  assert.equal(clock(0.8), "00:01");
  assert.equal(clock(-1), "00:00");
  const sheet = sliceSheet({ period: "2024-12", stage: 1, pos: 71, marks: Array(101).fill(0), flags: [0,35,72,73] });
  assert.deepEqual(sheet.flags,[35,72]);
  assert.equal(sheet.marks.length,38);
});

test("N3 mock scores distinguish wrong from blank without changing saved answers", () => {
  const marks = Object.freeze([1, 3, 0, 4]);
  const result = stats(marks, [1, 2, 2, 4], [0,1,2,3].map(index => ({index})));
  assert.deepEqual(result, { correct:2, wrong:[{index:1}], blank:[{index:2}] });
});

const pack = process.env.HANAMI_N3_SESSIONS;
test("Every enabled N3 exam has complete reading passages, distinct prompts, 28 recordings and a matching key",
  { skip: !pack }, async () => {
    const book = await openSessions(await openAsBlob(pack));
    for (const period of periods) {
      const groups = await Promise.all(sections.map(s => book.section(period,s)));
      const rows = groups.flatMap((g,i) => g.rows.map(row => ({...row,subject:sections[i]})));
      validatePaper(rows);
      assert.throws(() => validatePaper([...rows, rows[0]]), /Duplicate/);
      assert.throws(() => validatePaper(rows.filter(row => row.subject !== "R")), /passage/);
      assert.equal(rows.length, range(period,2)[1]);
      const keys = await Promise.all(groups.map(g => g.submit()));
      assert.equal(keys.flatMap(k => k.key).length, rows.length);
      assert.equal(new Set(rows.filter(row => row.sound).map(row => row.sound)).size, 28);
    }
  });
