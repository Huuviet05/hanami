import assert from "node:assert/strict";
import test from "node:test";
import { createGame, change, present, materialize } from "../src/features/live-quiz/game.ts";
import { mutation, questionView, quiz } from "../src/features/quiz-studio/model.ts";
import { report, teamScores } from "../src/features/live-quiz/report.ts";
import { command } from "../src/features/live-quiz/model.ts";
const pin="01234567";
const game=()=>createGame("host",{name:"An",seconds:20,bonus:true},"N3",
  Array(3).fill({question:{prompts:["猫"],options:["mèo","chó","cá","gà"]},correct:0,reading:"ねこ"}),100);
const join={action:"join",name:"Minh",pin};
const answer={action:"answer",choice:0,turn:0,pin};
function playing(){
  const room=game();
  change(room,"guest",join,101);
  change(room,"host",{action:"member",id:room.players[1].id,approve:true,pin},102);
  change(room,"host",{action:"start",pin},103);
  return room;
}

test("LIV-01/02 · gate access, enforce capacity, expiration, lock, approval and removal",()=>{
  const room=game();
  assert.equal(command.safeParse({...join,pin:"123"}).success,false);
  assert.equal(command.safeParse({...answer,points:120}).success,false);
  assert.equal(change(room,"stranger",{action:"read",pin},102),"needJoin");
  assert.equal(change(room,"late",join,room.joinUntil),"expired");
  assert.equal(change(room,"host",{action:"start",pin},101),"alone");
  assert.equal(change(room,"guest",join,101),"write");
  assert.equal(change(room,"guest",join,102),"read");
  assert.equal(change(room,"other",join,103),"duplicate");
  assert.equal(change(room,"guest",{action:"start",pin},104),"denied");
  const waiting=present(room,pin,"guest",105);
  assert.equal(waiting.phase,"waiting");
  assert.deepEqual(waiting.players,[]);
  assert.equal(waiting.question,undefined);
  change(room,"host",{action:"lock",pin,locked:true},106);
  assert.equal(change(room,"other",{...join,name:"B"},107),"locked");
  change(room,"host",{action:"member",pin,id:room.players[1].id,approve:false},108);
  assert.equal(change(room,"guest",answer,109),"removed");
  change(room,"host",{action:"lock",pin,locked:false},110);
  for(let i=0;i<29;i++)assert.equal(change(room,String(i),{...join,name:String(i)},120),"write");
  assert.equal(change(room,"overflow",{...join,name:"New"},121),"full");
  assert.equal(change(room,"15",join,122),"read");
});

test("LIV-03/04 · first submission wins, no solution or score leak, late answers and stale turns",()=>{
  const room=playing();
  assert.equal(change(room,"host",answer,room.start-1),"changed");
  assert.equal(change(room,"guest",answer,room.start+10000),"write");
  assert.equal(change(room,"guest",{...answer,choice:1},room.start+10100),"read");
  assert.equal(change(room,"host",{action:"next",turn:0},room.start+11000),"changed");
  const v=present(room,pin,"host",room.end-1);
  assert.equal(v.correct,undefined);
  assert.ok(v.players.every(p=>!p.points && !p.right && !("key" in p)));
  assert.equal(present(room,pin,"guest",room.end-1).answer,0);
  assert.equal(change(room,"host",answer,room.end),"read");
  const end=present(room,pin,"guest",room.end);
  assert.equal(end.correct,0);
  assert.deepEqual(end.players.map(p=>p.points),[113,0]);
  assert.equal(change(room,"host",{action:"next",turn:0},room.end+1),"write");
  assert.equal(change(room,"host",answer,room.start+1),"changed");
  assert.equal(present(room,pin,"guest",room.start).answer,undefined);
});

test("LIV-04 · ties are preserved at different speeds without bonus",()=>{
  const room=playing();
  room.bonus=false;
  change(room,"host",answer,room.start);
  change(room,"guest",answer,room.end-1);
  const v=present(room,pin,"guest",room.end-1);
  assert.equal(v.phase,"reveal");
  assert.deepEqual(v.players.map(p=>[p.rank,p.right,p.points]),[[1,1,100],[1,1,100]]);
  assert.equal(change(room,"guest",{action:"close"},room.end),"denied");
  change(room,"host",{action:"close"},room.end);
  assert.equal(change(room,"guest",join,room.end),"closed");
});

test("LIV-05 · balanced frozen teams, absent members stay in the denominator",()=>{
  const room=game();
  room.teams=true;
  for (let n=1;n<=4;n++){
    change(room,"p"+n,{...join,name:"P"+n},100+n);
    change(room,"host",{action:"member",id:room.players.at(-1).id,approve:true},110+n);
  }
  change(room,"host",{action:"start"},120);
  assert.deepEqual(room.players.map(p=>p.team),[1,2,1,2,1]);
  assert.equal(change(room,"p4",{action:"leave"},room.start),"denied");
  assert.equal(change(room,"more",join,room.start),"locked");
  change(room,"host",answer,room.start);
  change(room,"p1",answer,room.start);
  const teams=teamScores(room.players);
  assert.deepEqual(teams.map(t=>[t.team,t.size,t.average]),[[2,2,60],[1,3,40]]);
});

test("LIV-10 · reporting only after finish, missing times, viewer privacy and immutable scores",()=>{
  const room=playing();
  for(let turn=0; turn<3; turn++){
    change(room,"guest",{...answer,choice:1,turn},room.start+1000);
    if(turn!==2)change(room,"host",{...answer,turn},room.start+5000);
    assert.equal(present(room,pin,"host",room.end).report,undefined);
    change(room,"host",{action:"next",turn},room.end+1);
  }
  const before=structuredClone(room);
  const host=present(room,pin,"host",room.end+100);
  assert.equal(host.reportId,room.matchId);
  assert.equal(host.report.details[0].average,5000);
  assert.equal(host.report.details[0].bonus,40);
  assert.equal(host.report.answered,5);
  assert.equal(host.report.right,2);
  assert.deepEqual(host.report.items[2].distribution,[0,1,0,0]);
  assert.equal(host.report.items[2].average,1000);
  const guest=present(room,pin,"guest",room.end+100);
  assert.equal(guest.reportId,undefined);
  assert.equal(guest.report.details.length,1);
  assert.equal(guest.report.details[0].right,0);
  assert.equal(guest.report.details[0].name,"Minh");
  assert.deepEqual(guest.report,report(room,room.players[1].id));
  assert.deepEqual(room,before);
});
test("Studio · distinct prompts and options, authorship, answer key and access boundaries",()=>{
  const q={prompt:"山",options:["Núi","Biển","Sông","Rừng"],correct:0,explanation:"山 đọc là やま."};
  const draft={title:"Thiên nhiên",level:"N5",rights:true,questions:[q]};
  assert.ok(quiz.safeParse(draft).success);
  assert.deepEqual(Object.keys(questionView(q)),["prompt","options"]);
  for(const patch of [{rights:false},{title:" "},{questions:[]},{questions:[q,q]},
    {questions:[{...q,options:["Núi"," núi ","Biển","Sông"]}]},
    {questions:[{...q,correct:4}]},{questions:[{...q,explanation:" "}]},
    {questions:[{...q,correct:[1,2]}]},{questions:Array(11).fill(q)}]){
    assert.equal(quiz.safeParse({...draft,...patch}).success,false);
  }
  assert.ok(mutation.safeParse({action:"save",body:draft}).success);
  for (const action of ["catalog","published","report","edit","save","approve","withdraw"]) {
    assert.equal(mutation.safeParse({action,body:draft,issuer:"forbidden",owner_id:"other"}).success,false);
  }
});

test("LIV · 30-player roster, reconnect from the same participant, no points on unanswered turns",()=>{
  const room=game();
  room.teams=true;
  for(let i=1;i<30;i++){
    assert.equal(change(room,"p"+i,{...join,name:"Player"+i},105),"write");
    change(room,"host",{action:"member",id:room.players.at(-1).id,approve:true},106);
  }
  change(room,"host",{action:"start"},110);
  assert.deepEqual(teamScores(room.players).map(t=>t.size),[15,15]);
  for(let turn=0;turn<3;turn++){
    for(let i=1;i<30;i++){
      const key="p"+i, time=room.start+1000+i;
      assert.equal(change(room,key,{...answer,turn},time),"write");
      assert.equal(change(room,key,join,time+1),"read");
      assert.equal(change(room,key,{...answer,choice:2,turn},time+2),"read");
    }
    change(room,"host",{action:"next",turn},room.end);
  }
  const result=present(room,pin,"host",room.end);
  assert.equal(result.report.answered,87);
  assert.equal(result.report.right,87);
  assert.equal(result.report.details[0].average,null);
  assert.deepEqual(result.report.teams.map(t=>t.size),[15,15]);
  assert.equal(result.report.teams[0].team,2);
});
test("LIV · count and turns above 10, shared scoring for compact reads and durable transitions",()=>{
  const create={action:"create",source:"N2-4",count:188,name:"An",seconds:60,bonus:true};
  assert.ok(command.safeParse(create).success);
  for(const count of [0,-2,1.25,Number.MAX_SAFE_INTEGER+1])assert.ok(!command.safeParse({...create,count}).success);
  assert.ok(command.safeParse({...answer,turn:187}).success);
  assert.ok(command.safeParse({action:"next",pin,turn:187}).success);
  assert.ok(!command.safeParse({...answer,turn:-1}).success);
  const state=playing();
  state.turn=187;
  state.cards=Array(188).fill(state.cards[0]);
  const picks={host:[0,state.start+500],guest:[1,state.start+900]};
  const compact=materialize({game:{...structuredClone(state),cards:[state.cards[187]]},count:188,picks});
  const complete=materialize({game:state,picks});
  const display=present(compact,pin,"host",state.start+1000);
  assert.deepEqual(display,present(complete,pin,"host",state.start+1000));
  assert.equal(display.count,188);
  assert.equal(display.phase,"reveal");
  assert.equal(display.players[0].points,120);
  assert.equal(change(complete,"host",{action:"next",turn:187,pin},state.end),"write");
  assert.equal(complete.phase,"finished");
  const finish=present(complete,pin,"host",state.end);
  assert.equal(finish.report.items[187].average,700);
  assert.equal(finish.report.items[186].skipped,2);
});
