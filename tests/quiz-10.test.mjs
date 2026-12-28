import test from "node:test";
import assert from "node:assert/strict";
import {pinFromText,responseTime} from "../src/features/live-quiz/entry-tools.ts";
import {publicPins,matchesQuiz} from "../src/features/quiz-studio/discovery.ts";
import {answerKey} from "../src/features/live-quiz/shortcuts.ts";
import {reportRows,pageSize} from "../src/features/live-quiz/report-page.ts";

test("PIN paste preserves leading zeros and never joins a truncated or ambiguous invitation",()=>{
  for(const value of ["０００１ ０２０３","0001-0203","https://example.org/phong?via=2&pin=00010203"])
    assert.equal(pinFromText(value),"00010203");
  for(const value of ["https://example.org/test?pin=00010203","234567899","1234567","1234a5678","https://x/phong?pin=11111111&pin=01234567"])
    assert.equal(pinFromText(value),"");
  assert.equal(responseTime(500,60),"08:20:00");
});
test("Quiz search handles Vietnamese and Japanese without losing voicing marks",()=>{
  assert.ok(matchesQuiz("N3 · 04 · Địa điểm","dia diem n3"));
  assert.ok(matchesQuiz("学校でパーティー","ﾊﾟｰﾃｨｰ"));
  assert.equal(matchesQuiz("はし","ばし"),false);
  assert.equal(matchesQuiz("ば","ぱ"),false);
});
test("Pins only store unique public identifiers",()=>{
  const id="quiz:01234567-abcd-4801-9222-012345678901";
  assert.deepEqual(publicPins(JSON.stringify(["N5-1",id,"draft:"+id.slice(5),"N5-1",null,"private"])),["N5-1",id]);
  assert.deepEqual(publicPins("invalid-json"),[]);
  assert.deepEqual(publicPins("{}"),[]);
});
test("Answer shortcuts ignore composition, repeats, modifiers, hidden options and Enter",()=>{
  for(const k of ["1","a","A"])assert.equal(answerKey({key:k},2),0);
  assert.equal(answerKey({key:"4"},4),3);
  for(const k of ["Enter","3","D","0","Escape"])assert.equal(answerKey({key:k},2),-1);
  for(const flag of ["defaultPrevented","ctrlKey","altKey","metaKey","repeat","shiftKey","isComposing","keyCode"])
    assert.equal(answerKey({key:"2",[flag]:flag==="keyCode"?229:true},4),-1);
});
test("500-question reports preserve original indexes across filters, sort, omissions and pagination",()=>{
  const items=Array.from({length:500},(_,i)=>({question:{prompts:["Bài tập "+(i+1)]},correct:0,right:500-i,skipped:0}));
  const member={marks:items.map((_,i)=>i===0?null:{choice:i%2})};
  const find=(query,missed=false,hard=false)=>reportRows({items},member,{query,missed,hard});
  assert.equal(find("bai tap").length,500);
  assert.equal(find("＃５００")[0].index,499);
  assert.equal(find("3",true).length,0);
  assert.equal(find("1",true)[0].index,0);
  assert.equal(find("",true,true).length,251);
  assert.equal(find("",true,true)[0].index,499);
  assert.equal(find("").slice(pageSize,2*pageSize)[0].index,20);
});
