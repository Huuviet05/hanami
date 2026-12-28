import assert from "node:assert/strict";
import test from "node:test";
import { play, readTicket, grade } from "../src/features/deck-quiz/engine.ts";
import { preparePool, personalPool, coursePools } from "../src/features/deck-quiz/pool.ts";
import { pairAt, request } from "../src/features/deck-quiz/model.ts";
import { createCourse } from "../src/features/word-sets/course.ts";
import terms from "../seed/bo-tu-vung-full-N5-N1/Tu-vung-N5-N4-N3.json" with { type:"json" };
import units from "../seed/bo-tu-vung-full-N5-N1/mucluc.json" with { type:"json" };

const ctx = { owner: "learner", secret: "test-only" };
const words = [["水","nước"],["魚","cá"],["火","lửa"],["橋","cầu"],["猫","mèo"],["犬","chó"],["父","bố"],["母","mẹ"]]
  .map(([ja,vi]) => ({ja,vi,kana:"",pos:"noun"}));
const pool = preparePool(words);
const config = {source:"N5-1",kind:"multi",count:2,direction:"ja",guided:true};
const start = (change = {}) => play(ctx, {action:"start",config:{...config,...change}}, pool, 100);

test("QUI-05 · exact set, missing or extra selections, order and duplicates", () => {
  assert.equal(grade("multi", [2,0], [0,2], 0, []).right,true);
  assert.equal(grade("multi", [0,1,2], [0,2], 0, []).right,false);
  assert.equal(grade("multi", [0], [0,2], 0, []).right,false);
  assert.equal(grade("multi", [0,0], [0,2], 0, []),null);
  assert.equal(grade("multi", [], [0,2], 0, []).blank,true);
  assert.equal(grade("single", [0,1], [0], 0, []),null);
});

test("QUI-06 · one-to-one matching, undo and partial credit details without awarding the question", () => {
  assert.deepEqual(pairAt([2,1,3,-1],3,2),[-1,1,3,2]);
  assert.deepEqual(pairAt([2,1,3,-1],1,-1),[2,-1,3,-1]);
  assert.equal(grade("pairs",[1,1,2,3],[0,1,2,3],0,[]),null);
  const round = start({kind:"pairs",direction:"vi"});
  const correct = round.question.prompts.map(vi => round.question.options.indexOf(words.find(w => w.vi===vi).ja));
  const result = play(ctx, {action:"check",ticket:round.ticket,selected:[...correct.slice(0,3),-1]},pool,101);
  assert.equal(result.review.right,false);
  assert.deepEqual(result.review.correct, correct);
  assert.equal(result.next.number,2);
  assert.equal(result.next.question.prompts.some(text => round.question.prompts.includes(text)),false);
});

test("QUI-07 · hints belong to one question, hidden keys, immutable grade on network retry", () => {
  const round = start();
  assert.deepEqual(Object.keys(round.question),["prompts","options"]);
  const hint = play(ctx, {action:"hint",ticket:round.ticket}, pool,101);
  const second = play(ctx, {action:"hint",ticket:hint.ticket}, pool,102);
  assert.equal(second.clues.length,2);
  assert.equal(play(ctx, {action:"hint",ticket:second.ticket},pool,103).error.length>0,true);
  assert.ok(play(ctx, {action:"hint",ticket:start({guided:false}).ticket},pool,103).error);
  const selected = round.question.prompts.map(ja=>round.question.options.indexOf(words.find(w=>w.ja===ja).vi));
  const input={action:"check",ticket:second.ticket,selected:selected.reverse()};
  const checked = play(ctx,input,pool,104);
  assert.equal(checked.review.right,true);
  assert.equal(checked.review.hints,2);
  assert.deepEqual(checked.next.clues,[]);
  assert.deepEqual(play(ctx,input,pool,110),checked);
});

test("QUI-08 · exclude overlapping aliases, readings, archived and suspended cards, preserve schedule", () => {
  const lib = { decks:[{id:"root",name:"Parent"},{id:"sub",name:"Child",parent_id:"root"},
    {id:"hidden",archived:true,parent_id:"root"}],
    notes:words.map(({ja,vi},i)=>({id:i,deck:i%2?"root":"sub",surface:ja,reading:"",gloss:vi,tags:["Danh từ"],
      cards:[{version:2,due_at:"tomorrow"}]})) };
  const note=lib.notes[0];
  for(const change of [{deck:"hidden"},{cards:[{trashed:true}]},{cards:[{suspended:true}]},{source_removed:true}]){
    lib.notes.push({...note,surface:"人",gloss:"người",...change});
  }
  const before=structuredClone(lib);
  const p=personalPool(lib,"root",new Map());
  assert.equal(p.source.choices,8);
  assert.equal(personalPool(lib,"hidden",new Map()),undefined);
  const result=play(ctx,{action:"start",config},p.pool);
  assert.ok(result.question);
  assert.deepEqual(lib,before);
  const alt=preparePool([{...words[0],kana:"みず",vi:"nước (uống), nước lọc"},
    {...words[1],vi:"nước lọc"},{...words[2],kana:"みず"},words[3]]);
  assert.equal(alt.words.length,2);
  assert.equal(alt.groups.length,0);
  assert.equal(preparePool(words.map((word,i)=>({...word,pos:i%3+""}))).groups.length,0);
});

test("Tickets bind user, source snapshot, timestamp and config, never store an answer key", () => {
  const {ticket}=start();
  assert.deepEqual(Object.keys(readTicket(ctx,ticket,102)).sort(),["config","expires","hints","index","nonce","revision","run"]);
  assert.match(readTicket(ctx,ticket,102).run,/^[0-9a-f-]{36}$/);
  assert.equal(readTicket({...ctx,owner:"other"},ticket,101),null);
  assert.equal(readTicket(ctx,ticket+"x",101),null);
  assert.equal(readTicket(ctx,ticket,3_600_100),null);
  assert.ok(play(ctx,{action:"check",ticket,selected:[]},preparePool(words.slice(1)),102).error);
  assert.equal(request.safeParse({action:"check",ticket,selected:[4]}).success,false);
  assert.equal(request.safeParse({action:"start",config:{...config,correct:[0]}}).success,false);
});

test("Course · coverage across all five levels, no repeated options and at least one playable quiz per level", () => {
  const catalog=coursePools(createCourse(units,terms));
  const playable=new Set();
  for (const [source,{source:summary,pool}] of catalog.units) {
    if(summary.pairs>=4) playable.add(summary.group);
    if(!summary.choices)continue;
    const round=play(ctx,{action:"start",config:{...config,source}},pool);
    assert.equal(new Set(round.question.options).size,4);
    const options=pool.words.filter(w=>round.question.options.includes(w.vi));
    assert.equal(new Set(options.map(w=>w.pos)).size,1);
  }
  assert.equal(playable.size,5);
});

test("Multi · unique prompt pairs and a safe second hint for one-character answers", () => {
  const seen = new Set();
  let round = start({ direction: "vi", count: words.length });
  while (round) {
    const key = [...round.question.prompts].sort().join("|");
    assert.ok(!seen.has(key));
    seen.add(key);
    const first = play(ctx, { action: "hint", ticket: round.ticket }, pool, 101);
    const second = play(ctx, { action: "hint", ticket: first.ticket }, pool, 102);
    const result = play(ctx, { action: "check", ticket: second.ticket, selected: [] }, pool, 103);
    const excluded = round.question.options.indexOf(second.clues[1]);
    assert.equal(second.clues[0], "1");
    assert.ok(excluded >= 0 && !result.review.correct.includes(excluded));
    assert.equal(result.review.blank, true);
    round = result.next;
  }
  assert.equal(seen.size, words.length);
});

test("Quiz length follows usable words and complete groups of four, including long retry tickets", () => {
  const p=preparePool(Array.from({length:401},(_,i)=>({ja:"語"+i,vi:"từ "+i,pos:"noun",kana:""})));
  for (const [kind,count] of [["single",401],["multi",401],["pairs",100]]) {
    const begin=n=>play(ctx,request.parse({action:"start",config:{...config,kind,count:n}}),p,100);
    assert.ok(begin(count+1).error);
    assert.equal(begin(count).total,count);
  }
  let turn=play(ctx,{action:"start",config:{...config,kind:"single",count:401}},p,100);
  const seen=new Set();
  for(let i=0;i<401;i++){
    seen.add(turn.question.prompts[0]);
    const result=play(ctx,request.parse({action:"check",ticket:turn.ticket,selected:[]}),p,100+10000*i);
    turn=result.next??result.retry;
  }
  assert.equal(seen.size,401);
  assert.equal(turn.total,401);
  assert.ok(request.safeParse({action:"hint",ticket:turn.ticket}).success);
});
