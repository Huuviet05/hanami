import assert from "node:assert/strict";
import test from "node:test";
import { readiness } from "../src/features/jlpt/readiness/model.ts";
import { allocation } from "../src/features/jlpt/readiness/timing.ts";
import { layout } from "../src/features/jlpt/coach/plan.ts";
import { sessions } from "../src/features/jlpt/session/cache.ts";

function paper(period="2021-12",ended="2027-01-03T10:00:00Z"){
  return {period,id:period+"-"+ended,ended,edition:1,elapsed:[1250,3300,2400],
    states:"C".repeat(layout(period).reduce((n,g)=>n+g.length,0))};
}
function set(row,kind,states) {
  const i=layout(row.period).find(r=>r.kind===kind).start;
  row.states=row.states.slice(0,i)+states+row.states.slice(i+states.length);
  return row;
}
const read=(papers,options={})=>readiness({papers,excluded:[],drills:[],...options},"2027-01-04","Asia/Ho_Chi_Minh");

test("N3 readiness · 60 local calendar days, newest retake and at most three different papers",()=>{
  assert.equal(read([]).status,"empty");
  const old=paper("2022-12","2026-11-05T16:59:59Z");
  assert.equal(read([old]).status,"stale");
  const recent=paper("2022-12","2026-11-05T17:00:00Z");
  assert.equal(read([recent]).level,"single");
  const second=paper("2021-12","2027-01-02T10:00:00Z");
  const latest=set(paper(),"V1","W");
  const rows=[old,recent,second,latest,paper("2023-12"),paper("2024-12")];
  const before=structuredClone(rows);
  const r=read(rows);
  assert.deepEqual(r.periods.map(p=>p.period),["2021-12","2023-12","2024-12"]);
  assert.equal(r.overall.wrong,1);
  assert.deepEqual(rows,before);
  assert.doesNotMatch(JSON.stringify(r),/"(activity|states|key|marks|solution|positions|papers|drills)":/);
  assert.equal(read([second,latest]).level,"single");
});

test("N3 readiness · omissions and missing observations never count as a comfortable finish",()=>{
  const a=paper(),b=paper("2022-12");
  assert.equal(read([a,b]).level,"ready");
  a.elapsed=[0,20,0];
  assert.equal(read([a,b]).level,"verify");
  b.elapsed=[1,0,10];
  assert.ok(read([a,b]).timing.every(t=>t.risk==="unmeasured"));
  a.states="B".repeat(a.states.length);
  const sparse=read([a,b]);
  assert.equal(sparse.level,"incomplete");
  assert.ok(sparse.skills.every(s=>s.limited && !s.wrong && !s.focus));
  assert.equal(sparse.complete,1);
  assert.throws(()=>read([{...b,states:"XC"}]),/Invalid N3 result/);
});

test("N3 readiness · identify the weakest skill and offer an intact verified reading block",()=>{
  const papers=[paper(),paper("2022-12")].map(p=>set(p,"R2","WWWWWW"));
  const r=read(papers);
  assert.equal(r.level,"skills");
  assert.equal(r.primary,"R");
  const reading=r.skills.find(s=>s.subject==="R");
  assert.equal(reading.total,32);
  assert.equal(reading.focus.answered,12);
  assert.equal(reading.focus.kind,"R2");
  assert.equal(reading.focus.size,3);
  assert.equal(read(papers,{excluded:sessions}).skills.find(s=>s.subject==="R").focus.size,0);
  assert.equal(read(papers,{drills:[{status:"open",positions:[]}]}).pending,true);
  assert.equal(read([set(paper(),"R4","WW")]).skills.find(s=>s.subject==="R").focus,null);
});

test("N3 readiness · finish close to deadline, unanswered items and audio-paced listening",()=>{
  const a=paper(),b=paper("2022-12");
  a.elapsed=[1710,3990,2400];
  let r=read([a,b]);
  assert.equal(r.level,"time");
  assert.equal(r.mode,0);
  assert.deepEqual(r.timing.map(t=>t.risk),["close","close","within"]);
  set(a,"V1","B"); set(a,"L1","B"); set(b,"G1","B");
  r=read([a,b]);
  assert.deepEqual(r.timing.map(t=>t.risk),["unfinished","close","missed"]);
  assert.equal(r.timing[1].blankNearLimit,0);
  assert.equal(r.timing[2].projected,null);
  assert.equal(r.overall.blank,3);
  assert.equal(r.overall.wrong,0);
});

test("N3 readiness · only measured types with adequate coverage may trigger a forecast",()=>{
  const a=paper(),b=paper("2022-12");
  const ms=Array(a.states.length).fill(0);
  const data={activity:{[a.id]:ms}};
  ms.fill(80000,0,8);
  assert.equal(read([a,b],data).timing[0].projected,null);
  ms.fill(80000,0,35);
  const r=read([a,b],data);
  assert.equal(r.timing[0].risk,"over");
  assert.equal(r.timing[0].projected,2800);
  assert.equal(r.level,"time");
  ms.fill(3600000);
  assert.equal(read([a,b],data).timing[0].projected,null);
});

test("N3 readiness · all periods and strategies preserve section lengths and countdown checkpoints",()=>{
  assert.equal(sessions.length,29);
  for(const period of sessions){
    const one=paper(period);
    const r=read([one]);
    assert.equal(r.timing.reduce((sum,t)=>sum+t.questions,0),one.states.length);
    for(const mode of [0,1,2]){
      const a=allocation(r.expected,r.errors,mode);
      assert.equal(a.vocabulary+a.vReview,30);
      assert.equal(a.grammar+a.reading+a.grReview,70);
      assert.equal(a.switchAt,a.reading+a.grReview);
      assert.ok(a.grammar>=18 && a.grammar<=32);
      assert.equal(a.listening,40);
      assert.equal(a.grReview,3+2*mode);
      const weakReading=allocation(r.expected,{...r.errors,R:1},mode);
      assert.ok(weakReading.reading>a.reading);
    }
  }
});
