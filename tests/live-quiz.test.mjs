import assert from "node:assert/strict";
import test from "node:test";
import { createGame, change, present } from "../src/features/live-quiz/game.ts";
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
  assert.deepEqual(end.players.map(p=>p.points),[110,0]);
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
