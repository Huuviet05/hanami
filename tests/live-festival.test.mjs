import assert from "node:assert/strict";
import test from "node:test";
import {change,createGame,materialize,present} from "../src/features/live-quiz/game.ts";
import {command} from "../src/features/live-quiz/model.ts";
import {podiumOutcome} from "../src/features/live-quiz/report.ts";
import {decode,encode,variants,level,requiredXP,wearableRandom,prizes} from "../src/features/live-quiz/outfit.ts";
import {clockState,speed,windowMs} from "../src/features/live-quiz/timing.ts";

const pin="10002000";
const card={question:{prompts:["水"],options:["Nước","Trà","Cơm","Sữa"]},correct:0,reading:"みず"};
function lobby(){
  const g=createGame("h",{name:"Host",seconds:20,bonus:true},"Quiz",[card,card],0);
  change(g,"p",{action:"join",pin,name:"Guest",avatar:599},1);
  change(g,"h",{action:"admit",pin,ids:[g.players[1].id]},2);
  return g;
}
const answer={action:"answer",pin,turn:0,choice:0};
test("LIV-04 · countdown excluded, five full seconds and linear reduction on every clock",()=>{
  for(const seconds of [10,20,30,60]){
    const g=lobby();
    assert.equal(change(g,"h",{action:"configure",seconds,bonus:true,pin},3),"write");
    change(g,"h",{action:"start",pin},10);
    assert.equal(clockState(g,g.end-10).wait,3);
    for(const ms of [0,4999,5000,5001,(seconds*1000+5000)/2,seconds*1000-1]){
      const v=structuredClone(g);
      const expected=ms<=5000?20:ms===5001?19:ms===seconds*1000-1?0:10;
      assert.equal(speed(v,ms).bonus,expected);
      assert.equal(change(v,"p",answer,v.start+ms),"write");
      assert.equal(v.players[1].points,100+expected);
      const masked=present(v,pin,"p",v.start+ms);
      assert.equal(masked.took,ms);
      assert.equal(masked.counts,undefined);
      assert.equal(masked.correct,undefined);
      assert.ok(masked.players.every(p=>!p.points));
      change(v,"p",answer,v.start+ms+1);
      assert.equal(v.players[1].points,100+expected);
    }
    assert.equal(change(g,"h",answer,g.end),"read");
    assert.equal(g.players[0].points,0);
  }
  const old=lobby();
  delete old.grace;
  change(old,"h",{action:"start",pin},10);
  change(old,"p",answer,old.start+5000);
  assert.equal(old.players[1].points,115);
});

test("LIV-02 · 54,600 valid outfits, own seat only, locked when the game starts",()=>{
  assert.equal(variants,54600);
  for(let i=0;i<3000;i++){
    assert.deepEqual(decode(i),{character:Math.floor(i/600)*6+i%6,hat:Math.floor(i/6)%5,glasses:Math.floor(i/30)%4,style:Math.floor(i/120)%5});
  }
  for(let character=0;character<30;character++)for(let hat=0;hat<13;hat++)
    for(let glasses=0;glasses<10;glasses++)for(let style=0;style<14;style++){
      const outfit={character,hat,glasses,style};
      const id=encode(outfit);
      assert.ok(id>=0&&id<variants);
      assert.deepEqual(decode(id),outfit);
    }
  const cmd={action:"dress",pin,avatar:579};
  for(const avatar of [-1,variants,1.2,"5",null])assert.equal(command.safeParse({...cmd,avatar}).success,false);
  assert.equal(command.safeParse({...cmd,id:"other"}).success,false);
  const g=lobby();
  assert.equal(change(g,"p",cmd,3),"write");
  assert.deepEqual(present(g,pin,"h",4).players.map(p=>p.avatar),[0,579]);
  change(g,"h",{action:"start",pin},5);
  assert.equal(change(g,"h",cmd,6),"changed");
  assert.equal(command.safeParse({...answer,activeMs:70001}).success,false);
});

test("LIV-03 · extension preserves bonuses, pauses and picks, hidden ranks until results",()=>{
  const g=lobby();
  const extend={action:"extend",pin,turn:0};
  const hide={action:"standings",pin,hidden:true};
  const rule={action:"configure",pin,seconds:10,bonus:true};
  for(const cmd of [extend,hide,rule])assert.equal(change(g,"p",cmd,3),"denied");
  assert.equal(command.safeParse({...rule,seconds:5}).success,false);
  assert.equal(change(g,"h",hide,4),"write");
  change(g,"h",{action:"start",pin},5);
  assert.equal(change(g,"h",rule,6),"changed");
  assert.equal(change(g,"h",extend,6),"changed");
  const start=g.start;
  materialize({game:g,picks:{p:[0,start+12500,11000]}});
  assert.equal(change(g,"h",extend,start+13000),"write");
  assert.equal(change(g,"h",extend,start+13001),"changed");
  assert.equal(windowMs(g),30000);
  assert.equal(speed(g,12500).bonus,10);
  assert.equal(speed(g,21500).bonus,0);
  assert.equal(change(g,"h",{action:"pause",turn:0,pin},start+15000),"write");
  const paused=present(g,pin,"p",start+23000);
  assert.equal(clockState(paused,paused.end-paused.now).elapsed,15000);
  change(g,"h",{action:"resume",turn:0,pin},start+25000);
  assert.equal(change(g,"h",answer,start+32000),"write");
  const v=present(g,pin,"p",start+32000);
  assert.equal(v.took,12500);
  assert.equal(v.phase,"reveal");
  assert.deepEqual(v.counts,[2,0,0,0]);
  assert.deepEqual(v.players.map(p=>[p.points,p.right]),[[0,0],[0,0]]);
  assert.deepEqual(g.players.map(p=>p.points),[100,110]);
  change(g,"h",{action:"next",turn:0,pin},start+32001);
  assert.equal(g.extended,undefined);
  assert.equal(g.players[1].took,undefined);
  assert.equal(change(g,"h",extend,g.start+10),"changed");
  assert.equal(change(g,"h",{action:"next",turn:1,pin},g.end),"write");
  assert.deepEqual(present(g,pin,"p",g.end).players.map(p=>p.points),[110,100]);
});

test("LIV-04/05 · separate solo, shared, zero-point and team outcomes",()=>{
  const player=(id,team,points,rank=1)=>({id,team,points,rank,right:Math.floor(points/100)});
  const scores=[player("a",1,200),player("b",2,100,2),player("c",1,0,3)];
  assert.equal(podiumOutcome(scores,"a"),"win");
  assert.equal(podiumOutcome(scores,"c"),"complete");
  assert.equal(podiumOutcome(scores,"a",true),"team-tie");
  assert.equal(podiumOutcome(scores,"b",true),"team-tie");
  scores[1].points=101;
  assert.equal(podiumOutcome(scores,"a",true),"fuji");
  assert.equal(podiumOutcome(scores,"b",true),"team-win");
  assert.equal(podiumOutcome(scores,"missing",true),"complete");
  assert.equal(podiumOutcome([scores[0],player("d",2,200)],"d"),"tie");
  for(const mode of [true,false])assert.equal(podiumOutcome([player("x",1,0),player("y",2,0)],"x",mode),"complete");
});

test("LIV · the first 31,680 looks remain free and random dress respects every unlock",()=>{
  for(let i=0;i<31680;i++)assert.equal(requiredXP(decode(i)),0);
  for(let i=31680;i<variants;i++)assert.ok(requiredXP(decode(i))>0);
  assert.equal(level(0),1);
  prizes.forEach(({xp},i)=>{
    assert.equal(level(xp-1),i+1);
    assert.equal(level(xp),i+2);
    for(let j=0;j<100;j++)assert.ok(requiredXP(decode(wearableRandom(0,xp-1)))<xp);
  });
  assert.equal(requiredXP(decode(54599)),380);
});
