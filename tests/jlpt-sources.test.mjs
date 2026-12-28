import test from "node:test";
import assert from "node:assert/strict";
import { archiveQuery, archiveUrl, sessions, externalPractice, books, historicalBooks, years } from "../src/features/jlpt/sources.ts";
import { parseKey, selfCheck } from "../src/features/jlpt/answer-sheet.ts";

test("JLPT · exam dates exclude cancelled sittings, missing grades and unknown years", () => {
  for (const level of ["N1","N2","N3","N4","N5"]) {
    assert.deepEqual(sessions(level, 2020), [12]);
    assert.deepEqual(sessions(level, 2010), ["N4","N5"].includes(level) ? [12] : [12,7]);
    for (const year of years) {
      for (const month of sessions(level, year)) {
        const ref = { level, year, month };
        const params = Object.fromEntries(new URL(archiveUrl(ref), "https://example.invalid").searchParams);
        assert.deepEqual(archiveQuery("N5", params), { ...ref, view: "history" });
        assert.ok(externalPractice(ref).url.startsWith("https://onjlpt.com/"));
      }
    }
  }
  assert.equal(archiveQuery("N4",{year:"2010",month:"7"}).month,12);
  assert.equal(archiveQuery("N3",{year:"2020",month:"7"}).month,12);
  assert.equal(archiveQuery("N4",{year:"2009",level:"N9"}).year,2025);
  assert.equal(archiveQuery("N3",{view:"books",year:"2018"}).view,"books");
  assert.equal(archiveQuery("N3",{form:"notice",jlpt_group:"reading"}).view,"practice");
  assert.equal(archiveQuery("N3",{form:"notice",year:"2025"}).view,"history");
  assert.equal(externalPractice({level:"N5",year:2025,month:7}).kind,"level");
});

test("JLPT · publisher records have distinct, valid ISBNs and no attributed test date", () => {
  const current = ["N1","N2","N3","N4","N5"].flatMap(books);
  assert.equal(current.length, 10);
  for (const book of current) {
    assert.ok([2012,2018].includes(book.published));
    assert.match(book.url, /^https:\/\/www\.bonjinsha\.com\/item\/\d+$/);
    assert.equal("month" in book, false);
    assert.equal("year" in book, false);
  }
  const records = [...current,...historicalBooks];
  assert.equal(new Set(records.map(r=>r.isbn)).size,15);
  for (const {isbn} of records) {
    assert.match(isbn,/^\d{13}$/);
    assert.equal([...isbn].reduce((sum,c,i)=>sum+Number(c)*(i%2 ? 3 : 1),0)%10,0);
  }
});

test("JLPT · no implicit keys, reject corrupted input and preserve blanks", () => {
  assert.equal(parseKey("",1),null);
  assert.equal(parseKey("1 2 3",2),null);
  assert.equal(parseKey("①②",2),null);
  assert.equal(parseKey("１ ２３ ５",4),null);
  assert.equal(parseKey("1".repeat(201),201),null);
  const key = parseKey("１ ２\n３ 4",4);
  assert.deepEqual(key,[1,2,3,4]);
  assert.deepEqual(selfCheck([1,0,4,4],key),{correct:2,blank:1,wrong:1});
  assert.throws(()=>selfCheck([1],[1,2]));
  assert.throws(()=>selfCheck([0],[0]));
});
