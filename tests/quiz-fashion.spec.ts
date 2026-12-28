import {expect,test} from "@playwright/test";

test("Festival · browse new looks and keep the mascot when using a set",async({page})=>{
  await page.goto("/phong");
  const open=page.getByRole("button",{name:"Phối đồ",exact:true});
  const dialog=page.getByRole("dialog");
  const pick=(name:string)=>dialog.getByRole("button",{name,exact:true}).click();
  await expect(page.getByLabel("Nhóm linh vật")).toBeEnabled();
  await page.getByLabel("Nhóm linh vật").selectOption("1");
  await page.getByRole("button",{name:"Cáo",exact:true}).click();
  await open.press("Enter");
  const mirror=dialog.locator(".look-mirror .festival-avatar");
  const shot=async(label:string)=>{
    await expect(dialog.locator(".look-grid")).toBeVisible();
    expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await dialog.screenshot({path:test.info().outputPath(label+".png"),animations:"disabled"});
  };
  for(const [title,n,label] of [["Trang phục",14,"styles"],["Mũ và nơ",13,"hats"],["Kính",10,"glasses"],["Trọn bộ",6,"sets"]] as const){
    await pick(title);
    const options=dialog.locator(".look-grid button");
    await expect(options).toHaveCount(n);
    expect(await options.evaluateAll(els=>els.every(el=>el.clientWidth>=44&&el.clientHeight>=44))).toBe(true);
    await shot(label);
  }
  await pick("Mũ và nơ");
  await pick("Chồi non");
  await expect(dialog.locator(".xp-required")).toContainText("Đăng nhập");
  await expect(dialog.getByRole("button",{name:"Mặc bộ này"})).toBeDisabled();
  await pick("Phối ngẫu nhiên");
  await expect(dialog.getByRole("button",{name:"Mặc bộ này"})).toBeEnabled();
  await page.keyboard.press("Escape");
  await open.press("Enter");
  await pick("Trọn bộ");
  await pick("Đêm pháo hoa");
  await shot("fireworks");
  await pick("Linh vật");
  const groups=dialog.getByLabel("Nhóm linh vật");
  for(let i=0;i<5;i++){
    await groups.selectOption(String(i));
    const previews=dialog.locator(".look-grid .festival-avatar");
    await expect(previews).toHaveCount(6);
    const codes=await previews.evaluateAll(elements=>elements.map(el=>Number(el.getAttribute("data-look"))));
    expect(codes).toEqual(Array.from({length:6},(_,j)=>13350+i*6+j));
    await dialog.locator(".look-grid").screenshot({path:test.info().outputPath("family-"+i+".png")});
  }
  await pick("Trọn bộ");
  await pick("Võ sĩ thành Edo");
  await expect(mirror).toHaveAttribute("data-avatar","6");
  await page.setViewportSize({width:360,height:800});
  await shot("mobile-sets");
  await pick("Trang phục");
  await pick("Đồ phi hành gia");
  await shot("mobile-styles");
  await pick("Trọn bộ");
  await pick("Thám tử Kyoto");
  const chosen=await mirror.getAttribute("data-look");
  expect(Number(chosen)).toBeGreaterThan(2999);
  await pick("Mặc bộ này");
  await expect(page.locator(".avatar-line [aria-pressed=true] [data-look]")).toHaveAttribute("data-look",chosen!);
  await page.reload();
  await expect(page.locator(".avatar-line [aria-pressed=true] [data-look]")).toHaveAttribute("data-look","0");
  await expect(page.locator(".language-trigger")).toBeEnabled();
  for(const [language,button,tab,option] of [["English","Dress up","Sets","Edo warrior"],["日本語","着替える","セット","江戸の侍"]]){
    await expect(dialog).toHaveCount(0);
    await page.locator(".language-trigger").click();
    await page.getByRole("menuitemradio",{name:language}).press("Enter");
    await page.getByRole("button",{name:button,exact:true}).press("Enter");
    await pick(tab);
    await pick(option);
    if(language==="English"){
      const labels=dialog.locator(".look-tabs button");
      expect(await labels.evaluateAll(nodes=>nodes.every(node=>{
        const text=document.createRange();
        text.selectNodeContents(node);
        return text.getClientRects().length===1&&node.clientWidth>=44;
      }))).toBe(true);
    }
    await shot(language==="English"?"sets-en":"sets-ja");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
});

test("Festival · reveal only, feedback, unanswered, podium and reduced motion",async({page,baseURL})=>{
  test.skip(!baseURL?.startsWith("http://127.0.0.1:"),"Local room fixture only");
  const pin="01234567";
  const players=[
    {id:"me",name:"Mai",points:120,rank:1,right:1,avatar:13200+150+6,answered:true},
    {id:"two",name:"Lan",points:100,rank:2,right:1,avatar:31679,answered:true},
    {id:"three",name:"Bình",points:0,rank:3,right:0,avatar:2999,answered:false},
  ];
  let phase="playing";
  let turn=0;
  await page.route("**/api/v1/live",route=>route.fulfill({json:{view:{
    title:"N5 · Màu sắc",pin,me:"me",host:false,phase,turn,players,queue:[],count:3,seconds:20,bonus:true,grace:true,
    now:1500,start:0,end:20000,took:1300,answer:turn===2?undefined:turn,
    question:{prompts:["赤"],options:["Đỏ","Vàng","Tím","Xanh lá"]},
    ...(phase==="reveal"?{correct:0,counts:[1,1,0,0],reading:"あか"}:{}),
  }}}));
  await page.goto("/phong?pin="+pin);
  await expect(page.locator(".live-wrap")).toContainText("Đã chốt đáp án");
  await expect(page.locator(".answer-reaction")).toHaveCount(0);
  phase="reveal";
  const effect=page.locator(".answer-reaction");
  await expect(effect).toHaveAttribute("data-reaction","right");
  await expect(effect).toContainText("+120");
  await expect(effect.locator(".festival-petals")).toHaveCount(1);
  await page.screenshot({path:test.info().outputPath("right.png"),fullPage:true});
  turn=1;
  await page.setViewportSize({width:360,height:800});
  await expect(effect).toHaveAttribute("data-reaction","wrong");
  await expect(effect.locator(".festival-gain")).toHaveCount(0);
  await expect(effect).toContainText("Chưa đúng");
  await page.screenshot({path:test.info().outputPath("wrong.png"),fullPage:true});
  turn=2;
  await expect(effect).toHaveAttribute("data-reaction","skip");
  await expect(effect).toContainText("Bỏ trống");
  phase="finished";
  await expect(page.locator("[data-outcome=win]")).toBeVisible();
  await expect(page.locator(".festival-petals i")).toHaveCount(18);
  await page.screenshot({path:test.info().outputPath("winner.png"),fullPage:true});
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect(page.locator(".festival-petals")).toHaveCount(0);
  await expect(page.locator(".live-awards")).toContainText("Bạn đã chiến thắng!");
  await expect(page.locator(".live-awards h1 svg")).toHaveCSS("animation-name","none");
  await page.emulateMedia({reducedMotion:"no-preference"});
  await expect(page.locator(".live-awards h1 svg")).toHaveCSS("animation-name","hanami-salute");
});
