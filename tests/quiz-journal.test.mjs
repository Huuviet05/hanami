import {test} from "node:test";
import assert from "node:assert/strict";
import {statistics,canRetry,duration,windows} from "../src/features/quiz-journal/model.ts";
import {visible} from "../src/features/quiz-journal/visible.ts";
test("QUI-09 · merge overlaps and duplicate intervals, ignore missing, hidden and future time",()=>{
  const spans=[[1000,9000],[21000,26000],[1000,9000],[2000,6000],[1800,1600]];
  assert.equal(duration(spans,26000),13000);
  assert.equal(duration([...spans].reverse(),24000),11000);
  assert.equal(duration([[8000,10000],[1000,9000]],12000),9000);
  assert.equal(duration([],26000),null);
  assert.equal(duration([[27000,28000]],26000),null);
  assert.ok(!windows.safeParse([[1,-1]]).success);
});
test("QUI-10 · 60%, skips, assisted answers, missing timing and independent retries",()=>{
  const rows=["correct","wrong","blank","correct","correct"].map((outcome,i)=>({
    outcome,hints:i===0?1:0,ms:[8000,13000,null,5000,6000][i],correct:[3],selected:[0],
    explanation:"private",readings:["hidden"],options:["A","B","C","D"],prompts:["題"],kind:"single",direction:"ja"
  }));
  const before=structuredClone(rows);
  assert.deepEqual(statistics(rows),{percent:60,correct:3,wrong:1,blank:1,average:8000,assisted:1,measured:4});
  assert.equal(statistics([]).average,null);
  assert.deepEqual(rows.filter(q=>canRetry(q,false)),[rows[1]]);
  assert.deepEqual(rows.filter(q=>canRetry(q,true)),[rows[1],rows[2]]);
  assert.equal(canRetry({...rows[1],removed:true},true),false);
  assert.deepEqual(Object.keys(visible(rows[1])).sort(),["direction","kind","options","prompts"]);
  assert.deepEqual(rows,before);
});
