import { test, expect, type Page } from "@playwright/test";
import { fixture } from "./fixtures/auth-server";
import { cardFixture } from "./fixtures/cards";
import { quizFixture } from "./fixtures/quiz";

const { state, server } = fixture();

test.beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(3211, "127.0.0.1", resolve));
});
test.afterAll(() => {
  server.close();
});
test.beforeEach(() => {
  state.cards = cardFixture();
  state.quiz = quizFixture();
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.role = "learner";
  state.active = false;
  state.activeOther = false;
  state.published = true;
  state.graded = false;
  state.progress = { step: 0, positions: {}, version: 0, opened: null, seen: [] };
  state.removed = false;
  state.pulses = 0;
  state.dueReviewCount = 0;
  state.deletedEmails = new Set();
  state.contentReports = [];
  state.auditLog = [];
  state.opsCounters = new Map();
  state.opsIncidents = [];
  state.deletionRequests = new Map();
  state.simulateQuizSubmit503 = false;
  state.analyticsFixture = null;
});

async function login(page: Page, email = "test@example.invalid") {
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi liên kết đăng nhập" }).click();
  await expect(page.locator("h1")).toHaveText("Kiểm tra hộp thư");
  const inbox = await page.request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-hanami/oobCodes");
  const codes = await inbox.json();
  const latest = [...codes.oobCodes].reverse().find((c: { email: string }) => c.email === email);
  expect(latest.requestType).toBe("EMAIL_SIGNIN");
  await page.goto(new URL(latest.oobLink).href);
}

const fit = async (page: Page) =>
  expect(await page.evaluate(() => innerWidth >= document.documentElement.scrollWidth)).toBe(true);

const capture = async (page: Page, name: string) => {
  if (process.env.HANAMI_ARTIFACTS) {
    await page.screenshot({ path: `${process.env.HANAMI_ARTIFACTS}/${name}.png`, fullPage: true });
  }
};

test("PLN-01 & PLN-05 · ưu tiên Ôn 8 thẻ, hiển thị 18/15 phút vượt mục tiêu và cập nhật CTA", async ({ page }) => {
  state.dueReviewCount = 8;
  state.pulses = 18 * 60;
  state.progress.version = 1;
  await login(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.getByRole("link", { name: "Ôn 8 thẻ" }).first()).toBeVisible();
  await expect(page.getByText(/Vượt mục tiêu \+3 phút/)).toBeVisible();
  await expect(page.getByText("18").first()).toBeVisible();
  await expect(page.getByText("/ 15 phút")).toBeVisible();
  await fit(page);
  await capture(page, "e-dashboard-desktop");

  // Clear due cards -> CTA falls back to open lesson.
  state.dueReviewCount = 0;
  await page.reload();
  await expect(page.getByRole("link", { name: "Học tiếp Bài kiểm thử" }).first()).toBeVisible();

  // Mobile 360px dashboard screenshot.
  await page.setViewportSize({ width: 360, height: 800 });
  await fit(page);
  await capture(page, "e-dashboard-mobile");

  // Empty published bank -> honest empty state without fake numbers.
  state.published = false;
  state.progress.version = 0;
  await page.reload();
  await expect(page.getByText("Chưa có bài N5 được xuất bản.")).toBeVisible();
  await fit(page);
});

test("ERR-05 · thống kê có trọng số 1/2 + 8/8 = 9/10 (90%) và trạng thái trống", async ({ page }) => {
  state.analyticsFixture = {
    available_filters: { skills: ["vocab", "particle"], topics: ["Ăn uống"] },
    cohorts: {
      first_attempt_items: 10,
      retry_items: 1,
      hinted_items: 0,
      excluded_technical: 1,
      excluded_cancelled: 0,
    },
    by_skill: [
      { skill: "particle", correct: 1, wrong: 1, blank: 0, total: 2, percent: 50 },
      { skill: "vocab", correct: 8, wrong: 0, blank: 0, total: 8, percent: 100 },
    ],
    by_topic: [{ topic: "Ăn uống", correct: 9, total: 10, percent: 90 }],
    by_mode: [{ mode: "quick", correct: 9, total: 10, percent: 90 }],
    trend_days: [
      { day: "2026-12-25", correct: 1, total: 2, percent: 50 },
      { day: "2026-12-26", correct: 8, total: 8, percent: 100 },
    ],
    flashcards: { reviews_in_range: 5, remembered_in_range: 4, retention_percent: 80 },
    study_seconds: 1080,
  };

  await login(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/thong-ke");
  await expect(page.getByText("90%").first()).toBeVisible();
  await expect(page.getByText("Tỷ lệ chính xác (9/10)")).toBeVisible();
  await expect(page.getByText(/Đã loại: 1 lỗi kỹ thuật/)).toBeVisible();
  for (const [selector, axis] of [[".skill-bar-fill", "width"], [".trend-bar", "height"]] as const) {
    const bars = page.locator(selector);
    await expect(bars.first()).toHaveCSS("transition-property", "transform");
    const sizes = await bars.evaluateAll(
      (items, dimension) => items.map((bar) => bar.getBoundingClientRect()[dimension]),
      axis,
    );
    expect(sizes[1]).toBeGreaterThan(0);
    expect(sizes[0] / sizes[1]).toBeCloseTo(0.5);
  }

  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await fit(page);
  await capture(page, "e-analytics-dark");

  await page.getByLabel("Loại hoạt động").selectOption("kana");
  await expect(page.getByRole("heading", { name: "Chưa có dữ liệu" })).toBeVisible();
});

test("CMS-06 & CMS-07 · báo lỗi không lộ email, quản trị xử lý, đính chính và thu hồi phiên bản", async ({
  page,
}) => {
  await login(page);
  await page.goto("/bai-hoc");
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await page.getByRole("button", { name: "Báo lỗi học liệu" }).click();
  const dialog = page.getByRole("dialog", { name: "Báo lỗi học liệu" });
  await dialog.getByLabel("Mô tả bổ sung (tùy chọn)").fill("Kiểm tra cách đọc câu thoại.");
  await dialog.getByRole("button", { name: "Gửi báo lỗi" }).click();
  await expect(dialog.getByText(/RP-/)).toBeVisible();
  expect(JSON.stringify(state.contentReports)).not.toContain("test@example.invalid");

  // Learner cannot access admin report or health routes.
  await page.goto("/quan-tri/bao-loi");
  await expect(page.locator("h1")).toContainText("Không tìm thấy");
  expect((await page.request.get("/api/v1/admin/health")).status()).toBe(403);

  // Switch to admin to resolve report, create correction draft, and withdraw revision.
  state.role = "admin";
  await page.goto("/quan-tri/bao-loi");
  await expect(page.getByText(/RP-/)).toBeVisible();
  await page.getByLabel("Cập nhật trạng thái").selectOption("resolved");
  await page.getByLabel("Phản hồi xử lý").fill("Đã tiếp nhận và tạo bản đính chính.");
  await page.getByRole("button", { name: "Lưu xử lý" }).click();
  await expect(page.getByText("Đã lưu", { exact: true })).toBeVisible();

  await page.goto("/quan-tri/hoc-lieu/" + state.draftId);
  await page.getByLabel("Lý do đính chính").fill("Đính chính cách đọc theo báo lỗi.");
  await page.getByRole("button", { name: "Tạo bản nháp mới" }).click();
  await expect(page.getByText(/Đã tạo bản nháp đính chính mới/)).toBeVisible();

  await page.getByLabel("Lý do thu hồi").fill("Ẩn khẩn cấp để kiểm tra chuyên môn.");
  await page.getByRole("checkbox", { name: /Tôi xác nhận thu hồi phiên bản/ }).check();
  await page.getByRole("button", { name: "Thực hiện thu hồi" }).click();
  await expect(page.getByText(/Đã ẩn khẩn cấp phiên bản này/)).toBeVisible();
});

test("OPS-02, OPS-03 & OPS-08 · lỗi chấm bài sinh mã INC-…, trang giám sát tra cứu không lộ PII", async ({
  page,
}) => {
  state.simulateQuizSubmit503 = true;
  await login(page);
  await page.goto("/luyen-tap");
  await page.getByRole("button", { name: "Bắt đầu (7 câu)" }).click();
  await page.getByRole("button", { name: "Làm 7 câu hiện có" }).click();
  await expect(page).toHaveURL(/\/luyen-tap\/[0-9a-f-]+$/);
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByText(/Chưa xác nhận kết quả/)).toBeVisible();
  await expect(page.getByText(/Mã hỗ trợ: INC-/).first()).toBeVisible();

  const code = state.opsIncidents[0]!.incident_code;
  expect(JSON.stringify(state.opsIncidents)).not.toContain("test@example.invalid");

  state.role = "admin";
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/quan-tri/he-thong");
  await expect(page.getByText(/Cảnh báo vượt ngưỡng lỗi/)).toBeVisible();
  await page.getByPlaceholder("Tìm mã INC-…").fill(code);
  await expect(page.getByText(code)).toBeVisible();
  await expect(page.getByText(/Chưa ghi nhận bản sao lưu tự động/)).toBeVisible();
  await fit(page);
  await capture(page, "e-health-admin");
});

test("OPS-06 · chỉ báo 24 giờ, lỗi làm mới và phục hồi trên khung 360 px", async ({ page }) => {
  await login(page);
  state.role = "admin";
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/quan-tri/he-thong");
  const refresh = page.getByRole("button", { name: "Làm mới" });
  let status = "stale";
  await page.route("**/api/v1/admin/health?*", async (route) => {
    if (status === "offline") return route.fulfill({ status: 503 });
    const response = await route.fetch();
    const payload = await response.json();
    payload.backup.stale = status === "stale";
    payload.backup.last_success_at = new Date(Date.now() - (payload.backup.stale ? 25 : 1) * 3600000).toISOString();
    return route.fulfill({ response, json: payload });
  });
  await refresh.click();
  await expect(page.getByText("Bản đầy đủ đã quá 24 giờ")).toBeVisible();
  await fit(page);
  status = "ok";
  await refresh.click();
  await expect(page.getByText("Có bản đầy đủ trong 24 giờ")).toBeVisible();
  status = "offline";
  await refresh.click();
  await expect(page.getByText("Chưa xác minh trạng thái mới nhất")).toBeVisible();
  await expect(page.getByText("Có bản đầy đủ trong 24 giờ")).toHaveCount(0);
  await expect(page.getByText(/Không có cảnh báo vượt ngưỡng lỗi/)).toHaveCount(0);
  await fit(page);
  await capture(page, "ops06-offline");
  status = "ok";
  await refresh.click();
  await expect(page.getByText("Có bản đầy đủ trong 24 giờ")).toBeVisible();

  // Diagnostic warnings & recent_runs rendering on 360px and desktop
  await page.route("**/api/v1/admin/health?*", async (route) => {
    const response = await route.fetch();
    const payload = await response.json();
    const now = Date.now();
    payload.backup = {
      last_success_at: new Date(now - 2 * 3600000).toISOString(),
      last_success_checksum: "a".repeat(64),
      last_verified_at: new Date(now - 26 * 3600000).toISOString(),
      last_failure_at: new Date(now - 30 * 60000).toISOString(),
      stale: false,
      pending_deletions: 1,
      recent_runs: [
        {
          id: "run-stalled",
          kind: "full",
          status: "running",
          started_at: new Date(now - 2 * 3600000).toISOString(),
          finished_at: null,
          size_bytes: null,
          checksum_sha256: null,
          restore_verified_at: null,
          error_summary: null,
          created_by: "hanami-backup",
        },
        {
          id: "run-failed",
          kind: "full",
          status: "failed",
          started_at: new Date(now - 30 * 60000).toISOString(),
          finished_at: null,
          size_bytes: null,
          checksum_sha256: null,
          restore_verified_at: null,
          error_summary: null,
          created_by: "hanami-backup",
        },
        {
          id: "run-incomplete",
          kind: "full",
          status: "succeeded",
          started_at: new Date(now - 2 * 3600000).toISOString(),
          finished_at: new Date(now - 115 * 60000).toISOString(),
          size_bytes: 0,
          checksum_sha256: null,
          restore_verified_at: null,
          error_summary: null,
          created_by: "hanami-backup",
        },
      ],
    };
    return route.fulfill({ response, json: payload });
  });
  await refresh.click();
  await expect(page.getByText(/Cảnh báo vận hành sao lưu \(5\)/)).toBeVisible();
  await expect(page.getByText(/Lịch sử chạy gần đây \(3\)/)).toBeVisible();
  await expect(page.getByText(/chạy quá 90 phút/)).toBeVisible();
  await expect(page.getByText(/dừng giữa chừng/)).toBeVisible();
  await expect(page.getByText(/thiếu checksum hoặc dung lượng/)).toBeVisible();
  await expect(page.getByText(/sau bản sao lưu thành công cuối cùng/)).toBeVisible();
  await expect(page.getByText(/chưa được xác minh diễn tập phục hồi/)).toBeVisible();
  await fit(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await fit(page);
});

test("ACC-08 · xác thực lại qua Firebase Emulator, hủy được, xóa tài khoản thu hồi phiên và chặn đăng nhập lại", async ({
  page,
}) => {
  await login(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cai-dat");
  await expect(page.getByRole("heading", { name: "Cài đặt tài khoản" })).toBeVisible();
  await fit(page);
  await capture(page, "e-settings-mobile");

  // Step 1: Request re-auth email link and follow emulator oobLink.
  await page.getByRole("button", { name: "Gửi liên kết xác thực lại qua email" }).click();
  await expect(page.getByText(/Đã gửi liên kết xác thực lại/)).toBeVisible();
  let inbox = await (
    await page.request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-hanami/oobCodes")
  ).json();
  let latest = [...inbox.oobCodes]
    .reverse()
    .find((c: { email: string }) => c.email === "test@example.invalid");
  await page.goto(new URL(latest.oobLink).href);
  await expect(page.getByText(/Đã xác thực lại thành công/)).toBeVisible();

  // Verify Cancel works safely.
  await page.getByRole("button", { name: "Hủy bỏ, giữ nguyên tài khoản" }).click();
  await expect(page.getByText(/Đã hủy yêu cầu xóa tài khoản/)).toBeVisible();
  expect(state.active).toBe(true);

  // Re-auth again and complete deletion.
  await page.getByRole("button", { name: "Gửi liên kết xác thực lại qua email" }).click();
  await expect(page.getByText(/Đã gửi liên kết xác thực lại/)).toBeVisible();
  inbox = await (
    await page.request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-hanami/oobCodes")
  ).json();
  latest = [...inbox.oobCodes]
    .reverse()
    .find((c: { email: string }) => c.email === "test@example.invalid");
  await page.goto(new URL(latest.oobLink).href);
  await page.getByRole("checkbox", { name: /Tôi hiểu tài khoản sẽ bị khóa ngay/ }).check();
  await page.getByPlaceholder("XÓA TÀI KHOẢN").fill("XÓA TÀI KHOẢN");
  await page.getByRole("button", { name: "Xác nhận xóa tài khoản" }).click();
  await expect(page).toHaveURL(/\/dang-nhap\?da-xoa=DEL-/);
  await expect(page.getByText(/DEL-/)).toBeVisible();
  expect(state.active).toBe(false);
  expect(state.published).toBe(true);

  // Re-login attempt with deleted email is blocked by ACCOUNT_DELETED tombstone.
  await login(page);
  await expect(page).toHaveURL(/\/dang-nhap\?loi=da-xoa/);
  await expect(page.getByText(/không thể đăng nhập lại/)).toBeVisible();
});

test("Responsive & zoom 200% · kiểm tra 6 viewport cho /, /thong-ke và /cai-dat với giảm chuyển động", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await login(page);
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [640, 400],
    [768, 1024],
    [1366, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const path of ["/", "/thong-ke", "/cai-dat"]) {
      await page.goto(path);
      await fit(page);
    }
  }
});
