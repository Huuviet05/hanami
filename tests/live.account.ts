import { test, expect, type Page } from "@playwright/test";
import { change, type Game } from "../src/features/live-quiz/game";
import type { Command } from "../src/features/live-quiz/model";
import { randomUUID } from "node:crypto";
import { fixture } from "./fixtures/auth-server";
import { login } from "./fixtures/auth-emulator";

import {checkJournal} from "./fixtures/quiz-journal";
import { checkQuizImport } from "./fixtures/quiz-bulk";
import {wardrobe} from "./fixtures/live-wardrobe";
import { runLoad } from "./fixtures/live-load";

const looks=new Map<string,{avatar:number;revision:number}>();
const games=new Map<string,{game:unknown;revision:string}>();
const {state,server}=fixture(async (payload,rpc,token)=>{
  const p=payload as {op:string;pin:string;issuer:string;game:unknown;revision:string};
  if (p.issuer!=="b".repeat(64)) return {error:"denied"};
  if (process.env.HANAMI_LIVE_SQL==="1") {
    const reply=await fetch("http://127.0.0.1:3214/",{method:"POST",body:JSON.stringify({rpc,token,payload:p})});
    return reply.json();
  }
  if(rpc==="quiz_wardrobe"){
    if(!token)return {error:"denied"};
    const saved=looks.get(token)??{avatar:0,revision:0};
    if(p.op==="save"){
      const input=payload as {avatar:number;revision:number};
      if(input.revision!==saved.revision)return {...saved,conflict:true};
      looks.set(token,{avatar:input.avatar,revision:saved.revision+1});
    }
    return {...looks.get(token)??saved,conflict:false};
  }
  if (rpc==="quiz_studio") return {mine:[],public:[],queue:[]};
  const before=games.get(p.pin);
  if (p.op==="create" && before || p.op==="write" && before?.revision!==p.revision) return {error:"conflict"};
  if(before && (p.op==="answer"||p.op==="join")){
    const cmd=payload as {key:string} & Command;
    const result=change(before.game as Game,cmd.key,{...cmd,action:p.op} as Command,Date.now());
    if(result!=="write" && result!=="read")return {error:result};
    if(result==="write")before.revision=randomUUID();
  }
  if (p.op==="create"||p.op==="write") games.set(p.pin,{game:p.game,revision:randomUUID()});
  return games.has(p.pin)?{...games.get(p.pin),now:Date.now()}:{error:"expired"};
});
test.beforeAll(async()=>{
  state.profile={target_level:"N3",daily_minutes:15,timezone:"Asia/Ho_Chi_Minh"};
  await new Promise<void>(r=>server.listen(3211,"127.0.0.1",r));
});
test.afterAll(()=>{server.close();});
const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});
const shot=async(page:Page,name:string)=>{
  await page.screenshot({path:test.info().outputPath(name+".png"),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
};

test("LIV-13.6 · costumes, lobby rules, synced speed and private standings",async({page:host,browser,baseURL})=>{
  test.setTimeout(100000);
  await login(host);
  await host.goto("/phong?deck=N5-1");
  await host.getByLabel("Tên hiển thị").fill("Cá");
  await host.getByRole("combobox",{name:"Số câu",exact:true}).selectOption("1");
  await host.getByLabel("Giây mỗi câu").selectOption("10");
  await expect(host.getByLabel("Thưởng tốc độ tối đa 20 điểm mỗi câu")).toBeChecked();
  await button(host,"Phối đồ").press("Enter");
  await button(host,"Áo hoodie").click();
  await button(host,"Mũ và nơ").click();
  await button(host,"Mũ len").click();
  await button(host,"Kính").click();
  await button(host,"Kính tròn").click();
  await shot(host,"wardrobe");
  await button(host,"Mặc bộ này").click();
  await expect(host.locator(".festival-stage [data-look='282']")).toHaveCount(1);
  await host.evaluate(()=>window.scrollTo(0,0));
  await shot(host,"poster");
  await button(host,"Tạo PIN").click();
  await expect(host.locator(".live-code")).toBeVisible();
  const pin=new URL(host.url()).searchParams.get("pin")!;
  const guest=await browser.newPage({baseURL,viewport:{width:360,height:800},reducedMotion:"reduce"});
  try{
    await guest.goto("/phong");
    await guest.getByLabel("Mã PIN").fill(pin);
    await guest.getByLabel("Tên hiển thị").fill("An");
    await button(guest,"Thỏ").click();
    await button(guest,"Phối đồ").click();
    await button(guest,"Mũ và nơ").click();
    await button(guest,"Nơ lụa").click();
    await shot(guest,"wardrobe-mobile");
    await button(guest,"Mặc bộ này").click();
    await button(guest,"Xin vào phòng").click();
    await button(host,"Duyệt").click({timeout:10000});
    await expect(guest.locator(".live-code")).toBeVisible({timeout:10000});
    await expect(guest.locator(".live-row [data-look='282']")).toHaveCount(1);
    await expect(host.locator(".live-row [data-look='25']")).toHaveCount(1);
    await button(guest,"Phối đồ").click();
    await button(guest,"Áo denim").click();
    await button(guest,"Mặc bộ này").click();
    await expect(host.locator(".live-row [data-look='505']")).toHaveCount(1,{timeout:10000});
    await expect(button(guest,"Luật chơi")).toHaveCount(0);
    await button(host,"Luật chơi").click();
    await button(host,"20s").click();
    await button(host,"Áp dụng cho cả phòng").click();
    await expect(guest.locator(".invite-copy")).toContainText("20 giây mỗi câu",{timeout:10000});
    await button(host,"Ẩn bảng điểm").click();
    await expect(button(host,"Hiện bảng điểm")).toBeVisible();
    await shot(host,"lobby-styled");
    await button(host,"Che PIN và QR").click();
    await expect(host.locator(".live-code, .invite-qr")).toHaveCount(0);
    await expect(guest.locator(".live-code")).toBeVisible();
    await button(host,"Hiện PIN và QR").click();
    await button(host,"Bắt đầu trận").click();
    await expect(host.locator(".live-choices button").first()).toBeEnabled({timeout:9000});
    await expect(host.locator(".speed-line")).toContainText("+120");
    await expect(host.locator(".speed-track")).toHaveCount(0);
    await expect(guest.locator(".speed-track")).toBeVisible({timeout:9500});
    await expect(host.locator(".speed-track")).toBeVisible({timeout:9000});
    await button(host,"Tạm dừng").click();
    await expect(guest.locator(".speed-line")).toHaveAttribute("data-paused","true",{timeout:8000});
    const score=await guest.locator(".speed-track").getAttribute("aria-valuenow");
    await guest.waitForTimeout(1200);
    expect(await guest.locator(".speed-track").getAttribute("aria-valuenow")).toBe(score);
    await button(host,"Tiếp tục").click();
    await button(host,"+10 giây").click();
    await expect(button(host,"Đã gia hạn")).toBeDisabled();
    await expect(guest.locator(".arena-game")).toContainText("Đã cộng 10 giây",{timeout:9000});
    await expect(guest.locator(".speed-track")).not.toHaveAttribute("aria-valuenow",score!);
    await shot(host,"speed");
    await host.setViewportSize({width:360,height:800});
    await host.locator(".control-toggle").press("Enter");
    await expect(host.locator(".control-toggle")).toHaveAttribute("aria-expanded","true");
    await expect(button(host,"Đã gia hạn")).toBeVisible();
    await shot(host,"host-mobile");
    await host.locator(".control-toggle").press("Enter");
    await host.setViewportSize({width:1280,height:800});
    await shot(guest,"speed-mobile");
    await host.locator(".live-choices button").first().click();
    await expect(host.locator(".speed-line")).toContainText("Đã chốt");
    await expect(host.locator(".vote-count")).toHaveCount(0);
    await expect(host.locator(".answer-reaction")).toHaveCount(0);
    await guest.locator(".live-choices button").first().click();
    await expect(guest.locator(".vote-count").first()).toHaveText("2");
    await expect(guest.locator(".live-rank")).toHaveCount(0);
    await expect(guest.locator(".answer-reaction [data-look='505']")).toBeVisible();
    await expect(guest.locator(".answer-reaction .festival-petals")).toHaveCount(0);
    await button(host,"Hiện bảng điểm").click();
    await expect(guest.locator(".live-rank")).toHaveCount(2,{timeout:9000});
    await button(host,"Kết thúc trận").click();
    await expect(guest.locator(".live-podium [data-look='505']")).toBeVisible({timeout:9000});
    await shot(guest,"awards");
  }finally{await guest.close();}
});

test("LIV · PIN, host approval, simultaneous answers, reconnect and tied scores",async({page:host,browser,baseURL})=>{
  test.setTimeout(100000);
  const sql=process.env.HANAMI_LIVE_SQL==="1";
  if(sql) state.role="admin";
  await login(host);
  if(sql) await publish(host,browser,baseURL);
  else await host.goto("/phong?deck=N3-1");
  await expect(host.locator(".live-wrap h1")).toHaveText("Phòng quiz");
  await host.getByLabel("Tên hiển thị").fill("Vân",{timeout:5000});
  const count=host.getByRole("combobox",{name:"Số câu",exact:true});
  if(sql){
    await expect(count.locator("option")).toHaveCount(3);
    await count.selectOption("1");
    await button(host,"Chọn tất cả").click();
    await expect(count).toHaveValue("3");
  }
  await count.selectOption("3",{timeout:5000});
  await host.getByRole("checkbox",{name:"Thi theo đội"}).check();
  await host.getByLabel("Thưởng tốc độ tối đa 20 điểm mỗi câu").uncheck();
  await button(host,"Thỏ").click();
  await shot(host,"host");
  await button(host,"Tạo PIN").click();
  await expect(host.locator(".live-code")).toBeVisible();
  const pin=new URL(host.url()).searchParams.get("pin")!;
  expect(pin).toMatch(/^\d{8}$/);
  const guest=await browser.newPage({baseURL,viewport:{width:360,height:800},reducedMotion:"reduce"});
  try {
    await guest.goto("/phong");
    await guest.getByLabel("Mã PIN").fill(pin);
    await guest.getByLabel("Tên hiển thị").fill("Minh");
    await shot(guest,"guest");
    await button(guest,"Xin vào phòng").click();
    await expect(guest.getByText("Đang chờ chủ phòng duyệt")).toBeVisible();
    await button(host,"Duyệt").click();
    await expect(guest.locator(".live-code")).toBeVisible({timeout:10000});
    await button(host,"Khóa sảnh").click();
    await expect(button(host,"Mở sảnh")).toBeVisible();
    await expect(host.locator('.live-row [data-avatar="1"]')).toHaveCount(1);
    await host.locator(".invite-qr svg").screenshot({path:test.info().outputPath("pin.png")});
    await shot(host,"lobby");
    await button(host,"Đổi đội cho Vân").click();
    await button(host,"Đổi đội cho Minh").click();
    await expect(host.locator('.live-row .team-tag').first()).toHaveAttribute("data-team","2");
    await button(host,"Bắt đầu trận").click();
    for(let i=0;i<3;i++){
      const word=host.locator(".live-word h1");
      await expect(host.locator(".live-choices button").first()).toBeEnabled({timeout:10000});
      await expect(guest.locator(".live-word h1")).toHaveText(await word.innerText());
      await expect(guest.locator(".live-choices button").first()).toBeEnabled({timeout:10000});
      if (i===0) {
        await shot(guest,"mobile");
        await shot(host,"console");
        await button(host,"Tạm dừng").click();
        await expect(guest.locator(".live-choices button").first()).toBeHidden({timeout:9000});
        await expect(guest.locator(".live-choices [data-result=right]")).toHaveCount(0);
        await button(host,"Tiếp tục").click();
        await expect(guest.locator(".live-choices button").first()).toBeEnabled({timeout:9000});
        await host.locator(".live-choices button").first().click();
        await expect(host.locator(".live-wrap")).toContainText("Đã chốt đáp án");
        await host.reload();
        await expect(host.locator(".live-choices button").first()).toBeDisabled();
        await expect(host.locator(".live-choices [data-result=right]")).toHaveCount(0);
        await guest.locator(".live-choices button").first().click();
      } else {
        await Promise.all([host,guest].map(page=>page.locator(".live-choices button").nth(i===1?3:i).click()));
      }
      await expect(guest.locator(".live-choices [data-result=right]")).toHaveCount(1,{timeout:10000});
      await expect(host.locator(".live-rank")).toHaveCount(2,{timeout:10000});
      await button(host,i===2?"Kết thúc trận":"Câu tiếp theo").click();
    }
    for(const page of [host,guest]){
      await expect(button(page,"Câu tiếp theo")).toHaveCount(0);
      await expect(page.getByText("Chơi lượt mới")).toBeVisible({timeout:10000});
      await expect(page.locator(".live-rank b:first-child")).toHaveText(["#1","#1"]);
      const points=await page.locator(".live-rank b:last-child").allTextContents();
      expect(points[0]).toBe(points[1]);
    }
    await expect(host.locator(".team-grid")).toHaveCount(1);
    await expect(host.getByRole("combobox",{name:"Xem theo người chơi"})).toBeVisible();
    await expect(guest.locator(".match-report select")).toHaveCount(0);
    await expect(guest.locator(".match-report details")).toHaveCount(3);
    await button(guest,"Đổi chế độ sáng tối").click();
    await expect(guest.locator(".live-podium li b")).toHaveText(["#1","#1"]);
    await shot(guest,"scores");
    const practice=guest.getByRole("button",{name:/^Luyện lại [0-9]+ câu/});
    if(sql){
      await practice.click();
      await guest.locator(".arena-practice .live-choices button").first().click();
      await expect(guest.locator(".arena-practice [role=status]")).toBeVisible();
      await button(guest,"Quay lại bảng điểm").click();
      await button(host,"Chữa bài cùng nhau").click();
      await expect(guest.locator(".arena-review")).toBeVisible({timeout:10000});
      await host.getByLabel("Câu đang chữa").selectOption("2");
      await expect(guest.locator(".arena-review .live-word h1")).toHaveText("秋",{timeout:10000});
      await guest.reload();
      await expect(guest.locator(".arena-review .live-word h1")).toHaveText("秋",{timeout:10000});
      await expect(guest.locator(".arena-review")).not.toContainText("Vân");
      await shot(guest,"correction");
      await shot(host,"review");
      await button(host,"Dừng chữa bài").click();
      await expect(guest.locator(".live-rank")).toHaveCount(2,{timeout:10000});
      const [file]=await Promise.all([host.waitForEvent("download"),button(host,"Xuất Excel").click()]);
      const Excel=(await import("exceljs")).default;
      const book=new Excel.Workbook();
      await book.xlsx.readFile(await file.path());
      expect(book.worksheets).toHaveLength(5);
      expect(book.getWorksheet("Chi tiết")!.rowCount).toBe(7);
      const match=(await host.getByRole("link",{name:"Mở báo cáo đã lưu"}).getAttribute("href"))!.split("/").pop();
      const url="/api/v1/live/reports/"+match;
      expect((await guest.request.get(url)).status()).toBe(401);
      const observer=await browser.newPage({baseURL});
      try{
        await login(observer,"other@example.invalid");
        expect((await observer.request.get(url)).status()).toBe(404);
      }finally{await observer.close();}
      const save={headers:{origin:baseURL!},data:{action:"save-result",match,pin}};
      expect(await (await guest.request.post("/api/v1/live",save)).json()).toEqual({error:"signin"});
      const saved=await (await host.request.post("/api/v1/live",save)).json();
      expect(saved.saved).toBeTruthy();
      expect(await (await host.request.post("/api/v1/live",save)).json()).toEqual(saved);
      await host.goto("/phong?pin="+pin);
      await button(host,"Lưu vào lượt làm").click();
      await expect(host.locator(".jr-line")).toHaveCount(3);
      await host.goto("/phong?pin="+pin);
      await button(host,"Luyện lại 1 câu").click();
      await expect(host.locator(".dq-prompt")).toHaveText("夏");
      await host.locator(".dq-options label").nth(1).click();
      await button(host,"Kiểm tra đáp án").click();
      await host.getByRole("link",{name:"Xem báo cáo chi tiết"}).click();
      await expect(host.locator(".jr-score")).toHaveText("100%");
      await host.goto("/phong?pin="+pin);
      await host.getByRole("link",{name:"Mở báo cáo đã lưu"}).click();
      await expect(host).toHaveURL(/quiz\/bao-cao\//);
      await host.reload();
      await expect(host.locator(".match-report select option")).toHaveCount(2);
      await host.locator(".match-report select").selectOption({index:1});
      await host.locator(".match-report summary").first().click();
      await expect(host.locator(".report-option").first()).toBeVisible();
      await shot(host,"report");
      await host.goto("/phong?pin="+pin);
      await button(host,"Tạo PIN mới với cùng bộ câu").click();
      await expect(host.locator(".live-code")).toBeVisible();
      expect(new URL(host.url()).searchParams.get("pin")).not.toBe(pin);
    }
  } finally {await guest.close();}
});

async function publish(host:Page,browser:import("@playwright/test").Browser,baseURL?:string){
  const author=await browser.newPage({baseURL,viewport:{width:360,height:800}});
  try {
    await login(author,"other@example.invalid");
    await author.goto("/quiz/soan");
    await author.getByLabel("Tên quiz").fill("Bốn mùa Kyoto");
    for(const [i,term] of ["春","夏","秋"].entries()) {
      if(i) await button(author,"Thêm câu").click();
      await author.getByLabel("Câu hỏi tiếng Nhật").fill(term);
      for(const [j,name] of ["Xuân","Hạ","Thu","Đông"].entries())
        await author.getByLabel("Lựa chọn "+"ABCD"[j]).fill(name);
      await author.getByLabel("Đáp án đúng "+"ABCD"[i]).check();
      await author.getByLabel("Lời giải",{exact:true}).fill("Lời giải riêng "+i);
    }
    await author.getByRole("checkbox",{name:/Tôi tự biên soạn/}).check();
    await shot(author,"editor");
    await button(author,"Lưu quiz").click();
    await expect(button(author,"Gửi duyệt")).toBeVisible({timeout:12000});
    await button(author,"Gửi duyệt").click();
    await expect(author).toHaveURL(/tab=mine/);
    await host.goto("/quiz?tab=queue");
    await host.getByRole("link",{name:"Xem và duyệt"}).click();
    await button(host,"Duyệt và xuất bản").click();
    await button(host,"Xác nhận · Duyệt và xuất bản").click();
    await expect(host).toHaveURL(/\/quiz$/);
    await author.goto("/quiz");
    await author.getByRole("searchbox",{name:"Tìm quiz"}).fill("bon mua");
    await author.getByRole("link",{name:"Luyện một mình",exact:true}).click();
    await expect(author.locator(".studio-play h1")).toHaveText("春");
    expect(await author.content()).not.toContain("Lời giải riêng 0");
    await author.getByText("Xuân",{exact:true}).click();
    await button(author,"Kiểm tra đáp án").click();
    await expect(author.locator(".studio-play")).toContainText("Lời giải riêng 0");
    await host.locator(".studio-row").filter({hasText:"Bốn mùa Kyoto"}).getByRole("link",{name:"Tạo phòng"}).click();
    await expect(host.getByRole("combobox",{name:"Chọn quiz"})).toHaveValue(/^quiz:/);
  } finally {await author.close();}
}
test("LIV-09 · tự làm sau khi chủ phòng thoát, nộp riêng, khóa đáp án tới khi kết thúc",async({page:host,browser,baseURL})=>{
  test.skip(process.env.HANAMI_LIVE_SQL!=="1","SQL isolation only");
  test.setTimeout(110000);
  await login(host);
  await host.goto("/quiz/soan");
  await host.getByLabel("Tên quiz").fill("色と季節");
  await host.getByLabel("Dạng câu hỏi").selectOption("multi");
  await host.getByLabel("Câu hỏi tiếng Nhật").fill("色を選んでください。");
  for(const [i,opt] of ["Đỏ","Gió","Xanh","Hạ"].entries())
    await host.getByLabel("Lựa chọn "+"ABCD"[i]).fill(opt);
  for(const word of ["A","C"])await host.getByLabel("Đáp án đúng "+word).check();
  await host.getByLabel("Lời giải",{exact:true}).fill("Đỏ và xanh là màu.");
  await button(host,"Thêm câu").click();
  await host.getByLabel("Dạng câu hỏi").selectOption("boolean");
  await host.getByLabel("Câu hỏi tiếng Nhật").fill("冬は寒いです。");
  await host.getByLabel("Lời giải",{exact:true}).fill("Mùa đông lạnh.");
  await host.getByRole("checkbox",{name:/Tôi tự biên soạn/}).check();
  await button(host,"Lưu quiz").click();
  await host.getByRole("link",{name:"Tạo phòng",exact:true}).click();
  await host.getByLabel("Cách chơi").selectOption("self");
  await host.getByLabel("Thời hạn").selectOption("168");
  await button(host,"Tạo liên kết giao bài").click();
  await expect(host.locator(".invite-qr svg")).toBeVisible({timeout:15000});
  await host.locator(".invite-qr svg").screenshot({path:test.info().outputPath("assignment-qr.png")});
  const link=host.url();
  expect(link).toMatch(/phong\/bai\/[a-f0-9-]+$/);
  await shot(host,"assignment");
  await host.goto("/quiz/bai-giao");
  const guest=await browser.newPage({baseURL,viewport:{width:360,height:780},reducedMotion:"reduce"});
  const other=await browser.newPage({baseURL,viewport:{width:640,height:400}});
  try {
    for(const [page,n] of [[guest,"Minh"],[other,"An"]] as const){
      await page.goto(link);
      await page.getByLabel("Tên hiển thị").fill(n);
      await button(page,"Bắt đầu làm bài").click();
      await expect(page.locator(".live-choices button")).toHaveCount(4);
      expect(await page.content()).not.toContain("Đỏ và xanh là màu.");
    }
    await guest.locator(".live-choices button").first().click();
    await guest.locator(".live-choices button").nth(2).click();
    await shot(guest,"multiple");
    await button(guest,"Chốt đáp án").click();
    await expect(guest.locator(".live-choices button")).toHaveCount(2);
    await guest.reload();
    await expect(guest.locator(".live-choices button")).toHaveCount(2);
    await expect(other.locator(".live-choices button")).toHaveCount(4);
    await guest.locator(".live-choices button").first().click();
    await expect(guest.getByText("Đã nộp",{exact:true})).toBeVisible();
    await expect(guest.locator(".match-report")).toHaveCount(0);
    await host.reload();
    await host.locator(".studio-row").filter({hasText:"色と季節"}).getByRole("link").first().click();
    await expect(host.locator(".live-row")).toHaveCount(2);
    await expect(host.locator(".match-report")).toHaveCount(0);
    await button(host,"Kết thúc bài").click();
    await button(host,"Xác nhận").click();
    await expect(host.locator(".match-report select option")).toHaveCount(2);
    await guest.reload();
    await expect(guest.locator(".match-report")).toContainText("100%");
    await expect(guest.locator(".match-report select")).toHaveCount(0);
    await guest.locator(".match-report summary").first().click();
    await expect(guest.locator(".report-option[data-correct=true]")).toHaveCount(3);
    await shot(guest,"assignment-result");
    await other.reload();
    await expect(other.locator(".live-choices")).toHaveCount(0);
    await expect(other.locator(".match-report")).toContainText("0%");
  }finally{await guest.close();await other.close();}
});

for(const total of [15,188] as const){
  test("LIVE LOAD · 30 simultaneous players · "+total+" questions", async({page,playwright,baseURL})=>{
    test.skip(process.env.HANAMI_LIVE_LOAD!=="1"||process.env.HANAMI_LIVE_SQL!=="1","Opt-in isolated load test");
    test.setTimeout(20*60*1000);
    await login(page);
    await runLoad(page,playwright,baseURL,total);
  });
}

test("Studio bulk · xlsx, CSV, JSON, 500 questions, practice, live and assignment",async({page})=>{
  test.skip(process.env.HANAMI_LIVE_SQL!=="1","Isolated PostgreSQL required");
  test.setTimeout(120000);
  await checkQuizImport(page);
});

test("QUI-10 · journal, per-item time, private retry and deck snapshots",async({page})=>{
  test.skip(process.env.HANAMI_LIVE_SQL!=="1","Isolated PostgreSQL required");
  test.setTimeout(120000);
  await checkJournal(page);
});

test("LIV-13.7 · wardrobe across devices and accounts, stale edits, retry and room seats",async({page,browser,baseURL})=>{
  test.skip(process.env.HANAMI_LIVE_SQL!=="1","Isolated PostgreSQL required");
  test.setTimeout(140000);
  await wardrobe(page,browser,baseURL);
});

test("LIV-13.10 · host setup, safe keyboard, auto-advance and manual finish",async({page:host,browser,baseURL})=>{
  test.setTimeout(110000);
  await login(host);
  await host.goto("/quiz");
  await host.locator(".studio-levels").getByRole("button",{name:"N3"}).click();
  const row=host.locator(".studio-row").first();
  await row.locator(".shelf-mark").click();
  await host.goto("/phong");
  await button(host,"Tìm quiz").click();
  const picker=host.getByRole("dialog");
  await picker.getByLabel("Nguồn quiz").selectOption("pins");
  await expect(picker.locator(".finder-list button")).toHaveCount(1);
  await picker.getByRole("searchbox").fill("danh tu");
  await picker.locator(".finder-list button").first().press("Enter");
  await expect(host.locator("#host-deck")).toHaveValue("N3-1");
  await host.getByRole("button",{name:/^Tiêu chuẩn/}).click();
  await expect(host.getByRole("combobox",{name:"Số câu",exact:true})).toHaveValue("10");
  await expect(host.locator(".round-duration")).toContainText("00:03:20");
  await host.getByRole("combobox",{name:"Số câu",exact:true}).selectOption("2");
  await host.getByLabel("Tên hiển thị").fill("Điệp");
  await host.setViewportSize({width:1440,height:960});
  await host.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
  await shot(host,"host-setup");
  await host.setViewportSize({width:360,height:800});
  await host.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
  await shot(host,"host-compact");
  await host.setViewportSize({width:1340,height:880});
  await button(host,"Tạo PIN").click();
  await expect(host.locator(".live-code")).toBeVisible();
  const guest=await browser.newPage({baseURL,viewport:{width:360,height:800}});
  try{
    await guest.goto(host.url());
    await guest.getByLabel("Tên hiển thị").fill("さくら");
    await button(guest,"Xin vào phòng").click();
    await button(host,"Duyệt").click({timeout:12000});
    await expect(guest.locator(".live-code")).toBeVisible({timeout:10000});
    await expect(guest.getByLabel("Chuyển câu")).toHaveCount(0);
    await host.getByLabel("Chuyển câu").selectOption("5");
    await button(host,"Bắt đầu trận").click();
    await expect(host.locator(".live-choices button").first()).toBeEnabled({timeout:10000});
    await host.keyboard.press("a");
    await expect(host.locator(".live-choices button").first()).toBeEnabled();
    await button(host,"Phím trả lời 1–4 hoặc A–D").click();
    await host.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent("keydown",{key:"a",isComposing:true,bubbles:true})));
    await button(host,"Chốt câu").click();
    await host.keyboard.press("1");
    await host.keyboard.press("Escape");
    await expect(host.getByRole("dialog")).toHaveCount(0);
    await expect(host.locator(".live-choices button").first()).toBeEnabled();
    await host.keyboard.press("1");
    await expect(host.locator(".live-choices button").first()).toHaveAttribute("aria-pressed","true");
    await guest.locator(".live-choices button").first().click();
    await expect(host.locator(".round-advance")).toBeVisible({timeout:10000});
    await button(host,"Dừng tự chuyển").click();
    await expect(host.getByLabel("Chuyển câu")).toHaveValue("0");
    await host.getByLabel("Chuyển câu").selectOption("5");
    await expect(host.locator(".vote-bar")).toHaveCount(4);
    await shot(host,"host-reveal");
    await expect(host.locator(".festival-index")).toContainText("Câu 2",{timeout:12000});
    await expect(host.locator(".live-choices button").first()).toBeEnabled({timeout:9000});
    await expect(guest.locator(".festival-index")).toContainText("Câu 2",{timeout:9000});
    await shot(host,"host-playing");
    await guest.context().setOffline(true);
    await expect(guest.locator(".room-reconnect")).toBeVisible();
    await guest.context().setOffline(false);
    await expect(guest.locator(".room-reconnect")).toHaveCount(0,{timeout:8000});
    await host.keyboard.press("b");
    await guest.locator(".live-choices button").last().click();
    await expect(button(host,"Kết thúc trận")).toBeVisible({timeout:9000});
    await expect(host.locator(".round-advance")).toHaveCount(0);
    await button(host,"Kết thúc trận").click();
    await expect(guest.locator(".personal-recap")).toBeVisible({timeout:9000});
    await host.getByRole("searchbox",{name:"Tìm theo số câu hoặc nội dung"}).fill("2");
    await expect(host.locator(".match-report details")).toHaveCount(1);
    await expect(host.locator(".match-report summary")).toContainText("Câu 2");
    await shot(guest,"mobile-results");
    await shot(host,"host-results");
  }finally{await guest.close();}
});
