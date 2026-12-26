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

test("Thư viện · nhập SRT, tìm, đánh dấu, sửa và xuất VTT ở 360 px", async ({ page }) => {
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  const fit = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill("test@example.invalid");
  await by("Gửi liên kết đăng nhập").click();
  await expect(page.locator("h1")).toHaveText("Kiểm tra hộp thư");
  const inbox = await page.request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-hanami/oobCodes");
  await page.goto((await inbox.json()).oobCodes.at(-1).oobLink);
  await page.goto("/thu-vien");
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
