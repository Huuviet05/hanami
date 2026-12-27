import { test, expect } from "@playwright/test";
import { fixture } from "./fixtures/auth-server";

const { server, state } = fixture();
test.beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(3211, "127.0.0.1", resolve));
  state.profile = { target_level: "N3", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
});
test.afterAll(() => {
  server.close();
});

test.beforeEach(async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill("test@example.invalid");
  await page.getByRole("button", { name: "Gửi liên kết đăng nhập" }).click();
  await expect(page.locator("h1")).toHaveText("Kiểm tra hộp thư");
  const inbox = await page.request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-hanami/oobCodes");
  await page.goto((await inbox.json()).oobCodes.at(-1).oobLink);
  await page.goto("/thu-vien");
});

test("Thư viện · nhập SRT, tìm, đánh dấu, sửa và xuất VTT ở 360 px", async ({ page }) => {
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  const fit = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 360, height: 780 });

  await fit();
  await by("Thêm học liệu").press("Enter");
  const file = page.getByLabel("Phụ đề", { exact: true });
  const choose = (data: string) =>
    file.setInputFiles({ name: "Ngày mưa.srt", mimeType: "text/plain", buffer: Buffer.from(data) });
  await choose("1\n00:00:00,200 --> 00:00:00,100\n水");
  await expect(page.getByText(/Dòng 2 cần kết thúc/)).toBeVisible();
  await choose("1\n00:00:00,000 --> 00:00:01,000\n水\nNước\n\n2\n00:00:01,000 --> 00:00:03,000\n雨\nMưa");
  await page.getByLabel("Nguồn và ghi công").fill("Tự viết");
  await page.getByRole("checkbox").check();
  await by("Nhập vào thư viện").click();
  await expect(page.getByRole("heading", { name: "Ngày mưa" })).toBeVisible();
  await fit();
  await expect(page.locator(".private-lines ruby rt").first()).toHaveText("みず", { timeout: 30000 });
  const toggle = page.getByRole("button", { name: /Furigana/ });
  await toggle.click();
  await expect(page.locator(".private-lines ruby")).toHaveCount(0);
  await toggle.click();
  await page.getByLabel("Tìm câu").fill("Mưa");
  await page.locator(".private-lines button").press("Enter");
  await by("Đánh dấu").click();
  await expect(by("Bỏ đánh dấu")).toBeVisible();
  await by("Chỉnh phụ đề").click();
  await page.getByLabel("Lời Nhật").fill("雨です。");
  await by("Lưu phiên bản").click();
  await expect(page.getByText("Đã lưu phụ đề.")).toBeVisible();
  const download = page.waitForEvent("download");
  await by("WebVTT").click();
  expect((await download).suggestedFilename()).toMatch(/\.vtt$/);
  await page.reload();
  await expect(page.locator(".private-lines")).toContainText("雨です。");
  await fit();
});

test("YouTube · chỉ nhận URL đúng, đồng bộ câu và giữ khóa ngoài trình duyệt", async ({ page }) => {
  let payload = "",
    calls = 0;
  await page.route("**/api/v1/library", async (r) => {
    payload += r.request().postData();
    await r.continue();
  });
  await page.route("https://www.youtube.com/iframe_api", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: `
    window.YT={Player:class {
      constructor(el,options){this.t=0;this.rate=1;this.state=2;this.el=el;setTimeout(()=>options.events.onReady({target:this}),20)}
      seekTo(t){this.t=t;this.el.textContent="Mốc "+t}
      playVideo(){this.state=1}pauseVideo(){this.state=2}
      getCurrentTime(){return this.t} getDuration(){return 15}
      getPlayerState(){return this.state}destroy(){}
    }}; window.onYouTubeIframeAPIReady();
  `,
    }),
  );
  await page.route("**/api/v1/library/youtube", async (r) => {
    calls++;
    expect(r.request().headers()["x-goog-api-key"]).toBeUndefined();
    expect(r.request().postDataJSON()).toEqual({ id: "abcdefghijk", consent: true });
    await r.continue();
  });
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  const create = by("Đồng ý và tạo phụ đề");
  await by("Thêm học liệu").click();
  await by("YouTube").click();
  const url = page.getByLabel("Liên kết YouTube");
  await url.fill("https://youtube.com.invalid/watch?v=abcdefghijk");
  await expect(create).toBeDisabled();
  await url.fill("https://youtu.be/abcdefghijk?t=17");
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await expect(create).toBeEnabled();
  if (process.env.HANAMI_ARTIFACTS) {
    await page.waitForTimeout(250);
    await page.screenshot({ path: process.env.HANAMI_ARTIFACTS + "/yt-desktop.png" });
  }
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (process.env.HANAMI_ARTIFACTS) await page.screenshot({ path: process.env.HANAMI_ARTIFACTS + "/yt-mobile.png" });
  expect(calls).toBe(0);
  await page.setViewportSize({ width: 720, height: 900 });
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  await expect(create).toBeEnabled();
  expect(await page.locator('[role="dialog"]').evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.evaluate(() => {
    document.documentElement.style.zoom = "";
  });
  await create.press("Enter");
  await expect(page.getByRole("heading", { name: "Ngày mưa ở Nhật" })).toBeVisible();
  await expect(page.locator(".private-lines rt").first()).toHaveText("きょう", { timeout: 30000 });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator(".private-lines")).toContainText("Hôm nay trời mưa.");
  await page.locator(".private-lines button").click();
  await expect(page.getByText("Mốc 1.88")).toBeVisible();
  await by("Chỉnh phụ đề").click();
  await expect(page.getByLabel("Bắt đầu", { exact: true })).toHaveValue("00:00:02.200");
  await page.getByLabel("Bắt đầu", { exact: true }).fill("00:00:02.100");
  await by("Nghe thử").click();
  await expect(page.getByText("Mốc 2.1", { exact: true })).toBeVisible();
  await by("Đóng").click();

  const speed = page.getByRole("combobox", { name: "Tốc độ" });
  await expect(speed).toBeVisible();
  await speed.click();
  await expect(page.locator(".select-popup")).toBeVisible();
  if (process.env.HANAMI_ARTIFACTS) {
    await page.waitForTimeout(220);
    await page.screenshot({ path: `${process.env.HANAMI_ARTIFACTS}/r-speed-select.png`, fullPage: false });
  }
  await page.getByRole("option", { name: "1.25×" }).click();
  await expect(speed).toContainText("1.25×");

  expect(calls).toBe(1);
  expect(payload).not.toMatch(/gemini-demo|youtube-demo|\?t=17/);
  const endpoint = "/api/v1/library/youtube";
  const headers = { origin: "http://127.0.0.1:3210" };
  const data = { id: "abcdefghijk", consent: true };
  const signed = page.request;
  const repeat = await signed.post(endpoint, { headers, data });
  expect((await repeat.json()).existing).toBe(page.url().split("/").at(-1));
  for (const bad of [
    { ...data, consent: false },
    { ...data, id: "https://example.org" },
    { ...data, prompt: "x" },
  ])
    expect((await signed.post(endpoint, { headers, data: bad })).status()).toBe(400);
  expect((await signed.post(endpoint, { headers: { origin: "https://example.org" }, data })).status()).toBe(403);
});

test("YouTube · nguồn không khả dụng vẫn cho dán lời riêng", async ({ page }) => {
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  await page.route("https://www.youtube.com/iframe_api", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: `
    window.YT={Player:class {
      constructor(el,options){setTimeout(()=>options.events.onReady({target:this}),10)}
      getDuration(){return 15} getPlayerState(){return 2} destroy(){}
    }}; window.onYouTubeIframeAPIReady();
  `,
    }),
  );
  await by("Thêm học liệu").click();
  await by("YouTube").click();
  await page.getByLabel("Liên kết YouTube").fill("https://youtu.be/notavideo12");
  await by("Đồng ý và tạo phụ đề").click();
  await expect(page.getByText(/Chọn video công khai, cho phép nhúng/)).toBeVisible();
  await by("Dán bản chép lời có sẵn").click();
  await page.getByLabel("Bản chép lời có mốc").fill("0:00 水です。");
  await page.getByLabel("Dịch Việt trên máy").uncheck();
  await page.getByLabel("Tôi có quyền dùng bản chép lời").check();
  await by("Nhập bản chép lời").click();
  await expect(page.locator(".private-lines ruby rt").first()).toHaveText("みず", { timeout: 30000 });
});

test("YouTube · tiếp tục đoạn bị ngắt, chỉ lưu khi đã ghép đủ và mở lại được", async ({ page }) => {
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  const cursors: (string | undefined)[] = [];
  let writes = 0;
  await page.route("https://www.youtube.com/iframe_api", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: `window.YT={Player:class {
      constructor(el,options){this.el=el;el.textContent="Đã tải lại"; if(!window.retried){window.retried=true;setTimeout(()=>options.events.onError(),20)}}
      destroy(){}
    }};window.onYouTubeIframeAPIReady();`,
    }),
  );
  page.on("request", (req) => {
    if (req.url().endsWith("/api/v1/library") && req.method() === "POST" && req.postDataJSON().action === "begin")
      writes++;
  });
  await page.route("**/api/v1/library/youtube", async (r) => {
    cursors.push(r.request().postDataJSON().cursor);
    if (cursors.length === 2) return r.fulfill({ status: 429, json: { error: "Hết lượt tạm thời." } });
    await r.continue();
  });
  await page.setViewportSize({ width: 360, height: 780 });
  await by("Thêm học liệu").click();
  await by("YouTube").click();
  await page.getByLabel("Liên kết YouTube").fill("https://youtu.be/longvideo01");
  await by("Đồng ý và tạo phụ đề").click();
  await expect(page.getByText("Hết lượt tạm thời.")).toBeVisible();
  expect(writes).toBe(0);
  await by("Tiếp tục phần đang dở").press("Enter");
  await expect(page.locator(".private-lines li")).toHaveCount(4);
  expect(writes).toBe(1);
  expect(cursors).toHaveLength(5);
  expect(cursors[0]).toBeUndefined();
  expect(cursors[1]).toBeTruthy();
  expect(cursors[2]).toBe(cursors[1]);
  expect(new Set(cursors.slice(1)).size).toBe(3);
  await expect(page.locator(".private-lines rt").first()).toHaveText("ふたり", { timeout: 30000 });
  await expect(page.locator(".private-lines rt").nth(1)).toHaveText("みえけん");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await by("Tải lại trình phát").click();
  await expect(by("Tải lại trình phát")).toHaveCount(0);
  await expect(page.getByText("Đã tải lại")).toBeVisible();
  await page.reload();
  await expect(page.locator(".private-lines li")).toHaveCount(4);
  await expect(page.locator(".private-lines rt").nth(1)).toHaveText("みえけん", { timeout: 30000 });
  expect(cursors).toHaveLength(5);
});

test("YouTube · lỗi 5 giữa lúc tua, nối lại câu mới nhất một lần và chỉ lưu mốc đã phát", async ({ page }) => {
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  const saved: number[] = [];
  page.on("request", (req) => {
    if (req.url().endsWith("/api/v1/library") && req.method() === "POST") {
      const body = req.postDataJSON();
      if (body.action === "position") saved.push(body.position);
    }
  });
  const times = [12.5, 36.5];
  const cues = times.map((s, i) => ({
    id: "t" + i,
    ja: "例文" + i,
    vi: "Mốc " + i,
    start: s * 1000,
    end: s * 1000 + 3800,
  }));
  await page.route("**/api/v1/library/youtube", (route) =>
    route.fulfill({
      json: {
        index: 0,
        total: 1,
        next: null,
        title: "Thử phát",
        duration: 55000,
        cues,
      },
    }),
  );
  await page.route("https://www.youtube.com/iframe_api", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: `window.attempts=0;window.YT={Player:class{
      constructor(el,opts){
        this.el=el;this.events=opts.events;this.state=2;this.t=0;
        this.serial=++window.attempts;
        el.textContent="Lần "+this.serial;
        setTimeout(()=>this.events.onReady({target:this}),60)
      }
      getCurrentTime(){return this.t}
      getDuration(){return 55}
      getPlayerState(){return this.state}
      getPlaybackRate(){return this.rate||1}
      setPlaybackRate(rate){this.rate=rate}
      seekTo(t){this.t=t}
      playVideo(){
        this.state=3;
        if(this.serial===1){
          setTimeout(()=>this.events.onError({data:5}),260);
        }else{
          this.el.textContent="Nối "+this.t+" × "+this.rate;
          this.state=1;
          setTimeout(()=>{this.t+=0.16},350);
        }
      }
      pauseVideo(){this.state=2}
      destroy(){setTimeout(()=>this.events.onError({data:5}),200)}
    }};window.onYouTubeIframeAPIReady();`,
    }),
  );
  await by("Thêm học liệu").click();
  await by("YouTube").click();
  await page.getByLabel("Liên kết YouTube").fill("https://youtu.be/longvideo02");
  await by("Đồng ý và tạo phụ đề").click();
  await expect(page.getByText("Lần 1")).toBeVisible();
  const speed = page.getByRole("combobox", { name: "Tốc độ" });
  await speed.click();
  await page.getByRole("option", { name: "1.25×" }).click();
  const lines = page.locator(".private-lines button");
  await lines.first().click();
  await lines.last().press("Enter");
  await expect(page.getByText("Nối 36.5 × 1.25")).toBeVisible();
  expect(saved).toEqual([]);
  await expect.poll(() => saved).toEqual([36660]);
  await expect(lines.last()).toHaveAttribute("aria-current", "step");
  expect(await page.evaluate(() => Reflect.get(window, "attempts"))).toBe(2);
  // Flush pagehide while the test account server is still listening.
  await page.goto("/thu-vien");
  await expect(by("Thêm học liệu")).toBeVisible();
});

if (process.env.HANAMI_YOUTUBE_TEST === "1")
  test("YouTube thật · nhận diện, dịch Việt và thêm furigana", async ({ page }) => {
    test.setTimeout(420000);
    const id = process.env.HANAMI_YOUTUBE_ID!;
    expect(id).toMatch(/^[\w-]{11}$/);
    const by = (name: string) => page.getByRole("button", { name, exact: true });
    await by("Thêm học liệu").click();
    await by("YouTube").click();
    await page.getByLabel("Liên kết YouTube").fill("https://youtu.be/" + id);
    const reply = () => page.waitForResponse((r) => r.url().endsWith("/api/v1/library/youtube"), { timeout: 180000 });
    const first = reply();
    const saved: {
      duration: number;
      cues: { autoJa: boolean; autoVi: boolean; vi: string; start: number; end: number }[];
    }[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/v1/library") && r.method() === "POST" && r.postDataJSON().action === "begin")
        saved.push(r.postDataJSON());
    });
    await by("Đồng ý và tạo phụ đề").click();
    let response = await first;
    for (let i = 0; ; i++) {
      const part = await response.json();
      expect(response.status(), part?.error).toBe(200);
      expect(part.index).toBe(i);
      if (!part.next) {
        expect(part.total).toBe(i + 1);
        break;
      }
      response = await reply();
    }
    await expect(page.locator(".private-lines rt").first()).toBeVisible({ timeout: 30000 });
    expect(saved).toHaveLength(1);
    const [data] = saved;
    expect(data.cues.length).toBeGreaterThan(0);
    expect(
      data.cues.every(
        (c, i) =>
          c.autoJa &&
          c.autoVi &&
          c.vi &&
          c.start < c.end &&
          c.end <= data.duration &&
          (!i || data.cues[i - 1].end <= c.start),
      ),
    ).toBe(true);
    await expect(page.locator(".private-lines")).toContainText(data.cues[0].vi);
    await expect(page.locator("iframe[src*='youtube-nocookie.com']").first()).toBeVisible();
    console.log(
      "YouTube OK",
      data.duration,
      "ms,",
      data.cues.length,
      "câu,",
      await page.locator(".private-lines rt").count(),
      "furigana",
    );
  });

if (process.env.HANAMI_SPEECH_TEST === "1")
  test("WAV thật · nhận giọng Nhật, dịch Việt và furigana trong trình duyệt", async ({ page }) => {
    test.setTimeout(420000);
    const shot = async (name: string) => {
      if (process.env.HANAMI_ARTIFACTS)
        await page.screenshot({ path: process.env.HANAMI_ARTIFACTS + "/" + name + ".png", fullPage: true });
    };
    await page.getByRole("button", { name: "Thêm học liệu" }).click();
    await page.getByLabel("Âm thanh hoặc video").setInputFiles("seed/n3/media/lesson-audio/hanami-n3-001-s-01-v1.wav");
    await page.getByLabel(/Tôi có quyền dùng tệp/).check();
    await shot("import");
    await page.getByRole("button", { name: "Tạo phụ đề và nhập" }).click();
    await expect(page.locator(".private-lines").or(page.locator("p[role=alert]")).first()).toBeVisible({
      timeout: 360000,
    });
    await shot("result");
    await expect(page.locator(".private-lines")).toContainText("電車");
    await expect(page.locator(".private-lines rt").first()).toBeVisible({ timeout: 30000 });
    await expect(page.getByText(/Dịch máy/)).toBeVisible();
    await expect(page.locator(".private-lines")).toContainText(/mưa/i);
    await shot("player");
    await page.setViewportSize({ width: 360, height: 780 });
    await shot("mobile");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
