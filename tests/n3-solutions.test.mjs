import test from "node:test";
import assert from "node:assert/strict";
import { openAsBlob } from "node:fs";
import { shape, extraDirectory } from "../src/features/jlpt/exam/edition.ts";
import { sheetGroups } from "../src/features/jlpt/exam/answer-sheet.ts";
import { periods } from "../src/features/jlpt/exam/model.ts";
import { errataDirectory, readingDirectory, sectionEdition } from "../src/features/jlpt/session/errata.ts";
import { directory } from "../src/features/jlpt/session/catalog.ts";
import { readEntry } from "../src/features/jlpt/workbook/slice.ts";
import { sessionBook } from "../src/features/jlpt/session/cache.ts";
import { sections } from "../src/features/jlpt/workbook/plan.ts";
import { blocks, layout, names } from "../src/features/jlpt/coach/plan.ts";
import { kinds } from "../src/features/jlpt/review/breakdown.ts";
import { filterErrors, rowKey } from "../src/features/jlpt/review/filters.ts";
import { exampleText, solutionFile, solutionDirectory, matches, parseSolutions } from "../src/features/jlpt/review/solutions.ts";

test("N3 solutions require a submitted, keyed paper and a matching answer sheet", () => {
  assert.equal(exampleText("Ví dụ (Nhấp để hiển thị)\nNguồn"), "Ví dụ\nNguồn");
  assert.equal(exampleText("(nhấn mạnh) (Bấm để hiện)"), "(nhấn mạnh)");
  const run = { status: "done", period: "2020-12", key: [2] };
  const row = { id:"test", subject:"R", number:1, key:2, source:"hanami", reason:"Lời giải thử" };
  const bytes = (...rows) => new TextEncoder().encode(JSON.stringify(rows)).buffer;
  for (const status of ["running", "break", "incident", "abandoned"])
    assert.throws(() => solutionFile({...run, status}));
  assert.throws(() => solutionFile({...run, key:undefined}));
  assert.throws(() => parseSolutions(run, bytes(row, row)));
  assert.throws(() => parseSolutions(run, bytes({...row, key:3})));
  assert.throws(() => parseSolutions(run, bytes({...row, reason:" "})));
  assert.equal(solutionFile(run), "2020-12.1.json");
  assert.equal(solutionFile({...run,edition:4}), "2020-12.4.json");
  assert.equal(matches(parseSolutions(run,bytes(row))[0], {...row, number:2}), false);
});

test("N3 notebook filters keep a blank distinct from a wrong response and isolate selection by exam", () => {
  const first = {id:"a",idx:3,period:"2020-12",subject:"V",streak:1,blank:true};
  const other = {...first,id:"b",period:"2021-12",streak:2,blank:false};
  const third = {...first,idx:35,subject:"G",blank:false};
  const all = [first,other,third];
  assert.notEqual(rowKey(first),rowKey(other));
  assert.notEqual(rowKey(first),rowKey(third));
  assert.deepEqual(filterErrors(all,{type:"blank"}), [first]);
  assert.deepEqual(filterErrors(all,{subject:"V",type:"wrong",progress:"resolved"}), [other]);
  assert.deepEqual(filterErrors(all,{period:"2020-12",progress:"open"}), [first,third]);
  assert.deepEqual(filterErrors(all,{subject:"G",progress:"resolved"}), []);
});

const files = ["SESSIONS","SUPPLEMENT","ERRATA","READING","SOLUTIONS"].map(s => process.env["HANAMI_N3_" + s]);
test("N3 private solution packs bind every current and legacy explanation to the exact submitted item",
  { skip: !files.every(Boolean) }, async () => {
    const archives = await Promise.all([directory,extraDirectory,errataDirectory,readingDirectory,solutionDirectory]
      .map(async (entry,i) => {
        const file = await openAsBlob(files[i]);
        const index = JSON.parse(new TextDecoder().decode(await readEntry(file,entry)));
        return { index, get: name => readEntry(file,index[name]) };
      }));
    const [base,extra,fix,reading,solutions] = archives;
    let current = 0, legacy = 0, warnings = 0;
    for (const period of periods) {
      const latest = sections.map(s => sectionEdition(period,s)).find(v => v !== 1) ?? 1;
      for (const edition of new Set([latest,1])) {
        const overlay = edition === 3 ? fix : edition === 4 ? reading : null;
        const book = sessionBook(name => [overlay,extra,base].find(a => a?.index[name]).get(name),shape);
        const items = [], key = [];
        for (const subject of sections) {
          const group = await book.section(period,subject);
          items.push(...group.rows.map(item => ({...item,subject})));
          key.push(...(await group.submit()).key);
        }
        for(const [subjects,count] of [["V",5],["GR",7],["L",5]]){
          const part=items.filter(item=>subjects.includes(item.subject));
          const groups=sheetGroups(part);
          assert.deepEqual(groups.map(g=>g.group),Array.from({length:count},(_,i)=>i+1),period+" "+subjects);
          assert.deepEqual(groups.flatMap(g=>g.rows.map(r=>r.offset)),part.map((_,i)=>i));
          if(subjects==="L") for(const g of groups) {
            assert.deepEqual(g.rows.map(r=>r.item.number),g.rows.map((_,i)=>i+1),period+" listening");
          }
        }
        for (const {kind,subject,start,length} of layout(period)) {
          const group=items.slice(start,start+length);
          assert.equal(group.length,length);
          assert.ok(group.every(q=>q.subject===subject && q.kind===names[kind]));
          if (edition === latest) {
            for (const block of blocks(period,kind)) for (const i of block) {
              if (!items[i].passage) continue;
              assert.ok(items.every((r,j)=>r.passage!==items[i].passage || block.includes(j)));
            }
          }
        }
        const run = {status:"done",period,edition,key};
        const rows = parseSolutions(run,await solutions.get(solutionFile(run)));
        if (edition === latest) {
          for (const {kind} of layout(period)) {
            for (const i of blocks(period,kind).flat()) assert.ok(!rows[i].warning);
          }
        }
        for (const [i,row] of rows.entries()) {
          assert.ok(Object.hasOwn(kinds,items[i].kind));
          assert.ok(matches(row,items[i]), solutionFile(run) + " #" + i);
          assert.ok(row.reason.length >= 70 && /[À-ÿĐđĂăĨĩŨũƠơƯưẠ-ỹ]/u.test(row.reason));
          if (row.example) assert.doesNotMatch(exampleText(row.example), /để (hiện|hiển thị)\)/iu);
          if (row.subject === "L") assert.ok(row.translation?.length);
          assert.ok(!row.notes || row.notes.length <= items[i].choices);
          if (row.warning) warnings++;
        }
        if (edition === latest) current += rows.length;
        else legacy += rows.length;
      }
    }
    assert.deepEqual([current,legacy,warnings,Object.keys(solutions.index).length],[2944,406,2,33]);
  });
