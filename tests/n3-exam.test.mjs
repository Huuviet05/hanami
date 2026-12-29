import test from "node:test";
import assert from "node:assert/strict";
import { openAsBlob } from "node:fs";
import { shape, supplements, extraDirectory, extraSize } from "../src/features/jlpt/exam/edition.ts";
import { catalog, directory } from "../src/features/jlpt/session/catalog.ts";
import { readEntry } from "../src/features/jlpt/workbook/slice.ts";
import { openSessions, sessionBook } from "../src/features/jlpt/session/cache.ts";
import { sections } from "../src/features/jlpt/workbook/plan.ts";
import { periods, range, minutes, clock, stats, sliceSheet, validatePaper } from "../src/features/jlpt/exam/model.ts";

test("N3 mock exams only cover complete dated sets and preserve section boundaries", () => {
  assert.equal(periods.length, 29);
  assert.ok(periods.includes("2025-12"));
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
const extra = process.env.HANAMI_N3_SUPPLEMENT;

test("Shape exceptions are explicit and don't change untimed practice", () => {
  assert.deepEqual(range("2011-12", 2), [74, 101]);
  assert.deepEqual(range("2011-07", 2), [74, 101]);
  assert.deepEqual(range("2022-07", 0), [0, 34]);
  assert.deepEqual(range("2022-07", 1), [34, 72]);
  assert.deepEqual(range("2022-07", 2), [72, 100]);
  assert.equal(Object.keys(supplements).length,14);
  for (const s of periods) {
    for (const k of sections) {
      assert.equal(shape(s)[k] !== catalog[s][k], supplements[s] === k);
      if (supplements[s] === k) assert.ok(shape(s)[k] > catalog[s][k]);
    }
  }
  assert.equal(periods.reduce((sum,s) => sum + range(s,2)[1],0), 2944);
});

async function index(file, entry) {
  return JSON.parse(new TextDecoder().decode(await readEntry(file, entry)));
}

for (const patched of [false, true]) {
  test(patched ? "Complete 14 repaired exams and verify v1 choices, answer order and media" :
    "Validate 15 unmodified exams including July 2011 and July 2022",
  { skip: !pack || (patched && !extra) }, async () => {
    const file = await openAsBlob(pack);
    const original = await openSessions(file);
    const base = await index(file, directory);
    const overlay = patched && await openAsBlob(extra);
    if (overlay) assert.equal(overlay.size, extraSize);
    const changes = overlay ? await index(overlay, extraDirectory) : {};
    const book = sessionBook(name => Object.hasOwn(changes,name) ?
      readEntry(overlay, changes[name]) : readEntry(file,base[name]), shape);
    let added = 0;
    for (const period of periods.filter(s => Boolean(supplements[s]) === patched)) {
      const groups = await Promise.all(sections.map(s => book.section(period,s)));
      const rows = groups.flatMap((g,i) => g.rows.map(row => ({...row,subject:sections[i]})));
      validatePaper(rows,period);
      assert.throws(() => validatePaper([rows[0], ...rows.slice(0,-1)],period));
      assert.throws(() => validatePaper([...rows.slice(0,-1),rows.at(-2)],period), /listening/);
      assert.equal(rows.length, range(period,2)[1]);
      const keys = await Promise.all(groups.map(g => g.submit()));
      assert.equal(keys.flatMap(k => k.key).length, rows.length);
      for (const row of rows) {
        for (const name of [row.sound, ...row.images ?? []].filter(Boolean))
          assert.ok((await book.asset(name)).size > 0);
      }
      if (!patched) continue;
      const subject = supplements[period];
      const before = await original.section(period,subject);
      const oldKey = (await before.submit()).key;
      const after = groups[sections.indexOf(subject)].rows;
      const key = keys[sections.indexOf(subject)].key;
      added += after.length - before.rows.length;
      let i = 0;
      for (const [k,row] of after.entries()) {
        const old = before.rows[i];
        if (old && old.group === row.group && old.number === row.number) {
          assert.deepEqual(row,old);
          assert.equal(key[k],oldKey[i++]);
        } else if (subject === "L") {
          assert.equal(row.images.length,1);
          assert.ok(changes[row.sound] && changes[row.images[0]]);
        } else {
          assert.equal(new Set(row.options).size,4);
          if (row.group === 3) assert.ok(row.passage.includes("（" + row.number + "）"));
          if (subject === "G" && row.group === 2) assert.equal(row.prompt.split("★").length,2);
        }
      }
      assert.equal(i,before.rows.length);
    }
    assert.equal(added,patched ? 89 : 0);
  });
}
