import { expect, test, type Page } from "@playwright/test";
import data from "../seed/bo-tu-vung-full-N5-N1/Tu-vung-N5-N4-N3.json" with {type: "json"};

const path = "/luyen-tap/bo-the?deck=N3-1";
const fit = async (page:Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
const snap = async (page:Page, name:string) => {
  if (!process.env.HANAMI_ARTIFACTS) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({path:process.env.HANAMI_ARTIFACTS+"/"+name+".png",fullPage:true});
};
const button = (page:Page,name:string) => page.locator(".dq").getByRole("button",{name,exact:true});

test("Deck quiz · guest multi with hints, correct and extra choices, review and reset", async ({page})=>{
  await page.setViewportSize({width:1366,height:820});
  await page.goto(path);
  await expect(page.locator("#dq-source")).toHaveValue("N3-1");
  await button(page,"Chọn nhiều").click();
  await page.getByRole("combobox",{name:"Số câu",exact:true}).selectOption("2");
  await snap(page,"dq-setup");
  await button(page,"Bắt đầu luyện").click();
  await expect(page.locator(".dq-prompt span")).toHaveCount(2);
  await page.getByRole("button",{name:"Gợi ý 0/2"}).click();
  await expect(page.locator(".dq-clue")).toBeVisible();
  const prompts = await page.locator(".dq-prompt span").allTextContents();
  for (const prompt of prompts.reverse()){
    const term=data.find(t=>t.level==="N3"&&t.unit===1&&t.word===prompt)!;
    await page.locator(".dq-options label").filter({has:page.getByText(term.meaning_vi,{exact:true})}).click();
  }
  await snap(page,"dq-multi");
  await button(page,"Kiểm tra đáp án").click();
  await expect(page.locator(".dq-feedback")).toContainText("Đúng với gợi ý");
  await button(page,"Câu tiếp theo").click();
  await expect(page.locator(".dq-options label")).toHaveCount(4);
  for(const label of await page.locator(".dq-options label").all()) await label.click();
  await button(page,"Kiểm tra đáp án").click();
  await expect(page.locator(".dq-feedback")).toContainText("Chọn dư");
  await button(page,"Xem kết quả").click();
  await expect(page.locator(".dq-score")).toContainText("50%");
  await expect(page.locator(".dq details")).toHaveCount(2);
  await snap(page,"dq-end");
  await button(page,"Luyện lại câu sai và bỏ trống").click();
  await expect(page.locator(".dq-counter")).toContainText("1 / 1");
  await button(page,"Bỏ qua").click();
  await button(page,"Xem kết quả").click();
  await expect(page.locator(".dq-score")).toContainText("0%");
  await expect(page.getByText("Kết quả ban đầu", {exact:false})).toContainText("1/2");
  await button(page,"Đổi bộ thẻ").click();
  await expect(page.locator("#dq-source")).toHaveValue("N3-1");
});

test("Deck quiz · pair with keyboard, undo, verify 3/4 and fit 360px with no motion", async ({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(path);
  await button(page,"Ghép cặp").press("Enter");
  await page.getByRole("combobox",{name:"Số câu",exact:true}).selectOption("1");
  await page.locator(".dq-guided input").uncheck();
  await fit(page);
  await snap(page,"dq-mobile");
  await button(page,"Bắt đầu luyện").press("Enter");
  const left=page.locator(".dq-pairs > div").first().getByRole("button");
  const right=page.locator(".dq-pairs > div").last().getByRole("button");
  await expect(left).toHaveCount(4);
  await expect(page.locator(".dq").getByRole("button",{name:/Gợi ý/})).toHaveCount(0);
  await left.first().press("Enter");await right.first().press("Enter");
  await right.first().press("Enter");
  await expect(page.locator(".dq-pair-id")).toHaveCount(0);
  for(let i=0;i<3;i++){
    const word=await left.nth(i).innerText();
    const term=data.find(t=>t.level==="N3"&&t.unit===1&&t.word===word)!;
    await left.nth(i).press("Space");
    await right.filter({has:page.getByText(term.meaning_vi,{exact:true})}).press("Enter");
  }
  await expect(page.locator(".dq-pair-id")).toHaveCount(6);
  await fit(page);await snap(page,"dq-pairs");
  await button(page,"Kiểm tra đáp án").press("Enter");
  await expect(page.locator(".dq-feedback")).toContainText("3/4 cặp đúng");
  await expect(page.locator(".dq-feedback")).toContainText("Chưa đúng");
  await page.setViewportSize({width:640,height:400});await fit(page);
  await button(page,"Xem kết quả").click();
  await expect(page.locator(".dq-score")).toContainText("0%");
});

test("N5 · chọn từ 1 đến tối đa theo dạng câu, bắt đầu đủ 15 câu",async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto("/luyen-tap/bo-the?deck=N5-1");
  const count=page.locator("#dq-count");
  await expect(count.locator("option")).toHaveCount(15);
  await count.selectOption("1");
  await page.getByRole("button",{name:"Chọn tất cả",exact:true}).click();
  await expect(count).toHaveValue("15");
  await page.screenshot({path:test.info().outputPath("n5-count.png"),fullPage:true});
  await page.getByRole("button",{name:"Ghép cặp",exact:true}).click();
  await expect(count.locator("option")).toHaveCount(9);
  await expect(count).toHaveValue("9");
  await page.getByRole("button",{name:"Chọn nhiều",exact:true}).click();
  await expect(count.locator("option")).toHaveCount(15);
  await count.selectOption("15");
  await fit(page);
  await page.getByRole("button",{name:"Bắt đầu luyện"}).click();
  await expect(page.locator(".dq-counter")).toContainText("15");
});
