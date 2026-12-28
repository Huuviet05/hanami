import { test, expect, type Page } from "@playwright/test";
import { login } from "./fixtures/auth-emulator";
import { fixture } from "./fixtures/auth-server";
import { cardFixture } from "./fixtures/cards";
import { wav } from "./fixtures/study";
const { state, server } = fixture();
test.beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(3211, "127.0.0.1", resolve));
});
test.afterAll(() => {
  server.close();
});
test.beforeEach(() => {
  state.cards = cardFixture();
  state.profile = null;
  state.role = "learner";
  state.active = false;
  state.submitted = false;
  state.published = false;
  state.graded = false;
  state.progress = { step: 0, positions: {}, version: 0, opened: null, seen: [] };
  state.removed = false;
  state.reports = 0;
  state.pulses = 0;
});
const fit = async (page: Page) =>
  expect(await page.evaluate(() => innerWidth >= document.documentElement.scrollWidth)).toBe(true);

test("Ngôn ngữ tài khoản · điều hướng, cài đặt và bài học giữ nguyên dữ liệu", async ({ page }) => {
  state.published = true;
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  await login(page);
  await expect(page.getByRole("button", { name: "Bắt đầu" })).toBeVisible();
  for (const [language, locale, settings, lessons] of [
    ["English", "en", "Account settings", "Lessons"],
    ["日本語", "ja", "アカウント設定", "レッスン"],
    ["Tiếng Việt", "vi", "Cài đặt tài khoản", "Bài học"],
  ]) {
    await page.locator(".language-trigger").click();
    await page.getByRole("menuitemradio", { name: language }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    for (const width of [360, 640, 1024, 1366]) {
      await page.setViewportSize({ width, height: 820 });
      await expect(page.getByRole("link", { name: lessons, exact: true }).first()).toBeVisible();
      await fit(page);
    }
    await page.locator(".profile-tool").click();
    await page.getByRole("link", { name: settings, exact: true }).click();
    await expect(page.getByRole("heading", { name: settings })).toBeVisible();
    await expect(page.getByText("Asia/Ho Chi Minh")).toBeVisible();
    await page.goto("/bai-hoc");
    await expect(page.getByText("Bài kiểm thử", { exact: true }).first()).toBeVisible();
  }
});

for (const [locale, language] of [["en", "English"], ["ja", "日本語"]]) {
  test(`Ngôn ngữ ${locale} · các trang học và công cụ cá nhân`, async ({ page }) => {
    state.published = true;
    state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
    await login(page);
    await page.locator(".language-trigger").click();
    await page.getByRole("menuitemradio", { name: language }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    for (const path of [
      "/bai-hoc", "/on-the", "/bo-the", "/luyen-tap", "/so-loi", "/thong-ke",
      "/bang-chu", "/tra-tu", "/ngu-phap", "/jlpt", "/lo-trinh/n3", "/thu-vien",
    ]) {
      await test.step(path, async () => {
        const response = await page.goto(path);
        expect(response?.ok()).toBe(true);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expect(page).toHaveTitle(/Hanami/);
        expect(await page.title()).not.toMatch(/[Đđạ-ỹ]/u);
        await expect(page.locator("main")).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        for (const width of [360, 640, 1366]) {
          await page.setViewportSize({ width, height: 780 });
          await fit(page);
        }
      });
    }
    await page.goto("/bang-chu?tab=luyen");
    await page.setViewportSize({ width: 360, height: 820 });
    const en = locale === "en";
    await page.getByRole("button", { name: en ? "Deselect" : "選択解除", exact: true }).click();
    await page.getByRole("button", { name: en ? /や row/ : /や行/ }).click();
    await expect(page.getByText(en ? /Distinct sounds selected: 3/ : /現在は3種類/)).toBeVisible();
    await page.getByRole("button", { name: en ? "Katakana" : "カタカナ", exact: true }).click();
    await expect(page.getByRole("button", { name: en ? /ヤ row/ : /ヤ行/ })).toHaveAttribute("aria-pressed", "true");
    await fit(page);
  });
}

test("Ngôn ngữ quản trị · giữ bước nhập học liệu khi đổi ngôn ngữ", async ({ page }) => {
  state.role = "admin";
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  await login(page);
  await page.goto("/quan-tri/hoc-lieu/nhap");
  for (const [language, title, tab] of [
    ["English", "Choose a material type", "Bulk import"],
    ["日本語", "取り込む教材の種類を選択", "一括取込"],
    ["Tiếng Việt", "Chọn loại học liệu cần nhập", "Nhập hàng loạt"],
  ]) {
    await page.locator(".language-trigger").click();
    await page.getByRole("menuitemradio", { name: language }).click();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.locator(".content-subnav [aria-current=page]")).toHaveText(tab);
    for (const width of [360, 640, 1366]) {
      await page.setViewportSize({ width, height: 820 });
      await fit(page);
    }
  }
});

test("Mở bài đã duyệt, ẩn đáp án cho tới khi chấm và từ chối mã lượt khác", async ({ page }) => {
  state.published = true;
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  await login(page);
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await expect(page.getByRole("heading", { name: "Bài kiểm thử" })).toBeVisible();
  const raw = await (await page.request.get(page.url())).text();
  expect(raw).not.toContain("Lời giải sau khi nộp");
  expect(raw).not.toContain("correct_option_id");
  await page.getByRole("button", { name: /Kiểm tra Bắt buộc/ }).click();
  await expect(page.getByRole("button", { name: "Nộp bài" })).toBeDisabled();
  await page.getByRole("radio", { name: /Nước/ }).check();
  await page.getByRole("button", { name: "Quay lại hội thoại" }).click();
  await page.locator(".phrase").first().click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Đã đọc · Câu tiếp/ }).click();
  await page.getByRole("button", { name: /Đã đọc · Từ vựng/ }).click();
  await page.getByRole("button", { name: /Kiểm tra Bắt buộc/ }).click();
  await expect(page.locator("rt")).toHaveCount(0);
  await expect(page.getByRole("radio", { name: /Nước/ })).toBeChecked();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText(/Lời giải sau khi nộp/)).toBeVisible();
  await page.goto("/luot-hoc/11111111-1111-4111-8111-111111111111");
  await expect(page.getByText("Không tìm thấy nội dung")).toBeVisible();
});

test("T01 và ACC-03 · mục tiêu vẫn còn sau đăng xuất và đăng nhập lại", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const replayEmail = await login(page);
  await expect(page).toHaveURL(/muc-tieu$/);
  await fit(page);
  await page.locator("main").getByText("N3", { exact: true }).click();
  await page.getByRole("spinbutton").fill("25");
  await page.getByRole("combobox").selectOption("Asia/Tokyo");
  await page.getByRole("button", { name: "Lưu mục tiêu" }).click();
  await expect(page.getByText("Chưa có bài N3 được xuất bản.")).toBeVisible();
  await fit(page);
  await replayEmail();
  await expect(page.getByText("Xin liên kết mới", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Hồ sơ cá nhân" }).click();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/da-thoat/);
  expect(state.active).toBe(false);
  await page.goto("/muc-tieu");
  await expect(page).toHaveURL(/dang-nhap$/);
  await login(page);
  await expect(page.locator("h1")).toContainText("N3 · 25 phút");
  await page.goto("/quan-tri/hoc-lieu");
  await expect(page.locator("h1")).toContainText("Không tìm thấy");
});
test("Bỏ qua thiết lập, kiểm tra kho bản nháp và giới hạn của biên tập viên", async ({ page }) => {
  state.role = "editor";
  await login(page);
  await page.getByRole("button", { name: /Bỏ qua/ }).click();
  await expect(page.locator("h1")).toContainText("N5 · 15 phút");
  await page.getByRole("link", { name: "Quản lý học liệu" }).click();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Nhập tệp JSON" }).click();
  await page.getByRole("button", { name: "Nhập mẫu Gọi món" }).click();
  await expect(page.getByRole("status")).toContainText("Đã nhập");
  expect(state.submitted).toBe(true);
  await fit(page);
  await page.getByRole("link", { name: /Gọi món/ }).click();
  await expect(page.getByText("Chưa thể xuất bản")).toBeVisible();
  await expect(page.getByRole("button", { name: /Duyệt và xuất bản/ })).toHaveCount(0);
  await fit(page);
});
const ready = async (page: Page) => {
  state.published = true;
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  await login(page);
};
const stepButton = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Các bước học" }).getByRole("button", { name: new RegExp(name) });
const capture = async (page: Page, name: string) => {
  if (process.env.HANAMI_ARTIFACTS)
    await page.screenshot({ path: process.env.HANAMI_ARTIFACTS + "/" + name + ".png" });
};

test("Menu công cụ · đổi cách nhập, mở lại nhanh và trả tiêu điểm ở 360 px", async ({ page }) => {
  await ready(page);
  await page.goto("/");
  const tools = page.getByRole("button", { name: "Công cụ", exact: true });
  const menu = page.getByRole("menu", { name: "Công cụ học tập" });
  await tools.click();
  await expect(menu).toHaveCSS("opacity", "1");
  await expect(menu.getByRole("menuitem")).toHaveCount(3);
  for (const [name, route] of [["Bảng chữ", "/bang-chu"], ["Ngữ pháp", "/ngu-phap"], ["Bộ thẻ", "/bo-the"]]) {
    await expect(menu.getByRole("menuitem", { name })).toHaveAttribute("href", route);
  }
  const sidebar = page.locator(".sidebar");
  await expect(sidebar.getByRole("link", { name: "Thư viện cá nhân" })).toHaveAttribute("href", "/thu-vien");
  await expect(sidebar.getByRole("link", { name: "Bộ từ vựng" })).toHaveAttribute("href", "/bo-tu-vung");
  await expect(sidebar.getByRole("link", { name: "Luyện nghe" })).toHaveAttribute("href", "/lo-trinh/n3");
  await capture(page, "motion-tools");
  await tools.click();
  await expect(tools).toHaveAttribute("aria-expanded", "false");
  await tools.click();
  await expect(menu).toHaveCount(1);
  await expect(menu).toHaveCSS("opacity", "1");
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(menu.getByRole("menuitem").last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(tools).toBeFocused();
  await expect(menu).toHaveCount(0);

  await page.setViewportSize({ width: 360, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const more = page.getByRole("button", { name: "Thêm", exact: true });
  await more.click();
  await expect(menu.getByRole("menuitem")).toHaveCount(11);
  await expect(menu.getByRole("menuitem", { name: "Thư viện cá nhân" })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Bộ từ vựng" })).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Luyện nghe N3" })).toBeVisible();
  await expect(menu).toHaveCSS("transform", "none");
  await expect(menu).toHaveCSS("opacity", "1");
  await fit(page);
  await capture(page, "motion-mobile");
  await page.keyboard.press("ArrowUp");
  await expect(menu.getByRole("menuitem").last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();
  await more.press("Enter");
  await expect(menu.getByRole("menuitem").first()).toBeFocused();
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await expect(menu).toHaveCount(0);
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("T03 · lọc, lưu câu và bước, đổi thiết bị, từ đã chia, bản dịch độc lập", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await ready(page);
  await page.goto("/bai-hoc");
  await page.getByLabel("Cấp độ").selectOption("N3");
  await expect(page.getByText("Không có bài phù hợp")).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await page.getByLabel("Chủ đề").selectOption("Ăn uống");
  await page.getByLabel("Trạng thái").selectOption("Chưa học");
  await fit(page);
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await expect(page.locator("rt")).toHaveCount(2);
  await capture(page, "b-read");
  await page.getByRole("button", { name: "Tùy chọn chữ Nhật" }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("transition-duration", "0.2s");
  await page.getByLabel("Cách đọc trên kanji").uncheck();
  await page.getByRole("button", { name: "Rất lớn" }).click();
  await page.getByRole("button", { name: "Lưu tùy chọn" }).click();
  await expect(page.locator("rt")).toHaveCount(0);
  await page.locator(".phrase").last().click();
  await expect(page.getByRole("dialog").getByText("飲む", { exact: true })).toBeVisible();
  await expect(page.getByText("のむ", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".phrase").last()).toBeFocused();
  await page.getByText("Hiện bản dịch").click();
  await expect(page.getByText("Tôi uống nước.")).toBeVisible();
  await page.getByRole("button", { name: /Đã đọc · Câu tiếp/ }).click();
  await expect(page.getByText("Vâng, mời bạn.")).toHaveCount(0);
  await expect(page.getByText("Đã lưu", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nhân viên", { exact: true })).toBeVisible();
  await stepButton(page, "Từ vựng").click();
  await stepButton(page, "Ngữ pháp").click();
  await expect
    .poll(() =>
      page.locator(".step-track").evaluate((nav) => {
        const marker = nav.querySelector(".step-marker")!.getBoundingClientRect();
        const active = nav.querySelector("[aria-current]")!.getBoundingClientRect();
        return Math.abs(marker.x - active.x) + Math.abs(marker.width - active.width);
      }),
    )
    .toBeLessThan(1);
  await expect(page.getByText("Đã lưu", { exact: true })).toBeVisible();
  const desktop = await page.context().newPage();
  await desktop.setViewportSize({ width: 1366, height: 850 });
  await desktop.goto("/bai-hoc");
  await desktop.getByRole("link", { name: "Học tiếp" }).click();
  await expect(stepButton(desktop, "Ngữ pháp")).toHaveAttribute("aria-current", "step");
  await expect(stepButton(desktop, "Hội thoại").locator("svg")).toHaveCount(0);
  await capture(desktop, "b-resume");
  await desktop.setViewportSize({ width: 640, height: 400 });
  await fit(desktop);
  await stepButton(desktop, "Hội thoại").click();
  await expect(desktop.getByText("Đã lưu", { exact: true })).toBeVisible();
  await stepButton(page, "Từ vựng").click();
  await expect(page.getByText(/Lượt đã thay đổi/)).toBeVisible();
  state.removed = true;
  await desktop.reload();
  await expect(desktop.getByRole("link", { name: "Về danh sách bài" })).toBeVisible();
});

test("Tra từ Nhật–Việt, đồng âm, mẫu ngữ pháp, bảng chữ khi thiếu giọng Nhật", async ({ page }) => {
  await ready(page);
  await page.addInitScript(() => Object.defineProperty(window, "speechSynthesis", { value: undefined }));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/tra-tu");
  const input = page.getByRole("searchbox");
  await input.focus();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "みず", selectionStart: 2, selectionEnd: 2 });
  await input.dispatchEvent("keydown", { key: "Enter", isComposing: true, keyCode: 229 });
  await cdp.send("Input.insertText", { text: "水" });
  await expect(input).toHaveValue("水");
  for (const q of ["水", "みず", "nước"]) {
    await input.fill(q);
    await expect(page.locator(".definition h2")).toHaveText("水");
  }
  await input.fill("はし");
  await expect(page.locator(".definition")).toContainText("Tôi đi qua cầu.");
  await page.getByRole("button", { name: /箸/ }).click();
  await expect(page.locator(".definition")).toContainText("Tôi dùng đũa.");
  await fit(page);
  await capture(page, "b-dict");
  await page.goto("/ngu-phap");
  await page.getByRole("link", { name: /～てもいいです/ }).click();
  await expect(page.getByText("Động từ thể て + もいいです")).toBeVisible();
  await expect(page.getByText("Tôi uống nước ở đây được không?")).toBeVisible();
  await page.goto("/bang-chu");
  await page.getByRole("button", { name: "し", exact: true }).click();
  await expect(page.getByText("shi", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Katakana" }).click();
  await expect(page.locator(".kana-hero")).toHaveText("シ");
  await page.getByRole("button", { name: "Nghe シ" }).click();
  await expect(page.getByText(/chưa hỗ trợ đọc/)).toBeVisible();
  await expect(page.getByText("Cho tôi muối.")).toBeVisible();
  await fit(page);
});
test("Nghe câu, tạm dừng, phát lại, thử lại và ghi nhận lỗi bản thu", async ({ page }) => {
  await ready(page);
  await page.route("**/am-thanh/test.wav", (r) =>
    r.fulfill({ status: 200, contentType: "audio/wav", body: wav() }),
  );
  await page.route("**/am-thanh/missing.wav", (r) => r.fulfill({ status: 404 }));
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await page.getByRole("button", { name: "Nghe câu" }).click();
  const time = () => page.locator("audio").evaluate((a: HTMLAudioElement) => a.currentTime);
  await expect.poll(time).toBeGreaterThan(0.6);
  await page.getByRole("button", { name: "Tạm dừng" }).click();
  await page.getByRole("button", { name: "Phát lại" }).click();
  await expect.poll(time).toBeLessThan(0.5);
  await page.getByText("Ẩn lời Nhật").click();
  await expect(page.locator(".spoken")).toHaveCount(0);
  await page.getByRole("button", { name: /Đã đọc · Câu tiếp/ }).click();
  await page.getByRole("button", { name: "Nghe câu" }).click();
  await expect(page.getByText("Nhân viên", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Thử lại" }).click();
  await page.getByRole("button", { name: "Báo lỗi nội dung" }).click();
  await expect(page.getByText("Đã báo lỗi")).toBeVisible();
  expect(state.reports).toBe(1);
});

test("Nhịp hoạt động dừng khi ẩn và khi hết 60 giây tương tác", async ({ page }) => {
  await ready(page);
  await page.clock.install();
  await page.goto("/bang-chu");
  await page.getByRole("button", { name: "し", exact: true }).click();
  await page.clock.runFor(15500);
  await expect.poll(() => state.pulses).toBe(15);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(120000);
  expect(state.pulses).toBe(15);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(16000);
  expect(state.pulses).toBe(15);
  await page.getByRole("button", { name: "あ", exact: true }).click();
  await page.clock.runFor(16000);
  await expect.poll(() => state.pulses).toBeGreaterThan(15);
});

test("T04 · lưu từ hội thoại và từ điển, mở ghi chú trùng để thêm chiều khác", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await ready(page);
  await page.goto("/bai-hoc");
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await page.locator(".phrase").first().click();
  await page.getByRole("button", { name: "Lưu từ" }).click();
  const save = page.getByRole("dialog", { name: "Lưu từ vào bộ thẻ" });
  await expect(save.getByText("水を飲みます。")).toBeVisible();
  await expect(save.getByText("Tôi uống nước.")).toBeVisible();
  const request = page.waitForRequest((r) => r.url().endsWith("/api/v1/notes"));
  await save.getByRole("button", { name: "Lưu thẻ" }).click();
  expect((await request).postDataJSON()).toMatchObject({ attempt: state.attemptId, directions: ["ja"] });
  await expect(page.getByText("Đã lưu 1 thẻ")).toBeVisible();
  await page.goto("/tra-tu");
  await page.getByRole("searchbox").fill("水");
  await page.getByRole("button", { name: "Lưu từ" }).click();
  await save.getByRole("button", { name: "Lưu thẻ" }).click();
  const duplicate = page.getByRole("dialog", { name: "Đã có thẻ này" });
  await expect(duplicate.getByLabel("Từ tiếng Nhật")).toHaveValue("水");
  await duplicate.getByRole("button", { name: "Việt → Nhật" }).click();
  await duplicate.getByLabel(/Thêm ví dụ/).fill("水です。");
  await duplicate.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(duplicate).toBeHidden();
  expect([...state.cards.directions]).toEqual(["ja", "vi"]);
  await fit(page);
});

test("T06 · lật thẻ, khóa phím khi nhập, gửi lại cùng sự kiện khi mất phản hồi", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  const sent: string[] = [];
  await page.route("**/api/v1/reviews", async (route) => {
    sent.push(route.request().postDataJSON().event_id);
    if (sent.length === 1) {
      await route.fetch();
      return route.abort();
    }
    await route.continue();
  });
  const response = await page.goto("/on-the?all=1");
  expect(await response!.text()).not.toContain("みず");
  const rate = page.getByRole("button", { name: "Nhớ", exact: true });
  await expect(rate).toBeVisible();
  await expect(rate).toBeDisabled();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const position = await rate.boundingBox();
  expect(position).not.toBeNull();
  await page.keyboard.press("3");
  await page.getByRole("button", { name: "Xem đáp án" }).click();
  await expect(page.getByText("みず", { exact: true })).toBeVisible();
  await expect(rate).toBeEnabled();
  await expect(page.locator(".card-answer")).toHaveCSS("animation-name", "none");
  await expect(rate).toHaveCSS("transition-duration", "0s");
  expect(await rate.boundingBox()).toEqual(position);
  expect(position!.height).toBeGreaterThanOrEqual(44);
  await fit(page);
  await page.evaluate(() => {
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
  });
  await page.keyboard.press("3");
  await page.evaluate(() => {
    document.querySelector("body > input")?.remove();
    for (const opt of [{ repeat: true }, { isComposing: true }])
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "3", ...opt }));
  });
  expect(sent).toHaveLength(0);
  await page.keyboard.press("3");
  await page.keyboard.press("3");
  const retry = page.getByRole("button", { name: "Gửi lại", exact: true });
  await expect(retry).toBeVisible();
  expect(sent).toHaveLength(1);
  await retry.click();
  await expect(page.getByText(/Đã lưu · Ôn lại/)).toBeVisible();
  expect(sent).toEqual([sent[0], sent[0]]);
  expect(state.cards.events).toEqual([sent[0]]);
  await page.setViewportSize({ width: 640, height: 400 });
  await fit(page);
});

test("T21–T23 · cấu hình, luyện riêng, hoàn tác sau thẻ cuối và xem nhật ký", async ({ page }, info) => {
  state.cards.directions.add("ja");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/bo-the");
  await page.getByRole("button", { name: /Cấu hình FSRS/ }).click();
  const dialog = page.getByRole("dialog");
  const slider = dialog.getByRole("slider");
  await slider.press("ArrowRight");
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("92");
  await expect(dialog.getByText(/Bộ bị ảnh hưởng/)).toBeVisible();
  await fit(page);
  await page.screenshot({ path: info.outputPath("fsrs.png"), animations: "disabled" });
  await dialog.getByRole("button", { name: "Lưu cấu hình" }).click();
  await expect(page.getByText(/Cấu hình FSRS · 92%/)).toBeVisible();
  await page.getByRole("button", { name: "Lịch sắp tới" }).click();
  await dialog.getByRole("button", { name: "30 ngày" }).click();
  await expect(dialog.getByRole("status")).toContainText("0 thẻ");
  await fit(page);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Luyện tự do" }).click();
  await dialog.getByRole("link", { name: "Luyện 1 thẻ" }).click();
  await expect(page.locator("h1")).toHaveText("Luyện tự do");
  await page.getByRole("button", { name: "Xem đáp án" }).click();
  await page.getByRole("button", { name: "Nhớ", exact: true }).click();
  await expect(page.getByText("Đã luyện 1 thẻ")).toBeVisible();
  expect(state.cards.events).toHaveLength(0);
  await page.goto("/on-the?all=1");
  await page.getByRole("button", { name: "Xem đáp án" }).click();
  await page.getByRole("button", { name: "Dễ", exact: true }).click();
  const undo = page.getByRole("button", { name: "Hoàn tác lần chấm" });
  await expect(undo).toBeEnabled();
  await expect(undo).toHaveAttribute("aria-keyshortcuts", "Control+Z");
  await page.screenshot({ path: info.outputPath("undo.png"), fullPage: true });
  await page.keyboard.press("Control+z");
  await expect(page.getByText(/Đã hoàn tác và/)).toBeVisible();
  await expect(page.getByText("0/10 thẻ mới hôm nay")).toBeVisible();
  await expect(page.getByRole("button", { name: "Xem đáp án" })).toBeEnabled();
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/bo-the");
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Lịch sử", exact: true }).click();
  await expect(dialog.getByText("Dễ · Đã hoàn tác")).toBeVisible();
  await expect(dialog.getByText(/FSRS 92%/)).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Hoàn tác/ })).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("history.png"), animations: "disabled" });
  await page.keyboard.press("Escape");
  await page.evaluate(() => { document.documentElement.style.zoom = "2"; });
  await fit(page);
});

test("SRS-08 · hoàn tất 10 thẻ tự do không gửi thao tác chấm FSRS", async ({ page }) => {
  state.cards.seedPractice();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await page.goto("/bo-the");
  await page.getByRole("button", { name: "Luyện tự do" }).click();
  await page.getByRole("link", { name: "Luyện 10 thẻ" }).click();
  await expect(page.locator("h1")).toHaveText("Luyện tự do");
  await expect(page.getByText("みず", { exact: true })).toHaveCount(0);
  for (let i = 0; i < 10; i++) {
    await page.getByRole("button", { name: "Xem đáp án" }).click();
    await page.getByRole("button", { name: i < 6 ? "Nhớ" : "Quên", exact: true }).click();
  }
  await expect(page.getByText("Đã luyện 10 thẻ")).toBeVisible();
  await expect(page.getByText("Nhớ · 6")).toBeVisible();
  await expect(page.getByText("Quên · 4")).toBeVisible();
  expect(state.cards.events).toHaveLength(0);
  await page.goto("/on-the?all=1");
  await expect(page.getByText("0/10 thẻ mới hôm nay")).toBeVisible();
});

test("Đợt 10 · Quên 1 phút tự trở lại khi để yên, không tính thêm suất", async ({ page }, info) => {
  test.setTimeout(100000);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await page.goto("/on-the?all=1");
  const flip = page.getByRole("button", { name: "Xem đáp án" });
  const again = page.getByRole("button", { name: "Quên", exact: true });
  await expect(again).toBeDisabled();
  await flip.click();
  await expect(again).toContainText("1 phút");
  await expect(page.getByRole("button", { name: "Khó", exact: true })).toContainText("5 phút 30s");
  await expect(page.getByRole("button", { name: "Nhớ", exact: true })).toContainText("10 phút");
  await fit(page);
  await page.screenshot({ path: info.outputPath("intervals.png"), animations: "disabled", fullPage: true });
  const start = Date.now();
  await again.click();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(flip).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("timer.png"), animations: "disabled", fullPage: true });
  await expect(flip).toBeVisible({ timeout: 70000 });
  const elapsed = Date.now() - start;
  expect(elapsed).toBeGreaterThanOrEqual(60000);
  expect(elapsed).toBeLessThan(68000);
  console.log("Quên → tự quay lại sau", elapsed, "ms");
  await expect(again).toBeDisabled();
  await expect(page.getByText("1/10 thẻ mới hôm nay")).toBeVisible();
  expect(state.cards.events).toHaveLength(1);
});

test("Đợt 10 · nhập TSV, xem lỗi, hủy sửa hàng loạt và xem hai mặt điền khuyết", async ({ page }, info) => {
  state.cards.seedPractice();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ready(page);
  await page.goto("/bo-the");
  await page.setViewportSize({ width: 360, height: 800 });
  await fit(page);
  await page.getByRole("button", { name: "Nhập tệp" }).click();
  const modal = page.getByRole("dialog");
  await modal.locator('input[type="file"]').setInputFiles({
    name: "test.tsv", mimeType: "text/tab-separated-values",
    buffer: Buffer.from("Chữ\tNghĩa\tCách đọc\tNhãn\n水\tnước\tみず\tN5\n火\t\tひ\tN5"),
  });
  await expect(modal.getByText(/1 mới.*1 lỗi/)).toBeVisible();
  await expect(modal.getByText("Tải danh sách dòng lỗi")).toBeVisible();
  await page.screenshot({ path: info.outputPath("mapping.png"), animations: "disabled" });
  expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await modal.getByLabel("Bộ nhận thẻ").selectOption({ label:"Từ đã lưu" });
  await modal.getByRole("button", { name: "Nhập 1 ghi chú" }).click();
  await expect(page.getByText(/Đã thêm 1 ghi chú/)).toBeVisible();
  expect(state.cards.writes[0].rows).toEqual([{surface:"水", reading:"みず", gloss:"nước", tags:["N5"], examples:[]}]);
  await page.getByRole("button", { name: "Chọn tất cả" }).click();
  await page.getByRole("button", { name: "Sửa 10 thẻ" }).click();
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  expect(state.cards.writes).toHaveLength(1);
  await page.getByRole("button", { name: "Mẫu nâng cao" }).click();
  await modal.getByLabel(/Đánh dấu/).fill("[[水]]と[[火]]");
  await modal.getByLabel("Nghĩa tiếng Việt").fill("Nước và lửa");
  await expect(modal.getByText("［…］と火")).toBeVisible();
  await expect(modal.getByText("水と［…］")).toBeVisible();
  await modal.getByRole("button", { name: "Tạo 2 thẻ" }).click();
  await expect(modal).toHaveCount(0);
  expect(state.cards.writes[1].cues).toEqual(["［…］と火","水と［…］"]);
  await page.setViewportSize({ width: 1280, height: 840 });
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await page.getByRole("button", { name: "Lọc", exact: true }).click();
  await page.getByRole("searchbox").fill("水1");
  await expect(page.getByText("2 ghi chú", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("library.png"), animations: "disabled" });
  await fit(page);
});

test("Cây bộ thẻ · ôn nhánh, tạo bộ con và khôi phục từ thùng rác",async({page})=>{
  state.profile={target_level:"N3",daily_minutes:15,timezone:"Asia/Ho_Chi_Minh"};
  state.cards.seedTree();
  await login(page);
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  const link=(name:string)=>page.getByRole("link",{name,exact:true});
  const dialog=page.getByRole("dialog");
  const res=await page.goto("/on-the");
  expect(await res!.text()).not.toContain("みず");
  await button("Hội thoại").press("Enter");
  await expect(dialog).toContainText("Học ngay được 3 thẻ");
  await page.keyboard.press("Escape");
  await button("Tùy chọn Hội thoại").click();
  await button("Tạo bộ con").click();
  const field=page.getByLabel("Tên bộ thẻ");
  await field.fill("買い物");
  await field.dispatchEvent("keydown",{key:"Enter",isComposing:true});
  await expect(field).toBeVisible();
  await dialog.getByRole("button",{name:"Tạo bộ",exact:true}).click();
  await expect(button("買い物")).toBeVisible();
  await page.reload();
  await expect(button("Chào hỏi")).toBeVisible();
  await button("Mở N3").click();
  await page.locator(".deck-browser li li .deck-icon[aria-expanded]").first().click();
  await expect(page.locator(".deck-browser li li li .deck-name").first()).toBeVisible();
  if(process.env.HANAMI_ARTIFACTS)await page.screenshot({path:process.env.HANAMI_ARTIFACTS+"/tree.png"});
  await page.locator("html").evaluate(node=>node.style.zoom="200%");
  await fit(page);
  await page.locator("html").evaluate(node=>node.style.zoom="");
  await page.setViewportSize({width:360,height:780});
  await fit(page);
  if(process.env.HANAMI_ARTIFACTS)await page.screenshot({path:process.env.HANAMI_ARTIFACTS+"/tree-mobile.png"});
  await link("Thùng rác").click();
  await expect(page.getByRole("heading",{name:"Thùng rác"})).toBeVisible();
  await fit(page);
  await button("Khôi phục").click();
  await expect(dialog).toContainText("Chưa phân bộ");
  await button("Xác nhận khôi phục").click();
  await expect(page.getByText("Không có thẻ trong thùng rác.")).toBeVisible();
  expect(state.cards.writes.filter(w=>w.action==="recover")).toHaveLength(1);
});

test("Thùng rác · hủy an toàn, xóa từng thẻ, dọn riêng một bộ rồi dọn toàn tài khoản",async({page})=>{
 state.profile={target_level:"N3",daily_minutes:15,timezone:"Asia/Ho_Chi_Minh"};
 state.cards.seedTree(true);
 await login(page);
 await page.setViewportSize({width:360,height:780});
 await page.goto("/bo-the");
 const dlg=page.getByRole("dialog");
 const trash=page.locator("details").filter({hasText:"Thùng rác ·"});
 await trash.locator("summary").click();
 await expect(trash.locator("li")).toHaveCount(3);
 await fit(page);
 const row=trash.getByRole("listitem").filter({hasText:"水"});
 const remove=row.getByRole("button",{name:"Xóa vĩnh viễn"});
 await remove.click();
 await dlg.getByRole("button",{name:"Hủy"}).click();
 expect(state.cards.writes).toHaveLength(0);
 await remove.click();
 await dlg.getByRole("button",{name:"Xác nhận xóa vĩnh viễn"}).click();
 await expect(trash.locator("li")).toHaveCount(2);
 if(process.env.HANAMI_ARTIFACTS){
   await trash.scrollIntoViewIfNeeded();
   await page.screenshot({path:process.env.HANAMI_ARTIFACTS+"/trash-360.png"});
 }
 const empty=async(count:number,global:boolean)=>{
   await page.getByRole("button",{name:"Xóa tất cả ("+count+")"}).click();
   await expect(dlg).toContainText(global?"trên toàn tài khoản":"Không gồm bộ con");
   const submit=dlg.getByRole("button",{name:"Xóa vĩnh viễn "+count+" thẻ"});
   await expect(submit).toBeDisabled();
   await dlg.getByLabel(/Nhập XÓA/).fill("X");
   await expect(submit).toBeDisabled();
   await dlg.getByLabel(/Nhập XÓA/).fill("XÓA");
   await fit(page);
   await submit.click();
   await expect(dlg).toHaveCount(0);
 };
 await empty(2,false);
 await expect(trash).toHaveCount(0);
 await page.goto("/bo-the?action=trash");
 await expect(page.getByText("木",{exact:true})).toBeVisible();
 await empty(1,true);
 await expect(page.getByText("Không có thẻ trong thùng rác.")).toBeVisible();
 expect(state.cards.writes).toEqual([{action:"purge",scope:"single",count:1},{action:"purge",scope:"deck",count:2},{action:"purge",scope:"account",count:1}]);
});

test("Khách chỉ mở được giáo trình, phải đăng nhập để xem bộ cá nhân và thùng rác",async({page})=>{
  await page.setViewportSize({width:360,height:780});
  await page.goto("/on-the");
  await expect(page.getByRole("heading",{name:"Giáo trình Hanami"})).toBeVisible();
  await expect(page.getByRole("link",{name:"Thùng rác"})).toHaveCount(0);
  await page.getByRole("button",{name:"Mở N3",exact:true}).click();
  await page.getByRole("button",{name:/^Mở Unit 01/}).first().click();
  await page.locator(".deck-browser li li li .deck-name").first().click();
  await page.getByRole("link",{name:"Bắt đầu ôn"}).click();
  await expect(page).toHaveURL(/on-the\?cap=N3&bai=1&phan=1$/);
  await expect(page.getByRole("button",{name:"Xem nghĩa"})).toBeVisible();
  await fit(page);
  for(const path of ["/on-the?all=1","/on-the?deck=invalid","/on-the?practice=invalid","/bo-the?action=trash"]){
    await page.goto(path);
    await expect(page).toHaveURL(/\/dang-nhap$/);
  }
});

test("Ngôn ngữ · nhập TSV tiếng Anh, dọn thùng rác tiếng Nhật và giữ nguyên dữ liệu riêng", async ({ page }, info) => {
  state.profile = { target_level: "N3", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.cards.seedTree(true);
  await login(page);
  await page.goto("/bo-the");
  await page.emulateMedia({ reducedMotion: "reduce" });
  const dialog = page.getByRole("dialog");
  await page.locator(".language-trigger").click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await page.getByRole("button", { name: "Import file", exact: true }).click();
  await expect(dialog.getByRole("heading")).toHaveText("Import notes");
  const file = dialog.locator('input[type="file"]');
  const choose = (content: string) => file.setInputFiles({
    name: "Từ vựng.tsv", mimeType: "text/tab-separated-values", buffer: Buffer.from(content),
  });
  await choose('Word\tMeaning\tReading\n"水\twater\tみず');
  await expect(dialog.getByRole("alert")).toContainText("Line 2: missing closing quotation mark");
  await choose("Chữ\tNghĩa\tCách đọc");
  await expect(dialog.getByRole("alert")).toHaveText("No data rows found.");
  await choose("Chữ\tNghĩa\tCách đọc\n水\tBài học\tみず\n火\t\tひ");
  await expect(dialog.getByRole("columnheader", { name: "Meaning" })).toBeVisible();
  await expect(dialog.getByRole("cell", { name: "Required field missing" })).toBeVisible();
  await expect(dialog.getByRole("cell", { name: "Bài học", exact: true })).toBeVisible();
  await expect(dialog.getByRole("cell", { name: "水", exact: true })).toBeVisible();
  await expect(dialog.getByText(/New: 1.*Errors: 1/)).toBeVisible();
  await page.screenshot({ path: info.outputPath("import-en.png"), animations: "disabled" });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.goto("/bo-the?action=trash");
  await page.setViewportSize({ width: 360, height: 780 });
  await page.locator(".language-trigger").click();
  await page.getByRole("menuitemradio", { name: "日本語" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByText("Hội thoại", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("未分類", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "すべて削除（4枚）" }).click();
  await expect(dialog).toContainText("アカウント全体");
  const confirm = dialog.getByRole("button", { name: "4枚を完全に削除" });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel(/XÓA/).fill("XÓA");
  await expect(confirm).toBeEnabled();
  await fit(page);
  await page.screenshot({ path: info.outputPath("trash-ja.png"), animations: "disabled" });
  await dialog.getByRole("button", { name: "キャンセル" }).click();
  await expect(dialog).toHaveCount(0);
  expect(state.cards.writes).toHaveLength(0);
});

test("Ngôn ngữ · đổi giữa phiên FSRS giữ mặt đáp án, lịch ôn và hoàn tác", async ({ page }) => {
  await ready(page);
  await page.goto("/on-the?all=1");
  await page.setViewportSize({ width: 360, height: 820 });
  const change = async (name: string, locale: string) => {
    await page.locator(".language-trigger").click();
    await page.getByRole("menuitemradio", { name }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
  };
  await page.getByRole("button", { name: "Xem đáp án" }).click();
  await expect(page.locator("#interval-1")).toHaveText("5 phút 30s");
  await change("English", "en");
  await expect(page.locator("#interval-1")).toHaveText("5 min 30 sec");
  await fit(page);
  expect(state.cards.events).toHaveLength(0);
  await page.getByRole("button", { name: "Easy", exact: true }).click();
  await expect(page.getByText(/Saved · Next review at/)).toBeVisible();
  await change("日本語", "ja");
  await expect(page.getByText(/保存しました · 次回の復習は/)).toBeVisible();
  await fit(page);
  expect(state.cards.events).toHaveLength(1);
  await change("Tiếng Việt", "vi");
  await page.getByRole("button", { name: "Hoàn tác lần chấm", exact: true }).click();
  await expect(page.getByText(/Đã hoàn tác và/)).toBeVisible();
  await expect(page.getByText("0/10 thẻ mới hôm nay")).toBeVisible();
});

test("QUI-08 · luyện từ bộ riêng, đổi ngôn ngữ, không ghi lịch FSRS", async ({ page }) => {
  state.profile = { target_level: "N3", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.cards.seedQuiz();
  await login(page);
  await page.goto("/bo-the");
  await page.getByRole("link", { name: "Quiz từ bộ thẻ" }).click();
  await expect(page.locator("#dq-source option:checked")).toHaveText("Từ đã lưu");
  await page.getByRole("combobox", { name: "Hướng kiểm tra" }).selectOption("vi");
  await page.getByRole("combobox", { name: "Số câu" }).selectOption("1");
  await page.getByRole("button", { name: "Bắt đầu luyện" }).click();
  const prompt = page.locator(".dq-prompt");
  await expect(prompt).toBeVisible();
  const text = await prompt.innerText();
  const keys = new Map([["nước","水"],["lửa","火"],["núi","山"],["sông","川"]]);
  const correct = keys.get(text)!;
  await page.locator(".dq-options label").filter({ hasText: correct }).click();
  await page.locator(".language-trigger").click();
  await page.getByRole("menuitemradio", { name: "日本語" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(prompt).toHaveText(text);
  await expect(page.locator(".dq-options input:checked")).toHaveCount(1);
  await page.getByRole("button", { name: "答え合わせ", exact: true }).click();
  await expect(page.locator(".dq-feedback")).toContainText(correct);
  await page.getByRole("button", { name: "結果を見る" }).click();
  await expect(page.locator(".dq-score")).toContainText("100%");
  expect(state.cards.writes).toHaveLength(0);
  expect(state.cards.events).toHaveLength(0);
});
