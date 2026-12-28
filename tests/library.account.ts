import { test, expect } from "@playwright/test";
import { fixture } from "./fixtures/auth-server";
import { runInterview } from "./fixtures/youtube-playback";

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

for (const messages of [
  {
    language: "English", locale: "en", add: "Add material", link: "YouTube link", generate: "Agree and generate",
    quota: "Free quota temporarily exhausted. Try later or paste a transcript.",
    timeout: "The request timed out. Please try again.",
    fallback: "No subtitles received. Try again or paste a transcript.",
  },
  {
    language: "日本語", locale: "ja", add: "教材を追加", link: "YouTubeリンク", generate: "同意して生成",
    quota: "無料枠の上限に達しました。後で試すか、文字起こしを貼り付けてください。",
    timeout: "応答がタイムアウトしました。もう一度お試しください。",
    fallback: "字幕を取得できません。再試行するか、文字起こしを貼り付けてください。",
  },
]) {
  test("Lỗi dịch vụ phụ đề · " + messages.locale + " · ẩn chi tiết kỹ thuật và thử lại ở 360 px", async ({ page }) => {
    const raw = "Provider exception · dữ liệu riêng · private-test-id";
    const responses = [
      { status: 429, json: { code: "VIDEO_QUOTA", error: raw } },
      { status: 504, json: { error: { message: raw } } },
      { status: 422, json: { code: "constructor", error: raw } },
    ];
    await page.route("**/api/v1/library/youtube", (route) => route.fulfill(responses.shift()!));
    await page.setViewportSize({ width: 360, height: 800 });
    await page.locator(".language-trigger").press("Enter");
    await page.getByRole("menuitemradio", { name: messages.language }).press("Enter");
    await expect(page.locator("html")).toHaveAttribute("lang", messages.locale);
    const by = (name: string) => page.getByRole("button", { name, exact: true });
    await by(messages.add).click();
    await by("YouTube").click();
    const link = page.getByLabel(messages.link);
    const url = "https://youtu.be/longvideo01";
    await link.fill(url);
    const dialog = page.getByRole("dialog");
    for (const feedback of [messages.quota, messages.timeout, messages.fallback]) {
      await by(messages.generate).press("Enter");
      await expect(dialog.getByRole("alert")).toHaveText(feedback);
      await expect(dialog).not.toContainText("private-test-id");
      await expect(link).toHaveValue(url);
      expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
    expect(responses).toHaveLength(0);
  });
}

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
    if (cursors.length === 2) return r.fulfill({ status: 429, json: { code: "VIDEO_QUOTA", error: "quota exceeded" } });
    await r.continue();
  });
  await page.setViewportSize({ width: 360, height: 780 });
  await by("Thêm học liệu").click();
  await by("YouTube").click();
  await page.getByLabel("Liên kết YouTube").fill("https://youtu.be/longvideo01");
  await by("Đồng ý và tạo phụ đề").click();
  await expect(page.getByText("Hết lượt miễn phí tạm thời. Thử lại sau hoặc dán bản chép lời.")).toBeVisible();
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

test("YouTube · học song song, căn phụ đề, lưu theo yêu cầu và trở về trình phát", async ({ page }) => {
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  const writes: number[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/v1/library") && r.method() === "POST" && r.postDataJSON().action === "position")
      writes.push(r.postDataJSON().position);
  });
  await page.route("https://www.youtube.com/iframe_api", (r) => r.abort());
  await page.route("**/api/v1/library/youtube", (r) =>
    r.fulfill({
      json: {
        index: 0,
        total: 1,
        next: null,
        title: "Đi tàu điện",
        duration: 120000,
        cues: [
          { id: "one", start: 9000, end: 12800, ja: "今日は雨です。", vi: "Hôm nay trời mưa." },
          { id: "two", start: 64500, end: 69000, ja: "駅に着きました。", vi: "Tôi đã đến nhà ga." },
        ],
      },
    }),
  );
  await by("Thêm học liệu").click();
  await by("YouTube").click();
  await page.getByLabel("Liên kết YouTube").fill("https://youtu.be/longvideo03");
  await by("Đồng ý và tạo phụ đề").click();
  await page.evaluate(() => {
    window.addEventListener("message", (event) => {
      if (event.data?.source === "hanami-lesson" && event.data.type === "join") {
        document.body.dataset.pair = event.data.channel;
      }
    });
  });
  await by("Chuyển sang học song song").press("Enter");
  await expect(page.locator(".private-workspace iframe")).toHaveCount(0);
  const clock = page.locator(".private-workspace p.tabular-nums");
  await by("Câu tiếp theo").click();
  await expect(clock).toContainText("00:00:09.000");
  await by("Câu tiếp theo").click();
  await expect(page.getByRole("link", { name: /Mở YouTube/ })).toHaveAttribute(
    "href",
    "https://www.youtube.com/watch?v=longvideo03&t=64s",
  );
  await expect(page.locator(".private-lines [aria-current]")).toContainText("Tôi đã đến nhà ga.");
  await by("Câu trước").click();
  await by("Tiến phụ đề 1 giây").click();
  await expect(clock).toContainText("00:00:10.000");
  const input = page.getByLabel("Giờ trên YouTube");
  await input.fill("02:01");
  await by("Căn giờ").click();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("01:04.5");
  await input.dispatchEvent("keydown", { key: "Enter", isComposing: true, cancelable: true });
  await expect(clock).toContainText("00:00:10.000");
  await input.press("Enter");
  await expect(clock).toContainText("00:01:04.500");
  await by("Chạy phụ đề").click();
  await expect(clock).not.toContainText("00:01:04.500");
  await by("Dừng phụ đề").click();
  expect(writes).toEqual([]);
  await page.locator(".private-lines button").first().click();
  await expect(page.locator(".private-lines rt").first()).toHaveText("きょう", { timeout: 15000 });
  const fit = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.setViewportSize({ width: 360, height: 800 });
  await fit();
  if (process.env.HANAMI_ARTIFACTS)
    await page.screenshot({ path: process.env.HANAMI_ARTIFACTS + "/mobile.png", fullPage: true });
  await page.setViewportSize({ width: 760, height: 900 });
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  await fit();
  await page.evaluate(() => {
    document.documentElement.style.zoom = "";
  });
  await page.setViewportSize({ width: 1280, height: 860 });
  if (process.env.HANAMI_ARTIFACTS) await page.screenshot({ path: process.env.HANAMI_ARTIFACTS + "/desktop.png" });
  const signal = async (state: string, ms: number) =>
    page.evaluate(
      ({ state, ms }) => {
        window.postMessage(
          { source: "hanami-clock", channel: document.body.dataset.pair, type: "clock", state, ms },
          location.origin,
        );
      },
      { state, ms },
    );
  await signal("playing", 64500);
  await expect(clock).toContainText("00:01:04.500");
  await signal("ad", 0);
  await expect(page.getByText("Đang chờ hết quảng cáo")).toBeVisible();
  await expect(clock).toContainText("00:01:04.500");
  await signal("waiting", 0);
  await expect(page.getByText(/Đang chờ YouTube\./)).toBeVisible();
  await expect(clock).toContainText("00:01:04.500");
  await signal("paused", 9000);
  await expect(clock).toContainText("00:00:09.000");
  await by("Căn giờ thủ công").click();
  await signal("playing", 64500);
  await expect(by("Chạy phụ đề")).toBeVisible();
  await expect(clock).toContainText("00:00:09.000");
  expect(writes).toEqual([]);
  await by("Lưu mốc này").click();
  await expect.poll(() => writes).toEqual([9000]);
  await expect(page.locator(".parallel-panel").getByText(/Đã lưu vị trí/)).toBeVisible();
  await page.locator(".private-lines button").last().click();
  await by("Trong Hanami").click();
  await expect(clock).toContainText("00:00:09.000");
  await page.goto("/thu-vien");
  await expect(by("Thêm học liệu")).toBeVisible();
  expect(writes).toEqual([9000]);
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

test("YouTube · giữ cùng khung khi lỗi 5, quay về mốc đã nghe và chỉ đổi miền theo lựa chọn", async ({ page }) => {
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  const writes: number[] = [];
  page.on("request", (r) => {
    if (!r.url().endsWith("/api/v1/library") || r.method() !== "POST") return;
    const body = r.postDataJSON();
    if (body.action === "position") writes.push(body.position);
  });
  await page.route("**/api/v1/library/youtube", (r) =>
    r.fulfill({
      json: {
        title: "Thử chuyển đoạn",
        index: 0,
        total: 1,
        next: null,
        duration: 180000,
        cues: [
          { id: "a", start: 9500, end: 16000, ja: "雨です。", vi: "Trời mưa." },
          { id: "b", start: 125400, end: 130000, ja: "晴れです。", vi: "Trời nắng." },
        ],
      },
    }),
  );
  await page.route("https://www.youtube.com/iframe_api", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: `
   window.mounts=0;window.reloads=[];
   window.YT={Player:class {
     constructor(el,o){this.t=o.playerVars.start;this.e=o.events;this.s=2;el.textContent=o.host+" · "+(++window.mounts);setTimeout(()=>this.e.onReady({target:this}),50)}
     getCurrentTime(){return this.t}
     getDuration(){return 180}
     getPlayerState(){return this.s}
     getPlaybackRate(){return 1}
     seekTo(t){this.t=t}
     playVideo(){this.s=1;
       if(this.t>100){this.s=3;this.timer=setTimeout(()=>this.e.onError({data:5}),100)}
       else this.timer=setTimeout(()=>this.t+=0.2,320)
     }
     loadVideoById(info){window.reloads.push(info);this.timer=setTimeout(()=>this.e.onError({data:5}),80)}
     pauseVideo(){this.s=2}
     destroy(){clearTimeout(this.timer)}
   }};window.onYouTubeIframeAPIReady();
 `,
    }),
  );
  await page.setViewportSize({ width: 360, height: 800 });
  await by("Thêm học liệu").click();
  await by("YouTube").click();
  await page.getByLabel("Liên kết YouTube").fill("https://youtu.be/longvideo04");
  await by("Đồng ý và tạo phụ đề").click();
  const rows = page.locator(".private-lines button");
  const label = (host: string, n: number) =>
    page.getByText("https://www.youtube" + host + ".com · " + n, { exact: true });
  await expect(label("-nocookie", 1)).toBeVisible();
  await rows.first().click();
  await expect.poll(() => writes).toContain(9700);
  await rows.last().click();
  await expect(page.getByRole("alert").filter({ hasText: "Lỗi YouTube 5" })).toBeVisible();
  await expect(label("-nocookie", 1)).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, "reloads"))).toEqual([
    { videoId: "longvideo04", startSeconds: 125.4 },
  ]);
  const restore = by("Về mốc đã nghe · 00:09");
  await expect(restore).toBeVisible();
  expect((await restore.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await restore.press("Enter");
  await expect(label("-nocookie", 2)).toBeVisible();
  await expect(page.locator(".private-workspace p.tabular-nums")).toContainText("00:00:09.900");
  await page.getByText("Tùy chọn trình phát", { exact: true }).click();
  await expect(page.getByText(/YouTube có thể dùng cookie/)).toBeVisible();
  await by("Dùng YouTube tiêu chuẩn").press("Enter");
  await expect(label("", 3)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await by("Dùng chế độ riêng tư").click();
  await expect(label("-nocookie", 4)).toBeVisible();
  await page.goto("/thu-vien");
  await expect(by("Thêm học liệu")).toBeVisible();
  expect(writes.every((at) => at < 16000)).toBe(true);
});

const playback = process.env.HANAMI_YOUTUBE_PLAYBACK;
if (playback === "continuous" || playback === "seek")
  test("YouTube 26 phút · " + playback, async ({ page }) => {
    test.setTimeout(playback === "continuous" ? 32 * 60_000 : 220_000);
    try {
      await runInterview(page, playback);
    } finally {
      if (!page.isClosed()) await page.goto("/thu-vien");
    }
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

test("Thư mục · nhập nhiều, khách chỉ xem, thu hồi độc lập và chặn liên kết cũ", async ({ page, browser }) => {
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  const fit = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 360, height: 780 });
  await by("Tạo thư mục").press("Enter");
  const field = page.getByLabel("Tên thư mục");
  await field.fill("会話");
  await field.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(field).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Tạo thư mục" }).click();
  await page.getByRole("link", { name: /会話/ }).click();
  await expect(by("Chia sẻ thư mục")).toBeVisible();
  await fit();
  await by("Tải nhiều tệp").click();
  const srt = (name: string, line: string) => ({
    name: name + ".srt",
    mimeType: "text/plain",
    buffer: Buffer.from("1\n00:00:00,000 --> 00:00:04,000\n" + line + "\n"),
  });
  await page.getByLabel("Chọn nhiều tệp").setInputFiles([srt("Gió", "風です。"), srt("Nắng", "晴れです。")]);
  await page.getByLabel(/Tất cả do/).check();
  await page.getByLabel(/Tôi có quyền sử dụng/).check();
  await fit();
  await by("Nhập 2 nguồn").click();
  await expect(page.getByText(/Đã xử lý 2\/2/)).toBeVisible();
  await by("Xong").click();
  const share = async (name: string) => {
    await by("Chia sẻ " + name).click();
    await page.getByLabel(/Tôi có quyền chia sẻ/).check();
    await by("Tạo liên kết").click();
    const link = await page.getByLabel("Liên kết chia sẻ").inputValue();
    await expect(by("Thu hồi liên kết")).toBeVisible();
    await page.keyboard.press("Escape");
    return link;
  };
  await page.setViewportSize({ width: 1280, height: 850 });
  const folder = await share("thư mục");
  const direct = await share("Gió");
  await page.getByRole("button", { name: /Đã chia sẻ · 2/ }).click();
  await expect(page.getByRole("link", { name: /Nắng/ })).toHaveCount(0);
  await by("Xem tất cả").click();
  await page.locator("html").evaluate((node) => (node.style.zoom = "200%"));
  await fit();
  await page.locator("html").evaluate((node) => (node.style.zoom = ""));
  const guest = await browser.newPage({ viewport: { width: 360, height: 780 } });
  try {
    await guest.goto(folder);
    await guest.getByRole("button", { name: /Gió/ }).click();
    await expect(guest.locator(".private-lines")).toContainText("風");
    await expect(guest.getByRole("button", { name: /Chỉnh sửa|Sửa lời|Xuất|Đánh dấu|Lưu thẻ/ })).toHaveCount(0);
    await expect(guest.getByRole("button", { name: "Về thư mục" })).toBeVisible();
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await by("Chia sẻ thư mục").click();
    await by("Thu hồi liên kết").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await guest.reload();
    await expect(guest.getByText("Chưa mở được học liệu")).toBeVisible();
    await guest.goto(direct);
    await expect(guest.locator(".private-lines")).toContainText("風");
    await expect(guest.getByRole("button", { name: "Về thư mục" })).toHaveCount(0);
    await by("Chia sẻ Gió").click();
    await by("Thu hồi liên kết").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await guest.reload();
    await expect(guest.getByText("Chưa mở được học liệu")).toBeVisible();
  } finally {
    await guest.close();
  }
});

test("Ngôn ngữ · tải nhiều tệp và báo lỗi dòng phụ đề trên điện thoại", async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.locator(".language-trigger").click();
  await page.getByRole("menuitemradio", { name: "日本語" }).click();
  await page.getByRole("button", { name: "複数ファイルを追加", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("ファイルを選択", { exact: true }).setInputFiles({
    name: "水.txt", mimeType: "text/plain", buffer: Buffer.from("水"),
  });
  await expect(dialog).toContainText("対応していないファイル名または形式です。");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "教材を追加", exact: true }).click();
  await dialog.getByLabel("字幕", { exact: true }).setInputFiles({
    name: "Ngày mưa.srt", mimeType: "text/plain", buffer: Buffer.from("1\n00:00:00,200 --> 00:00:00,100\n水"),
  });
  await expect(dialog.getByRole("alert")).toHaveText("2行目の終了時刻は開始時刻より後にしてください。");
  await expect(dialog.getByRole("alert")).toBeInViewport();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await page.screenshot({ path: info.outputPath("captions-ja.png"), animations: "disabled" });
});
