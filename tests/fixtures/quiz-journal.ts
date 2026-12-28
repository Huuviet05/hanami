import {expect,test,type Page} from "@playwright/test";
import {login} from "./auth-emulator";

export async function checkJournal(page:Page){
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  const link=(name:string)=>page.getByRole("link",{name,exact:true});
  const fit=async(name:string)=>{
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.evaluate(()=>scrollTo({top:0,behavior:"instant"}));
    await page.screenshot({path:test.info().outputPath(name+".png"),fullPage:true});
  };
  await login(page);
  await page.goto("/quiz/luot-lam");
  const previous=await page.locator(".jr-run").count();
  await page.goto("/quiz/soan");
  await page.getByLabel("Tên quiz").fill("五つの季節");
  await button("Nhập câu hỏi").click();
  const data=Array.from({length:5},(_,i)=>({
    kind:i===2?"boolean":"single",prompt:"語彙 "+(i+1),
    options:i===2?[]:["春","夏","秋","冬"],answer:i===2?"TRUE":"A",explanation:"Lời giải riêng "+(i+1)
  }));
  await page.locator('input[type="file"]').setInputFiles({name:"five.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
  await button("Thêm 5 câu").click();
  await page.getByRole("checkbox",{name:/Tôi tự biên soạn/}).check();
  await button("Lưu quiz").click();
  await link("Luyện thử").click();
  for(let i=0;i<5;i++){
    await expect(page.locator(".studio-play h1")).toHaveText("語彙 "+(i+1));
    if(i!==2)await page.locator(".studio-choice").nth(i===1?1:0).click();
    if(i===1)await page.waitForTimeout(800);
    await button(i===2?"Bỏ qua":"Kiểm tra đáp án").click();
    if(i<4)await button("Câu tiếp theo").click();
  }
  await link("Xem báo cáo chi tiết").click();
  await expect(page.locator(".jr-score")).toHaveText("60%");
  await expect(page.locator(".jr-summary")).toContainText("Đã đo 5/5 câu");
  const original=page.url();
  await page.reload();
  await expect(page.locator(".jr-line")).toHaveCount(5);
  await page.locator(".jr-line summary").nth(1).click();
  await expect(page.locator(".jr-answer").nth(1)).toContainText("Lời giải riêng 2");
  await fit("detail");
  await page.setViewportSize({width:360,height:800});
  await button("Sai").click();
  await expect(page.locator(".jr-line")).toHaveCount(1);
  await fit("mobile");
  await button("Tất cả").click();
  await page.getByLabel("Kỹ năng hoặc dạng câu").selectOption({label:"Đúng/sai"});
  await expect(page.locator(".jr-line")).toHaveCount(1);
  await page.getByLabel("Gồm cả câu bỏ trống").check();
  await expect(link("Luyện lại 2 câu")).toBeVisible();
  await page.getByLabel("Gồm cả câu bỏ trống").uncheck();
  const [response]=await Promise.all([page.waitForResponse(r=>r.request().isNavigationRequest()&&r.url().includes("/luyen-lai")),link("Luyện lại 1 câu").click()]);
  expect(await response.text()).not.toContain("Lời giải riêng");
  await expect(page.locator(".dq-prompt")).toHaveText("語彙 2");
  await page.locator(".dq-options label").first().click();
  await button("Kiểm tra đáp án").click();
  await link("Xem báo cáo chi tiết").click();
  await expect(page.locator(".jr-score")).toHaveText("100%");
  expect(page.url()).not.toBe(original);
  const retry=page.url();
  await link("Lượt làm của tôi").last().click();
  await expect(page.locator(".jr-run")).toHaveCount(previous+2);
  for(const url of [original,retry]){
    await expect(page.locator('.jr-run[href="'+new URL(url).pathname+'"]')).toHaveCount(1);
  }
  await fit("history");
  await page.goto(original);
  await expect(page.locator(".jr-score")).toHaveText("60%");
  await page.goto("/luyen-tap/bo-the?deck=N5-1");
  await page.locator("#dq-count").selectOption("1");
  await button("Bắt đầu luyện").click();
  await button("Gợi ý 0/2").click();
  await expect(button("Gợi ý 1/2")).toBeVisible();
  await button("Bỏ qua").click();
  await button("Xem kết quả").click();
  await link("Xem báo cáo chi tiết").click();
  await expect(page.locator(".jr-score")).toHaveText("0%");
  await expect(link("Luyện lại 1 câu")).toBeVisible();
  await page.locator(".jr-line summary").first().click();
  await expect(page.locator(".jr-answer")).toContainText("Đã dùng 1 gợi ý");
  await page.locator(".language-trigger").press("Enter");
  await page.getByRole("menuitemradio",{name:"日本語"}).press("Enter");
  await expect(page.locator(".jr-summary")).toContainText("1問あたりの平均");
  await fit("ja");
}
