import { test, expect } from "@playwright/test";
import { login } from "./fixtures/auth-emulator";
import { fixture } from "./fixtures/auth-server";
import { cardFixture } from "./fixtures/cards";

const { state, server, resetGrammar } = fixture();

test.beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(3211, "127.0.0.1", resolve));
});

test.afterAll(() => {
  server.close();
});

test.beforeEach(() => {
  state.cards = cardFixture();
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.role = "learner";
  state.active = false;
  state.submitted = false;
  state.published = true;
  state.graded = false;
  state.progress = { step: 0, positions: {}, version: 0, opened: null, seen: [] };
  state.removed = false;
  state.reports = 0;
  state.pulses = 0;
  state.activeOther = false;
  resetGrammar();
});

test.describe("Ngữ pháp JLPT N5–N1 (tài khoản & đồng bộ database)", () => {
  test("Tự động đồng bộ tiến độ khách khi đăng nhập, đồng bộ giữa thiết bị và giữ nguyên ngữ pháp theo bài học", async ({
    browser,
    page,
  }) => {
    // 1. Study as guest first
    await page.goto("/ngu-phap/n5/1");
    const firstRow = page.locator(".grm-pattern-row").first();
    await firstRow.getByRole("button", { name: "Lưu yêu thích" }).click();
    await firstRow.getByRole("button", { name: "Đánh dấu đã thuộc" }).click();
    await expect(firstRow).toHaveAttribute("data-mastered", "true");

    // 2. Sign in -> guest progress automatically imports into database
    await login(page);
    await expect(page.getByText("Đã đồng bộ tiến độ ngữ pháp vào tài khoản.")).toBeVisible({ timeout: 15000 });

    // 3. Open /ngu-phap on signed-in account: progress + saved + legacy lesson grammar all work
    await page.goto("/ngu-phap");
    await expect(page.getByText(/1 đã thuộc/)).toBeVisible();
    await expect(page.getByRole("link", { name: /～てもいいです/ }).first()).toBeVisible();

    // Tab 2 "Ngữ pháp theo bài học" & legacy URL /ngu-phap?mau=...
    await page.getByRole("tab", { name: /Ngữ pháp theo bài học/ }).click();
    await page.getByRole("link", { name: /～てもいいです/ }).click();
    await expect(page).toHaveURL(/\/ngu-phap\?mau=/);
    await expect(page.getByText("Động từ thể て + もいいです")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Bài sử dụng mẫu này" })).toBeVisible();

    // 4. Open a second clean browser context (simulating a second device) and sign in as the same user
    const deviceB = await browser.newContext();
    const pageB = await deviceB.newPage();
    await login(pageB);
    await pageB.goto("/ngu-phap/n5/1");
    await expect(pageB.locator(".grm-pattern-row").first()).toHaveAttribute("data-mastered", "true");
    await expect(pageB.getByText(/1\/\d+ mẫu đã thuộc/)).toBeVisible();

    // Mark second pattern on Device B -> Device A refreshes and sees both
    await pageB.locator(".grm-pattern-row").nth(1).getByRole("button", { name: "Đánh dấu đã thuộc" }).click();
    await expect(pageB.locator(".grm-pattern-row").nth(1)).toHaveAttribute("data-mastered", "true");
    await deviceB.close();

    await page.goto("/ngu-phap/n5/1");
    await expect(page.getByText(/2\/\d+ mẫu đã thuộc/)).toBeVisible();
  });

  test("Optimistic UI tự khôi phục trạng thái và báo lỗi rõ ràng khi máy chủ từ chối lưu", async ({ page }) => {
    await login(page);
    await page.goto("/ngu-phap/n5/1");
    await expect(page.locator(".grm-pattern-row").first()).not.toHaveAttribute("data-mastered", "true");

    // Simulate server failure on save
    await page.route("**/api/v1/grammar/progress", async (route) => {
      const body = route.request().postDataJSON() as { action?: string } | null;
      if (body?.action === "update") {
        await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "busy" }) });
        return;
      }
      await route.continue();
    });

    const firstRow = page.locator(".grm-pattern-row").first();
    await firstRow.getByRole("button", { name: "Đánh dấu đã thuộc" }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: "Không lưu được tiến độ ngữ pháp" }),
    ).toBeVisible();
    await expect(firstRow).not.toHaveAttribute("data-mastered", "true");
    await page.goto("/ngu-phap/n5/1/hoc");
    await expect(page.getByRole("button", { name: "Lưu yêu thích" })).toBeEnabled();
    await page.keyboard.press("Space");
    await page.keyboard.press("2");
    await expect(page.getByRole("alert").filter({ hasText: "Không lưu được tiến độ ngữ pháp" })).toBeVisible();
    await expect(page.getByText(/^1 \/ \d+$/)).toBeVisible();
  });

  test("Rời bài ngay sau khi chuyển mẫu vẫn lưu đúng vị trí mới", async ({ page }) => {
    await login(page);
    await page.goto("/ngu-phap/n5/1/hoc");
    await expect(page.getByRole("button", { name: "Mẫu tiếp theo" })).toBeEnabled();
    const saved = page.waitForResponse((response) => {
      if (!response.url().endsWith("/api/v1/grammar/progress")) return false;
      const command = response.request().postDataJSON();
      return command.action === "position" && command.last === "jlpt-n5-u01-002";
    });
    await page.keyboard.press("ArrowRight");
    await expect(page).toHaveURL(/jlpt-n5-u01-002/);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
    expect((await saved).ok()).toBeTruthy();
    await page.goto("/ngu-phap");
    const resume = page.getByRole("region", { name: "Tiếp tục học ngữ pháp" });
    await expect(resume.getByRole("link", { name: "Tiếp tục học" })).toHaveAttribute("href", /jlpt-n5-u01-002/);
  });

  test("Cô lập dữ liệu hoàn toàn giữa hai tài khoản khác nhau", async ({ browser, page }) => {
    await login(page);
    await page.goto("/ngu-phap/n5/1");
    await page.locator(".grm-pattern-row").first().getByRole("button", { name: "Đánh dấu đã thuộc" }).click();
    await expect(page.locator(".grm-pattern-row").first()).toHaveAttribute("data-mastered", "true");

    // Second separate account in fresh browser context must start at 0
    const ctxB = await browser.newContext();
    const pageB = await ctxB.newPage();
    await login(pageB, "other@example.invalid");
    await pageB.goto("/ngu-phap/n5/1");
    await expect(pageB.locator(".grm-pattern-row").first()).not.toHaveAttribute("data-mastered", "true");
    await expect(pageB.getByText(/0\/\d+ mẫu đã thuộc/)).toBeVisible();
    await ctxB.close();
  });
});
