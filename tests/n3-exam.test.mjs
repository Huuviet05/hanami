import test from "node:test";
import assert from "node:assert/strict";
import { openAsBlob } from "node:fs";
import { shape, supplements, extraDirectory, extraSize } from "../src/features/jlpt/exam/edition.ts";
import { correctedFiles, correctedSection, errataDirectory, readingDirectory, readingFiles, sectionEdition } from "../src/features/jlpt/session/errata.ts";
import { catalog, directory } from "../src/features/jlpt/session/catalog.ts";
import { readEntry } from "../src/features/jlpt/workbook/slice.ts";
import { openSessions, sessionBook } from "../src/features/jlpt/session/cache.ts";
import { sections } from "../src/features/jlpt/workbook/plan.ts";
import { bookletItem, toggleMark } from "../src/features/jlpt/exam/answer-sheet.ts";
import { periods, range, minutes, clock, examDeadline, stats, sliceSheet, validatePaper } from "../src/features/jlpt/exam/model.ts";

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
const errata = process.env.HANAMI_N3_ERRATA;
const corrected = process.env.HANAMI_N3_CORRECTED;

test("N3 corrections only replace the reviewed sections and cannot shadow a supplement", () => {
  assert.equal(correctedFiles.length, 5);
  for (const period of periods) {
    for (const subject of sections) {
      const affected = ["2013-07/L","2016-07/G","2024-12/G"].includes(period + "/" + subject);
      assert.equal(correctedSection(period, subject), affected);
      if (affected) assert.notEqual(supplements[period], subject);
    }
  }
});

test("N3 overlay changes exactly four keys and three star positions across all 29 papers",
  { skip: !pack || !extra || !errata }, async () => {
    const [file, additions, patch] = await Promise.all([pack, extra, errata].map(p => openAsBlob(p)));
    const base = await index(file, directory);
    const changes = await index(additions, extraDirectory);
    const fixes = await index(patch, errataDirectory);
    assert.deepEqual(Object.keys(fixes).sort(), [...correctedFiles].sort());
    const old = name => changes[name] ? readEntry(additions, changes[name]) : readEntry(file, base[name]);
    const original = sessionBook(old, shape);
    const online = sessionBook(name => correctedFiles.includes(name) ? readEntry(patch, fixes[name]) : old(name), shape);
    const local = corrected && await openSessions(await openAsBlob(corrected));
    const different = [];
    let total = 0;
    for (const period of periods) {
      const items = [];
      for (const s of sections) {
        const before = await original.section(period, s);
        const after = await online.section(period, s);
        const oldKey = (await before.submit()).key;
        const key = (await after.submit()).key;
        if (local && supplements[period] !== s) {
          const offline = await local.section(period,s);
          assert.deepEqual(offline.rows, after.rows);
          assert.deepEqual((await offline.submit()).key, key);
        }
        for (const [i, row] of after.rows.entries()) {
          const prior = before.rows[i];
          const id = period + "/" + s + (i + 1);
          if (oldKey[i] !== key[i]) different.push(id);
          if (s === "G" && oldKey[i] !== key[i]) {
            const slot = period === "2016-07" ? 2 : 3;
            assert.equal(row.prompt.match(/＿+★/u)[0].length, (slot - 1) * 3 + 2);
            assert.notEqual(row.prompt, prior.prompt);
            assert.equal(row.prompt.replace("★", "＿"), prior.prompt.replace("★", "＿"));
            assert.deepEqual({...row, prompt:prior.prompt}, prior);
          } else assert.deepEqual(row, prior);
          items.push({...row, subject:s});
        }
      }
      validatePaper(items, period);
      total += items.length;
    }
    assert.equal(total, 2944);
    assert.deepEqual(different.sort(), ["2013-07/L6","2016-07/G14","2016-07/G15","2024-12/G18"]);
  });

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

test("Revised reading is scoped to December 2020 and never replaces the listening supplement", () => {
  const v4 = periods.flatMap(p => sections.filter(s => sectionEdition(p, s) === 4).map(s => p + "/" + s));
  assert.deepEqual(v4, ["2020-12/R"]);
  assert.equal(supplements["2020-12"], "L");
  assert.equal(sectionEdition("2023-07", "G"), 1);
});

const reading = process.env.HANAMI_N3_READING;
const revised = process.env.HANAMI_N3_REVISED;
test("December 2020 scan revision keeps the three matching texts and both original lookup tables",
  { skip: !pack || !reading || !revised }, async () => {
    const file = await openAsBlob(reading);
    const changes = await index(file, readingDirectory);
    assert.deepEqual(Object.keys(changes), readingFiles);
    const part = async name => readEntry(file, changes[name]);
    const group = await sessionBook(part).section("2020-12", "R");
    const old = await (await openSessions(await openAsBlob(pack))).section("2020-12", "R");
    const local = await (await openSessions(await openAsBlob(revised))).section("2020-12", "R");
    assert.deepEqual(local.rows, group.rows);
    const keys = (await group.submit()).key;
    assert.deepEqual((await local.submit()).key, keys);
    const before = (await old.submit()).key;
    assert.equal(keys.filter((key, i) => key !== before[i]).length, 9);
    assert.equal(new Set(group.rows.map(row => row.passage)).size, 8);
    for (const [i, row] of group.rows.entries()) {
      if ([0,1,3].includes(i)) assert.deepEqual(row, old.rows[i]);
      else assert.notEqual(row.passage, old.rows[i].passage);
      assert.equal(row.number, i+1);
      assert.equal(row.id, old.rows[i].id);
      assert.equal(new Set(row.options).size, 4);
      assert.doesNotMatch(JSON.stringify(row), /Correct answer|protected|<script|"key"/i);
    }
    for (const row of group.rows.slice(-2)) {
      assert.equal(row.tables.length, 2);
      assert.equal(row.tables[0].length, 7);
      assert.equal(row.tables[1].length, 4);
      assert.equal(row.tables[1].at(-1).at(-1)[1], 2);
    }
    const damaged = new Blob([await file.slice(0,-1).arrayBuffer(), "X"]);
    await assert.rejects(index(damaged, readingDirectory));
  });

test("N3 answer sheet · combined reading numbers match the paper, leaving archive IDs untouched",()=>{
  for(const period of periods) {
    const {V,G,R}=shape(period);
    const first={index:V+G,subject:"R",group:1,number:1};
    const last={index:V+G+R-1,subject:"R",group:4,number:R};
    assert.deepEqual(bookletItem(first,period),{...first,group:4,number:G+1});
    assert.deepEqual(bookletItem(last,period),{...last,group:7,number:G+R});
    assert.equal(first.group,1);
    assert.equal(last.number,R);
    const audio={index:V+G+R+6,subject:"L",group:2,number:1};
    assert.equal(bookletItem(audio,period),audio);
  }
});

test("N3 answer sheet · filling, changing and clearing use section offsets without losing other answers",()=>{
  const sheet={marks:[2,0,3],pos:36,flags:[36]};
  const first=toggleMark(sheet,1,4);
  assert.deepEqual(first,[2,4,3]);
  assert.deepEqual(toggleMark({...sheet,marks:first},1,2),[2,2,3]);
  assert.deepEqual(toggleMark({...sheet,marks:first},1,4),sheet.marks);
  assert.deepEqual(sheet,{marks:[2,0,3],pos:36,flags:[36]});
});

test("N3 clock · slow paper preparation and slow reads do not distort the same server deadline",()=>{
  const run={deadline:"2027-01-01T04:30:00Z",now:"2027-01-01T04:00:00Z"};
  const target=1800000+2100;
  assert.equal(examDeadline(run,0,2200,{before:2000,after:0}),target);
  assert.equal(examDeadline(run,2000,4200,{before:0,after:2000}),target);
  assert.equal(examDeadline(run,2000,2200),target);
  assert.equal(examDeadline(run,2000,2200,{before:300,after:0}),target);
  assert.equal(examDeadline({...run,now:run.deadline},1802000,1802200),target);
});
