import assert from "node:assert/strict";
import test from "node:test";
import { analyse, accuracy, recommend } from "../src/features/jlpt/coach/stats.ts";
import { sessions } from "../src/features/jlpt/session/cache.ts";
import { blocks, layout, plan } from "../src/features/jlpt/coach/plan.ts";

function paper(id,period,results) {
  const n=layout(period).reduce((n,g)=>n+g.length,0);
  return {id,period,states:results.padEnd(n,"C")};
}
const a=paper("a","2024-12","WBB");
const b=paper("b","2022-07","W");
const old=paper("old","2024-12","CCCCCCCCW");
const data={papers:[a,b,old],excluded:["2025-12"],drills:[]};

test("Trend keeps retakes, profile counts latest per period, separates blanks and weights by real denominators",()=>{
  const r=analyse(data.papers,"V");
  assert.deepEqual(r.trend.map(t=>[t.included,t.total]),[[true,35],[true,34],[false,35]]);
  assert.equal(r.periods,2);
  assert.deepEqual(r.overall,{correct:65,blank:2,wrong:2,total:69});
  assert.equal(accuracy(r.overall),94);
  assert.equal(r.ranking[0].kind,"V1");
  assert.equal(r.ranking[0].misses,2);
  assert.equal(r.ranking[0].source,"a");
  assert.equal(r.ranking[1].misses,0);
  assert.equal(analyse([a,old]).ranking[0].misses,1);
  assert.equal(analyse(data.papers,"R").overall.correct,32);
  assert.equal(analyse([paper("c","2020-12","B".repeat(101))]).ranking[0].misses,0);
  assert.throws(()=>analyse([{...a,states:"W"}]));
  assert.deepEqual(analyse([]).trend,[]);
});

test("Practice skips prior periods, drafts, disputed and repeated items, even after leaving a drill",()=>{
  assert.equal(plan(data,"G1","foreign"),null);
  assert.equal(plan({...data,excluded:sessions},"R3"),null);
  assert.equal(plan({...data,papers:[]},"G1"),null);
  assert.deepEqual(blocks("2023-07","G3"),[]);
  assert.ok(!blocks("2010-07","V1").flat().includes(7));
  const first=plan(data,"R2","b");
  assert.equal(first.source_id,"b");
  assert.ok(![a.period,b.period,...data.excluded].includes(first.period));
  assert.equal(first.positions.length,3);
  const second=plan({...data,drills:[{...first,status:"discarded"}]},"R2","b");
  assert.equal(first.period,second.period);
  assert.ok(first.positions.every(i=>!second.positions.includes(i)));
});

test("A drill never splits a shared passage and never exceeds five items",()=>{
  for (const period of sessions) for (const {kind} of layout(period)) {
    const group=blocks(period,kind);
    const p=plan({papers:[a],excluded:sessions.filter(x=>x!==period),drills:[]},kind);
    if(!group.length || period===a.period){assert.equal(p,null);continue;}
    assert.ok(p.positions.length>0 && p.positions.length<=5);
    assert.deepEqual(p.positions,group.filter(b=>b.some(i=>p.positions.includes(i))).flat());
  }
});

test("Suggest the next available weakness when exhausted but respect manual choices",()=>{
  const period="2026-07";
  const snapshot={...data,excluded:sessions.filter(p=>p!==period),
    drills:[{period,positions:blocks(period,"V1").flat()}]};
  const {ranking}=analyse(data.papers,"V");
  assert.equal(plan(snapshot,"V1"),null);
  assert.equal(recommend(snapshot,ranking,"V1").kind,"V1");
  assert.equal(recommend(snapshot,ranking).kind,"V2");
  assert.equal(recommend({...snapshot,excluded:sessions},ranking).kind,"V1");
});
