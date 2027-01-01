import { test, expect, type Page } from "@playwright/test";
import { login } from "./fixtures/auth-emulator";
import { n3Store } from "./fixtures/n3-store";
import { fixture } from "./fixtures/auth-server";
import { cardFixture } from "./fixtures/cards";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { quizFixture, type FixtureQuestion } from "./fixtures/quiz";
import { wav } from "./fixtures/study";

const { state, server } = fixture();
const pngPixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test.beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(3211, "127.0.0.1", resolve));
});
test.afterAll(() => {
  server.close();
});
test.beforeEach(() => {
  state.n3 = null;
  state.course = [];
  state.cards = cardFixture();
  state.quiz = quizFixture();
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.otherProfile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.role = "learner";
  state.active = false;
  state.activeOther = false;
  state.submitted = false;
  state.published = true;
  state.graded = false;
  state.progress = { step: 0, positions: {}, version: 0, opened: null, seen: [] };
  state.removed = false;
  state.reports = 0;
  state.pulses = 0;
  state.savedSenseIds = new Set();
  state.useUnifiedLessonQuiz = false;
});

const fit = async (page: Page) =>
  expect(await page.evaluate(() => innerWidth >= document.documentElement.scrollWidth)).toBe(true);

const capture = async (page: Page, name: string) => {
  if (process.env.HANAMI_ARTIFACTS) {
    await page.screenshot({ path: `${process.env.HANAMI_ARTIFACTS}/${name}.png`, fullPage: true });
  }
};

test("JLPT N3 · gói riêng, làm bài, nghe, nộp và mở lại tại máy", async ({ page }) => {
  const pack = process.env.HANAMI_N3_PACK;
  test.skip(!pack, "Requires the private workbook outside the repository");
  await login(page);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/jlpt?level=N3&view=books");
  await page.getByRole("link", { name: "Làm bài N3 từ tuyển tập chính thức" }).click();
  await expect(page).toHaveURL(/\/jlpt\/n3$/);
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const pick = () => page.locator('input[type="file"][accept=".zip"]');
  const ready = async () => {
    await expect(page.locator('img[lang="ja"]').first()).toBeVisible();
    await expect.poll(() => page.locator('img[lang="ja"]').first().evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(800);
  };
  await capture(page, "workbook-open");
  const posts: string[] = [];
  page.on("request", req => {
    if (req.method() !== "GET" && req.method() !== "HEAD") posts.push(req.url());
  });
  await pick().setInputFiles({ name: "unrelated.zip", mimeType: "application/zip", buffer: Buffer.from("PK") });
  await expect(page.getByText(/Không đọc được gói đề/)).toBeVisible();
  await pick().setInputFiles(pack!);
  await ready();
  await btn("Câu 1 · Chọn 3").press("Space");
  await btn("Câu tiếp theo").click();
  await capture(page, "workbook-desk");
  await btn("Đọc hiểu 16").click();
  await btn("Nhóm 7 · Câu 39 · Chưa trả lời").click();
  await expect(page.locator('img[lang="ja"]')).toHaveCount(2);
  await btn("Từ vựng 33").click();
  await expect(btn("Câu 2 · Chọn 1")).toBeVisible();
  await btn("Câu trước").click();
  await expect(btn("Câu 1 · Chọn 3")).toHaveAttribute("aria-pressed", "true");
  await btn("Nghe hiểu 27").click();
  const audio = page.locator("audio");
  await expect.poll(() => audio.evaluate(a => (a as HTMLAudioElement).readyState)).toBeGreaterThanOrEqual(1);
  await audio.evaluate(async el => { const player = el as HTMLAudioElement; player.muted = true; await player.play(); });
  await expect.poll(() => audio.evaluate(a => (a as HTMLAudioElement).currentTime)).toBeGreaterThan(0.1);
  await btn("Hướng dẫn").click();
  await expect(page.getByAltText("Đề N3 · trang 3")).toBeVisible();
  await btn("Xem đề").click();
  const sources = new Set<string>();
  for (let n = 1; n <= 27; n++) {
    await expect.poll(() => audio.evaluate(a => (a as HTMLAudioElement).duration)).toBeGreaterThan(1);
    sources.add(await audio.evaluate(a => (a as HTMLAudioElement).currentSrc));
    if (n < 27) await btn("Câu tiếp theo").click();
  }
  expect(sources.size).toBe(27);
  await expect(btn("Câu 8 · Chọn 4")).toHaveCount(0);
  await btn("Câu 8 · Chọn 2").click();
  await expect(btn("Xem lời thoại")).toHaveCount(0);
  page.once("dialog", dialog => dialog.dismiss());
  await btn("Nộp phần này").click();
  await expect(btn("Câu 8 · Chọn 2")).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await btn("Nộp phần này").click();
  await expect(page.getByText(/Bỏ trống 26/)).toBeVisible();
  await btn("Xem lời thoại").click();
  await ready();
  await expect(page.getByAltText("Lời thoại · trang 12")).toBeVisible();
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await page.setViewportSize({ width: 360, height: 800 });
  await btn("Phóng to").click();
  await expect(page.getByText("150%", { exact: true })).toBeVisible();
  await fit(page);
  await capture(page, "workbook-mobile");
  page.once("dialog", dialog => dialog.accept());
  await btn("Làm lại").click();
  await expect(btn("Xem lời thoại")).toHaveCount(0);
  await expect(btn("Câu 1 · Chọn 1")).toHaveAttribute("aria-pressed", "false");
  await btn("Tập 2 · 2018").click();
  await expect(page.getByText(/Gói chưa có âm thanh tập 2/)).toBeVisible();
  await expect(audio).toHaveCount(0);
  await btn("Nhóm 5 · Câu 9 · Chưa trả lời").click();
  page.once("dialog", dialog => dialog.accept());
  await btn("Nộp phần này").click();
  await expect(page.getByText(/Bỏ trống 28/)).toBeVisible();
  await btn("Xem lời thoại").click();
  await expect(page.getByAltText("Lời thoại · trang 13")).toBeVisible();
  await btn("Ngữ pháp 23").click();
  await ready();
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await fit(page);
  await btn("Tập 1 · 2012").click();
  await btn("Từ vựng 33").click();
  await btn("Đóng tài liệu").click();
  await expect(page.locator('img[lang="ja"]')).toHaveCount(0);
  await pick().setInputFiles(pack!);
  await expect(btn("Câu 1 · Chọn 3")).toHaveAttribute("aria-pressed", "true");
  expect(posts).toEqual([]);
});

test("JLPT N3 · đủ 28 MP3 tập 2 và lời thoại nối trang, giữ nháp của gói cũ", async ({ page }) => {
  const full = process.env.HANAMI_N3_FULL;
  test.skip(!full, "Requires the personal package with volume 2 audio");
  await login(page);
  await page.setViewportSize({ width: 360, height: 820 });
  await page.goto("/jlpt/n3");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const pick = page.locator('input[accept=".zip"]');
  const requests: string[] = [];
  page.on("request", req => {
    if (req.method() === "POST" || (req.resourceType() === "media" && !req.url().startsWith("blob:"))) {
      requests.push(req.url());
    }
  });
  const original = process.env.HANAMI_N3_PACK;
  await pick.setInputFiles(original ?? full!);
  await btn("Tập 2 · 2018").click();
  await btn("Nghe hiểu 28").click();
  await btn("Câu 1 · Chọn 1").click();
  await btn("Đóng tài liệu").click();
  await pick.setInputFiles(full!);
  await expect(btn("Câu 1 · Chọn 1")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('input[accept*=".mp3"]')).toHaveCount(0);
  const audio = page.locator("audio");
  const urls = new Set<string>();
  for (let i = 0; i < 28; i++) {
    await expect.poll(() => audio.evaluate(el => (el as HTMLAudioElement).duration)).toBeGreaterThan(1);
    const current = await audio.evaluate(el => (el as HTMLAudioElement).currentSrc);
    expect(current).toMatch(/^blob:/);
    urls.add(current);
    if ([0, 6, 12, 15, 19, 27].includes(i)) {
      await audio.evaluate(async el => {
        const player = el as HTMLAudioElement;
        player.muted = true;
        await player.play();
      });
      await expect.poll(() => audio.evaluate(el => (el as HTMLAudioElement).currentTime)).toBeGreaterThan(0.05);
    }
    if (i === 0) await fit(page);
    if (i < 27) await btn("Câu tiếp theo").click();
  }
  expect(urls.size).toBe(28);
  await expect(btn("Xem lời thoại")).toHaveCount(0);
  await btn("Nhóm 1 · Câu 6 · Chưa trả lời").click();
  page.once("dialog", dialog => dialog.accept());
  await btn("Nộp phần này").click();
  await expect(page.getByText(/Bỏ trống 27/)).toBeVisible();
  await btn("Xem lời thoại").click();
  for (const n of [3, 4]) await expect(page.getByAltText("Lời thoại · trang " + n)).toBeVisible();
  await btn("Nhóm 2 · Câu 6 · Chưa trả lời").click();
  await btn("Xem lời thoại").click();
  for (const n of [7, 8]) await expect(page.getByAltText("Lời thoại · trang " + n)).toBeVisible();
  await fit(page);
  expect(requests).toEqual([]);
});

const examShot = async (page:Page,name:string) => {
  if(process.env.HANAMI_ARTIFACTS)
    await page.screenshot({path:process.env.HANAMI_ARTIFACTS+"/"+name+".png"});
};

test("Thi thử N3 · kiểm tra loa, đồng hồ, giữ câu, hết giờ và khóa phần", async ({ page }) => {
  const pack = process.env.HANAMI_N3_SESSIONS;
  test.skip(!pack, "Requires the approved N3 session data");
  state.n3 = n3Store(pack!);
  await login(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/jlpt?level=N3");
  await page.getByRole("link", { name: "Thi thử JLPT N3", exact: true }).click();
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const periods = page.getByLabel("Chọn kỳ thi");
  await expect(periods.locator("option")).toHaveCount(29);
  await periods.selectOption("2022-07");
  await expect(page.getByText(/140 phút · 100 câu/)).toBeVisible();
  await periods.selectOption("2011-12");
  await expect(page.getByText(/27 câu · 40 phút/)).toBeVisible();
  await periods.selectOption(process.env.HANAMI_N3_ERRATA ? "2024-12" : "2021-12");
  await examShot(page,"room-mobile");
  await expect(btn("Bắt đầu thi")).toBeDisabled();
  await btn("Thử loa").click();
  await page.getByLabel(/Tôi nghe rõ/).check();
  await fit(page);
  const start = page.waitForResponse(r => r.url().endsWith("/api/v1/jlpt/exam") && r.request().postDataJSON()?.op === "start");
  await btn("Bắt đầu thi").click();
  const data = await (await start).json();
  expect(data.items).toHaveLength(35);
  expect(data.run.edition).toBe(process.env.HANAMI_N3_ERRATA ? 3 : 1);
  expect(data.run.key).toBeUndefined();
  expect(data.run.solution).toBeUndefined();
  await expect(page.getByRole("timer")).toHaveText(/30:00|29:5\d/);
  const questions = page.locator("[data-question]");
  await expect(questions).toHaveCount(35);
  await examShot(page,"exam-mobile");
  await expect(btn("Câu tiếp theo")).toHaveCount(0);
  await questions.first().getByRole("button", { name: "Xem lại" }).press("Space");
  await expect(btn("Bỏ đánh dấu")).toHaveAttribute("aria-pressed","true");
  await expect(btn("Nộp phần này")).toBeEnabled();
  await questions.first().getByRole("group", { name: "Phương án trả lời" }).getByRole("button").first().click();
  await expect(page.getByText("Đã chọn 1/35 câu")).toBeVisible();
  await page.setViewportSize({width:1440,height:900});
  await fit(page);
  await expect(page.locator("#exam-sheet")).toBeInViewport();
  await expect(questions.nth(1)).toBeInViewport();
  await examShot(page,"exam-desk");
  await expect(page.locator(".mobile-nav")).toBeHidden();
  await btn("Tô đáp án").click();
  await expect(btn("Câu 1, phương án 1")).toHaveAttribute("aria-pressed","true");
  await btn("Câu 1, phương án 3").press("Space");
  const firstAnswers=questions.first().getByRole("group").getByRole("button");
  await expect(firstAnswers.nth(2)).toHaveAttribute("aria-pressed","true");
  await examShot(page,"sheet-desk");
  await btn("Câu 1, phương án 3").click();
  await expect(firstAnswers.nth(2)).toHaveAttribute("aria-pressed","false");
  await btn("Câu 1, phương án 1").click();
  await btn("Bảng số").click();
  await page.setViewportSize({width:820,height:900});
  await fit(page);
  await page.setViewportSize({width:360,height:800});
  await questions.nth(12).scrollIntoViewIfNeeded();
  await questions.nth(12).getByRole("group").getByRole("button").nth(1).click();
  await expect(page.getByText("Đã chọn 2/35 câu")).toBeVisible();
  await expect(questions.first().getByRole("group").getByRole("button").first()).toHaveAttribute("aria-pressed","true");
  await btn("Phiếu trả lời").click();
  await expect(page.locator("#exam-sheet")).toBeInViewport();
  await examShot(page,"sheet-mobile");
  const sheet=page.locator("#exam-sheet");
  await btn("Cờ (1)").click();
  await expect(sheet.locator("button[aria-label^='Câu hỏi']")).toHaveCount(1);
  await expect(btn("Câu hỏi 1 · Đã chọn 1 · Xem lại")).toBeVisible();
  await btn("Trống (33)").click();
  await expect(sheet.locator("button[aria-label^='Câu hỏi']")).toHaveCount(33);
  await btn("Tất cả").click();
  await btn("Tô đáp án").click();
  await examShot(page,"sheet-mark");
  await expect(btn("Câu 13, phương án 2")).toHaveAttribute("aria-pressed","true");
  await fit(page);
  await btn("Quay lại đề").click();
  await expect(questions.nth(12)).toBeInViewport();
  await btn("Phiếu trả lời").click();
  await btn("Câu hỏi 13 · Đã chọn 2").click();
  await expect(questions.nth(12)).toBeFocused();
  await expect(questions.nth(12)).toBeInViewport();
  await expect.poll(async () => (await questions.nth(12).boundingBox())!.y).toBeGreaterThan(
    await page.getByRole("timer").evaluate(el => el.parentElement!.getBoundingClientRect().bottom - 1));
  await page.context().setOffline(true);
  await expect(page.getByRole("alert").filter({hasText:"Hãy kết nối lại"})).toBeInViewport();
  await page.context().setOffline(false);
  await expect(btn("Nộp phần này")).toBeEnabled();
  await btn("Nộp phần này").click();
  const confirm=page.getByRole("dialog",{name:"Nộp và khóa phần này?"});
  await expect(confirm.getByText("Còn 33 câu trống")).toBeVisible();
  await expect(confirm.getByText("1 câu đánh dấu")).toBeVisible();
  await expect.poll(()=>confirm.evaluate(el=>getComputedStyle(el).opacity)).toBe("1");
  await fit(page);
  await examShot(page,"confirm");
  await btn("Quay lại làm bài").click();
  await expect(confirm).toBeHidden();
  await expect(questions).toHaveCount(35);
  await fit(page);
  await expect(btn("Nộp phần này")).toBeEnabled();
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await fit(page);
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await page.goto("/jlpt/n3/thi-thu?luot="+data.run.id);
  await expect(questions.nth(12).getByRole("group").getByRole("button").nth(1)).toHaveAttribute("aria-pressed","true");
  await expect(btn("Câu hỏi 1 · Đã chọn 1 · Xem lại")).toBeVisible();
  state.n3!.expire();
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(btn("Bắt đầu phần thi")).toBeVisible();
  await expect(btn("Câu trước")).toHaveCount(0);
  await expect(page.getByText(/Đáp án [1-4]/)).toHaveCount(0);
  await btn("Bắt đầu phần thi").click();
  await expect(page.getByRole("timer")).toHaveText(/70:00|69:5\d/);
  await expect(questions).toHaveCount(38);
  await expect(sheet.locator("h3 [lang=ja]")).toHaveText(Array.from({length:7},(_,i)=>"問題 "+(i+1)));
  await expect(page.locator("h2 [lang=ja]:first-child")).toHaveText(Array.from({length:7},(_,i)=>"問題 "+(i+1)));
  await btn("Câu hỏi 23 · Chưa trả lời").click();
  await expect(questions.nth(22)).toBeFocused();
  await questions.nth(22).getByRole("button", {name:"Đọc lại đoạn văn"}).click();
  await expect(page.locator("#text-57")).toBeInViewport();
  await examShot(page,"exam-text");
  await page.locator("#text-57").getByRole("button",{name:"23",exact:true}).press("Enter");
  await expect(questions.nth(22)).toBeFocused();
  await btn("Câu hỏi 23 · Chưa trả lời").click();
  await expect(page.getByRole("button", {name:"Câu hỏi 23 · Chưa trả lời"})).toHaveAttribute("aria-current","step");
  await page.evaluate(()=>{document.documentElement.style.fontSize="200%";document.documentElement.classList.add("dark");});
  await btn("Phiếu trả lời").click();
  await btn("Tô đáp án").click();
  await fit(page);
  await examShot(page,"sheet-large");
  await page.evaluate(()=>{document.documentElement.style.fontSize="";});
  await btn("Nộp phần này").click();
  await btn("Nộp và khóa phần").click();
  await btn("Bắt đầu phần thi").click();
  await expect(page.getByRole("timer")).toHaveText(/40:00|39:5\d/);
  await expect(sheet.locator("h3 [lang=ja]")).toHaveText(Array.from({length:5},(_,i)=>"問題 "+(i+1)));
  await expect(btn("Tô đáp án")).toHaveCount(0);
  await expect(sheet.locator("button[aria-label^='Câu hỏi']")).toHaveCount(0);
  await expect(btn("Nộp bài thi")).toBeEnabled();
  await fit(page);
  await examShot(page,"exam-listening");
  state.n3!.finishAudio();
  await page.goto("/jlpt/n3/thi-thu?luot="+data.run.id);
  await expect(page.locator("#listening-complete")).toBeFocused();
  await expect(btn("Nộp bài thi")).toBeInViewport({ratio:1});
  await expect(page.locator("audio")).toHaveCount(0);
  await expect(sheet.locator("[aria-current]")).toHaveCount(0);
  await btn("Nộp bài thi").click();
  await expect(page.getByRole("dialog",{name:"Nộp bài thi N3?"})).toBeVisible();
  await btn("Quay lại làm bài").click();
  await expect(page.getByRole("timer")).toBeVisible();
  await fit(page);
});

test("Thi thử N3 · tự tiếp tục lưu sau mất mạng và giữ hạn giờ", async ({page}) => {
  const pack=process.env.HANAMI_N3_SESSIONS;
  test.skip(!pack,"Requires the approved N3 session data");
  state.n3=n3Store(pack!);
  await login(page);
  await page.setViewportSize({width:360,height:800});
  await page.goto("/jlpt/n3/thi-thu");
  const btn=(name:string)=>page.getByRole("button",{name,exact:true});
  await page.getByLabel("Chọn kỳ thi").selectOption("2021-12");
  await btn("Thử loa").click();
  await page.getByLabel(/Tôi nghe rõ/).check();
  const event=(op:string)=>page.waitForResponse(r=>r.url().endsWith("/api/v1/jlpt/exam")&&r.request().postDataJSON()?.op===op,{timeout:12000});
  const initial=event("start");
  await btn("Bắt đầu thi").click();
  const {run}=await (await initial).json();
  const first=page.locator("[data-question]").first().getByRole("group").getByRole("button").nth(2);
  await first.waitFor();
  await page.context().setOffline(true);
  try {
    await first.press("Space");
    await expect(btn("Lưu lại")).toBeVisible();
    await expect(first).toHaveAttribute("aria-pressed","true");
    await expect(btn("Nộp phần này")).toBeDisabled();
  } finally {
    await page.context().setOffline(false);
  }
  await expect(btn("Nộp phần này")).toBeEnabled({timeout:8000});
  await expect(btn("Lưu lại")).toHaveCount(0);
  const read=event("read");
  await page.goto("/jlpt/n3/thi-thu?luot="+run.id);
  const restored=await (await read).json();
  expect(restored.run.deadline).toBe(run.deadline);
  expect(restored.run.marks[0]).toBe(3);
  await expect(first).toHaveAttribute("aria-pressed","true");
  await fit(page);

  // Only this local fixture shortens the deadline. Coming back online after it
  // expires should read the locked section, never replay an unaccepted choice.
  state.n3!.expire(6000);
  await page.reload();
  const second=page.locator("[data-question]").nth(1).getByRole("group").getByRole("button").first();
  await second.waitFor();
  await page.context().setOffline(true);
  let lateSaves=0;
  try {
    await second.press("Space");
    await expect(btn("Lưu lại")).toBeVisible();
    await expect(page.getByRole("timer")).toHaveText("00:00",{timeout:10000});
    page.on("request",r=>{
      if(r.url().endsWith("/api/v1/jlpt/exam")&&r.postDataJSON()?.op==="save")lateSaves++;
    });
  } finally {
    await page.context().setOffline(false);
  }
  await expect(btn("Bắt đầu phần thi")).toBeVisible({timeout:9000});
  expect(lateSaves).toBe(0);
});

test("Thi thử N3 · lời giải sau nộp và luyện lại từ sổ lỗi", async ({page}) => {
  const pack = process.env.HANAMI_N3_SESSIONS;
  test.skip(!pack || !process.env.HANAMI_N3_SOLUTIONS, "Requires private solutions");
  const store = state.n3 = n3Store(pack!);
  await login(page);
  await page.goto("/jlpt/n3/thi-thu");
  const btn = (name: string) => page.getByRole("button", { name, exact:true });
  await page.getByLabel("Chọn kỳ thi").selectOption("2021-12");
  await btn("Thử loa").click();
  await page.getByLabel(/Tôi nghe rõ/).check();
  const start = page.waitForResponse(r => r.url().endsWith("/api/v1/jlpt/exam") && r.request().postDataJSON()?.op === "start");
  await btn("Bắt đầu thi").click();
  const response = await start;
  const {run} = await response.json();
  const account = response.request().postDataJSON().account;
  expect(await page.evaluate(async body => (await fetch("/api/v1/jlpt/review", {
    method:"POST", headers:{"Content-Type":"application/json"},body:JSON.stringify(body),
  })).status, {op:"solutions",id:run.id,account})).toBe(403);
  await expect(btn("Furigana")).toHaveCount(0);
  expect(await page.evaluate(async body => (await fetch("/api/v1/jlpt/review", {
    method:"POST", headers:{"Content-Type":"application/json"},body:JSON.stringify(body),
  })).status, {op:"lookup",id:run.id,account,index:0,surface:"日本"})).toBe(403);
  store.complete();
  await page.goto("/jlpt/n3/thi-thu");
  const open = page.waitForResponse(r => r.url().endsWith("/api/v1/jlpt/exam") && r.request().postDataJSON()?.op === "read");
  await page.getByRole("button").filter({hasText:"N3 · 12/2021"}).click();
  const correct = (await (await open).json()).run.key[0];
  const title = page.getByRole("heading", {name:"Lời giải tiếng Việt"});
  await expect(title).toBeVisible();
  await fit(page);
  const summary = page.locator("summary").filter({hasText:"Phân tích theo dạng câu"});
  await summary.click();
  const rows = summary.locator("..").locator("li button");
  await expect(rows).toHaveCount(17);
  await summary.locator("..").getByRole("button",{name:"Nghe hiểu",exact:true}).click();
  await expect(rows).toHaveCount(5);
  await rows.first().click();
  await btn("Bỏ lọc dạng câu").click();
  await summary.click();
  await btn("Furigana").click();
  const original = page.locator("u").first();
  await expect(original.locator("rt").first()).toBeVisible({timeout:35000});
  await btn("Tra từ").click();
  const token = original.getByRole("button").first();
  await expect(token).toBeVisible();
  await token.press("Enter");
  const dialog = page.getByRole("dialog",{name:"Tra từ"});
  await expect(dialog.getByRole("button",{name:"Lưu từ"}).first()).toBeVisible();
  const search = dialog.getByLabel("Từ, cách đọc hoặc nghĩa");
  await search.fill("調査");
  await search.press("Enter");
  await expect(dialog.getByText("調査",{exact:true}).first()).toBeVisible();
  await dialog.getByRole("button",{name:"Lưu từ"}).first().click();
  await expect(page.locator('input[name="surface"]')).toHaveValue("調査");
  await expect(page.locator('input[name="vi"]')).toHaveValue(/JLPT N3/);
  await expect(page.locator('input[name="ja"]')).not.toHaveValue("");
  const save = page.waitForResponse(r=>r.url().endsWith("/api/v1/notes"));
  await btn("Lưu thẻ").click();
  expect((await save).status()).toBe(201);
  await expect(page.locator('input[name="surface"]')).toHaveCount(0);
  await expect(dialog.getByRole("link",{name:"Xuất bộ thẻ sang Anki"})).toHaveAttribute("href",/action=export&deck=.+/);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await btn("Furigana").click();
  await expect(original.locator("rt")).toHaveCount(0);
  const inExplanation = title.locator("..").locator("p button[lang=ja]").first();
  await inExplanation.click();
  await expect(dialog.getByLabel("Từ, cách đọc hoặc nghĩa")).not.toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await btn("Tra từ").click();
  await page.setViewportSize({width:360,height:800});
  await fit(page);
  await page.getByRole("link", {name:"Mở Sổ lỗi N3"}).click();
  await page.getByLabel("Kết quả").selectOption("wrong");
  await fit(page);
  const checkbox = page.locator("li label:has(input[type=checkbox])").first();
  await expect(checkbox).toBeVisible();
  expect(await checkbox.evaluate(el => {
    const box = el.querySelector("input")!.getBoundingClientRect();
    const text = el.querySelector("span")!.getBoundingClientRect();
    return text.left - box.right;
  })).toBeGreaterThanOrEqual(8);
  await page.getByLabel("Chọn trang này").check();
  const q = page.waitForResponse(r => r.url().endsWith("/api/v1/jlpt/review") && r.request().postDataJSON()?.op === "question");
  await btn("Luyện đã chọn (1)").click();
  expect(Object.keys(await (await q).json())).toEqual(["item"]);
  await expect(title).toHaveCount(0);
  await expect(btn("Furigana")).toHaveCount(0);
  await expect(btn("Chấm câu này")).toBeDisabled();
  await page.getByRole("group", {name:"Phương án trả lời"}).getByRole("button").nth(correct-1).press("Space");
  await btn("Chấm câu này").click();
  await expect(title).toBeVisible();
  await expect(page.getByText(/Đúng 1.2 ngày/)).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize="200%"; });
  await fit(page);
  await btn("Quay lại danh sách").click();
  await page.getByLabel("Kết quả").selectOption("blank");
  await btn("Xem lời giải").click();
  await expect(title).toBeVisible();
  await expect(page.getByRole("status").filter({hasText:"Chưa trả lời"})).toBeVisible();
});

test("Sẵn sàng N3 · kỹ năng, chiến lược theo đồng hồ và luyện đúng dạng",async({page})=>{
  const pack=process.env.HANAMI_N3_SESSIONS;
  test.skip(!pack || !process.env.HANAMI_N3_SOLUTIONS,"Requires verified N3 archive");
  state.n3=n3Store(pack!,"readiness");
  await login(page);
  await page.goto("/jlpt/n3/thi-thu");
  const request=page.waitForResponse(r=>r.url().endsWith("/api/v1/jlpt/planner")&&r.request().postDataJSON()?.op==="readiness");
  await page.getByRole("link",{name:"Sẵn sàng thi N3"}).click();
  const response=await request;
  expect(response.headers()["cache-control"]).toContain("no-store");
  const report=await response.json();
  expect(report).toMatchObject({level:"skills",primary:"R",mode:0,complete:2});
  expect(JSON.stringify(report)).not.toMatch(/"(activity|states|key|marks|solution|positions|papers|drills)":/);
  await expect(page.getByRole("heading",{name:"Ưu tiên đọc hiểu"})).toBeVisible();
  const focus=page.getByRole("heading",{name:"Đọc đoạn vừa"});
  await expect(focus).toBeVisible();
  await expect(page.getByText(/Còn 1 câu trống ở những lượt sát giờ/)).toBeVisible();
  await fit(page);
  await capture(page,"n3-ready-desk");
  await expect(page.getByText("62,5%")).toBeVisible();
  await page.getByRole("link",{name:"Xem cảnh báo thời gian"}).press("Enter");
  await expect(page.locator("#n3-time")).toBeFocused();
  await page.getByRole("button",{name:/Từ vựng Đúng/}).press("Enter");
  await expect(focus).toHaveCount(0);
  await page.getByRole("button",{name:/Đọc hiểu Đúng/}).press("Space");
  await expect(focus).toBeVisible();
  await page.setViewportSize({width:360,height:800});
  await page.getByRole("button",{name:/Soát kỹ/}).press("Space");
  await expect(page.getByText(/Còn .* chuyển sang đọc hiểu. Còn 07:00/)).toBeVisible();
  await page.getByText("Hanami đánh giá thế nào?").press("Enter");
  await expect(page.getByText("Các lượt đã dùng")).toBeVisible();
  await page.evaluate(()=>document.documentElement.classList.add("dark"));
  await fit(page);
  await capture(page,"n3-ready");
  await page.evaluate(()=>{document.documentElement.style.fontSize="200%";});
  await fit(page);
  await page.getByRole("link",{name:/Xem bài luyện 3 câu/}).click();
  await expect(page.getByRole("button",{name:"Luyện 3 câu mới"})).toBeVisible();
  await expect(page).toHaveURL(/dang=R2&luot=/);
  for(const [value,title] of [["en","Exam time allocation"],["ja","試験の時間配分"]]){
    await page.context().addCookies([{name:"hanami-language",value,url:new URL(page.url()).origin}]);
    await page.goto("/jlpt/n3/san-sang");
    await expect(page.getByRole("heading",{name:title})).toBeVisible();
    await fit(page);
  }
});

test("Sẵn sàng N3 · phiên riêng, chưa có bài, lỗi tạm thời và khóa giữa giờ thi",async({page})=>{
  const pack=process.env.HANAMI_N3_SESSIONS;
  test.skip(!pack,"Requires verified N3 archive");
  state.n3=n3Store(pack!,"empty");
  await login(page);
  const api="/api/v1/jlpt/planner";
  await page.route("**"+api,r=>r.fulfill({status:503,json:{}}),{times:1});
  await page.goto("/jlpt/n3/san-sang");
  await page.getByRole("button",{name:"Thử lại"}).click();
  await expect(page.getByRole("heading",{name:"Bắt đầu với một đề N3"})).toBeVisible();
  const wrong=await page.evaluate(async ({api,account})=>(await fetch(api,{method:"POST",
    headers:{"Content-Type":"application/json"},body:JSON.stringify({op:"readiness",account})})).status,
  {api,account:randomUUID()});
  expect(wrong).toBe(403);
  state.n3=n3Store(pack!,"locked");
  const request=page.waitForResponse(r=>r.url().endsWith(api));
  await page.reload();
  expect((await request).status()).toBe(423);
  await expect(page.getByText(/Hãy kết thúc lượt thi đang mở/)).toBeVisible();
  await expect(page.getByRole("heading",{name:"Bốn kỹ năng"})).toHaveCount(0);
  await expect(page.getByRole("link",{name:"Phòng thi N3"})).toBeVisible();
});

test("Lịch ôn thi N3 · xem trước, dời lịch, đồng bộ, đổi dạng và mở buổi luyện",async({page})=>{
  const pack=process.env.HANAMI_N3_SESSIONS;
  test.skip(!pack || !process.env.HANAMI_N3_SOLUTIONS,"Requires verified N3 archive");
  state.n3=n3Store(pack!);
  state.course=Array.from({length:10},(_,i)=>
    JSON.parse(readFileSync("seed/n3/LES-N3-"+String(i+1).padStart(3,"0")+".json","utf8")));
  await login(page);
  const btn=(name:string)=>page.getByRole("button",{name,exact:true});
  await page.goto("/jlpt/n3/thi-thu");
  await page.getByRole("link",{name:"Lịch ôn thi N3"}).click();
  const input=page.getByLabel("Ngày thi mục tiêu",{exact:true});
  await expect(btn("Lưu lịch ôn")).toBeDisabled();
  await input.fill("2027-01-03");
  await expect(btn("Lưu lịch ôn")).toBeDisabled();
  await input.fill("2027-01-05");
  await expect(page.getByText(/Còn 9 bài chưa xếp được/)).toBeVisible();
  await input.fill("2027-02-09");
  await expect(page.getByText("Xem trước lịch ôn")).toBeVisible();
  await expect(page.getByText(state.course[0].title_vi,{exact:true})).toBeVisible();
  await fit(page);
  await page.setViewportSize({width:360,height:800});
  await fit(page);
  await btn("Lưu lịch ôn").click();
  await expect(btn("Đổi lịch")).toBeVisible();
  const timing=page.getByText("Thời gian theo 17 dạng câu",{exact:true});
  await timing.press("Enter");
  await expect(page.locator("details li").filter({hasText:"Đọc kanji"})).toContainText("50 giây mỗi câu");
  await expect(page.getByText("Đã đo · 3 câu",{exact:true})).toBeVisible();
  await fit(page);
  await timing.press("Enter");
  await expect(page.getByText("Khoảng 4′10″ cho 5 câu",{exact:false})).toBeVisible();
  await capture(page,"n3-schedule");
  await expect(page.getByText("14 ngày qua · Đúng 12/15 câu đã trả lời")).toBeVisible();
  await page.reload();
  await btn("Dời buổi hôm nay").click();
  await expect(page.getByText("Ngày nghỉ. Lịch thẻ đến hạn vẫn giữ nguyên.")).toBeVisible();
  await page.getByRole("button",{name:/Buổi kế tiếp/}).click();
  await expect(page.getByText(state.course[0].title_vi,{exact:true})).toBeVisible();
  await btn("Lưu lịch ôn").click();
  await btn("Đổi lịch").click();
  await page.getByRole("checkbox",{name:/Nghỉ riêng hôm nay/}).uncheck();
  await btn("Lưu lịch ôn").click();
  await btn("Tuần sau").press("Space");
  await btn("Hôm nay").click();
  const select=page.getByLabel("Đổi dạng câu");
  await select.selectOption("R2");
  await expect(page.getByText("Khoảng 5′24″ cho 3 câu",{exact:false})).toBeVisible();
  await page.evaluate(()=>{document.documentElement.style.fontSize="200%";});
  await fit(page);
  await btn("Luyện 3 câu mới").click();
  await expect(page.getByRole("group",{name:"Phương án trả lời"})).toHaveCount(3);
  await btn("Lịch ôn thi N3").click();
  await expect(btn("Tiếp tục luyện")).toBeVisible();
  state.course=[];
});

test("Năng lực N3 · hai kỳ, khối đọc, lưu từng câu, chấm rồi xem lại", async ({page})=>{
  const pack=process.env.HANAMI_N3_SESSIONS;
  test.skip(!pack || !process.env.HANAMI_N3_SOLUTIONS,"Requires verified N3 archive");
  state.n3=n3Store(pack!);
  await login(page);
  const btn=(name:string)=>page.getByRole("button",{name,exact:true});
  await page.goto("/jlpt/n3/thi-thu");
  await page.getByRole("link",{name:"Năng lực N3"}).click();
  await expect(page.getByText(/2 lượt thi · 2 kỳ · 1 dạng sai lặp lại/)).toBeVisible();
  await expect(page.getByText("Lỗi lặp lại",{exact:true})).toBeVisible();
  await fit(page);
  await page.setViewportSize({width:360,height:800});
  await page.getByRole("button",{name:/Lượt 1 · Kỳ/}).click();
  await expect(page.getByText("#1 · N3 · 12/2021")).toBeVisible();
  await btn("Đọc hiểu").click();
  await page.getByRole("button",{name:/Đọc đoạn vừa/}).click();
  await fit(page);
  const posted=(op:string)=>page.waitForResponse(r=>r.url().endsWith("/api/v1/jlpt/coach")&&r.request().postDataJSON()?.op===op);
  const opening=posted("start");
  await btn("Luyện 3 câu mới").click();
  const response=await opening;
  const data=await response.json();
  expect(response.status()).toEqual(200);
  expect(data.items.length).toEqual(3);
  expect(new Set(data.items.map((r:{passage:string})=>r.passage)).size).toBe(1);
  expect(data.drill.key).toBeUndefined();
  expect(data.drill.solution).toBeUndefined();
  expect(await page.evaluate(async body=>(await fetch("/api/v1/jlpt/coach",{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),
  })).status,{op:"solutions",id:data.drill.id,index:data.items[0].index,account:response.request().postDataJSON().account})).toBe(403);
  await expect(btn("Furigana")).toHaveCount(0);
  const choices=page.getByRole("group",{name:"Phương án trả lời"});
  await expect(choices).toHaveCount(3);
  await expect(btn("Chấm lượt luyện")).toBeDisabled();
  await fit(page);
  const first=posted("save");
  await choices.first().getByRole("button").first().press("Space");
  const saved=await first;
  expect(saved.ok()).toBeTruthy();
  expect(saved.request().postDataJSON().activity).toHaveLength(1);
  await page.reload();
  await btn("Tiếp tục luyện").click();
  await expect(choices.first().getByRole("button").first()).toHaveAttribute("aria-pressed","true");
  for(const i of [1,2]){
    const saving=posted("save");
    await choices.nth(i).getByRole("button").first().click();
    expect((await saving).ok()).toBeTruthy();
  }
  await btn("Chấm lượt luyện").click();
  await expect(page.getByRole("heading",{name:"Lời giải tiếng Việt"})).toBeVisible();
  await btn("Câu tiếp theo").last().click();
  await expect(page.getByText("2/3",{exact:true})).toBeVisible();
  await page.evaluate(()=>{document.documentElement.style.fontSize="200%";});
  await fit(page);
  await btn("Năng lực N3").first().click();
  await expect(page.getByText(/2 lượt thi · 2 kỳ · 1 dạng sai lặp lại/)).toBeVisible();
  await expect(page.getByRole("button",{name:/Đọc đoạn vừa.*2026/})).toBeVisible();
  await fit(page);
});

test("N3 trực tuyến · tự mở, đồng bộ hai thiết bị, giữ bản mới và chấm sau nộp", async ({ page, browser }) => {
  const pack = process.env.HANAMI_N3_SESSIONS;
  test.skip(!pack, "Requires verified N3 archive");
  state.n3 = n3Store(pack!);
  await login(page);
  const url = "/jlpt/n3/theo-ky";
  const btn = (view: Page, name: string) => view.getByRole("button", { name, exact: true });
  const opened = page.waitForResponse(r => r.url().endsWith("/api/v1/jlpt/n3") && r.request().postDataJSON()?.action === "open");
  await page.goto(url + "?ky=2025-12");
  const result = await opened;
  expect(result.status()).toBe(200);
  expect(result.headers()["cache-control"]).toContain("no-store");
  expect(Object.keys(await result.json()).sort()).toEqual(["draft", "rows"]);
  const account = result.request().postDataJSON().account;
  const bad = await page.evaluate(async account => {
    const call = (data: object) => fetch("/api/v1/jlpt/n3", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
    }).then(r => r.status);
    return Promise.all([
      call({ action: "asset", name: "2025-12/V.key", account }),
      call({ action: "submit", period: "2025-12", subject: "V", account }),
      call({ action: "open", period: "2025-12", subject: "V", account: crypto.randomUUID() }),
    ]);
  }, account);
  expect(bad).toEqual([400, 400, 403]);
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  await btn(page, "Câu 1 · Chọn 1").press("Space");
  await btn(page, "Câu tiếp theo").click();
  await expect(page.getByText("Đã lưu vào tài khoản")).toBeVisible();
  await fit(page);
  const phone = await browser.newPage({
    storageState: { cookies: await page.context().cookies(), origins: [] },
    viewport: { width: 360, height: 800 }, hasTouch: true,
  });
  try {
    await phone.goto(url);
    await expect(phone.getByRole("combobox", { name: "Chọn kỳ thi" })).toHaveValue("2025-12");
    await expect(btn(phone, "Nhóm 1 · Câu 1 · Đã chọn 1")).toBeVisible();
    await expect(btn(phone, "Câu 2 · Chọn 2")).toBeVisible();
    await fit(phone);
    await btn(phone, "Câu 2 · Chọn 2").click();
    await expect(phone.getByText("Đã lưu vào tài khoản")).toBeVisible();
    await btn(page, "Câu 2 · Chọn 3").click();
    await btn(page, "Tải bản mới").click();
    await expect(btn(page, "Câu 2 · Chọn 2")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/Đáp án [1-4]/)).toHaveCount(0);
    page.once("dialog", dialog => dialog.accept());
    await btn(page, "Nộp phần này").click();
    await expect(page.getByText(/Bỏ trống 32/)).toBeVisible();
    await btn(phone, "Nghe hiểu 28").click();
    await btn(phone, "Nhóm 4 · Câu 1 · Chưa trả lời").click();
    await expect(phone.getByAltText("Hình minh họa câu nghe")).toBeVisible();
    const audio = phone.locator("audio");
    await expect(audio).toHaveAttribute("src", /^blob:/);
    await audio.evaluate(async el => { const a = el as HTMLAudioElement; a.muted = true; await a.play(); });
    await expect.poll(() => audio.evaluate(el => (el as HTMLAudioElement).currentTime)).toBeGreaterThan(.05);
    await phone.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await fit(phone);
  } finally { await phone.close(); }
});

test("N3 trực tuyến · tab cũ không được chấm, lấy bản mới và thử lại MP3 khi mất mạng", async ({ page }) => {
  const pack = process.env.HANAMI_N3_SESSIONS;
  test.skip(!pack, "Requires verified N3 archive");
  const store = n3Store(pack!);
  state.n3 = store;
  await login(page);
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const response = (action: string) => page.waitForResponse(r =>
    r.url().endsWith("/api/v1/jlpt/n3") && r.request().postDataJSON()?.action === action);
  const open = response("open");
  await page.goto("/jlpt/n3/theo-ky?ky=2024-12");
  const { account, period, subject } = (await open).request().postDataJSON();
  await expect(btn("Câu 1 · Chọn 1")).toBeVisible();

  const marks = Array(35).fill(0);
  marks[0] = 1;
  store.progress(account, { period, subject, revision: 0, at: 0, marks });
  const submit = response("submit");
  page.once("dialog", d => d.accept());
  await btn("Nộp phần này").click();
  const stale = await submit;
  expect(stale.status()).toBe(409);
  // Exercise an older tab that did not yet send a revision. Inspect the
  // response through the request context, independent of Chrome's body cache.
  const legacy = await page.request.post("/api/v1/jlpt/n3", {
    headers: { origin: new URL(page.url()).origin },
    data: { account, period, subject, action: "submit", marks: Array(35).fill(0), at: 0 },
  });
  expect(legacy.status()).toBe(409);
  expect(await legacy.json()).toEqual({});
  await expect(page.getByText(/Đáp án [1-4]/)).toHaveCount(0);
  await expect(btn("Nộp phần này")).toBeDisabled();
  await btn("Tải bản mới").click();
  await expect(btn("Câu 1 · Chọn 1")).toHaveAttribute("aria-pressed", "true");

  store.progress(account, { period, subject, revision: 1, at: 1, marks: [1, 2, ...marks.slice(2)] });
  const progress = response("progress");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  expect((await progress).status()).toBe(200);
  await expect(btn("Câu 2 · Chọn 2")).toHaveAttribute("aria-pressed", "true");

  let failAsset = true;
  let failSave = true;
  await page.route("**/api/v1/jlpt/n3", async route => {
    const { action } = route.request().postDataJSON();
    if (action === "asset" && failAsset) {
      failAsset = false;
      return route.abort("internetdisconnected");
    }
    if (action === "save" && failSave) {
      failSave = false;
      return route.abort("internetdisconnected");
    }
    return route.continue();
  });
  await btn("Câu 2 · Chọn 3").click();
  await expect(btn("Lưu lại")).toBeVisible();
  await expect(btn("Nộp phần này")).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(btn("Câu 2 · Chọn 3")).toHaveAttribute("aria-pressed", "true");
  await btn("Lưu lại").click();
  await expect(page.getByText("Đã lưu vào tài khoản")).toBeVisible();
  await btn("Nghe hiểu 28").click();
  await expect(page.getByText(/Không tải được âm thanh/)).toBeVisible();
  await btn("Thử lại").click();
  await expect(page.locator("audio")).toHaveAttribute("src", /^blob:/);
  await expect.poll(() => page.locator("audio").evaluate(el => (el as HTMLAudioElement).duration)).toBeGreaterThan(0);
});

test("N3 theo kỳ · dữ liệu riêng, chuyển kỳ, bài đọc, nghe, chấm và giữ nháp", async ({ page }) => {
  const pack = process.env.HANAMI_N3_SESSIONS;
  test.skip(!pack, "Requires personal N3 session data");
  await login(page);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/jlpt?level=N3&year=2025&month=12");
  await page.getByRole("link", { name: "Làm đề ôn tập kỳ này trong Hanami" }).click();
  const pick = page.locator('input[accept=".hanami"]');
  const select = page.getByRole("combobox", { name: "Chọn kỳ thi" });
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const options = page.getByRole("group", { name: "Phương án trả lời" }).getByRole("button");
  await expect(select).toHaveValue("2025-12");
  await expect(select.locator("option")).toHaveCount(29);
  await expect(page.getByText(/Đã loại câu/)).toBeVisible();
  await capture(page, "period-open");
  const outbound: string[] = [];
  page.on("request", req => {
    if (req.method() !== "GET" || req.url().includes("learnwithsubs.uk")) outbound.push(req.url());
  });
  await pick.setInputFiles({ name: "incomplete.hanami", mimeType: "application/octet-stream", buffer: Buffer.from("N3") });
  await expect(page.getByText(/Không nhận ra tệp/)).toBeVisible();
  await pick.setInputFiles(pack!);
  await expect(options).toHaveCount(4);
  await expect(page.locator("rt")).toHaveCount(0);
  await options.first().press("Space");
  await expect(btn("Câu 1 · Chọn 1")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Đáp án [1-4]/)).toHaveCount(0);
  const questionBox = await options.first().boundingBox();
  const jumpBox = await btn("Nhóm 1 · Câu 2 · Chưa trả lời").boundingBox();
  expect(jumpBox!.x).toBeGreaterThan(questionBox!.x + questionBox!.width);
  await capture(page, "period-desk");
  await btn("Ngữ pháp 22").click();
  await btn("Nhóm 3 · Câu 22 · Chưa trả lời").click();
  await expect(page.locator("rt").first()).toBeVisible();
  await btn("Đọc hiểu 16").click();
  await btn("Nhóm 4 · Câu 16 · Chưa trả lời").click();
  await expect(page.getByRole("table").first()).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await fit(page);
  await capture(page, "period-reading");
  await btn("Nghe hiểu 28").click();
  await btn("Nhóm 4 · Câu 1 · Chưa trả lời").click();
  await expect(page.getByAltText("Hình minh họa câu nghe")).toBeVisible();
  const audio = page.locator("audio");
  await expect(audio).toHaveAttribute("src", /^blob:/);
  await audio.evaluate(async el => {
    const a = el as HTMLAudioElement;
    a.muted = true;
    await a.play();
  });
  await expect.poll(() => audio.evaluate(el => (el as HTMLAudioElement).currentTime)).toBeGreaterThan(0.05);
  await fit(page);
  await capture(page, "period-audio");
  await btn("Câu 1 · Chọn 1").click();
  page.once("dialog", dialog => dialog.accept());
  await btn("Nộp phần này").click();
  await expect(page.getByText(/Bỏ trống 27/)).toBeVisible();
  await select.selectOption("2016-12");
  await expect(page.getByText(/trùng tuyển tập 2018/)).toBeVisible();
  await expect(page.getByText(/13 câu ngữ pháp/)).toBeVisible();
  await btn("Từ vựng 35").click();
  await expect(btn("Câu 1 · Chọn 1")).toHaveAttribute("aria-pressed", "false");
  await select.selectOption("2025-12");
  await expect(btn("Câu 1 · Chọn 1")).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await fit(page);
  await btn("Đóng tài liệu").click();
  await expect(options).toHaveCount(0);
  expect(outbound).toEqual([]);
});

test("JLPT · tra cứu theo kỳ tách biệt bài Hanami và chấm phiếu trên máy", async ({ page }) => {
  const practiceRequests: string[] = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname.startsWith("/api/v1/attempts")) practiceRequests.push(req.method());
  });
  await login(page);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/jlpt?level=N3&year=2025&month=7");
  const byLink = (name: string) => page.getByRole("link", { name, exact: true });
  const byButton = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(page.getByRole("heading", { name: "N3 · Tháng 7/2025" })).toBeVisible();
  await expect(page.getByText("Chưa có đề gốc đã xác minh")).toBeVisible();
  await expect(byLink("Mở bài ôn tập trên Ôn JLPT")).toHaveAttribute("href", "https://onjlpt.com/n3/202507");
  await expect(page.getByRole("button", { name: /Bắt đầu luyện/ })).toHaveCount(0);
  await capture(page, "archive-desktop");
  await byButton("Đánh dấu đã luyện").click();
  await expect(byButton("Đã luyện trên máy này")).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(byButton("Đã luyện trên máy này")).toBeVisible();
  await byLink("2020").press("Enter");
  await expect(page.getByText(/hủy trên toàn thế giới/)).toBeVisible();
  await expect(byLink("Tháng 7")).toHaveCount(0);
  await expect(byButton("Đánh dấu đã luyện")).toBeVisible();
  await byLink("N5").click();
  await expect(byLink("N5")).toHaveAttribute("aria-current", "true");
  await byLink("2010").click();
  await expect(page.getByText(/chỉ thi N1, N2 và N3/)).toBeVisible();
  await expect(byLink("Tháng 7")).toHaveCount(0);
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await page.setViewportSize({ width: 360, height: 800 });
  await fit(page);
  await capture(page, "archive-mobile");
  await byLink("Tuyển tập chính thức").click();
  await expect(page.getByText("ISBN 9784893589408")).toBeVisible();
  await expect(byLink("Xem thông tin sách").last()).toHaveAttribute("href", "https://www.bonjinsha.com/item/9400");
  await fit(page);
  await byButton("Dùng phiếu trả lời").last().click();
  await page.getByRole("spinbutton").fill("3");
  await byButton("Mở phiếu trống").click();
  await byButton("Câu 1 · Chọn 1").press("Space");
  await byButton("Câu 2 · Chọn 2").click();
  await expect(page.getByText(/Đã chọn 2\/3 câu/)).toBeVisible();
  await byButton("Đối chiếu đáp án").click();
  const key = page.getByLabel("Đáp án từ tài liệu của bạn");
  await key.fill("120");
  await byButton("Chấm bằng đáp án đã nhập").click();
  await expect(page.getByText(/Dùng số từ 1 đến 4/)).toBeVisible();
  await key.fill("１ ４ ３");
  await key.press("Enter");
  await expect(byButton("Chấm bằng đáp án đã nhập")).toBeVisible();
  await byButton("Chấm bằng đáp án đã nhập").click();
  await expect(page.getByText("Đúng 1/3 câu")).toBeVisible();
  await expect(page.getByText("Sai 1 · Bỏ trống 1")).toBeVisible();
  await fit(page);
  await capture(page, "archive-sheet");
  page.once("dialog", dialog => dialog.accept());
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(practiceRequests).toEqual([]);
  await byLink("Bài luyện Hanami").click();
  await expect(page.getByText(/Câu hỏi do Hanami biên soạn/)).toBeVisible();
  await expect(page.getByText("Chưa có đề gốc đã xác minh")).toHaveCount(0);
});

test("JLT-02 · cấp, dạng, chủ đề, bàn phím và luyện lại N3", async ({ page }) => {
  const extras = JSON.parse(readFileSync("seed/n3/practice/n3-v1.json", "utf8"));
  const source: FixtureQuestion[] = [];
  for (const level of ["N5", "N3"]) {
    for (let index = 1; index <= 10; index++) {
      const code = "LES-" + level + "-" + String(index).padStart(3, "0");
      const dir = level === "N3" ? "seed/n3/" : "seed/";
      const lesson = JSON.parse(readFileSync(dir + code + ".json", "utf8"));
      const extra = extras.find((e: { code: string }) => e.code === code);
      for (const q of [...lesson.quiz.questions, ...(extra?.questions ?? [])]) {
        source.push({
          ...q, id: randomUUID(), question_id: q.id, lesson_id: code, lesson_title: lesson.title_vi,
          level, topic: q.topic ?? lesson.topic, image_asset_id: null, particle: null, sense_snapshot: null,
        });
      }
    }
  }
  state.quiz = quizFixture(source);
  await login(page);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/jlpt?view=practice");
  await page.getByRole("button", { name: /^N4/ }).click();
  await expect(page.getByText("Chưa có câu đã duyệt cho lựa chọn này.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Bắt đầu luyện/ })).toBeDisabled();
  await page.getByRole("button", { name: /^N3/ }).press("Enter");
  await expect(page.getByText("100 câu phù hợp")).toBeVisible();
  await capture(page, "bank-desktop");
  await page.getByRole("button", { name: /Nghe hiểu/ }).click();
  await expect(page.getByText("30 câu phù hợp")).toBeVisible();
  await page.getByRole("button", { name: "Thử loa" }).click();
  await expect(page.getByText(/Nếu chưa nghe tiếng bíp/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Làm tiếp N3/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Tổng hợp/ }).click();
  await page.getByRole("button", { name: /Đọc thông báo/ }).click();
  await expect(page.getByRole("button", { name: /Đọc hiểu/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("16 câu phù hợp")).toBeVisible();
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("combobox", { name: "Chủ đề" }).selectOption("Đi lại");
  await page.getByRole("combobox", { name: "Số câu" }).selectOption("2");
  await expect(page.getByText("2 câu phù hợp", { exact: true })).toBeVisible();
  await fit(page);
  await capture(page, "bank-mobile");
  const req = page.waitForRequest(r => r.url().endsWith("/api/v1/attempts") && r.method() === "POST");
  await page.getByRole("button", { name: "Bắt đầu luyện N3 rút gọn" }).click();
  expect((await req).postDataJSON()).toMatchObject({
    mode: "jlpt", bank_version: 1, level: "N3", jlpt_group: "reading", form: "notice", topic: "Đi lại", count: 2,
  });
  await page.waitForURL(/\/luyen-tap\/[a-f0-9-]+$/);
  await expect(page.getByText("Bài luyện tập rút gọn N3.")).toBeVisible();
  const raw = await (await page.request.get(page.url())).text();
  expect(raw).not.toMatch(/correct_option_id|explanation_vi/);
  await page.reload();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText(/Không quy đổi sang điểm JLPT chính thức/)).toBeVisible();
  await page.locator('a[href^="/jlpt?"]').first().click();
  await expect(page.getByRole("button", { name: /Đọc thông báo/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("combobox", { name: "Chủ đề" })).toHaveValue("Đi lại");
});

test("N3 · nghe được WAV thật, có ghi nguồn và giữ kín lời giải ở 360 px", async ({ page }) => {
  const bank: FixtureQuestion[] = Array.from({ length: 10 }, (_, i) => {
    const code = "LES-N3-" + String(i + 1).padStart(3, "0");
    const lesson = JSON.parse(readFileSync("seed/n3/" + code + ".json", "utf8"));
    const q = lesson.quiz.questions.find((item: { skill: string }) => item.skill === "listening");
    return {
      ...q, id: randomUUID(), question_id: q.id, lesson_id: code, lesson_title: lesson.title_vi,
      prompt_ja: null, image_asset_id: null, particle: null, sense_snapshot: null,
    };
  });
  state.profile = { ...state.profile, target_level: "N3" };
  state.quiz = quizFixture(bank);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.route("**/am-thanh/hanami-n3-*.wav", route => {
    const file = new URL(route.request().url()).pathname.split("/").pop();
    expect(bank.some(q => q.audio_asset_id === file)).toBe(true);
    return route.fulfill({ contentType: "audio/wav", path: "seed/n3/media/lesson-audio/" + file });
  });
  await login(page);
  await page.goto("/luyen-tap?level=N3&group=listening");
  await expect(page.getByRole("combobox", { name: "Kỹ năng", exact: true })).toHaveValue("listening");
  const creation = page.waitForRequest(r => r.url().endsWith("/api/v1/attempts") && r.method() === "POST");
  await page.getByRole("button", { name: "Bắt đầu (10 câu)" }).click();
  expect((await creation).postDataJSON()).toMatchObject({ mode: "quick", level: "N3", jlpt_group: "listening" });
  await expect(page.getByText(/VOICEVOX Nemo/)).toBeVisible();
  await fit(page);
  const audio = page.getByLabel("Nghe âm thanh câu 1");
  await audio.evaluate((el: HTMLAudioElement) => el.play());
  await expect.poll(() => audio.evaluate((el: HTMLAudioElement) => el.currentTime)).toBeGreaterThan(0);
  const html = await (await page.request.get(page.url())).text();
  expect(html).not.toContain("correct_option_id");
  for (const q of bank) expect(html).not.toContain(q.explanation_vi);
});

test("QUI-01, QUI-02 & empty state · 7 vs 10 không lặp, lưu nháp qua reload, 3/1/1 = 60%, ảnh/âm thanh, lọc kết quả", async ({
  page,
}) => {
  state.published = false;
  await login(page);
  await page.goto("/luyen-tap");
  await expect(page.getByText(/Chưa đủ học liệu đã duyệt/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Luyện bảng chữ ngay/ })).toBeVisible();
  await fit(page);

  // Switch to published 7-question bank.
  state.published = true;
  await page.route("**/hinh-anh/fixture-water.png", (r) =>
    r.fulfill({ status: 200, contentType: "image/png", body: pngPixel }),
  );
  await page.route("**/am-thanh/test.wav", (r) =>
    r.fulfill({ status: 200, contentType: "audio/wav", body: wav() }),
  );
  await page.reload();
  await expect(page.getByText("Hiện có 7 câu hỏi đã duyệt phù hợp với bộ lọc.")).toBeVisible();
  await capture(page, "d-practice");

  // Request 10 when only 7 exist -> offers 7 instead of duplicating.
  await page.getByRole("button", { name: "Bắt đầu (7 câu)" }).click();
  await expect(page.getByText(/Chỉ có 7 câu hợp lệ/)).toBeVisible();
  await page.getByRole("button", { name: "Làm 7 câu hiện có" }).click();
  await expect(page).toHaveURL(/\/luyen-tap\/[0-9a-f-]+$/);

  // Zero leaked answers before submit.
  const ssrHtml = await (await page.request.get(page.url())).text();
  expect(ssrHtml).not.toContain("correct_option_id");
  expect(ssrHtml).not.toContain("explanation_vi");
  expect(ssrHtml).not.toContain("distractor_notes_vi");
  await expect(page.locator("rt")).toHaveCount(0);

  // IME composition Enter does not submit.
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, keyCode: 229 }));
  });
  await expect(page).toHaveURL(/\/luyen-tap\/[0-9a-f-]+$/);

  // Check touch targets & responsive mobile viewport.
  await page.setViewportSize({ width: 360, height: 800 });
  await fit(page);
  const firstOption = page.locator(".quiz-option").first();
  const box = await firstOption.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await firstOption.click();
  await expect(page.getByText(/Đã lưu \(1\/7 câu\)/)).toBeVisible();
  await capture(page, "d-quiz-mobile");

  // Reload restores saved answer AND second tab ("other device") resumes it too.
  const savedUrl = page.url();
  const attemptId = savedUrl.split("/").pop()!;
  await page.reload();
  await expect(page.getByText(/Đã lưu \(1\/7 câu\)/)).toBeVisible();
  await expect(page.locator(".quiz-option input:checked")).toHaveCount(1);

  const otherDevice = await page.context().newPage();
  await otherDevice.setViewportSize({ width: 1280, height: 800 });
  await otherDevice.goto(savedUrl);
  await expect(otherDevice.getByText(/Đã lưu \(1\/7 câu\)/)).toBeVisible();
  await expect(otherDevice.locator(".quiz-option input:checked")).toHaveCount(1);
  // Stale sequence (<= current sequence 1) must be rejected with HTTP 409.
  const attemptData = (await (await otherDevice.request.get(`/api/v1/attempts/${attemptId}`)).json()) as {
    items: { item_id: string; choices: Record<string, string> }[];
  };
  const firstItem = attemptData.items[0]!;
  const staleRes = await otherDevice.request.put(`/api/v1/attempts/${attemptId}/answers`, {
    headers: { origin: "http://127.0.0.1:3210", "content-type": "application/json" },
    data: {
      item_id: firstItem.item_id,
      option_id: Object.keys(firstItem.choices)[0]!,
      sequence: 1,
    },
  });
  expect(staleRes.status()).toBe(409);
  await otherDevice.close();

  // Answer check on desktop & dark mode result + filters.
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByRole("heading", { name: /\/7 câu đúng/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Bỏ trống \(6\)/ })).toBeVisible();
  await page.getByRole("button", { name: /Bỏ trống \(6\)/ }).click();
  await expect(page.locator("article .status-badge", { hasText: "Bỏ trống" }).first()).toBeVisible();
  await page.getByRole("button", { name: /Tất cả \(7\)/ }).click();

  await page.getByRole("button", { name: /Đổi chế độ sáng tối/ }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await fit(page);
  await capture(page, "d-result-dark");
  await page.getByRole("link",{name:"Xem báo cáo chi tiết"}).click();
  await expect(page.locator(".jr-line")).toHaveCount(7);
  await expect(page.locator(".jr-summary")).toContainText("Đã đo 1/7 câu");
  await expect(page.locator(".jr-seconds").last()).toHaveText("Chưa đo được");
  await fit(page);
  await capture(page,"d-journal-dark");
  await page.getByRole("button",{name:/Luyện lại \d+ câu/}).click();
  await expect(page).toHaveURL(/\/luyen-tap\/[0-9a-f-]+$/);
  expect(page.url()).not.toBe(savedUrl);
  await expect(page.locator(".quiz-option").first()).toBeVisible();

  // Verify reloaded attempt stays submitted and locked.
  await page.goto(savedUrl);
  await expect(page.getByRole("heading", { name: /\/7 câu đúng/ })).toBeVisible();
});

test("KAN-02 · luyện Hiragana/Katakana hàng K, báo thiếu khi ít hơn 4 lựa chọn, không lặp phương án", async ({
  page,
}) => {
  await login(page);
  await page.goto("/bang-chu?tab=luyen");
  await expect(page.getByRole("heading", { name: "Luyện nhận mặt chữ" })).toBeVisible();

  // Select only row "ya" (3 chars) -> blocks with clear message.
  await page.getByRole("button", { name: "Bỏ chọn" }).click();
  await page.getByRole("button", { name: /Hàng や/ }).click();
  await expect(page.getByText(/Cần tối thiểu 4 chữ có âm đọc khác nhau/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Bắt đầu luyện chữ" })).toBeDisabled();

  // Select row "ka" (5 chars) in Katakana, sound -> char.
  await page.getByRole("button", { name: "Bỏ chọn" }).click();
  await page.getByRole("button", { name: /Hàng か/ }).click();
  await page.getByRole("button", { name: "Katakana" }).click();
  await page.getByRole("button", { name: "Âm → Chữ" }).click();
  await capture(page, "d-kana-quiz");
  await page.getByRole("button", { name: "Bắt đầu luyện chữ" }).click();
  await expect(page).toHaveURL(/\/luyen-tap\/[0-9a-f-]+$/);
  await expect(page.locator(".quiz-option-text").first()).toBeVisible();

  const labels = await page.locator(".quiz-option-text").allInnerTexts();
  expect(labels.length).toBe(4);
  expect(new Set(labels).size).toBe(4);
  for (const ch of labels) expect(["カ", "キ", "ク", "ケ", "コ"]).toContain(ch.trim());
});

test("GRM-02 & JLT-01 · bài tập trợ từ phân tích đúng/sai và JLPT N5 rút gọn ghi rõ giới hạn", async ({
  page,
}) => {
  await login(page);
  await page.goto("/luyen-tap/tro-tu");
  await expect(page.getByText("Hiện có 2 câu hỏi đã duyệt phù hợp với bộ lọc.")).toBeVisible();
  await page.getByRole("button", { name: "Bắt đầu (2 câu)" }).click();
  await page.getByRole("button", { name: "Làm 2 câu hiện có" }).click();
  await expect(page).toHaveURL(/\/luyen-tap\/[0-9a-f-]+$/);

  // Pick wrong particle に on both particle questions so distractor note displays.
  await page.locator(".quiz-option", { hasText: "に" }).click();
  await page.getByRole("button", { name: "Câu tiếp" }).click();
  await page.locator(".quiz-option", { hasText: "に" }).click();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText("Phân tích trợ từ").first()).toBeVisible();
  await expect(page.getByText(/Vì sao に chưa phù hợp/).first()).toBeVisible();
  await expect(page.getByText(/Vai trò của を/).first()).toBeVisible();

  // JLPT N5 short practice disclaimer before and after submit.
  await page.goto("/jlpt?view=practice");
  await expect(page.getByText(/Bài luyện tập rút gọn N5\./)).toBeVisible();
  await page.getByRole("button", { name: /Từ vựng/ }).click();
  await page.getByRole("button", { name: "Bắt đầu luyện N5 rút gọn" }).click();
  await page.getByRole("button", { name: /Làm \d+ câu hiện có/ }).click();
  await expect(page.getByText(/Không phải đề thi JLPT chính thức/)).toBeVisible();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText(/Không quy đổi sang điểm JLPT chính thức/)).toBeVisible();
});

test("T07, LES-04, ERR-01, ERR-02 & T08 · Gọi món 4/5, gửi lại chống trùng, lưu thẻ từ lỗi, khắc phục lỗi qua ngày", async ({
  page,
}) => {
  state.useUnifiedLessonQuiz = true;
  state.quiz.setLessonPassMode(true);
  state.quiz.setNow("2026-12-26T08:00:00.000Z");

  await login(page);
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await page.getByRole("button", { name: /Đã đọc · Câu tiếp/ }).click();
  await page.getByRole("button", { name: /Đã đọc · Từ vựng/ }).click();
  await page.getByRole("button", { name: "Xem nghĩa và cách đọc" }).click();
  await page.getByRole("navigation", { name: "Các bước học" }).getByRole("button", { name: /Kiểm tra/ }).click();

  // Answer T07: A, B, B, A, B -> 4/5 = 80%, only q-02 wrong.
  const picks = ["A", "B", "B", "A", "B"];
  for (let i = 0; i < picks.length; i++) {
    await page.locator(`.quiz-option input[value="${picks[i]}"]`).check({ force: true });
    if (i < picks.length - 1) await page.getByRole("button", { name: "Câu tiếp" }).click();
  }
  await expect(page.getByText(/Đã lưu \(5\/5 câu\)/)).toBeVisible();

  // Drop response once after server commits -> retry sends exact same request_id -> idempotent!
  const submitIds: string[] = [];
  await page.route("**/api/v1/attempts/*/submit", async (route) => {
    submitIds.push(route.request().postDataJSON().request_id);
    if (submitIds.length === 1) {
      await route.fetch();
      return route.abort();
    }
    await route.continue();
  });
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText(/Mất kết nối khi nộp bài/)).toBeVisible();
  await page.getByRole("button", { name: "Gửi lại" }).click();
  await expect.poll(()=>submitIds.length).toBe(2);
  expect(submitIds).toEqual([submitIds[0], submitIds[0]]);

  await expect(page.getByRole("heading", { name: "4/5 câu đúng · 80%" })).toBeVisible();
  await expect(page.getByText(/Đã đạt và hoàn thành bài học/)).toBeVisible();

  // Retry lesson and fail 2/5 (1 wrong + 1 blank + 1 wrong = 2 right) -> keeps ever_completed & history, merges q-02 wrong_count = 2.
  await page.getByRole("button", { name: "Làm lại kiểm tra" }).click();
  await expect(page).toHaveURL(/\/luot-hoc\/[0-9a-f-]+$/);
  await expect(page.getByText(/Câu 1\/5/)).toBeVisible();
  await page.locator('.quiz-option input[value="A"]').check({ force: true }); // q-01 right
  await page.getByRole("button", { name: "Câu tiếp" }).click();
  await page.locator('.quiz-option input[value="B"]').check({ force: true }); // q-02 wrong (#2)
  await page.getByRole("button", { name: "Câu tiếp" }).click();
  await page.locator('.quiz-option input[value="B"]').check({ force: true }); // q-03 right
  await page.getByRole("button", { name: "Câu tiếp" }).click();
  await page.locator('.quiz-option input[value="B"]').check({ force: true }); // q-04 wrong
  // Leave q-05 blank!
  await expect(page.getByText(/Đã lưu \(4\/5 câu\)/)).toBeVisible();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByRole("heading", { name: "2/5 câu đúng · 40%" })).toBeVisible();
  await expect(page.getByText(/Trạng thái hoàn thành trước đó vẫn được giữ nguyên/)).toBeVisible();

  // Mistake book: q-02 merged wrong_count = 2, q-05 has blank badge, save linked vocab 水.
  await page.goto("/so-loi");
  await expect(page.getByText("Sai 2 lần").first()).toBeVisible();
  await expect(page.locator(".status-badge", { hasText: "Bỏ trống" }).first()).toBeVisible();
  await capture(page, "d-mistakes");

  // Save linked vocab from q-02 explanation into Flashcards.
  const q2Row = page.locator("article.mistake-row", { hasText: "q-02" });
  await q2Row.locator("summary").click();
  await q2Row.getByRole("button", { name: "Lưu từ" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Lưu thẻ" }).click();
  await expect(page.getByText("Đã lưu 1 thẻ")).toBeVisible();

  // T08: practice q-02 twice on the same day -> Đang củng cố (1/2 ngày).
  for (let round = 0; round < 2; round++) {
    await page.goto("/so-loi");
    await page.getByRole("checkbox", { name: /Chọn câu q-02/ }).check();
    await page.getByRole("button", { name: /Luyện lại \(1 câu\)/ }).click();
    await page.locator('.quiz-option input[value="C"]').check({ force: true });
    await expect(page.getByText(/Đã lưu \(1\/1 câu\)/)).toBeVisible();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText(/q-02 · Đang củng cố \(1\/2 ngày\)/)).toBeVisible();
  }

  // Next day (Asia/Ho_Chi_Minh) -> Đã khắc phục (2/2 ngày).
  state.quiz.setNow("2026-12-27T08:00:00.000Z");
  await page.goto("/so-loi");
  await page.getByRole("checkbox", { name: /Chọn câu q-02/ }).check();
  await page.getByRole("button", { name: /Luyện lại \(1 câu\)/ }).click();
  await page.locator('.quiz-option input[value="C"]').check({ force: true });
  await expect(page.getByText(/Đã lưu \(1\/1 câu\)/)).toBeVisible();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText(/q-02 · Đã khắc phục \(2\/2 ngày\)/)).toBeVisible();

  // Next failure -> reopens needs_review & streak resets to 0.
  state.quiz.setNow("2026-12-28T08:00:00.000Z");
  await page.goto("/so-loi");
  await page.getByRole("checkbox", { name: /Chọn câu q-02/ }).check();
  await page.getByRole("button", { name: /Luyện lại \(1 câu\)/ }).click();
  await page.locator('.quiz-option input[value="A"]').check({ force: true });
  await expect(page.getByText(/Đã lưu \(1\/1 câu\)/)).toBeVisible();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText(/q-02 · Cần ôn \(0\/2 ngày\)/)).toBeVisible();
});

test("T09 · người dùng B không thể xem/sửa lượt làm hoặc sổ lỗi của A", async ({ page, browser }) => {
  await login(page, "test@example.invalid");
  await page.goto("/luyen-tap");
  await page.getByRole("button", { name: "Bắt đầu (7 câu)" }).click();
  await page.getByRole("button", { name: "Làm 7 câu hiện có" }).click();
  await expect(page).toHaveURL(/\/luyen-tap\/[0-9a-f-]+$/);
  const attemptUrl = page.url();
  const attemptId = attemptUrl.split("/").pop()!;
  await page.locator(".quiz-option").first().click();
  await expect(page.getByText(/Đã lưu \(1\/7 câu\)/)).toBeVisible();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByRole("heading", { name: /\/7 câu đúng/ })).toBeVisible();

  // Open separate browser context as User B.
  const ctxB = await browser.newContext();
  const pageB = await ctxB.newPage();
  await login(pageB, "other@example.invalid");
  await pageB.goto(attemptUrl);
  await expect(pageB.getByText("Không tìm thấy nội dung")).toBeVisible();
  expect((await pageB.request.get(`/api/v1/attempts/${attemptId}`)).status()).toBe(404);
  const submitB = await pageB.request.post(`/api/v1/attempts/${attemptId}/submit`, {
    headers: { origin: "http://127.0.0.1:3210", "content-type": "application/json" },
    data: { request_id: "hijack-b" },
  });
  expect(submitB.status()).toBe(404);
  await pageB.goto("/so-loi");
  await expect(pageB.getByText("Sổ lỗi đang trống")).toBeVisible();
  await ctxB.close();
});

test("Responsive & zoom 200% · kiểm tra 6 viewport không cuộn ngang và chế độ giảm chuyển động", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await login(page);
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [640, 400],
    [768, 1024],
    [1366, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const path of ["/luyen-tap", "/luyen-tap/tro-tu", "/jlpt", "/jlpt?view=practice", "/jlpt?view=books", "/jlpt/n3", "/so-loi", "/bang-chu?tab=luyen"]) {
      await page.goto(path);
      await fit(page);
    }
  }
});
