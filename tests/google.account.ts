import { test, expect, type Page } from "@playwright/test";
import { fixture } from "./fixtures/auth-server";

const { state, server } = fixture();
test.beforeAll(() => new Promise<void>(resolve => server.listen(3211, "127.0.0.1", resolve)));
test.afterAll(() => server.close());
test.beforeEach(async ({ page }) => {
  state.active = false;
  state.lastFirebaseUid = "";
  state.profile = null;
  await page.route("https://accounts.google.com/**", route => route.fulfill({ body: "Test provider" }));
});

async function chooseGoogle(page: Page) {
  await page.goto("/dang-nhap");
  const google = page.getByRole("button", { name: "Tiếp tục với Google" });
  expect((await google.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await google.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("https://accounts.google.com/**", { timeout: 10000 });
  const url = new URL(page.url());
  const callback = new URL(url.searchParams.get("redirect_uri")!);
  callback.searchParams.set("state", url.searchParams.get("state")!);
  callback.searchParams.set("code", "approved");
  return callback;
}

test("Google lần đầu tự chuyển vị trí khách trước khi đặt mục tiêu", async ({ page }) => {
  await page.goto("/bo-tu-vung?cap=N3&bai=2&tu=221");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("hanami:vocab:v1:guest"))).toBe("N3/2/221");
  const callback = await chooseGoogle(page);
  await page.goto(callback.href);
  await expect(page).toHaveURL(/muc-tieu$/);
  await expect(page.getByText(/Đã đồng bộ tiến độ từ vựng/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Đồng bộ ngay|Để sau/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Lưu mục tiêu" }).click();
  await page.waitForURL("/");
  await page.goto("/bo-tu-vung");
  await expect(page.getByText(/Học tiếp N3 .*#221/)).toBeVisible();
});

test("Google dùng đúng UID Email Link, giữ tiến độ, thu hồi phiên và chặn dùng lại", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill("test@example.invalid");
  await page.getByRole("button", { name: "Gửi liên kết đăng nhập" }).click();
  await expect(page.locator("h1")).toHaveText("Kiểm tra hộp thư");
  const inbox = await page.request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-hanami/oobCodes");
  await page.goto((await inbox.json()).oobCodes.at(-1).oobLink);
  await expect(page).toHaveURL(/muc-tieu$/);
  const uid = state.lastFirebaseUid;
  expect(uid).toBeTruthy();
  await page.locator("main").getByText("N3", { exact: true }).click();
  await page.getByRole("button", { name: "Lưu mục tiêu" }).click();
  await expect(page.locator("h1")).toContainText("N3 · 15 phút");
  await page.getByRole("button", { name: "Hồ sơ cá nhân" }).click();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/da-thoat/);
  state.lastFirebaseUid = "";
  const callback = await chooseGoogle(page);
  await page.goto(callback.href);
  await expect(page.locator("h1")).toContainText("N3 · 15 phút");
  expect(state.lastFirebaseUid).toBe(uid);
  expect((await page.context().cookies()).some(c => c.name === "hanami-google")).toBe(false);
  await page.getByRole("button", { name: "Hồ sơ cá nhân" }).click();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/da-thoat/);
  await page.goto(callback.href);
  await expect(page.getByRole("alert").filter({ hasText: "Phiên Google" })).toBeVisible();
  expect(state.active).toBe(false);
});

test("Google gắn với đúng trình duyệt, xử lý hủy và cho phép chọn lại", async ({ page, browser }) => {
  const callback = await chooseGoogle(page);
  const other = await browser.newPage();
  try {
    await other.goto(callback.href);
    await expect(other).toHaveURL(/loi=google-het-han/);
  } finally {
    await other.close();
  }
  callback.searchParams.delete("code");
  callback.searchParams.set("error", "access_denied");
  await page.goto(callback.href);
  await expect(page.getByText(/Bạn đã hủy đăng nhập Google/)).toBeVisible();
  await expect(page.getByLabel("Email")).toBeEditable();
  expect((await page.context().cookies()).some(c => c.name === "hanami-google")).toBe(false);
  expect(state.lastFirebaseUid).toBe("");
});

test("Google từ chối mã không hợp lệ và email chưa xác minh trước khi cấp phiên", async ({ page }) => {
  for (const code of ["unverified", "invalid"]) {
    const callback = await chooseGoogle(page);
    callback.searchParams.set("code", code);
    await page.goto(callback.href);
    await expect(page).toHaveURL(/loi=google$/);
    expect(state.lastFirebaseUid).toBe("");
  }
});
