import { test, expect, type Page } from "@playwright/test";
import fixture from "./T07.json" with { type: "json" };
import seed from "../seed/LES-N5-001.json" with { type: "json" };

const lesson = "/bai-hoc/goi-mon";
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const link = (p: Page, name: string) => p.getByRole("link", { name, exact: true });

test("Hôm nay, trạng thái lưu, tối và truy cập nhanh", async ({ page }) => {
  await page.goto("/");
  await button(page, "Thu gọn thanh bên").click();
  await button(page, "Chế độ tối").click();
  await button(page, "Sửa mục tiêu").click();
  await page.getByRole("spinbutton").fill("10");
  await button(page, "Lưu mục tiêu").click();
  await expect(page.getByText("Đã đạt mục tiêu!")).toBeVisible();
  await page.reload();
  await expect(button(page, "Mở rộng thanh bên")).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByText("Đã đạt mục tiêu!")).toBeVisible();
  await page.getByRole("combobox").selectOption("1");
  await expect(page.getByText("137")).toBeVisible();
  await link(page, "Ngữ pháp").click();
  await expect(page.getByText(seed.grammar[0].pattern)).toBeVisible();
  await page.reload();
  await expect(page.getByText(seed.grammar[0].pattern)).toBeVisible();
  await page.goto("/");
  await link(page, "Tiếp tục học").click();
  await expect(page.getByText(seed.grammar[0].pattern)).toBeVisible();
});

test("T07, bảo vệ đáp án, liên kết từ, lưu và xem lại", async ({ page }) => {
  const res = await page.goto(lesson);
  const payload = await res!.text();
  expect(payload).not.toContain("correct_option_id");
  for (const q of seed.quiz.questions) expect(payload).not.toContain(q.explanation_vi);
  await button(page, "Hiện bản dịch").last().click();
  await expect(page.getByText(seed.dialogue[1].vi)).toBeVisible();
  await expect(page.getByText(seed.dialogue[0].vi)).toHaveCount(0);
  await page.locator(".word-link").click();
  await button(page, "Lưu vào bộ thẻ").click();
  await expect(button(page, "Đã lưu vào bộ thẻ")).toBeDisabled();
  await page.locator(".steps button").last().click();
  await expect(page.locator("rt")).toHaveCount(0);
  for (const [id, choice] of Object.entries(fixture.choices)) {
    await page.locator(`input[name="${id}"][value="${choice}"]`).check();
    if (id === "q-02") await page.reload();
    if (id !== "q-05") await button(page, "Câu tiếp").click();
  }
  await button(page, "Nộp bài").click();
  await expect(page.getByText("4/5 câu đúng (80%)")).toBeVisible();
  await expect(page.getByText("Đã hoàn thành bài Gọi món")).toBeVisible();
  await expect(page.locator(".result-line.text-accent")).toHaveCount(1);
  await expect(page.locator("article").nth(1)).toContainText(seed.quiz.questions[1].explanation_vi);
  await button(page, "Luyện lại").click();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await page.locator(".reader-body button[aria-label='Câu 5']").click();
  await button(page, "Nộp bài").click();
  await expect(page.getByText(/5 bỏ trống/)).toBeVisible();
  await page.goto("/");
  await expect(link(page, "Ôn 9 thẻ")).toBeVisible();
  await expect(link(page, "Học lại")).toBeVisible();
});

test("Tự chấm sau khi lật và đổi gợi ý sau thẻ cuối", async ({ page }) => {
  await page.goto("/");
  await link(page, "Ôn 8 thẻ").click();
  await expect(button(page, "Xem đáp án")).toBeVisible();
  await page.keyboard.press("3");
  await expect(page.getByText("0/8 thẻ đã ôn")).toBeVisible();
  const gradeButton = page.getByRole("button", { name: /Nhớ/ });
  await expect(gradeButton).toBeDisabled();
  const before = await gradeButton.boundingBox();
  for (let i = 1; i <= 8; i++) {
    await button(page, "Xem đáp án").click();
    await expect(gradeButton).toBeEnabled();
    if (i === 1) {
      expect(await gradeButton.boundingBox()).toEqual(before);
      await button(page, "Tra từ").click();
      await page.getByRole("textbox").press("3");
      await page.keyboard.press("Escape");
      await expect(gradeButton).toBeEnabled();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await page.keyboard.press("3");
    await page.keyboard.press("3");
    await expect(page.getByText(i + "/8 thẻ đã ôn")).toBeVisible();
  }
  await page.goto("/");
  await expect(link(page, "Học tiếp")).toBeVisible();
});

test("360 px, thu phóng, chuyển động giảm và nhập Nhật bằng IME", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [360, 768, 1024, 1440, 640, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const target of ["Ôn 8 thẻ", "Tiếp tục học"]) {
      const box = await link(page, target).boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
  }
  await page.setViewportSize({ width: 360, height: 800 });
  await link(page, "Tiếp tục học").click();
  await page.locator(".word-link").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".steps button").last().click();
  await button(page, "Thêm").click();
  await button(page, "Tra từ").click();
  const input = page.getByRole("textbox");
  await input.focus();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "みず", selectionStart: 2, selectionEnd: 2 });
  await input.dispatchEvent("keydown", { key: "Enter", isComposing: true, keyCode: 229 });
  await cdp.send("Input.insertText", { text: "水" });
  await expect(input).toHaveValue("水");
  await button(page, "Tra").click();
  await expect(page.getByRole("dialog")).toContainText("nước");
  await page.keyboard.press("Escape");
  await expect(page.getByText("Câu 1/5")).toBeVisible();
  await expect(page.getByText(/Lịch sử kiểm tra/)).toHaveCount(0);
});

test("Bàn phím và bố cục tương đương 200% trên màn hình 1280", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 2 });
  await page.goto("/");
  // Next can emit the load event before the streamed dashboard is mounted.
  await expect(link(page, "Tiếp tục học")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(link(page, "Đến nội dung")).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(link(page, "Tiếp tục học")).toBeFocused();
  await page.keyboard.press("Enter");
  await page.locator(".word-link").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".word-link")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(640);
  await page.close();
});

test("Nghe đúng WAV khi máy thiếu giọng Nhật, ẩn furigana và đổi bước liên tục", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.speechSynthesis, "getVoices", {
      value: () => [{ lang: "en-US", name: "English", localService: true }],
    });
  });
  await page.goto(lesson);
  const response = page.waitForResponse(r => r.url().endsWith("/am-thanh/mau/" + seed.dialogue[0].audio_asset_id));
  await button(page, "Nghe khách").click();
  expect((await response).headers()["content-type"]).toBe("audio/wav");
  await button(page, "Dừng khách").click();
  await button(page, "Tùy chọn chữ Nhật").click();
  await page.getByLabel("Hiện furigana").uncheck();
  await page.getByLabel("Chữ Nhật lớn").check();
  await page.keyboard.press("Escape");
  await expect(page.locator("rt")).toHaveCount(0);
  await page.locator(".word-link").click();
  await expect(page.locator(".word-detail")).toContainText(seed.vocabulary[0].reading);
  await button(page, "Nghe cách đọc").click();
  await expect(page.getByText(/Chưa tìm thấy giọng Nhật/)).toBeVisible();
  for (const n of [1, 2, 0, 1, 3, 0]) await page.locator(".steps button").nth(n).click();
  await expect(page.locator(".step-marker")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Hội thoại" })).toBeVisible();
});

test("Vùng chạm và nút chuyển câu nằm trên thanh điều hướng ở 360 px", async ({ browser }) => {
  const p = await browser.newPage({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
  await p.goto("/");
  await expect(link(p, "Quiz nhanh")).toBeVisible();
  for (const control of await p.locator(".shortcut, .tools button, .mobile-nav .nav-item, .language-trigger").all()) {
    await expect(control).toBeVisible();
    const rect = await control.boundingBox();
    expect(rect?.height).toBeGreaterThanOrEqual(44);
    expect(rect?.width).toBeGreaterThanOrEqual(44);
  }
  await link(p, "Quiz nhanh").tap();
  const next = button(p, "Câu tiếp");
  await expect(next).toBeVisible();
  const bottom = await next.evaluate((el) => el.getBoundingClientRect().bottom);
  expect(bottom).toBeLessThan(
    await p.locator(".mobile-nav").evaluate((el) => el.getBoundingClientRect().top),
  );
  await p.getByRole("radio").first().tap();
  await expect(p.getByRole("radio").first()).toBeChecked();
  await p.close();
});

test("Bàn phím đi qua nhiều bảng và trở lại đúng nút mở", async ({ page }) => {
  await page.goto("/");
  const profile = button(page, "Hồ sơ cá nhân");
  await profile.focus();
  await page.keyboard.press("Enter");
  const modal = page.getByRole("dialog");
  await expect(modal).toBeVisible();
  expect(await modal.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  for (const name of ["Cài đặt", "Mục tiêu hôm nay"]) {
    await modal.getByRole("button", { name, exact: true }).press("Enter");
    await expect(modal.getByRole("heading", { name })).toBeFocused();
  }
  for (const name of ["Cài đặt", "Cá nhân"]) {
    await button(page, "Trở về mục trước").press("Enter");
    await expect(modal.getByRole("heading", { name })).toBeFocused();
  }
  await page.keyboard.press("Escape");
  await expect(profile).toBeFocused();
});

test("Đổi khoảng thống kê và tắt hiệu ứng ngay khi giảm chuyển động", async ({ page }) => {
  await page.goto("/");
  const bars = page.locator(".plot .bar span");
  await expect(bars).toHaveCount(7);
  const heights = () => bars.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
  const week = await heights();
  expect(Math.max(...week)).toBeGreaterThan(0);
  await expect(bars.first()).toHaveCSS("transition-property", "transform, background-color");
  await page.getByRole("combobox").selectOption("1");
  await expect.poll(heights).not.toEqual(week);
  await button(page, "Sửa mục tiêu").click();
  const modal = page.getByRole("dialog");
  await expect(modal).toHaveCSS("transition-duration", "0.2s");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(modal).toHaveCSS("transition-duration", "0s");
  await expect(bars.first()).toHaveCSS("transition-duration", "0s");
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
});

test("Chỉ báo bước không đổi chiều rộng và nút tự chấm đứng yên", async ({ page }) => {
  await page.goto(lesson);
  const first = page.locator(".steps button").first();
  await expect(first).toBeVisible();
  const start = await first.boundingBox();
  await page.locator(".steps button").nth(1).click();
  expect(await first.boundingBox()).toEqual(start);
  await page.goto("/on-the");
  await button(page, "Xem đáp án").click();
  const grade = page.getByRole("button", { name: /Nhớ/ });
  await expect(grade).toBeEnabled();
  expect(await grade.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  const box = await grade.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await expect(grade).toHaveCSS("transform", "none");
  expect(await grade.boundingBox()).toEqual(box);
  await page.mouse.up();
});
