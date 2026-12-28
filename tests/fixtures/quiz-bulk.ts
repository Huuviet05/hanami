import {expect,test,type Page} from "@playwright/test";
import {login} from "./auth-emulator";

const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});
async function shot(page:Page,name:string){
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:test.info().outputPath(name+".png"),fullPage:true});
}
const documentFile=(n:number)=>({
  name:"quiz.json",mimeType:"application/json",
  buffer:Buffer.from(JSON.stringify(Array.from({length:n},(_,i)=>({
    kind:"single",prompt:"漢字の練習 "+(i+1),options:["Xuân","Hạ","Thu","Đông"],answer:"A",
    explanation:"Chỉ xem sau khi chấm "+(i+1)
  }))))
});
export async function checkQuizImport(page:Page){
  await login(page);
  await page.setViewportSize({width:360,height:800});
  await page.goto("/quiz/soan");
  await page.getByLabel("Tên quiz").fill("練習帳 500");
  const picker=page.locator('input[type="file"]');
  const open=()=>button(page,"Nhập câu hỏi").click();
  await open();
  for(const ext of ["Excel","CSV","JSON"]){
    const [download]=await Promise.all([page.waitForEvent("download"),button(page,ext).click()]);
    const path=test.info().outputPath(download.suggestedFilename());
    await download.saveAs(path);
    await picker.setInputFiles(path);
    await expect(page.getByRole("status")).toHaveText("3 câu hợp lệ · 0 dòng lỗi");
    await expect(page.locator(".qi-pick")).toContainText(download.suggestedFilename());
    await expect(page.locator(".qi-preview details")).toHaveCount(3);
  }
  await page.locator(".qi-preview summary").first().click();
  await shot(page,"preview");
  await page.setViewportSize({width:1280,height:880});
  await page.locator("html").evaluate(node=>{node.style.zoom="200%";});
  const panel=page.getByRole("dialog");
  await expect.poll(()=>panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await button(page,"Thêm 3 câu").focus();
  await page.keyboard.press("Enter");
  await expect(panel).toBeHidden();
  await page.locator("html").evaluate(node=>{node.style.zoom="";});
  await page.setViewportSize({width:360,height:800});
  await expect(page.getByLabel("Câu hỏi tiếng Nhật")).toHaveValue("駅");
  await open();
  await picker.setInputFiles(test.info().outputPath("hanami-quiz.xlsx"));
  await expect(page.getByRole("status")).toHaveText("0 câu hợp lệ · 3 dòng lỗi");
  await expect(button(page,"Thêm vào quiz")).toBeDisabled();
  await picker.setInputFiles(documentFile(498));
  await expect(page.getByRole("alert")).toContainText("500 câu");
  await button(page,"Hủy").click();
  await expect(page.getByLabel("Câu hỏi tiếng Nhật")).toHaveValue("駅");
  await open();
  await picker.setInputFiles(documentFile(497));
  await button(page,"Thêm 497 câu").click();
  await expect(button(page,"Thêm câu")).toBeDisabled();
  await page.getByLabel("Đến nhóm câu").selectOption("490");
  await button(page,"Câu 500").click();
  await expect(page.getByLabel("Câu hỏi tiếng Nhật")).toHaveValue("漢字の練習 497");
  await shot(page,"last");
  await button(page,"Xóa câu").click();
  await button(page,"Thêm câu").click();
  const prompt=page.getByLabel("Câu hỏi tiếng Nhật");
  await prompt.focus();
  const cdp=await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition",{text:"ふゆ",selectionStart:2,selectionEnd:2});
  await prompt.dispatchEvent("keydown",{key:"Enter",isComposing:true,keyCode:229});
  await cdp.send("Input.insertText",{text:"冬の読み方は？"});
  await cdp.detach();
  await expect(prompt).toHaveValue("冬の読み方は？");
  await expect(page.locator(".studio-stack").getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("Chưa lưu thay đổi. Lưu trước khi rời trang hoặc gửi duyệt.")).toBeVisible();
  for(const [i,option] of ["ふゆ","あき","なつ","はる"].entries())
    await page.getByLabel("Lựa chọn "+"ABCD"[i]).fill(option);
  await page.getByLabel("Lời giải",{exact:true}).fill("冬 đọc là ふゆ.");
  await page.getByRole("checkbox",{name:/Tôi tự biên soạn/}).check();
  await button(page,"Lưu quiz").click();
  await expect(button(page,"Gửi duyệt")).toBeVisible({timeout:15000});
  const url=page.url();
  await page.reload();
  await page.setViewportSize({width:1280,height:880});
  await page.getByLabel("Đến nhóm câu").selectOption("490");
  await button(page,"Câu 500").click();
  await expect(page.getByLabel("Câu hỏi tiếng Nhật")).toHaveValue("冬の読み方は？");
  await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
  await shot(page,"saved");
  const [practice]=await Promise.all([
    page.waitForResponse(r=>r.request().isNavigationRequest() && r.url().includes("/quiz/choi/")),
    page.getByRole("link",{name:"Luyện thử"}).click()
  ]);
  expect(await practice.text()).not.toContain("Chỉ xem sau khi chấm");
  await expect(page.locator(".studio-play h1")).toHaveText("駅");
  expect(await page.content()).not.toContain("Chỉ xem sau khi chấm");
  for(let i=0;i<11;i++){
    await button(page,"Bỏ qua").click();
    await button(page,"Câu tiếp theo").click();
  }
  await expect(page.locator(".studio-play h1")).toHaveText("漢字の練習 9");
  await page.goto(url);
  await page.getByRole("link",{name:"Tạo phòng",exact:true}).click();
  await expect(page.getByRole("combobox",{name:"Số câu",exact:true})).toHaveValue("500");
  await page.getByLabel("Tên hiển thị").fill("An");
  await button(page,"Tạo PIN").click();
  await expect(page.locator(".live-code")).toBeVisible({timeout:15000});
  await expect(page.locator(".live-invite")).toContainText("500 câu");
  await page.goto(url);
  await page.getByRole("link",{name:"Tạo phòng",exact:true}).click();
  await page.getByLabel("Cách chơi").selectOption("self");
  await button(page,"Tạo liên kết giao bài").click();
  await expect(page.locator(".invite-qr svg")).toBeVisible({timeout:15000});
  await expect(page.locator(".live-wrap")).toContainText("500 câu");
}
