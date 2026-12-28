import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fixture } from "./fixtures/auth-server";
import { login } from "./fixtures/auth-emulator";

const games=new Map<string,{game:unknown;revision:string}>();
const {state,server}=fixture(async payload=>{
  const p=payload as {op:string;pin:string;issuer:string;game:unknown;revision:string};
  if (p.issuer!=="b".repeat(64)) return {error:"denied"};
  if (process.env.HANAMI_LIVE_SQL==="1") {
    const reply=await fetch("http://127.0.0.1:3214/",{method:"POST",body:JSON.stringify(p)});
    return reply.json();
  }
  const before=games.get(p.pin);
  if (p.op==="create" && before || p.op==="write" && before?.revision!==p.revision) return {error:"conflict"};
  if (p.op!=="read") games.set(p.pin,{game:p.game,revision:randomUUID()});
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
test("LIV · PIN, host approval, simultaneous answers, reconnect and tied scores",async({page:host,browser,baseURL})=>{
  test.setTimeout(100000);
  await login(host);
  await host.goto("/phong?deck=N3-1");
  await expect(host.locator(".live-wrap h1")).toHaveText("Phòng quiz");
  await host.getByLabel("Tên hiển thị").fill("Vân",{timeout:5000});
  await host.getByRole("combobox",{name:"Số câu",exact:true}).selectOption("3",{timeout:5000});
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
    await shot(host,"lobby");
    await button(host,"Bắt đầu trận").click();
    for(let i=0;i<3;i++){
      const word=host.locator(".live-word h1");
      await expect(host.locator(".live-choices button").first()).toBeEnabled({timeout:10000});
      await expect(guest.locator(".live-word h1")).toHaveText(await word.innerText());
      await expect(guest.locator(".live-choices button").first()).toBeEnabled({timeout:10000});
      if (i===0) {
        await shot(guest,"mobile");
        await host.locator(".live-choices button").first().click();
        await expect(host.locator(".live-wrap")).toContainText("Đã chốt đáp án");
        await host.reload();
        await expect(host.locator(".live-choices button").first()).toBeDisabled();
        await expect(host.locator(".live-choices [data-result=right]")).toHaveCount(0);
        await guest.locator(".live-choices button").first().click();
      } else {
        await Promise.all([host,guest].map(page=>page.locator(".live-choices button").nth(i).click()));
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
    await button(guest,"Đổi chế độ sáng tối").click();
    await shot(guest,"scores");
  } finally {await guest.close();}
});
