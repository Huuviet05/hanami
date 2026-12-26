import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fixture } from "./fixtures/auth-server";

const { state, server } = fixture();
const route = "/luyen-nghe/LES-N3-001";
const by = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const shot = async (page: Page, name: string) => {
  if (process.env.HANAMI_ARTIFACTS)
    await page.screenshot({ path: process.env.HANAMI_ARTIFACTS + "/" + name + ".png", fullPage: true });
};
const fit = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test.beforeAll(async () => {
  await new Promise<void>(resolve => server.listen(3211, "127.0.0.1", resolve));
  state.course = Array.from({ length: 10 }, (_, i) =>
    JSON.parse(readFileSync("seed/n3/LES-N3-" + String(i + 1).padStart(3, "0") + ".json", "utf8")));
  state.published = true;
  state.profile = { target_level: "N3", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
});
test.afterAll(() => { server.close(); });

test.beforeEach(async ({ page }) => {
  await page.route("**/am-thanh/hanami-n3-*.wav", r => {
    const file = new URL(r.request().url()).pathname.split("/").pop()!;
    if (!/^hanami-n3-\d{3}-s-0[1-6]-v1\.wav$/.test(file)) return r.abort();
    return r.fulfill({ contentType: "audio/wav", path: "seed/n3/media/lesson-audio/" + file });
  });
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill("test@example.invalid");
  await by(page, "Gửi liên kết đăng nhập").click();
  await expect(page.locator("h1")).toHaveText("Kiểm tra hộp thư");
  const inbox = await page.request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-hanami/oobCodes");
  await page.goto((await inbox.json()).oobCodes.at(-1).oobLink);
});

test("N3 · lộ trình và lời thoại ở 360 px, desktop, bàn phím và chế độ tối", async ({ page }) => {
  await page.goto("/lo-trinh/n3");
  await expect(page.getByRole("article")).toHaveCount(10);
  await expect(page.getByText(/^Chặng /)).toHaveCount(5);
  await shot(page, "path");
  await page.setViewportSize({ width: 360, height: 800 });
  await fit(page);
  await page.getByRole("link", { name: "Nghe và nhại · Đổi tàu để kịp họp" }).press("Enter");
  await expect(page).toHaveURL(new RegExp(route + "$"));
  await expect(by(page, "Phát")).toBeEnabled();
  await expect(page.locator("main rt").first()).toBeVisible();
  await fit(page);
  await shot(page, "listen-mobile");
  await by(page, "Dịch Việt").click();
  await by(page, "Lời Nhật").click();
  await page.getByRole("button", { name: /^Câu 3 ·/ }).click();
  await expect(page.getByRole("button", { name: /^Câu 3 ·/ })).toHaveAttribute("aria-current", "step");
  await expect(page.locator("[data-study-playing=true]")).toHaveCount(1);
  await by(page, "Tạm dừng").click();
  await expect(page.locator("[data-study-playing=true]")).toHaveCount(0);
  await expect(page.locator(".listening-focus [lang=ja]")).toHaveCount(0);
  await expect(page.locator(".listening-focus")).toContainText("cuộc họp");
  await by(page, "Tiếp tục").click();
  await by(page, "Dừng phát").click();
  await by(page, "Nói đuổi").click();
  await by(page, "Đổi chế độ sáng tối").click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 640, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await fit(page);
  }
  await shot(page, "listen-dark");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => { document.documentElement.style.zoom = "200%"; });
  await fit(page);
  await page.goto("/luyen-nghe/LES-N5-001");
  await expect(page.getByText("Nói đuổi", { exact: true })).toHaveCount(0);
});

test("N3 · lặp A–B, đổi chế độ hủy nghỉ và từ chối mic vẫn nghe được", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: () => Promise.reject(new Error("denied")) });
  });
  await page.goto(route);
  await expect(by(page, "Phát")).toBeEnabled();
  await by(page, "Ghi âm câu 1").click();
  await expect(page.getByRole("alert").filter({ hasText: /Không dùng được mic/ })).toBeVisible();
  await by(page, "Nhại sau").click();
  await page.getByText("Lặp A–B và đồng bộ lời thoại").click();
  await page.getByLabel("Mốc A (giây)").fill("1");
  await page.getByLabel("Mốc B (giây)").fill("1");
  await expect(by(page, "Chọn đoạn A–B")).toBeDisabled();
  await page.getByLabel("Mốc B (giây)").fill("1.85");
  await by(page, "Chọn đoạn A–B").click();
  await page.getByRole("combobox", { name: "Số lượt", exact: true }).selectOption("3");
  await by(page, "Phát").click();
  await expect(page.getByText("Đến lượt bạn")).toBeVisible();
  await expect(page.locator("[data-study-playing=true]")).toHaveCount(0);
  await by(page, "Nói đuổi").click();
  await expect(page.getByText("Sẵn sàng", { exact: true })).toBeVisible();
  await by(page, "Phát").click();
  await expect(page.getByText("Lượt 3/3")).toBeVisible();
  await expect(page.getByText("Đã nghe xong")).toBeVisible();
  await expect(page.getByRole("slider")).toHaveValue("1.85");
  await by(page, "Phát").click();
  await by(page, "Dừng phát").click();
  await expect(page.getByRole("slider")).toHaveValue("1");
  await by(page, "Phát").click();
  await page.getByRole("button", { name: /^Câu 4 ·/ }).click();
  await expect(by(page, "Bỏ giới hạn")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Câu 4 ·/ })).toHaveAttribute("aria-current", "step");
  await by(page, "Dừng phát").click();
});

test("N3 · lỗi tệp, thử lại, ghi tạm bằng luồng giả và thu hồi dữ liệu trên máy", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => {
      const context = new AudioContext();
      const tone = context.createOscillator();
      const output = context.createMediaStreamDestination();
      tone.connect(output);
      tone.start();
      const track = output.stream.getAudioTracks()[0];
      const stop = track.stop.bind(track);
      track.stop = () => { stop(); void context.close(); document.body.dataset.released = track.readyState; };
      return output.stream;
    } });
  });
  await page.route("**/am-thanh/*-s-02-v1.wav", r => r.abort(), { times: 1 });
  await page.goto(route);
  await by(page, "Thử lại").click();
  await expect(by(page, "Phát")).toBeEnabled();
  const uploads: string[] = [];
  page.on("request", r => { if (r.method() === "POST" && !r.url().endsWith("/api/hoat-dong")) uploads.push(r.url()); });
  await by(page, "Ghi âm câu 1").click();
  await expect(by(page, "Dừng ghi")).toBeVisible();
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 450)));
  await by(page, "Dừng ghi").click();
  await expect(page.locator("body")).toHaveAttribute("data-released", "ended");
  const recording = page.getByLabel("Giọng của bạn · Câu 1");
  await expect(recording).toHaveAttribute("src", /^blob:/);
  const src = await recording.getAttribute("src");
  await by(page, "Nghe mẫu câu 1").click();
  await expect(by(page, "Tạm dừng")).toBeVisible();
  await recording.evaluate((el: HTMLAudioElement) => el.play());
  await expect(by(page, "Phát")).toBeEnabled();
  await by(page, "Bỏ bản thu").click();
  await expect(recording).toHaveCount(0);
  expect(await page.evaluate(url => fetch(url!).then(() => false, () => true), src)).toBe(true);
  expect(uploads).toEqual([]);
});

test("Đợt 11 · giấu lời, IME, tự sửa, xin xem và chuyển câu", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const initial = await page.goto(route + "/chep-chinh-ta");
  const html = await initial!.text();
  expect(html).not.toContain("大雨のせいで");
  expect(html).not.toContain("おおあめのせいで");
  expect(html).not.toContain("Mưa lớn làm tàu");
  const input = page.getByLabel("Viết câu bạn nghe được");
  await input.fill("おおあめ");
  await input.dispatchEvent("keydown", { key: "Enter", ctrlKey: true, isComposing: true });
  await input.press("Enter");
  await expect(input).toBeEditable();
  await expect(page.getByText(/大雨のせいで/)).toHaveCount(0);
  await by(page, "Nghe câu").click();
  await expect(by(page, "Tạm dừng")).toBeVisible();
  await fit(page);
  await shot(page, "write-mobile");
  await by(page, "Kiểm tra").click();
  await expect(page.getByText("Cách đọc còn khác")).toBeVisible();
  await expect(page.getByText(/大雨のせいで/)).toBeVisible();
  await expect(page.locator("ins").first()).toBeVisible();
  await fit(page);
  await by(page, "Viết lại").click();
  await input.fill("大雨のせいで電車が止まってしまいました");
  await input.press("Control+Enter");
  await expect(page.getByText("Chính xác", { exact: true })).toBeVisible();
  await by(page, "Câu tiếp theo").click();
  await expect(input).toHaveValue("");
  await expect(page.getByText(/復旧まで/)).toHaveCount(0);
  await by(page, "Xem lời gốc").click();
  await expect(page.getByText(/復旧まで/)).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 840 });
  await by(page, "Đổi chế độ sáng tối").click();
  await shot(page, "write-dark");
  await page.evaluate(() => { document.documentElement.style.zoom = "200%"; });
  await fit(page);
});

test("Đợt 11 · tra phụ đề, giữ vòng lặp và lưu đúng từ, đúng mốc", async ({ page }) => {
  await page.goto(route);
  await expect(by(page, "Phát")).toBeEnabled();
  await page.getByLabel("Tốc độ").selectOption("0.75");
  await by(page, "Chỉ luyện câu 1").click();
  await by(page, "Phát").click();
  await expect(by(page, "Tạm dừng")).toBeEnabled();
  const term = page.locator(".subtitle-term").first();
  await term.press("Enter");
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("おおあめ");
  await expect(modal).toContainText("〜せいで");
  await expect(page.locator('[data-study-playing="true"]')).toHaveCount(0);
  await modal.getByRole("searchbox").fill("復旧");
  await expect(modal).toContainText("復旧");
  await by(page, "Lưu từ").click();
  await expect(modal).toContainText("Đã lưu thẻ");
  expect(state.cards.writes.at(-1)).toMatchObject({ action:"save", sense:"n3-001-v1", code:"LES-N3-001", line:"s-01", at_ms:0 });
  await page.keyboard.press("Escape");
  await expect(term).toBeFocused();
  await expect(by(page, "Tiếp tục")).toBeEnabled();
  await expect(page.getByLabel("Tốc độ")).toHaveValue("0.75");
  await expect(by(page, "Bỏ giới hạn")).toBeVisible();
  await page.goto(route + "?cau=s-03&ban=1");
  await expect(by(page, "Phát")).toBeEnabled();
  await expect(page.locator(".listening-focus")).toContainText("3/6");
  await by(page, "Tra từ và lưu câu").click();
  await by(page, "Lưu cả câu").click();
  await expect(modal).toContainText("Đã lưu thẻ");
  expect(state.cards.writes.at(-1)?.at_ms).toBeGreaterThan(0);
  expect(state.cards.writes.at(-1)?.sense).toBeUndefined();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Chép câu này" }).click();
  await expect(page.getByText(/Câu 3\/6/)).toBeVisible();
});
