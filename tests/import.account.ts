import { test, expect, type Page, type Request } from "@playwright/test";
import ExcelJS from "exceljs";
import { readFile } from "node:fs/promises";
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
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.published = false;
  state.assets = [];
  state.revisions = state.revisions.slice(-1);
  state.revisions[0]!.published_at = null;
  state.revisions[0]!.withdrawn_at = null;
  state.revisions[0]!.edit_version = 1;
  contentStore.items.clear();
  contentStore.batches.clear();
  contentStore.links.clear();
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

const shot = async (page: Page, name: string) => {
  if (process.env.HANAMI_IMPORT_SHOTS === "1") {
    await page.screenshot({ path: `docs/preview/${name}.png`, fullPage: true });
  }
};

function makeTinyWav(): Buffer {
  const buf = Buffer.alloc(44);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(8000, 24);
  buf.writeUInt32LE(8000, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(0, 40);
  return buf;
}

async function switchLanguage(page: Page, language: string, locale: string) {
  await page.locator(".language-trigger").click();
  await page.getByRole("menuitemradio", { name: language }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
}

async function checkTranslatedIssues(page: Page) {
  await switchLanguage(page, "English", "en");
  const row = page.getByRole("row").filter({ hasText: "VOC-E2E-002" });
  await expect(row).toContainText("Level must be N5, N4, N3, N2 or N1.");
  await expect(row).toContainText("Choose N5, N4, N3, N2 or N1.");
  const csv = page.waitForEvent("download");
  await page.getByRole("button", { name: "Error report (.csv)" }).click();
  const text = await readFile(await (await csv).path(), "utf8");
  expect(text).toContain("How to fix");
  expect(text).toContain("Row 4 · level: Level must be N5, N4, N3, N2 or N1.");
  expect(text).toContain("VOC-E2E-002");
  await switchLanguage(page, "日本語", "ja");
  await expect(row).toContainText("レベルはN5、N4、N3、N2、N1のいずれかにしてください。");
  await expect(row).not.toContainText(/Cấp độ phải|Vui lòng chọn/);
  await expect(row.getByText("N6", { exact: true })).toBeVisible();
  const xlsx = page.waitForEvent("download");
  await page.getByRole("button", { name: "エラーレポート（.xlsx）" }).click();
  const report = new ExcelJS.Workbook();
  await report.xlsx.readFile(await (await xlsx).path());
  const sheet = report.getWorksheet("エラーレポート")!;
  expect(sheet.getCell("H1").text).toBe("修正方法");
  const cells = JSON.stringify(sheet.getSheetValues());
  expect(cells).toContain("4行目 · level：レベルはN5");
  expect(cells).toContain("N6");
  expect(cells).not.toContain("Cấp độ phải");
  await switchLanguage(page, "Tiếng Việt", "vi");
  await expect(row).toContainText("Cấp độ phải là N5");
}

async function buildSampleVocabXlsx(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("TuVung");
  ws.addRow(["sense_id", "surface", "reading", "gloss_vi", "part_of_speech", "level", "topic"]);
  ws.addRow(["EXAMPLE-VOC-00", "茶", "ちゃ", "trà mẫu", "noun", "N5", "Ăn uống"]);
  ws.addRow(["VOC-E2E-001", "水", "みず", "nước uống", "noun", "N5", "Ăn uống"]);
  ws.addRow(["VOC-E2E-002", "箸", "はし", "đôi đũa", "noun", "N6", "Ăn uống"]);
  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

test("IMP · khách và học viên bị chặn ở toàn bộ API và trang Kho học liệu mới", async ({ page }) => {
  expect((await page.request.get("/api/v1/admin/content/overview")).status()).toBe(401);
  expect((await page.request.get("/api/v1/admin/content")).status()).toBe(401);
  expect((await page.request.get("/api/v1/admin/content/imports")).status()).toBe(401);
  expect((await page.request.get("/api/v1/admin/content/templates/vocabulary?format=xlsx")).status()).toBe(401);
  expect((await page.request.get("/api/v1/admin/assets/match")).status()).toBe(401);

  await login(page);
  expect((await page.request.get("/api/v1/admin/content/overview")).status()).toBe(403);
  expect((await page.request.get("/api/v1/admin/content")).status()).toBe(403);
  expect((await page.request.post("/api/v1/admin/content/export", { data: { format: "csv", scope: "type", item_type: "vocabulary" } })).status()).toBe(403);
  expect((await page.request.get("/api/v1/admin/assets/match")).status()).toBe(403);

  for (const route of ["/quan-tri/hoc-lieu/thu-vien", "/quan-tri/hoc-lieu/nhap", "/quan-tri/hoc-lieu/lich-su-nhap", "/quan-tri/hoc-lieu/tai-nguyen"]) {
    await page.goto(route);
    await expect(page.locator("h1")).toContainText("Không tìm thấy");
  }
});

test("IMP · luồng đầy đủ Admin/Editor: Wizard XLSX + sửa lỗi inline + tìm nuoc->nước + export + Picker + Batch Media + Undo + responsive/dark", async ({
  page,
}) => {
  state.role = "admin";
  await login(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  test.setTimeout(75_000);
  // 1. Overview page preserves legacy buttons & shows real overview counts
  await page.goto("/quan-tri/hoc-lieu");
  await expect(page.getByRole("link", { name: "Tạo bài nháp mới" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nhập tệp JSON" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Tổng quan Kho học liệu" })).toBeVisible();
  await fit(page);
  await shot(page, "imp-overview");

  // 2. 5-step Import Wizard with real XLSX (1 example skipped, 1 valid, 1 invalid N6 fixed inline)
  await page.goto("/quan-tri/hoc-lieu/nhap");
  await page.getByRole("button", { name: "Tiếp tục tải tệp" }).click();
  const limit = process.env.VERCEL === "1" ? 4 : 10;
  let sent = false;
  page.on("request", request => {
    if (request.url().endsWith("/admin/content/import/parse")) sent = true;
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: "too-large.csv", mimeType: "text/csv", buffer: Buffer.alloc(limit * 1024 * 1024 + 1),
  });
  await expect(page.getByRole("alert").filter({ hasText: `Tệp vượt giới hạn ${limit} MB` })).toBeVisible();
  await switchLanguage(page, "English", "en");
  await expect(page.getByRole("alert").filter({ hasText: "The file exceeds " + limit + " MB" })).toBeVisible();
  await switchLanguage(page, "日本語", "ja");
  await expect(page.getByRole("alert").filter({ hasText: "上限の" + limit + " MB" })).toBeVisible();
  await switchLanguage(page, "Tiếng Việt", "vi");
  expect(sent).toBe(false);
  const xlsxBuf = await buildSampleVocabXlsx();
  await page.locator('input[type="file"]').setInputFiles({
    name: "hanami-e2e-vocab.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: xlsxBuf,
  });

  // Step 3: Mapping
  await expect(page.getByRole("heading", { name: "Ánh xạ cột dữ liệu" })).toBeVisible();
  await page.getByPlaceholder("Tên lưu cấu hình ánh xạ…").fill("Mẫu E2E");
  await page.getByRole("button", { name: "Lưu ánh xạ" }).click();
  await expect(page.getByRole("status")).toContainText("Mẫu E2E");
  await page.getByRole("button", { name: /Kiểm tra & xem trước/ }).click();

  // Step 4: Validation catches N6 & skips EXAMPLE row
  await expect(page.locator('tr[data-status="error"]').getByText("N6", { exact: true })).toBeVisible();
  await shot(page, "imp-wizard");
  await checkTranslatedIssues(page);
  await page.getByRole("button", { name: "Sửa nhanh dòng 4" }).click();
  const levelInput = page.locator("label", { hasText: "level" }).locator("input");
  await levelInput.fill("N5");
  await page.getByRole("button", { name: "Lưu & kiểm tra lại" }).click();
  await expect(page.getByText("Không phát hiện lỗi.").first()).toBeVisible();
  await page.getByRole("button", { name: /Tiếp tục xác nhận/ }).click();

  // Step 5: Commit
  await page.getByRole("button", { name: "Xác nhận nhập bản nháp" }).click();
  await expect(page.getByRole("heading", { name: /Hoàn tất lần nhập IMP-/ })).toBeVisible();
  const batchText = await page.locator("h2", { hasText: "Hoàn tất lần nhập" }).innerText();
  const batchCode = batchText.match(/IMP-[A-Z0-9]+/)?.[0] ?? "";
  expect(batchCode).toMatch(/^IMP-/);

  // Verify API idempotency replay never creates duplicates
  expect(contentStore.items.size).toBe(2);

  // 3. Library search accent-insensitive ("nuoc" -> "nước"), IME safety, detail dialog & export
  await page.goto("/quan-tri/hoc-lieu/thu-vien");
  await expect(page.getByText("VOC-E2E-001")).toBeVisible();
  const searchBox = page.getByPlaceholder(/nuoc → nước/);
  await searchBox.fill("nuoc");
  await expect(page.getByText("VOC-E2E-001")).toBeVisible();
  await expect(page.getByText("VOC-E2E-002")).toBeHidden();
  await searchBox.fill("");
  await expect(page.getByText("VOC-E2E-002")).toBeVisible();
  await fit(page);
  await shot(page, "imp-library");

  // Detail modal
  await page.getByRole("button", { name: "Xem chi tiết VOC-E2E-001" }).click();
  await expect(page.getByText(/Lịch sử phiên bản/)).toBeVisible();
  await page.getByRole("button", { name: "Đóng" }).first().click();

  // Export CSV/XLSX endpoint check (sanitized)
  const expRes = await page.request.post("/api/v1/admin/content/export", {
    data: { format: "csv", scope: "type", item_type: "vocabulary" },
  });
  expect(expRes.status()).toBe(200);
  expect(await expRes.text()).toContain("VOC-E2E-001");

  // 4. Batch Media upload + duplicate prevention + match & link
  // The server renders the file input before React has attached its change handler.
  const initialMatches = page.waitForResponse("**/api/v1/admin/assets/match");
  await page.goto("/quan-tri/hoc-lieu/tai-nguyen");
  expect((await initialMatches).ok()).toBe(true);
  const wav = makeTinyWav();
  await page.locator('input[type="file"]').setInputFiles({
    name: "VOC-E2E-001.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await page.getByRole("button", { name: /Tải lên \(1 tệp\)/ }).click();
  await expect(page.getByText("Đã tải lên kho Storage.")).toBeVisible();
  await expect(page.getByText("Gợi ý khớp theo mã học liệu")).toBeVisible();
  await shot(page, "imp-assets");
  await page.getByLabel(/VOC-E2E-001\.wav/).check();
  await page.getByRole("button", { name: /Gắn đã chọn/ }).click();
  await expect(page.getByRole("status")).toContainText("Đã gắn 1 tài nguyên");

  // Duplicate upload refuses overwrite
  await page.locator('input[type="file"]').setInputFiles({
    name: "VOC-E2E-001.wav",
    mimeType: "audio/wav",
    buffer: wav,
  });
  await page.getByRole("button", { name: /Tải lên \(1 tệp\)/ }).click();
  await expect(page.getByText("Trùng tên")).toBeVisible();

  // 5. LessonEditor Library Picker
  await page.goto(`/quan-tri/hoc-lieu/${state.draftId}/sua`);
  await page.getByRole("button", { name: "Từ vựng" }).click();
  await page.getByRole("button", { name: "Chọn từ Kho học liệu" }).click();
  await page.getByRole("checkbox", { name: /VOC-E2E-001/ }).check();
  await page.getByRole("button", { name: "Chèn vào bài học" }).click();
  const inserted = page.locator("#vocab-VOC-E2E-001");
  await expect(inserted).toBeVisible();
  // Examples are optional in the library but required inside a lesson.
  await inserted.getByLabel("Ví dụ tiếng Nhật").fill("水をください。");
  await inserted.getByLabel("Dịch ví dụ tiếng Việt").fill("Cho tôi xin nước.");

  // A single versioned request owns both the revision and its selected source.
  const requests: Request[] = [];
  page.on("request", req => {
    if (req.method() === "PUT") requests.push(req);
  });
  await page.getByRole("button", { name: "Lưu bản nháp" }).click();
  await expect(page.getByText(/Đã lưu bản nháp \(bản lưu/)).toBeVisible();
  expect(requests.map(req => new URL(req.url()).pathname)).toEqual(["/api/v1/admin/lessons/" + state.draftId]);
  const submitted = requests[0]!.postDataJSON();
  expect(submitted.picked_items).toHaveLength(1);
  const picked = contentStore.items.get(submitted.picked_items[0].item_id)!;
  expect(submitted.picked_items[0].version).toBe(picked.version);
  expect(picked.code).toBe("VOC-E2E-001");
  await page.reload();
  await page.getByRole("button", { name: "Từ vựng" }).click();
  await expect(inserted.getByLabel("Ví dụ tiếng Nhật")).toHaveValue("水をください。");

  // 6. Editor cannot undo import batch (403); Admin can preview the conflict.
  const batchId = [...contentStore.batches.values()][0]!.id;
  state.role = "editor";
  expect((await page.request.post(`/api/v1/admin/content/imports/${batchId}/undo`, { data: { reason: "Thử bằng editor" } })).status()).toBe(403);

  state.role = "admin";
  await page.goto("/quan-tri/hoc-lieu/lich-su-nhap");
  await expect(page.getByText(batchCode)).toBeVisible();
  await shot(page, "imp-history");

  // Note: item VOC-E2E-001 was edited when linking audio (version 1 -> 2), so preview honestly shows blocker
  await page.getByRole("button", { name: `Hoàn tác ${batchCode}` }).click();
  await expect(page.getByText("Không thể hoàn tác vì có điều kiện chặn")).toBeVisible();
  await page.getByRole("button", { name: "Đóng" }).first().click();

  // Responsive & Dark mode check + screenshots
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/quan-tri/hoc-lieu/thu-vien");
  await fit(page);
  await shot(page, "imp-mobile-360");

  for (const vp of [
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1366, height: 768 },
  ]) {
    await page.setViewportSize(vp);
    await fit(page);
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => localStorage.setItem("theme", "dark"));
  await page.goto("/quan-tri/hoc-lieu/thu-vien");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await shot(page, "imp-dark");
});

test("IMP · Admin hoàn tác thành công lô chưa bị chỉnh sửa, phát hiện xung đột 409 & kiểm tra zoom 200%", async ({
  page,
}) => {
  state.role = "admin";
  await login(page);

  // Commit 1 batch via API (idempotent replay verified too)
  const payload = {
    entity_type: "vocabulary",
    idempotency_key: "e2e-undo-clean-001",
    source_format: "csv",
    file_name: "clean.csv",
    duplicate_strategy: "skip",
    total_rows: 1,
    rows: [
      {
        row_number: 2,
        code: "VOC-UNDO-01",
        level: "N5",
        topic: "Giao tiếp",
        primary_text: "花",
        reading_text: "はな",
        meaning_vi: "hoa",
        search_text: "花 はな hoa",
        content_hash: "a".repeat(64),
        data: { part_of_speech: "noun" },
        source: "Tự biên soạn cho Hanami",
      },
    ],
  };
  const c1 = await page.request.post("/api/v1/admin/content/import/commit", { data: payload });
  expect(c1.status()).toBe(200);
  const b1 = (await c1.json()) as { batch_id: string; batch_code: string; replayed: boolean };
  expect(b1.replayed).toBe(false);

  const c2 = await page.request.post("/api/v1/admin/content/import/commit", { data: payload });
  const b2 = (await c2.json()) as { batch_code: string; replayed: boolean };
  expect(b2.replayed).toBe(true);
  expect(b2.batch_code).toBe(b1.batch_code);

  // 409 optimistic lock conflict on stale edit
  const item = [...contentStore.items.values()][0]!;
  const conflictRes = await page.request.put(`/api/v1/admin/content/${item.id}`, {
    data: {
      expected_version: 99,
      item_type: "vocabulary",
      code: item.code,
      level: "N5",
      topic: "Giao tiếp",
      primary_text: "花",
      reading_text: "はな",
      meaning_vi: "hoa (sửa cũ)",
      data: { part_of_speech: "noun" },
    },
  });
  expect(conflictRes.status()).toBe(409);

  // Simulate an interrupted batch in the history view. SQL tests exercise real chunk ordering.
  contentStore.batches.get(b1.batch_id)!.status = "processing";
  state.role = "editor";
  expect((await page.request.post(`/api/v1/admin/content/imports/${b1.batch_id}/stop`)).status()).toBe(403);
  state.role = "admin";
  await page.goto("/quan-tri/hoc-lieu/lich-su-nhap");
  await expect(page.getByRole("button", { name: `Hoàn tác ${b1.batch_code}` })).toHaveCount(0);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: `Dừng nhập ${b1.batch_code}` }).click();
  await expect(page.getByRole("status")).toContainText("Đã dừng đợt nhập");
  await expect(page.getByRole("button", { name: `Hoàn tác ${b1.batch_code}` })).toBeVisible();
  expect(item.status).toBe("draft");

  // Undo batch via UI
  await page.goto("/quan-tri/hoc-lieu/lich-su-nhap");
  await page.getByRole("button", { name: `Hoàn tác ${b1.batch_code}` }).click();
  await expect(page.getByText(/Sẽ lưu trữ \(mục tạo mới\): 1/)).toBeVisible();
  await page.getByLabel(/Lý do hoàn tác/).fill("Hoàn tác kiểm thử E2E");
  await page.getByRole("button", { name: "Xác nhận hoàn tác" }).click();
  await expect(page.getByRole("status")).toContainText("lưu trữ 1 mục mới");

  // Verify item archived
  expect(contentStore.items.get(item.id)?.status).toBe("archived");

  // Check ~200% zoom equivalent (640px logical width) has no horizontal overflow
  await page.setViewportSize({ width: 640, height: 800 });
  await page.goto("/quan-tri/hoc-lieu/thu-vien");
  await fit(page);
});
