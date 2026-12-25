import { test, expect } from "@playwright/test";
test("Khách không xem được hồ sơ, quản trị, lượt học, luyện tập, sổ lỗi, thống kê, cài đặt và tài nguyên", async ({ page }) => {
  for (const path of [
    "/muc-tieu",
    "/quan-tri/hoc-lieu",
    "/quan-tri/bao-loi",
    "/quan-tri/he-thong",
    "/thong-ke",
    "/cai-dat",
    "/luot-hoc/00000000-0000-4000-8000-000000000001",
    "/luyen-tap",
    "/luyen-tap/tro-tu",
    "/luyen-tap/00000000-0000-4000-8000-000000000001",
    "/jlpt",
    "/so-loi",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/dang-nhap$/);
    await expect(page.locator("h1")).toHaveText("Đăng nhập");
  }
  for (const api of [
    "/api/v1/today",
    "/api/v1/analytics/skills",
    "/api/v1/reports",
    "/api/v1/admin/health",
  ]) {
    expect((await page.request.get(api)).status()).toBe(401);
  }
  expect((await page.request.get("/am-thanh/test.wav")).status()).toBe(404);
  expect((await page.request.get("/hinh-anh/test.png")).status()).toBe(404);
});
test("Liên kết sai hoặc đã dùng · 360 px, 200%, giảm chuyển động", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [360, 640, 1366]) {
    await page.setViewportSize({ width, height: width === 640 ? 400 : 800 });
    await page.goto("/dang-nhap?loi=lien-ket");
    await expect(page.locator("h1")).toContainText("hết hạn");
    await expect(page.getByText("15 phút").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
});
