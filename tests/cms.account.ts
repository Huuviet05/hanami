import { test, expect, type Page } from "@playwright/test";
import { fixture } from "./fixtures/auth-server";

const { state, server } = fixture();

test.beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(3211, "127.0.0.1", resolve));
});
test.afterAll(() => {
  server.close();
});
test.beforeEach(() => {
  state.role = "learner";
  state.active = false;
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.published = false;
  state.assets = [];
  state.revisions = state.revisions.slice(-1);
  state.revisions[0]!.published_at = null;
  state.revisions[0]!.withdrawn_at = null;
  state.revisions[0]!.edit_version = 1;
});

async function login(page: Page, email = "test@example.invalid") {
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi liên kết đăng nhập" }).click();
  await expect(page.locator("h1")).toHaveText("Kiểm tra hộp thư");
  const inbox = await page.request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-hanami/oobCodes");
  const codes = await inbox.json();
  const latest = [...codes.oobCodes].reverse().find((c: { email: string }) => c.email === email);
  await page.goto(new URL(latest.oobLink).href);
}

const fit = async (page: Page) =>
  expect(await page.evaluate(() => innerWidth >= document.documentElement.scrollWidth)).toBe(true);

const capture = async (page: Page, name: string) => {
  if (process.env.HANAMI_ARTIFACTS) {
    await page.screenshot({ path: `${process.env.HANAMI_ARTIFACTS}/${name}.png`, fullPage: true });
  }
};

test("CMS · khách và học viên bị chặn ở API và trang biên tập", async ({ page }) => {
  expect((await page.request.get("/api/v1/admin/lessons")).status()).toBe(401);
  expect((await page.request.get("/api/v1/admin/assets")).status()).toBe(401);
  await login(page);
  expect((await page.request.get("/api/v1/admin/lessons")).status()).toBe(403);
  expect((await page.request.get("/api/v1/admin/assets")).status()).toBe(403);
  for (const path of ["/quan-tri/hoc-lieu/tao-moi", "/quan-tri/hoc-lieu/luyen-n3"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toContainText("Không tìm thấy");
  }
});

test("N3 · chỉ quản trị viên được duyệt, từ chối gói sai nội dung", async ({ page }) => {
  const path = "/quan-tri/hoc-lieu/luyen-n3";
  state.role = "editor";
  await login(page);
  await page.goto(path);
  await expect(page.locator("h1")).toContainText("Không tìm thấy");
  state.role = "admin";
  await page.setViewportSize({ width: 360, height: 720 });
  await page.goto(path);
  await page.locator('input[type=file]').setInputFiles({
    name: "n3-v1.json", mimeType: "application/json", buffer: Buffer.from("[]"),
  });
  await page.getByRole("checkbox").check();
  await fit(page);
  await page.getByRole("button", { name: "Duyệt và xuất bản 50 câu" }).click();
  await expect(page.getByText("Nội dung khác gói N3 đã kiểm tra. Chưa xuất bản.")).toBeVisible();
});

test("CMS · biên tập viên lọc danh mục, tạo/sửa bài nháp, xung đột 409, upload tài nguyên & xem trước an toàn", async ({
  page,
}) => {
  state.role = "editor";
  await login(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/quan-tri/hoc-lieu");
  await expect(page.getByRole("heading", { name: "Kho học liệu" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Gọi món" })).toBeVisible();
  await fit(page);
  await capture(page, "cms-catalog-desktop");

  // Search & filter empty state
  await page.getByPlaceholder(/Tìm tên hoặc mã bài/).fill("KHONG-TON-TAI");
  await expect(page.getByText("Không có phiên bản khớp bộ lọc")).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(page.getByRole("link", { name: "Gọi món" })).toBeVisible();

  // Asset Manager upload WAV + duplicate detection
  await page.getByRole("button", { name: /Quản lý tài nguyên/ }).click();
  const wav = Buffer.concat([Buffer.from("RIFF"), Buffer.from([36, 0, 0, 0]), Buffer.from("WAVEfmt "), Buffer.alloc(24)]);
  await page.locator('input[type="file"]').setInputFiles({
    name: "greet-test.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await page.getByRole("button", { name: "Xác nhận tải lên" }).click();
  await expect(page.getByText(/Đã tải lên greet-test\.wav/)).toBeVisible();

  // Attempting to select same filename shows duplicate badge & disables upload
  await page.locator('input[type="file"]').setInputFiles({
    name: "greet-test.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await expect(page.getByText("Trùng tên tệp")).toBeVisible();
  await expect(page.getByRole("button", { name: "Xác nhận tải lên" })).toBeDisabled();

  // Create new draft via structured editor
  await page.goto("/quan-tri/hoc-lieu/tao-moi");
  await page.getByLabel("Tên bài học (tiếng Việt)").fill("Chào buổi sáng thử");
  await page.getByRole("button", { name: "Tạo bản nháp" }).click();
  await expect(page).toHaveURL(/\/quan-tri\/hoc-lieu\/[0-9a-f-]+\/sua\?tao=1$/);
  await expect(page.getByText(/Đã tạo bản nháp mới/)).toBeVisible();
  await capture(page, "cms-editor-desktop");

  // Jump via checklist straight to missing audio dialogue item
  await page.getByRole("button", { name: /Kiểm tra xuất bản/ }).click();
  await page.getByRole("button", { name: /Tệp âm thanh/ }).click();
  await expect(page.getByRole("heading", { name: /Hội thoại/ })).toBeVisible();

  // Edit title and simulate concurrent edit_version bump -> 409 conflict
  await page.getByRole("button", { name: "Thông tin chung" }).click();
  await page.getByLabel("Tên bài học (tiếng Việt)").fill("Bản sửa gây xung đột");
  state.revisions[0]!.edit_version = 5;
  await page.getByRole("button", { name: "Lưu bản nháp" }).click();
  await expect(page.getByText("Xung đột dữ liệu")).toBeVisible();
  await page.getByRole("button", { name: "Tải lại" }).click();
  await expect(page.getByText(/bản lưu #5/)).toBeVisible();

  // Draft preview makes zero write API calls
  let writeCalled = false;
  page.on("request", (req) => {
    if (["POST", "PUT", "PATCH"].includes(req.method()) && req.url().includes("/api/")) {
      writeCalled = true;
    }
  });
  const revId = state.revisions[0]!.id;
  await page.goto(`/quan-tri/hoc-lieu/${revId}/xem-truoc`);
  await expect(page.getByText(/Đang xem trước bản nháp/)).toBeVisible();
  await page.getByRole("button", { name: /Kiểm tra thử/ }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Chấm thử cục bộ" }).click();
  await expect(page.getByText(/Kết quả thử:/)).toBeVisible();
  expect(writeCalled).toBe(false);
  await fit(page);
  await capture(page, "cms-preview-desktop");

  // Mobile 360px overflow check (wait for streamed content before measuring/capturing)
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/quan-tri/hoc-lieu");
  await expect(page.getByRole("heading", { name: "Kho học liệu" })).toBeVisible();
  await fit(page);
  await capture(page, "cms-catalog-mobile");
  await page.goto(`/quan-tri/hoc-lieu/${revId}/sua`);
  await expect(page.getByRole("button", { name: "Lưu bản nháp" })).toBeVisible();
  await fit(page);
  await capture(page, "cms-editor-mobile");

  // Published revision is immutable on /sua
  state.revisions[0]!.published_at = new Date().toISOString();
  await page.goto(`/quan-tri/hoc-lieu/${revId}/sua`);
  await expect(page.getByText(/không thể sửa trực tiếp/)).toBeVisible();
});

test("CMS · IME tiếng Nhật, mất kết nối/thử lại, chống nhấn đúp, Dark mode và 6 viewport", async ({ page }) => {
  state.role = "editor";
  await page.emulateMedia({ reducedMotion: "reduce" });
  await login(page);
  await page.setViewportSize({ width: 1366, height: 768 });

  // Create draft to edit
  await page.goto("/quan-tri/hoc-lieu/tao-moi");
  await page.getByLabel("Tên bài học (tiếng Việt)").fill("Kiểm thử đồng bộ CMS");
  await page.getByRole("button", { name: "Tạo bản nháp" }).click();
  await expect(page).toHaveURL(/\/quan-tri\/hoc-lieu\/[0-9a-f-]+\/sua\?tao=1$/);
  const revId = state.revisions[0]!.id;

  // Japanese IME composition inside dialogue input marks unsaved without prematurely submitting
  await page.getByRole("button", { name: "Hội thoại" }).click();
  const jaInput = page.getByLabel("Lời thoại tiếng Nhật").first();
  await jaInput.focus();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "こんにちは", selectionStart: 5, selectionEnd: 5 });
  await jaInput.dispatchEvent("keydown", { key: "Enter", isComposing: true, keyCode: 229 });
  await cdp.send("Input.insertText", { text: "こんにちは。" });
  await expect(page.getByText("Chưa lưu")).toBeVisible();

  // Offline abort -> shows Mất kết nối; reconnect + retry -> Đã lưu
  await page.route(`**/api/v1/admin/lessons/${revId}`, (route) =>
    route.request().method() === "PUT" ? route.abort("internetdisconnected") : route.continue(),
  );
  await page.getByRole("button", { name: "Lưu bản nháp" }).click();
  await expect(page.getByText("Mất kết nối", { exact: true })).toBeVisible();

  await page.unroute(`**/api/v1/admin/lessons/${revId}`);
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByText(/Đã lưu bản nháp \(bản lưu #2\)/)).toBeVisible();

  // Double-click guard: true synchronous double-click triggers exactly one PUT request
  let putCount = 0;
  await page.route(`**/api/v1/admin/lessons/${revId}`, async (route) => {
    if (route.request().method() === "PUT") {
      putCount += 1;
      await new Promise((r) => setTimeout(r, 600));
    }
    await route.continue();
  });
  await page.getByLabel("Lời thoại tiếng Nhật").first().fill("こんにちは。こんばんは。");
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((el) =>
      el.textContent?.includes("Lưu bản nháp"),
    );
    btn?.click();
    btn?.click();
  });
  await expect(page.getByText(/Đã lưu bản nháp \(bản lưu #3\)/)).toBeVisible();
  expect(putCount).toBe(1);
  await page.unroute(`**/api/v1/admin/lessons/${revId}`);

  // Dark mode screenshot + 6 viewports responsive check
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await capture(page, "cms-editor-dark");

  for (const [width, height] of [
    [1440, 900],
    [1366, 768],
    [768, 1024],
    [390, 844],
    [360, 800],
    [640, 400],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/quan-tri/hoc-lieu");
    await expect(page.getByRole("heading", { name: "Kho học liệu" })).toBeVisible();
    await fit(page);
    await page.goto(`/quan-tri/hoc-lieu/${revId}/sua`);
    await expect(page.getByRole("button", { name: "Lưu bản nháp" })).toBeVisible();
    await fit(page);
  }
});
