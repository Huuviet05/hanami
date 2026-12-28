import {expect,test} from "@playwright/test";

test("Quiz library · public filters, guest access, keyboard and Japanese layout",async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/quiz");
  await expect(page.locator(".studio-title")).toHaveText("Thư viện quiz");
  await page.locator(".studio-levels").getByRole("button",{name:"N3"}).press("Enter");
  await page.getByRole("searchbox",{name:"Tìm quiz"}).fill("danh tu");
  await expect(page.locator(".studio-row").first()).toContainText("N3");
  await expect(page.locator(".studio-row").first()).toContainText("Danh từ");
  await expect(page.locator(".studio-row").first().getByRole("link",{name:"Tạo phòng"})).toHaveCount(0);
  await expect(page.locator(".studio").getByRole("link",{name:"Đăng nhập để soạn quiz"})).toHaveAttribute("href","/dang-nhap");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:test.info().outputPath("library.png"),fullPage:true});
  await page.locator(".studio-row").first().getByRole("link",{name:"Luyện một mình"}).click();
  await expect(page.locator("#dq-source")).toHaveValue("N3-1");
  await page.goto("/quiz/soan");
  await expect(page).toHaveURL(/dang-nhap/);
  await page.goto("/quiz/bao-cao");
  await expect(page).toHaveURL(/dang-nhap/);
  await page.goto("/quiz");
  await expect(page.locator(".language-trigger")).toBeEnabled();
  await page.locator(".language-trigger").press("Enter");
  await page.getByRole("menuitemradio",{name:"日本語"}).press("Enter");
  await expect(page.locator(".studio-title")).toHaveText("クイズライブラリ");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.setViewportSize({width:640,height:400});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("Live entry · PIN, keyboard, language and compact layouts",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.setViewportSize({width:1280,height:800});
  await page.goto("/phong");
  await expect(page.locator(".arena-poster h1")).toHaveText("Phòng quiz");
  await expect(page.getByLabel("Mã PIN")).toHaveValue("");
  await page.getByLabel("Mã PIN").fill("0123 4567");
  await expect(page.getByLabel("Mã PIN")).toHaveValue("01234567");
  await page.getByRole("button",{name:"Tạo phòng",exact:true}).press("Enter");
  await expect(page.locator(".arena-entry-form a[href='/dang-nhap']")).toBeVisible();
  await page.getByRole("button",{name:"Vào phòng",exact:true}).press("Enter");
  await page.getByRole("button",{name:"Đổi chế độ sáng tối"}).press("Enter");
  await page.screenshot({path:test.info().outputPath("night.png"),fullPage:true});
  await page.getByRole("button",{name:"Phối đồ",exact:true}).press("Enter");
  await page.getByRole("button",{name:"Áo bóng chày",exact:true}).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".avatar-line button[aria-pressed=true] [data-look='0']")).toHaveCount(1);
  const name=page.getByLabel("Tên hiển thị");
  await name.fill("はな");
  expect(await name.evaluate(el=>el.dispatchEvent(new KeyboardEvent("keydown",
    {key:"Enter",isComposing:true,cancelable:true,bubbles:true})))).toBe(false);
  await expect(page.locator(".live-pin")).toHaveValue("01234567");
  for(const [width,language] of [[640,"English"],[360,"日本語"]] as const){
    await page.setViewportSize({width,height:740});
    await page.locator(".language-trigger").press("Enter");
    await page.getByRole("menuitemradio",{name:language}).press("Enter");
    await expect(page.locator("html")).toHaveAttribute("lang",language==="English"?"en":"ja");
    await expect(page.locator(".arena-poster h1")).not.toHaveText("Phòng quiz");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  const response=await page.request.get("/api/v1/live/reports/00000000-0000-4000-8000-000000000000");
  expect(response.status()).toBe(401);
});

test("Wardrobe · 30 distinct mascots, mobile groups and anonymous isolation",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.setViewportSize({width:360,height:800});
  await page.goto("/phong");
  await expect(page.locator(".look-status")).toHaveCount(0);
  await page.getByRole("button",{name:"Phối đồ"}).click();
  const dialog=page.getByRole("dialog");
  await dialog.getByRole("button",{name:"Linh vật",exact:true}).click();
  const groups=dialog.getByLabel("Nhóm linh vật");
  const names=new Set<string>();
  for(let i=0;i<5;i++){
    await groups.selectOption(String(i));
    const list=dialog.locator(".look-grid");
    const buttons=list.getByRole("button");
    await expect(buttons).toHaveCount(6);
    for(const name of await buttons.allTextContents())names.add(name);
    expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    expect(await buttons.evaluateAll(els=>els.every(el=>el.clientWidth>=44&&el.clientHeight>=44))).toBe(true);
    await list.screenshot({path:test.info().outputPath("collection-"+i+".png")});
  }
  expect(names.size).toBe(30);
  await dialog.getByRole("button",{name:"Gấu koala"}).click();
  await dialog.getByRole("button",{name:"Mặc bộ này"}).click();
  await expect(page.locator(".avatar-line [aria-pressed=true]")).toHaveAccessibleName("Gấu koala");
  await page.reload();
  await expect(page.locator(".avatar-line [aria-pressed=true]")).toHaveAccessibleName("Mèo");
});
