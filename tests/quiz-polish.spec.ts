import {expect,test} from "@playwright/test";

test("Library · pin on this device, filter, reset and sort with keyboard",async({page})=>{
  await page.setViewportSize({width:360,height:790});
  await page.goto("/quiz");
  const rows=page.locator(".studio-row");
  const title=await rows.first().locator("h2").innerText();
  await rows.first().locator(".shelf-mark").press("Enter");
  await page.reload();
  await page.getByRole("button",{name:"Đã ghim",exact:true}).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(title);
  await rows.first().locator(".shelf-mark").click();
  await expect(rows).toHaveCount(0);
  await page.getByRole("button",{name:"Xóa bộ lọc"}).click();
  await page.getByLabel("Sắp xếp quiz").selectOption("long");
  const counts=(await rows.locator("p").allTextContents()).map(s=>Number(s.match(/(\d+) câu/)?.[1]));
  expect(counts).toEqual([...counts].sort((a,b)=>b-a));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("Room · paste invitation, full-width PIN, invalid nickname and cancel",async({page})=>{
  await page.goto("/phong");
  const input=page.getByLabel("Mã PIN",{exact:true});
  const paste=async(text:string)=>input.evaluate((node,value)=>{
    const transfer=new DataTransfer();
    transfer.setData("text/plain",value);
    node.dispatchEvent(new ClipboardEvent("paste",{bubbles:true,cancelable:true,clipboardData:transfer}));
  },text);
  const submit=page.getByRole("button",{name:"Xin vào phòng"});
  await paste("https://example.org/phong?pin=01234567");
  await expect(input).toHaveValue("01234567");
  await page.getByLabel("Tên hiển thị").fill("海@");
  await expect(submit).toBeDisabled();
  await page.getByLabel("Tên hiển thị").fill("海");
  await expect(submit).toBeEnabled();
  await paste("123456789");
  await expect(input).toHaveValue("");
  await expect(submit).toBeDisabled();
  await paste("００００ ５６７８");
  await expect(input).toHaveValue("00005678");
  for (const width of [360,640,1440]){
    await page.setViewportSize({width,height:810});
    if(width===640)await page.evaluate(()=>document.body.style.zoom="2");
    else await page.evaluate(()=>document.body.style.zoom="1");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

test("Report · page 25, jump to hardest question and retain original numbering",async({page})=>{
  const pin="13456278";
  const player={id:"me",name:"Hana",rank:1,right:499,points:49900,answered:true};
  const items=Array.from({length:500},(_,i)=>({question:{prompts:["練習 "+(i+1)],options:["A","B"]},
    right:i===499?0:1,skipped:0,correct:0,distribution:i===499?[0,1]:[1,0]}));
  const marks=items.map((_,i)=>({choice:i===499?1:0,elapsed:700,bonus:0}));
  const report={details:[{...player,answered:500,marks,bonus:0,average:700}],items,right:499,answered:500,teams:[],size:1};
  await page.route("**/api/v1/live",route=>route.fulfill({json:{view:{
    phase:"finished",title:"N3 · Tổng hợp",pin,me:"me",host:true,turn:499,players:[player],queue:[],count:500,
    start:0,now:20000,end:20000,seconds:20,bonus:false,report,
  }}}));
  await page.setViewportSize({width:360,height:830});
  await page.goto("/phong?pin="+pin);
  const rows=page.locator(".match-report details");
  await expect(rows).toHaveCount(20);
  await page.getByRole("button",{name:"Trang sau"}).click();
  await expect(rows.first()).toHaveAttribute("id","answer-line-20");
  await page.locator(".arena-hard button").first().click();
  await expect(page.locator("#answer-line-499")).toHaveAttribute("open","");
  await expect(page.locator(".report-pages")).toContainText("25 / 25");
  await page.getByLabel("Chỉ xem câu sai và bỏ trống").check();
  await expect(rows).toHaveCount(1);
  await page.getByRole("searchbox").fill("12");
  await expect(rows).toHaveCount(0);
  await page.getByLabel("Chỉ xem câu sai và bỏ trống").uncheck();
  await expect(rows.first()).toHaveAttribute("id","answer-line-11");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
