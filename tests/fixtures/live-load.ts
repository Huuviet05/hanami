import {expect, type APIRequestContext, type Page, type APIRequest} from "@playwright/test";
import type {Reply, View} from "../../src/features/live-quiz/model";

export async function runLoad(host:Page,playwright:{request:APIRequest},baseURL:string|undefined,total:15|188){
  if(baseURL!=="http://127.0.0.1:3210" || process.env.HANAMI_LIVE_SQL!=="1")
    throw Error("Only run this test in the isolated live fixture");
  const duration:number[]=[];
  const guests:APIRequestContext[]=[];
  const expected=Array(30).fill(0) as number[];
  const started=Date.now();
  const deck=total===15?"N5-1":"N2-4";
  await host.setViewportSize({width:360,height:800});
  await host.goto("/phong?deck="+deck);
  const over=await host.request.post("/api/v1/live",{headers:{origin:baseURL},data:{
    action:"create",source:deck,count:total+1,name:"P0",seconds:60,bonus:false
  }});
  expect(await over.json()).toEqual({error:"changed"});
  await over.dispose();
  const selector=host.getByRole("combobox",{name:"Số câu",exact:true});
  await expect(selector.locator("option")).toHaveCount(total);
  await selector.selectOption("1");
  await host.getByRole("button",{name:"Chọn tất cả",exact:true}).click();
  await expect(selector).toHaveValue(String(total));
  await host.getByLabel("Tên hiển thị").fill("P0");
  await host.getByLabel("Thi theo đội").check();
  await host.getByLabel("Thưởng tốc độ tối đa 20 điểm mỗi câu").check();
  await host.getByLabel("Giây mỗi câu").selectOption("60");
  expect(await host.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await host.getByRole("button",{name:"Tạo PIN",exact:true}).click();
  await expect(host.locator(".live-code")).toBeVisible({timeout:15000});
  const pin=new URL(host.url()).searchParams.get("pin");
  expect(pin).toMatch(/^\d{8}$/);
  // Stop UI polling. The browser's cookie jar is seat zero.
  await host.goto("/quiz");
  const post=async(ctx:APIRequestContext,cmd:Record<string,unknown>):Promise<Reply>=>{
    const start=performance.now();
    const response=await ctx.post("/api/v1/live",{headers:{origin:baseURL},data:{pin,...cmd},timeout:15000});
    const result=await response.json() as Reply;
    await response.dispose();
    if(cmd.action==="answer")duration.push(Math.round(performance.now()-start));
    return result;
  };
  async function play(ctx:APIRequestContext,cmd:Record<string,unknown>):Promise<View>{
    const data=await post(ctx,cmd);
    if("error" in data)throw Error("Phase "+cmd.action+" / "+cmd.turn+" failed: "+data.error);
    return data.view;
  }
  const read={action:"read"};
  try{
    for(let i=1;i<=30;i++)guests.push(await playwright.request.newContext({baseURL}));
    const players=[host.request,...guests.slice(0,29)];
    const queue=await Promise.all(players.slice(1).map((ctx,i)=>play(ctx,{action:"join",name:"P"+(i+1),avatar:31679-i})));
    expect(queue.every(v=>v.phase==="waiting")).toBe(true);
    expect(new Set(queue.map(v=>v.me)).size).toBe(29);
    expect(await post(guests[29],{action:"join",name:"full"})).toEqual({error:"full"});
    await play(host.request,{action:"admit",ids:queue.map(person=>person.me)});
    let view=await play(host.request,{action:"start"});
    expect(view.players).toHaveLength(30);
    expect(view.players.filter(p=>p.avatar!>=31651)).toHaveLength(29);
    expect(view.grace).toBe(true);
    expect(view.players.filter(p=>p.team===1)).toHaveLength(15);
    expect(view.count).toBe(total);
    const words=new Set();
    for(let turn=0;turn<total;turn++){
      if(view.turn!==turn || view.phase!=="playing" || view.correct!==undefined || view.explanation!==undefined)
        throw Error("Unexpected question or early solution "+turn);
      words.add(view.question!.prompts[0]);
      if(view.start>view.now)await new Promise(r=>setTimeout(r,view.start-view.now+20));
      const send=(ctx:APIRequestContext,i:number)=>play(ctx,{action:"answer",turn,choice:(i+turn)%4,activeMs:130});
      // All 30 requests are in flight together. Never retry failed submissions here.
      const batch=await Promise.all(players.map(send));
      if(!batch.every((v,i)=>v.turn===turn && v.answer===(i+turn)%4 &&
        (v.phase==="reveal" || (v.correct===undefined && v.explanation===undefined))))
        throw Error("Incorrect answer receipt "+turn);
      const open=batch.find(v=>v.phase==="reveal");
      if(!open || open.correct===undefined || !open.players.every(p=>p.answered))throw Error("Missing reveal "+turn);
      for(let i=0;i<30;i++)expected[i]+=Number((i+turn)%4===open.correct);
      if(turn===0 || turn===10 || turn===total-1){
        const again=await Promise.all(players.map((ctx,i)=>play(ctx,{action:"answer",turn,choice:(i+turn+1)%4})));
        expect(again.every((v,i)=>v.answer===(i+turn)%4 && v.end===view.end)).toBe(true);
        const reconnect=await play(players[11],read);
        expect(reconnect.answer).toBe((turn+11)%4);
        expect(reconnect.end).toBe(view.end);
      }
      view=await play(host.request,{action:"next",turn});
      if((turn+1)%25===0)console.log("LOAD completed",turn+1,"of",total);
    }
    expect(words.size).toBe(total);
    expect(view.phase).toBe("finished");
    expect(view.report!.answered).toBe(30*total);
    expect(view.report!.details).toHaveLength(30);
    for(const p of view.report!.details){
      expect(p.right).toBe(expected[Number(p.name.slice(1))]);
      expect(p.answered).toBe(total);
      expect(p.points).toBe(100*p.right+p.marks.reduce((s,m)=>s+m!.bonus,0));
    }
    const match=view.match;
    await play(host.request,{action:"review",index:total-1,match});
    const sync=await Promise.all(players.map(ctx=>post(ctx,{action:"signal",match})));
    expect(sync).toEqual(players.map(()=>({review:total-1})));
    const after=await play(host.request,{action:"review",index:-1,match});
    expect(after.report).toEqual(view.report);
    const guest=await play(players[12],read);
    expect(guest.report!.details).toHaveLength(1);
    expect(guest.report!.details[0].name).toBe("P12");
    await host.goto("/quiz/bao-cao/"+view.reportId);
    await expect(host.locator(".match-report select option")).toHaveCount(30);
    const rows=host.locator(".match-report details");
    const seen:string[]=[];
    while(seen.length<total){
      await expect(rows).toHaveCount(Math.min(20,total-seen.length));
      await expect(rows.first()).toHaveAttribute("id","answer-line-"+seen.length);
      seen.push(...await rows.evaluateAll(nodes=>nodes.map(node=>node.id)));
      if(seen.length<total)await host.getByRole("button",{name:"Trang sau",exact:true}).click();
    }
    expect(seen).toEqual(Array.from({length:total},(_,i)=>"answer-line-"+i));
    duration.sort((a,b)=>a-b);
    console.log("LOAD",JSON.stringify({total,players:30,stored:view.report!.answered,duplicates:90,
      p95ms:duration[Math.ceil(duration.length*.95)-1],maxMs:duration.at(-1),elapsedMs:Date.now()-started}));
  }finally{await Promise.all(guests.map(g=>g.dispose()));}
}
