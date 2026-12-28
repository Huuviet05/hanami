import { test, expect, type Page } from "@playwright/test";
import { fixture } from "./fixtures/auth-server";

const { state, server, contentStore } = fixture();

test.beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(3211, "127.0.0.1", resolve));
});
test.afterAll(() => {
  server.close();
});
test.beforeEach(() => {
  state.role = "learner";
  state.active = false;
  state.activeOther = false;
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.otherProfile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.published = true;
  state.assets = [];
  state.wordSetIsolation = true;
  state.cards.enableSharedMode();
  state.cardsOther.enableSharedMode();
  contentStore.resetAll();
});

async function loginAs(page: Page, email: string) {
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi liên kết đăng nhập" }).click();
  await expect(page.locator("h1")).toHaveText("Kiểm tra hộp thư");
  const inbox = await page.request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-hanami/oobCodes");
  const codes = await inbox.json();
  const latest = [...codes.oobCodes].reverse().find((c: { email: string }) => c.email === email);
  await page.goto(new URL(latest.oobLink).href);
}

const sampleJson = [
  {
    word_code: "hn-test-hashi-1",
    sense_id: "HNTEST-BRIDGE-01",
    surface: "橋",
    reading: "はし",
    gloss_vi: "cây cầu",
    part_of_speech: "noun",
    level: "N3",
    topic: "Giao thông",
    example_ja: "橋を渡ります。",
    example_vi: "Tôi đi qua cầu.",
    source: "Hanami (kiểm thử E2E)",
    collection_name: "Hanami kiểm thử",
    edition: "1",
    unit_number: "1",
    group_name: "Danh từ A",
    lesson_number: "1",
    source_order: "1",
  },
  {
    word_code: "hn-test-hashi-2",
    sense_id: "HNTEST-CHOP-01",
    surface: "箸",
    reading: "はし",
    gloss_vi: "đôi đũa",
    part_of_speech: "noun",
    level: "N3",
    topic: "Ăn uống",
    example_ja: "箸を使います。",
    example_vi: "Tôi dùng đũa.",
    source: "Hanami (kiểm thử E2E)",
    collection_name: "Hanami kiểm thử",
    edition: "1",
    unit_number: "1",
    group_name: "Danh từ A",
    lesson_number: "1",
    source_order: "2",
  },
];

test("WORD-SETS · nhập nháp ẩn với người học, nhập lại không trùng, duyệt/xuất bản, 2 tài khoản A/B cách ly, tìm kiếm và 360px", async ({
  page,
  browser,
}) => {
  // 0. Học giáo trình không cần tài khoản. API tiến độ và bài bổ sung vẫn cần phiên.
  expect((await page.request.get("/api/v1/word-sets")).status()).toBe(401);
  await page.goto("/bo-tu-vung");
  await expect(page.getByRole("heading", { name: "Từ vựng Nhật – Việt" })).toBeVisible();
  await page.goto("/bo-tu-vung/bo-sung");
  await expect(page).toHaveURL(/\/dang-nhap/);

  // 1. Admin nhập bộ từ qua trình nhập /quan-tri/hoc-lieu/nhap
  state.role = "admin";
  await loginAs(page, "test@example.invalid");
  await page.goto("/quan-tri/hoc-lieu/nhap");
  await page.getByRole("button", { name: "Tiếp tục tải tệp" }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "hanami-wordset-test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(sampleJson)),
  });
  await expect(page.getByRole("heading", { name: "Ánh xạ cột dữ liệu" })).toBeVisible();
  await page.getByRole("button", { name: /Kiểm tra & xem trước/ }).click();
  await page.getByRole("button", { name: /Tiếp tục xác nhận/ }).click();
  await page.getByRole("button", { name: "Xác nhận nhập bản nháp" }).click();
  await expect(page.getByRole("heading", { name: /Hoàn tất lần nhập IMP-/ })).toBeVisible();
  expect(contentStore.items.size).toBe(2);
  expect(contentStore.placements.length).toBe(2);

  // 2. Nhập lại lần 2 không tăng số nghĩa lẫn số vị trí
  await page.goto("/quan-tri/hoc-lieu/nhap");
  await page.getByRole("button", { name: "Tiếp tục tải tệp" }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "hanami-wordset-test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(sampleJson)),
  });
  await expect(page.getByRole("heading", { name: "Ánh xạ cột dữ liệu" })).toBeVisible();
  await page.getByRole("button", { name: /Kiểm tra & xem trước/ }).click();
  await page.getByRole("button", { name: /Tiếp tục xác nhận/ }).click();
  await page.getByRole("button", { name: "Xác nhận nhập bản nháp" }).click();
  await expect(page.getByRole("heading", { name: /Hoàn tất lần nhập IMP-/ })).toBeVisible();
  expect(contentStore.items.size).toBe(2);
  expect(contentStore.placements.length).toBe(2);

  // 3. Bản nháp KHÔNG hiển thị cho người học
  await page.goto("/bo-tu-vung/bo-sung");
  await page.getByRole("tab", { name: /N3/ }).click();
  await expect(page.getByText("Chưa có bộ từ vựng N3 đã xuất bản")).toBeVisible();

  // 4. Admin duyệt nội dung, xác nhận quyền và xuất bản tại /quan-tri/hoc-lieu/thu-vien
  await page.goto("/quan-tri/hoc-lieu/thu-vien");
  await page.getByLabel("Chọn tất cả dòng trên trang").check();
  await expect(page.locator('.lib-table tr[data-selected="true"]')).toHaveCount(2);
  await page.locator(".language-trigger").click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "Review content" })).toBeVisible();
  await expect(page.getByLabel("Select all rows on this page")).toBeChecked();
  await page.locator(".language-trigger").click();
  await page.getByRole("menuitemradio", { name: "Tiếng Việt" }).click();
  await expect(page.locator('.lib-table tr[data-selected="true"]')).toHaveCount(2);
  await page.getByRole("button", { name: "Duyệt nội dung" }).click();
  await expect(page.getByText(/Đã đánh dấu đã duyệt nội dung/)).toBeVisible();

  await page.getByLabel("Chọn tất cả dòng trên trang").check();
  await page.getByRole("button", { name: "Xác nhận quyền" }).click();
  const rightsDialog = page.getByRole("dialog");
  await rightsDialog.getByLabel("Căn cứ quyền sử dụng").fill("Nội dung tự biên soạn trong kiểm thử E2E");
  await rightsDialog.getByRole("button", { name: "Xác nhận quyền", exact: true }).click();
  await expect(page.getByText(/Đã xác nhận quyền sử dụng/)).toBeVisible();

  await page.getByLabel("Chọn tất cả dòng trên trang").check();
  await page.getByRole("button", { name: "Xuất bản" }).click();
  await expect(page.getByText(/Đã xuất bản 2 mục \(2 vị trí bộ từ vựng\)/)).toBeVisible();

  // 5. Tài khoản A mở /bo-tu-vung: đúng thứ tự cấp N5->N4->N3->N2->N1, lật thẻ, thiếu âm thanh, Lưu từ (trùng giữ nguyên)
  await page.goto("/bo-tu-vung");
  await expect(page.getByRole("heading", { name: "Từ vựng Nhật – Việt" })).toBeVisible();
  await page.getByRole("link", { name: "Bài bổ sung" }).click();
  await expect(page.getByRole("tab")).toHaveCount(5);
  const tabs = await page.getByRole("tab").allTextContents();
  expect(tabs.map((t) => t.trim().slice(0, 2))).toEqual(["N5", "N4", "N3", "N2", "N1"]);

  // Tìm kiếm bằng chữ Nhật, kana và tiếng Việt không dấu
  const searchInput = page.getByPlaceholder(/Tìm theo Kanji/);
  await searchInput.fill("箸");
  await expect(page.getByText("1 kết quả")).toBeVisible();
  await searchInput.fill("はし");
  await expect(page.getByText("2 kết quả")).toBeVisible();
  await searchInput.fill("cay cau");
  await expect(page.getByText("1 kết quả")).toBeVisible();
  await searchInput.fill("");

  await page.getByRole("tab", { name: /N3/ }).click();
  await expect(page.getByText("Hanami kiểm thử · N3")).toBeVisible();
  await page.getByRole("button", { name: /Học ngay/ }).click();
  await expect(page.getByText("Thẻ 1/2")).toBeVisible();
  await expect(page.locator('[lang="ja"]').first()).toBeVisible();
  await expect(page.getByText("cây cầu")).toBeHidden();

  // Kiểm tra vùng chạm >= 44x44px cho các nút học chính
  for (const label of ["Trước", "Lật thẻ", "Sau", "Lưu từ"]) {
    const box = await page.getByRole("button", { name: label, exact: true }).boundingBox();
    expect(box, `Nút ${label}`).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }

  // Enter khi đang ghép chữ IME không được lật thẻ
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }));
  });
  await expect(page.getByText("cây cầu")).toBeHidden();

  // Bàn phím ArrowRight -> chuyển thẻ 2/2, Space -> lật thẻ, ArrowLeft -> quay lại thẻ 1/2
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Thẻ 2/2")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Thẻ 1/2")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByText("cây cầu")).toBeVisible();
  await expect(page.getByText("Chưa có âm thanh")).toBeVisible();

  // Mở bộ chung & lật thẻ KHÔNG được tự thêm thẻ vào /bo-the hay hàng ôn /on-the
  await page.goto("/bo-the");
  await expect(page.getByText("Bộ này chưa có thẻ")).toBeVisible();
  await page.goto("/on-the?all=1");
  await expect(page.getByText("Bạn đã ôn hết thẻ đến hạn")).toBeVisible();

  // Quay lại học tiếp, bấm "Lưu từ" vào FSRS & kiểm tra trùng
  await page.goto("/bo-tu-vung/bo-sung");
  await page.getByRole("button", { name: /Học tiếp/ }).click();
  await page.getByRole("button", { name: "Xem đáp án" }).click();
  await page.getByRole("button", { name: "Lưu từ" }).click();
  await page.getByRole("button", { name: "Lưu thẻ" }).click();
  await expect(page.getByText(/Đã lưu 1 thẻ/)).toBeVisible();

  await page.getByRole("button", { name: "Lưu từ" }).click();
  await page.getByRole("button", { name: "Lưu thẻ" }).click();
  await expect(page.getByText("Đã có thẻ này")).toBeVisible();
  await page.keyboard.press("Escape");

  // Tài khoản A chấm thẻ vừa lưu trong /on-the (chỉ chấm sau khi lật)
  await page.goto("/on-the?all=1");
  await expect(page.getByText("橋")).toBeVisible();
  await page.getByRole("button", { name: "Xem đáp án" }).click();
  await page.getByRole("button", { name: /^Nhớ/ }).click();
  await expect(page.getByText(/Đang chờ lượt ôn tiếp theo|Bạn đã ôn hết thẻ đến hạn/)).toBeVisible();

  // Kiểm tra di động 360px và khung tương đương 200% (640x400) không tràn ngang
  await page.goto("/bo-tu-vung/bo-sung");
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => innerWidth >= document.documentElement.scrollWidth)).toBe(true);
  await page.setViewportSize({ width: 640, height: 400 });
  expect(await page.evaluate(() => innerWidth >= document.documentElement.scrollWidth)).toBe(true);

  // 6. Tài khoản B (browser context riêng): thấy cùng bộ đã xuất bản với tiến độ 0%, /bo-the và /on-the không bị ảnh hưởng bởi A, bị chặn RBAC workflow
  const contextB = await browser.newContext();
  const pageB = await contextB.newPage();
  await loginAs(pageB, "other@example.invalid");
  expect(
    (
      await pageB.request.post("/api/v1/admin/content/workflow", {
        data: { action: "publish", ids: [...contentStore.items.keys()] },
      })
    ).status(),
  ).toBe(403);

  await pageB.goto("/bo-tu-vung/bo-sung");
  await pageB.getByRole("tab", { name: /N3/ }).click();
  await expect(pageB.getByText("Đã xem 0/2 · Đã lưu 0", { exact: true })).toBeVisible();
  await pageB.goto("/bo-the");
  await expect(pageB.getByText("Bộ này chưa có thẻ")).toBeVisible();
  await pageB.goto("/on-the?all=1");
  await expect(pageB.getByText("Bạn đã ôn hết thẻ đến hạn")).toBeVisible();
  await contextB.close();
});
