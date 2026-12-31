import test from "node:test";
import assert from "node:assert/strict";
import {addDays,weekday,distance,schedule,dailyEvidence,dateInZone} from "../src/features/jlpt/planner/calendar.ts";
import {sessions} from "../src/features/jlpt/session/cache.ts";

const today="2027-01-04";
const goal={target:"2027-01-18",minutes:15,weekdays:[1,3,5],skip:false};
const makeLessons=n=>Array.from({length:n},(_,i)=>({lesson_id:String(i),completed:false}));
const empty={drills:[],papers:[],excluded:[]};
const data={state:{today,zone:"Asia/Ho_Chi_Minh",learned:[]},lessons:makeLessons(4),overview:empty};
const paper=(period,answers,ended="2027-01-03T18:00Z")=>({id:period,period,ended,states:answers.padEnd(101,"B")});

test("N3 plan respects weekdays, keeps exam day free, reserves reviews only with room",()=>{
  const {slots,missing}=schedule(data,goal);
  assert.deepEqual(slots.map(s=>s.date),["2027-01-04","2027-01-06","2027-01-08","2027-01-11","2027-01-13","2027-01-15"]);
  assert.deepEqual(slots.map(s=>s.lesson?.lesson_id),["0","1",undefined,"2","3",undefined]);
  assert.equal(missing,0);
  assert.equal(slots.filter(s=>s.review).length,2);
  assert.equal(schedule({...data,lessons:makeLessons(10)},goal).missing,4);
  assert.equal(schedule(data,{...goal,target:today}).slots.length,0);
  assert.equal(schedule(data,{...goal,weekdays:[]}).missing,4);
  assert.equal(schedule(data,{...goal,target:"2027-01-03"}).slots.length,0);
  assert.equal(schedule(data,{...goal,target:addDays(today,731)}).slots.length,0);
});
test("Deferring a day moves the unfinished lesson and preserves completions",()=>{
  const changed={...data,lessons:[{lesson_id:"done",completed:true},...makeLessons(2),{lesson_id:"active",active:"a"}]};
  const first=schedule(changed,goal);
  const next=schedule(changed,{...goal,skip:true});
  assert.equal(first.slots[0].lesson.lesson_id,"active");
  assert.equal(next.slots[0].date,"2027-01-06");
  assert.equal(next.slots[0].lesson.lesson_id,"active");
  assert.equal(next.remaining,3);
  const finished=schedule({...changed,state:{...data.state,learned:["done"]}},goal);
  assert.equal(finished.slots[0].lesson.lesson_id,"done");
  assert.equal(finished.slots[1].lesson.lesson_id,"active");
  assert.equal(goal.skip,false);
});
test("Study dates use the profile zone even over leap days and DST",()=>{
  assert.equal(weekday("2027-01-03"),7);
  assert.equal(addDays("2028-02-28",1),"2028-02-29");
  assert.equal(distance("2028-02-28","2028-03-01"),2);
  assert.equal(dateInZone("2027-01-03T17:00Z","Asia/Ho_Chi_Minh"),today);
  assert.equal(dateInZone("2027-01-03T17:00Z","America/New_York"),"2027-01-03");
});
test("Weaknesses need five answers in 14 local days, exclude blanks and earlier retakes",()=>{
  const papers=[paper("2021-12","CWWCBWWBCCCCCC"),paper("2021-12","CCCCCCCC"),
    paper("2020-12","WWWWWWWW","2026-12-21T16:59Z")];
  const sample={...data,overview:{...empty,papers}};
  const evidence=dailyEvidence(sample);
  assert.deepEqual(evidence.topics.map(t=>[t.kind,t.correct,t.total]),[["V1",2,6],["V2",6,6]]);
  assert.deepEqual(schedule(sample,goal).slots[0].topics.map(t=>t.size),[5,5]);
  assert.deepEqual(schedule(sample,{...goal,minutes:4}).slots[0].topics.map(t=>t.size),[3]);
  const historical=paper("2020-12","WWWWWWWW","2026-12-21T17:00Z");
  assert.equal(dailyEvidence({...data,overview:{...empty,papers:[historical]}}).topics[0].total,8);
  assert.equal(dailyEvidence({...data,overview:{...empty,papers:[paper("2021-12","WWWW")]}}).topics.length,0);
  assert.equal(dailyEvidence({...sample,overview:{...empty,papers,excluded:sessions}}).topics.length,0);
  assert.equal(dailyEvidence(data).sufficient,false);
});
test("Completed practice updates the rate and consumes today's quota, open practice takes priority",()=>{
  const d={kind:"V1",period:"2023-12",positions:[0,1,2,3,4],score:4,status:"done",ended_at:"2027-01-04T03:00Z"};
  const x={...data,overview:{...empty,papers:[paper("2021-12","WCCCC")],drills:[d]}};
  const e=dailyEvidence(x);
  assert.equal(e.topics[0].correct,8);
  assert.equal(e.topics[0].total,10);
  assert.equal(e.completed.length,1);
  assert.equal(schedule(x,goal).slots[0].topics.length,0);
  const pending={...d,status:"open",score:null,ended_at:null};
  const y={...data,overview:{...x.overview,drills:[pending]}};
  assert.equal(schedule(y,goal).slots[0].topics.length,0);
  assert.equal(dailyEvidence(y).pending,pending);
});
