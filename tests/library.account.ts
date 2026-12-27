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

test("YouTube · chỉ nhận URL đúng, đồng bộ câu và giữ khóa ngoài Hanami", async ({ page }) => {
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
  await page.route("https://generativelanguage.googleapis.com/**", async (r) => {
    calls++;
    expect(r.request().headers()["x-goog-api-key"]).toBe("example-no-secret");
    expect(r.request().postDataJSON().contents[0].parts[0].fileData.fileUri).toBe(
      "https://www.youtube.com/watch?v=abcdefghijk",
    );
    await r.fulfill({
      json: {
        candidates: [
          {
            finishReason: "STOP",
            content: {
              parts: [
                { text: JSON.stringify([{ start: 2200, end: 5000, ja: "今日は雨です。", vi: "Hôm nay trời mưa." }]) },
              ],
            },
          },
        ],
      },
    });
  });
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  await by("Thêm học liệu").click();
  await by("YouTube").click();
  const url = page.getByLabel("Liên kết YouTube");
  await url.fill("https://youtube.com.invalid/watch?v=abcdefghijk");
  await expect(by("Mở video")).toBeDisabled();
  await url.fill("https://youtu.be/abcdefghijk?t=17");
  await by("Mở video").click();
  await page.getByLabel("Khóa Gemini API").fill("example-no-secret");
  expect(calls).toBe(0);
  await page.getByRole("checkbox").check();
  await by("Tạo phụ đề song ngữ").click();
  await expect(page.locator(".private-lines")).toContainText("Hôm nay trời mưa.");
  await page.locator(".private-lines button").click();
  await expect(page.getByText("Mốc 2.2")).toBeVisible();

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
  expect(payload).not.toContain("example-no-secret");
});

if (process.env.HANAMI_SPEECH_TEST === "1")
  test("WAV thật · nhận giọng Nhật, dịch Việt và furigana trong trình duyệt", async ({ page }) => {
    test.setTimeout(420000);
    const shot = async (name: string) => {
      if (process.env.HANAMI_ARTIFACTS)
        await page.screenshot({ path: process.env.HANAMI_ARTIFACTS + "/" + name + ".png", fullPage: true });
    };
    await page.getByRole("button", { name: "Thêm học liệu" }).click();
    await page
      .getByLabel("Âm thanh hoặc video")
      .setInputFiles("seed/n3/media/lesson-audio/hanami-n3-001-s-01-v1.wav");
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
