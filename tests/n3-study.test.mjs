import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kinds, breakdown } from "../src/features/jlpt/review/breakdown.ts";
import { excerpt, lookupWords, plain } from "../src/features/jlpt/review/lexicon.ts";
import { createCourse } from "../src/features/word-sets/course.ts";

const read = name => JSON.parse(readFileSync(new URL("../seed/bo-tu-vung-full-N5-N1/"+name+".json",import.meta.url),"utf8"));
const course = createCourse(read("mucluc"),read("Tu-vung-N5-N4-N3"));

test("N3 analysis separates skipped from incorrect and uses immutable answer indices", () => {
  assert.equal(Object.keys(kinds).length,17);
  const items = ["a","b","b","a","a","c","c","d"].map((kind,index) => ({index,subject:"V",kind}));
  const marks = Object.freeze([0,2,1,0,0,1,2,2]);
  const key = Object.freeze(items.map(()=>1));
  const result = breakdown(items,marks,key);
  assert.deepEqual(result.map(g=>[g.kind,g.right,g.wrong,g.blank]), [
    ["d",0,1,0],["b",1,1,0],["c",1,1,0],["a",0,0,3],
  ]);
  assert.deepEqual(result.map(g=>g.errors.map(r=>r.index)),[[7],[1],[6],[0,3,4]]);
  assert.equal(result.reduce((n,g)=>n+g.total,0),items.length);
  const perfect = breakdown(items,key,key);
  assert.ok(perfect.every(g => !g.errors.length && g.right === g.total));
  assert.ok(breakdown(items,items.map(()=>0),key).every(g=>g.blank===g.total && !g.wrong));
});

test("N3 dictionary matches inflections, plain kana and exact scoped vocabulary without guessing a meaning", () => {
  const rows = lookupWords(course.search,{surface:"食べ",lemma:"食べる"});
  assert.ok(rows.some(r => r.exact && r.gloss === "ăn"));
  assert.ok(lookupWords(course.search,{surface:"チョウサ"}).some(r=>r.exact && r.surface==="調査"));
  const glossary = ["水 · みず · nước", "水 · 123 · ignore", "水 · みず · nước"];
  assert.deepEqual(lookupWords(()=>[],{surface:"水"},glossary),
    [{surface:"水",reading:"みず",gloss:"nước",exact:true}]);
  assert.deepEqual(lookupWords(()=>[],{surface:"火"},glossary),[]);
  assert.ok(lookupWords(course.search,{surface:"勉強"}).length<=8);
});

test("N3 examples keep the original sentence with no ruby markup or unrelated paragraphs", () => {
  assert.equal(plain("｜漢字《かんじ》と【本】"),"漢字と本");
  assert.equal(excerpt("次。｜水《みず》を【飲む】。別。","飲む"),"水を飲む。");
  assert.equal(excerpt("あ".repeat(2000)+"水"+"い".repeat(2000),"水").length,281);
});
