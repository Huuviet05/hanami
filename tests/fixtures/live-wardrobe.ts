import {expect,test,type Browser,type Page} from "@playwright/test";
import {login} from "./auth-emulator";

const click=(p:Page,name:string)=>p.getByRole("button",{name,exact:true}).click({timeout:10000});
const preview=(p:Page)=>p.locator(".festival-stage [data-look]");
const saved=(p:Page)=>expect(p.locator(".look-status")).toContainText("Đã lưu",{timeout:10000});
async function snap(page:Page,label:string) {
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:test.info().outputPath(label+".png"),fullPage:true});
}
export async function wardrobe(host:Page,browser:Browser,baseURL:string|undefined){
  const phone=await browser.newPage({baseURL,viewport:{width:360,height:800},reducedMotion:"reduce"});
  const friend=await browser.newPage({baseURL});
  try{
    const anonymous=await phone.request.post("/api/v1/live/outfit",{headers:{origin:baseURL!},
      data:{account:"00000000-0000-4000-8000-000000000001"}});
    expect(anonymous.status()).toBe(401);
    for(const p of [host,phone,friend]){
      await login(p,p===friend?"test@example.invalid":"other@example.invalid");
      await p.goto("/phong");
      await expect(preview(p)).toBeVisible();
    }
    const friendLook=await preview(friend).getAttribute("data-look");
    await expect(preview(host)).toHaveAttribute("data-look","0");
    await click(phone,"Phối đồ");
    await click(phone,"Áo denim");
    await click(host,"Phối đồ");
    await click(host,"Linh vật");
    const groups=host.getByRole("dialog").getByLabel("Nhóm linh vật");
    for(let i=0;i<5;i++){
      await groups.selectOption(String(i));
      await expect(host.locator(".look-grid button")).toHaveCount(6);
      await snap(host,"animals-"+i);
    }
    await groups.selectOption("1");
    await click(host,"Cáo");
    await click(host,"Trang phục");
    await click(host,"Áo hoodie");
    await click(host,"Mũ và nơ");
    await click(host,"Mũ len");
    await click(host,"Kính");
    await click(host,"Kính tròn");
    await click(host,"Mặc bộ này");
    await saved(host);
    await expect(preview(host)).toHaveAttribute("data-look","882");
    await click(phone,"Mặc bộ này");
    await expect(phone.locator(".look-status")).toContainText("Thiết bị khác");
    await expect(preview(phone)).toHaveAttribute("data-look","882");
    await phone.reload();
    await expect(preview(phone)).toHaveAttribute("data-look","882");
    await click(phone,"Phối đồ");
    await click(phone,"Linh vật");
    await phone.getByRole("dialog").getByLabel("Nhóm linh vật").selectOption("4");
    await click(phone,"Gấu koala");
    await snap(phone,"garden");
    await click(phone,"Mặc bộ này");
    await saved(phone);
    await host.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await expect(preview(host)).toHaveAttribute("data-look","2687");
    await friend.reload();
    await expect(preview(friend)).toHaveAttribute("data-look",friendLook!);
    await expect(host.locator(".avatar-line button[aria-pressed=true]")).toHaveAccessibleName("Gấu koala");
    const rpc="/api/v1/live/outfit";
    await host.route("**"+rpc,async route=>{
      if(route.request().postDataJSON().change)await route.fulfill({status:503,json:{}});
      else await route.continue();
    });
    await click(host,"Cún Shiba");
    await expect(host.locator(".look-status")).toContainText("Chưa lưu được");
    await host.unroute("**"+rpc);
    await click(host,"Thử lại");
    await saved(host);
    await expect(preview(host)).toHaveAttribute("data-look","2682");
    const wrongAccount=await phone.request.post(rpc,{headers:{origin:baseURL!},data:{
      account:"00000000-0000-4000-8000-000000000001",change:{avatar:0,revision:0}
    }});
    expect(wrongAccount.status()).toBe(403);
    await host.getByLabel("Tên hiển thị").fill("Mai");
    await host.getByRole("combobox",{name:"Số câu",exact:true}).selectOption("1");
    await click(host,"Tạo PIN");
    await expect(host.locator(".live-code")).toBeVisible();
    await expect(host.locator(".live-row [data-look='2682']")).toHaveCount(1);
    const pin=new URL(host.url()).searchParams.get("pin")!;
    await click(host,"Phối đồ");
    await click(host,"Áo lễ hội");
    await click(host,"Mặc bộ này");
    await expect(host.locator(".live-row [data-look='2442']")).toHaveCount(1);
    await phone.reload();
    await expect(preview(phone)).toHaveAttribute("data-look","2442");
    await click(phone,"Gấu koala");
    await saved(phone);
    await host.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await click(host,"Dùng bộ đã lưu");
    await expect(host.locator(".live-row [data-look='2447']")).toHaveCount(1);
    await friend.goto("/phong?pin="+pin);
    await friend.getByLabel("Tên hiển thị").fill("Lan");
    await click(friend,"Xin vào phòng");
    await click(host,"Duyệt");
    await expect(friend.locator(".live-code")).toBeVisible({timeout:10000});
    await expect(friend.locator(".live-row [data-look='"+friendLook+"']")).toHaveCount(1);
    await expect(friend.locator(".live-row [data-look='2447']")).toHaveCount(1);
    await snap(friend,"shared-looks");
    await click(host,"Phối đồ");
    await click(host,"Trọn bộ");
    await click(host,"Du hành vũ trụ");
    await click(host,"Kính");
    await click(host,"Kính một mắt");
    await click(host,"Mũ và nơ");
    await click(host,"Mũ đầu bếp");
    await click(host,"Mặc bộ này");
    await expect(friend.locator(".live-row [data-look='31679']")).toHaveCount(1,{timeout:10000});
    await phone.reload();
    await expect(preview(phone)).toHaveAttribute("data-look","31679");
    if(process.env.HANAMI_LIVE_SQL==="1"){
      const score=phone.locator(".xp-line strong");
      const before=Number((await score.innerText()).split(" ")[0]);
      const forged=await host.request.post("/api/v1/live",{headers:{origin:baseURL!},data:{action:"dress",pin,avatar:54599}});
      expect(await forged.json()).toEqual({error:"denied"});
      await click(host,"Bắt đầu trận");
      for(const player of [host,friend]){
        const first=player.locator(".live-choices button").first();
        await expect(first).toBeEnabled({timeout:11000});
        await first.click();
      }
      await click(host,"Kết thúc trận");
      for(const player of [host,friend])await expect(player.locator(".xp-ticket")).toContainText("XP",{timeout:11000});
      const gain=Number((await host.locator(".xp-ticket strong").innerText()).split(" ")[0]);
      await snap(host,"reward");
      await host.reload();
      await expect(host.locator(".xp-ticket")).toContainText("XP");
      await phone.reload();
      await expect(score).toContainText((before+gain)+" ");
      await phone.locator(".xp-track summary").click();
      await expect(phone.locator(".xp-collection li")).toHaveCount(6);
      await phone.setViewportSize({width:360,height:1220});
      await phone.locator(".xp-track").evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
      await phone.locator(".xp-track").screenshot({path:test.info().outputPath("missions.png")});
      await expect(phone.locator(".xp-collection button").first()).toBeEnabled();
      await expect(phone.locator(".xp-collection button").last()).toBeDisabled();
      await phone.setViewportSize({width:360,height:800});
      await phone.locator(".xp-collection button").first().click();
      await saved(phone);
      await expect(preview(phone)).toHaveAttribute("data-look","37409");
      await click(phone,"Phối đồ");
      await click(phone,"Mũ và nơ");
      await click(phone,"Chồi non");
      await phone.getByRole("dialog").screenshot({path:test.info().outputPath("sprout.png")});
      await click(phone,"Mặc bộ này");
      await saved(phone);
      await expect(preview(phone)).toHaveAttribute("data-look","37409");
      await phone.reload();
      await expect(preview(phone)).toHaveAttribute("data-look","37409");
      await expect(score).toContainText((before+gain)+" ");
    }
  }finally{
    await phone.close();
    await friend.close();
  }
}
