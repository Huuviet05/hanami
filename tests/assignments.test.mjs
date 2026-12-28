import assert from "node:assert/strict";
import test from "node:test";
import {advance,project} from "../src/features/assignments/game.ts";
import {request,creation} from "../src/features/assignments/model.ts";
import {quiz,questionView} from "../src/features/quiz-studio/model.ts";
import {includesOption,toggleChoice,labelsFor} from "../src/features/quiz-studio/choices.ts";
import {createGame,change,present} from "../src/features/live-quiz/game.ts";

const multi={prompt:"色",kind:"multi",options:["đỏ","gió","xanh","trời"],correct:5,explanation:"private"};
const binary={prompt:"空は青い",kind:"boolean",options:["Đúng","Sai"],correct:0,explanation:"private"};
const body={title:"色",level:"N5",rights:true,questions:[multi,binary]};
const cards=body.questions.map(q=>({question:{prompts:[q.prompt],options:q.options,kind:q.kind},correct:q.correct,reading:"",explanation:q.explanation}));
const game=()=>({now:10,end:1000,host:false,quiz:{title:"色",cards},players:[]});

test("Quiz · binary and multi validation, toggling, no key in previews",()=>{
  assert.equal(quiz.safeParse(body).success,true);
  for(const q of [{...multi,correct:2},{...multi,correct:15},{...binary,correct:2},{...binary,options:["A","B"]}]){
    assert.equal(quiz.safeParse({...body,questions:[q]}).success,false);
  }
  assert.equal(toggleChoice(multi,toggleChoice(multi,-1,0),2),5);
  assert.equal(toggleChoice(multi,1,0),-1);
  assert.equal(includesOption(multi,-1,2),false);
  assert.deepEqual(labelsFor(multi,5),["đỏ","xanh"]);
  assert.deepEqual(Object.keys(questionView(multi)),["prompt","options","kind"]);
});
test("LIV-09 · each learner resumes the same turn with the same cutoff, no early solutions",()=>{
  const r=game();
  assert.equal(advance(r,"a",{op:"join",name:"A"}),"write");
  assert.equal(advance(r,"b",{op:"join",name:"B"}),"write");
  assert.equal(advance(r,"c",{op:"join",name:"a"}).error,"duplicate");
  r.now=50;
  assert.equal(advance(r,"a",{op:"answer",turn:0,choice:5}),"write");
  assert.equal(advance(r,"a",{op:"answer",turn:0,choice:1}),"read");
  assert.equal(advance(r,"b",{op:"answer",turn:1,choice:0}),"read");
  assert.equal(advance(r,"a",{op:"join",name:"Again"}),"read");
  assert.equal(project(r,"a").turn,1);
  assert.equal(project(r,"b").turn,0);
  assert.equal(project(r,"a").end,1000);
  assert.equal(advance(r,"a",{op:"answer",turn:1,choice:3}).error,"invalid");
  assert.equal(advance(r,"a",{op:"answer",turn:1,choice:0}),"write");
  assert.equal(advance(r,"b",{op:"answer",turn:0,choice:1}),"write");
  for(const value of [project(r,"a"),project(r,"b"),project(r,"unknown"),project({...r,host:true},"teacher")]){
    assert.doesNotMatch(JSON.stringify(value),/private|marks|choice|points|correct|right|key|revision|report/);
  }
  assert.equal(project(r,"a").question,undefined);
  assert.equal(advance({...r,host:true},"teacher",{op:"join",name:"teacher"}).error,"denied");
  assert.equal(request.safeParse({op:"answer",turn:0,choice:1,mode:"sync"}).success,false);
  assert.equal(creation.safeParse({source:"N5-1",hours:168,count:15}).success,true);
  assert.equal(creation.safeParse({source:"N5-1",hours:169,count:15}).success,false);
  r.now=r.end;
  assert.equal(advance(r,"b",{op:"answer",turn:1,choice:0}),"read");
  assert.equal(project(r,"unknown").report,undefined);
  const mine=project(r,"a").report;
  assert.equal(mine.details.length,1);
  assert.equal(mine.details[0].right,2);
  assert.equal(mine.items[1].skipped,1);
  assert.equal(mine.items[0].right,1);
  assert.deepEqual(mine.items[0].distribution,[2,0,1,0]);
  const host=project({...r,host:true},"teacher").report;
  assert.equal(host.details.length,2);
  assert.doesNotMatch(JSON.stringify(host),/"key"|"opened"/);
});
test("Live · avatar, new formats and exact-set scoring at reveal",()=>{
  const r=createGame("host",{name:"A",avatar:4,seconds:10,bonus:false},"quiz",cards,1);
  change(r,"b",{action:"join",name:"B",avatar:2},2);
  change(r,"host",{action:"member",id:r.players[1].id,approve:true},3);
  change(r,"host",{action:"start"},4);
  assert.deepEqual(present(r,"1","host",5).players.map(p=>p.avatar),[4,2]);
  assert.equal(change(r,"host",{action:"answer",turn:0,choice:5},3000),"write");
  assert.equal(present(r,"1","host",3001).correct,undefined);
  change(r,"b",{action:"answer",turn:0,choice:1},3002);
  assert.deepEqual(present(r,"1","b",3004).players.map(p=>p.points),[100,0]);
  change(r,"host",{action:"next",turn:0},3005);
  assert.equal(change(r,"b",{action:"answer",turn:1,choice:3},6000),"invalid");
});
