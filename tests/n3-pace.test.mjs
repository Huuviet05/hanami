import test from "node:test";
import assert from "node:assert/strict";
import {activityClock} from "../src/features/jlpt/pace/activity.ts";
import {estimate,spent} from "../src/features/jlpt/pace/estimate.ts";
import {layout,plan} from "../src/features/jlpt/coach/plan.ts";
import {schedule} from "../src/features/jlpt/planner/calendar.ts";

const stamp="2027-01-01T10:00:00Z";
const paper={id:"old",period:"2021-12",states:"C".repeat(101),ended:stamp,elapsed:[0,0,0]};
const base={papers:[paper],drills:[],excluded:[]};
const today={today:"2027-01-01",zone:"UTC",learned:[]};
const prefs={minutes:5,weekdays:[5],target:"2027-01-02",skip:false};
const drill={id:"d",kind:"V1",period:"2026-07",positions:[0,1,2],status:"done",score:2,
  created_at:"2027-01-01T09:59:00Z",ended_at:stamp};
function onlyWords(ms) {
  const overview={...base,papers:[{...paper,states:"WCWCCCC".padEnd(101,"B")}],
    activity:{old:[ms,ms,ms,...Array(98).fill(0)]}};
  return {overview,state:today,lessons:[]};
}

test("Clock ignores hidden, idle, paused and loading intervals, keeps time during an outstanding save",()=>{
  let t=0;
  const clock=activityClock(2,()=>t);
  clock.select(0);t=10000;clock.visibility(true);t+=3000;
  const posted=clock.snapshot();assert.deepEqual(posted,[3000,0]);
  t+=500;clock.select(1);t+=300;clock.acknowledge(posted);
  t+=200;clock.visibility(false);t+=180000;clock.visibility(true);
  t+=500;clock.audio(false);t+=20000;clock.audio(true);
  assert.deepEqual(clock.snapshot(),[500,1000]);
  t+=120000;clock.touch();assert.deepEqual(clock.snapshot(),[500,91000]);
  clock.select(-1);t+=40000;assert.deepEqual(clock.snapshot(),[500,91000]);
  clock.reset();assert.deepEqual(clock.snapshot(),[0,0]);
});
test("Section history, practice history and actual type timing have distinct sources",()=>{
  const old=estimate({...base,papers:[{...paper,elapsed:[1200,3400,0]}]});
  assert.equal(old.V1.source,"section");
  assert.equal(old.L1.source,"default");
  const past=estimate({...base,drills:[drill]});
  assert.deepEqual(past.V1,{source:"drill",seconds:20,count:0});
  const actual=estimate({...base,drills:[drill],activity:{d:[99000]}});
  assert.deepEqual(actual.V1,{source:"active",seconds:33,count:3});
  assert.equal(estimate({...base,drills:[{...drill,status:"open"}]}).V1.source,"default");
  assert.equal(estimate({...base,drills:[drill],activity:{d:[7200000]}}).V1.source,"default");
  assert.equal(estimate({...base,activity:{old:[60000,...Array(100).fill(0)]}}).V1.source,"mixed");
});
test("Do not assign time to blanks or split reading blocks when budgeting",()=>{
  const {start}=layout(paper.period).find(t=>t.kind==="R2");
  const positions=Array(101).fill(0);positions[start]=240000;positions[start+2]=30000;
  const overview={...base,activity:{old:positions}};
  assert.deepEqual(estimate(overview).R2,{seconds:90,count:3,source:"active"});
  const blank={...paper,states:"C".repeat(start)+"B"+"C".repeat(100-start)};
  assert.equal(estimate({...overview,papers:[blank]}).R2.source,"default");
  assert.equal(plan(base,"R2","old",2),null);
  assert.equal(plan(base,"R2","old",3).positions.length,3);
  assert.equal(plan(base,"V1","old",1).positions.length,1);
  assert.equal(plan(base,"V1","old",0),null);
  const data={overview,state:today,lessons:[]};
  assert.equal(schedule(data,{...prefs,minutes:4}).choices.some(t=>t.kind==="R2"),false);
  const chosen=schedule(data,prefs,undefined,"R2").slots[0];
  assert.equal(chosen.topics[0].kind,"R2");
  assert.equal(chosen.topics[0].size,3);
});
test("Same mistakes, same time budget, different pace changes the selected question count",()=>{
  const slow=onlyWords(85000),fast=onlyWords(20000);
  assert.equal(schedule(slow,prefs).slots[0].topics[0].size,3);
  assert.equal(schedule(fast,prefs).slots[0].topics[0].size,5);
  const day=schedule({...slow,lessons:[{lesson_id:"N3",completed:false}]},prefs).slots[0];
  assert.equal(day.lessonSeconds,180);
  assert.equal(day.topics[0].size,1);
  assert.equal(day.freeSeconds,35);
  const open={...drill,status:"open",ended_at:null};
  assert.equal(schedule({...fast,overview:{...fast.overview,drills:[open]}},prefs).slots[0].topics.length,0);
});
test("Done work consumes today's budget exactly once and long sessions cannot distort future estimates",()=>{
  const data=onlyWords(30000);
  data.overview.drills=[drill];data.overview.activity.d=[600000];
  const speed=estimate(data.overview);
  assert.equal(speed.V1.seconds,30);
  assert.equal(spent(drill,data.overview,speed),600);
  const day=schedule(data,prefs).slots[0];
  assert.equal(day.usedSeconds,600);
  assert.equal(day.freeSeconds,0);
  assert.equal(day.topics.length,0);
});
