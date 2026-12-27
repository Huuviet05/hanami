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
  state.reports = 0;
  state.pulses = 0;
  state.dueReviewCount = 0;
  state.useUnifiedLessonQuiz = false;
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

const capture = async (page: Page, name: string, fullPage = true) => {
  if (process.env.HANAMI_ARTIFACTS) {
    // Allow brief entrance animations (<= 380ms) to settle before snapshotting.
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${process.env.HANAMI_ARTIFACTS}/${name}.png`, fullPage });
  }
};

test("Redesign · Trang Hôm nay, lời chào, Sakura Progress và đa màn hình sáng/tối", async ({ page }) => {
  state.dueReviewCount = 8;
  state.pulses = 0;
  await login(page);
  await page.setViewportSize({ width: 1366, height: 768 });

  const greetingJa = page.locator(".today-greeting [lang='ja']");
  await expect(greetingJa).toBeVisible();
  await expect(page.locator(".home-petals .home-petal")).toHaveCount(18);
  await expect(page.locator(".hero-art-layer .hero-art-bg")).toBeVisible();
  await expect(page.locator(".hero-atmosphere .hero-branch-petal")).toHaveCount(0);
  await expect(page.locator(".hero-atmosphere .hero-light-mote")).toHaveCount(16);
  await expect(page.locator(".sakura-branch-sway")).toBeVisible();
  await expect(page.locator(".fuji-backdrop .fuji-sun")).toBeVisible();
  await expect(page.locator(".fuji-backdrop .fuji-wing")).toHaveCount(6);
  await expect(page.locator(".fuji-backdrop .fuji-pine-tree")).toHaveCount(6);
  expect(
    await page.locator(".fuji-backdrop .fuji-wing-l").first().evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("wing-flap-l");
  expect(
    await page.locator(".sakura-branch-sway").evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("sakura-branch-breeze");

  const sakura = page.locator(".sakura-svg");
  await expect(sakura).toHaveAttribute("aria-label", /0\/7 bông hoa đã nở/);

  state.pulses = 8 * 60;
  await page.reload();
  await expect(sakura).toHaveAttribute("aria-label", /3\/7 bông hoa đã nở/);

  state.pulses = 18 * 60;
  await page.reload();
  await expect(sakura).toHaveAttribute("aria-label", /7\/7 bông/);
  await expect(page.locator(".sakura-progress")).toHaveAttribute("data-state", "full");
  await expect(page.getByText(/Vượt mục tiêu \+3 phút/)).toHaveCount(1);

  await expect
    .poll(async () =>
      page.evaluate(() => {
        const key = Object.keys(sessionStorage).find((k) => k.startsWith("hanami:sakura:"));
        return key ? Number(sessionStorage.getItem(key)) : -1;
      }),
    )
    .toBeGreaterThanOrEqual(100);

  // Reloading at >=100% must not mount falling petals again.
  await page.reload();
  await expect(page.locator(".sakura-progress .petal")).toHaveCount(0);

  for (const vp of [
    { w: 1920, h: 1080, name: "r-today-1920" },
    { w: 1366, h: 768, name: "r-today-desktop" },
    { w: 768, h: 1024, name: "r-today-tablet" },
    { w: 390, h: 844, name: "r-today-390" },
    { w: 360, h: 800, name: "r-today-mobile" },
  ]) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    await fit(page);
    await capture(page, vp.name);
  }

  // Dark mode desktop & 200% zoom equivalent (640x400 @ 2x).
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await fit(page);
  await capture(page, "r-today-dark");

  await page.setViewportSize({ width: 640, height: 400 });
  await fit(page);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".home-petals")).toHaveCSS("display", "none");
  await expect(page.locator(".hero-atmosphere")).toHaveCSS("display", "none");
});

test("Redesign · Flashcard 3D lật, vuốt chỉ lật không chấm, giảm chuyển động hiển thị phẳng", async ({
  page,
}) => {
  await login(page);
  let reviewPosts = 0;
  await page.route("**/api/v1/reviews", async (route) => {
    if (route.request().method() === "POST") reviewPosts += 1;
    await route.continue();
  });

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/on-the?all=1");
  await expect(page.locator(".flash-stage")).toBeVisible();
  const remember = page.getByRole("button", { name: "Nhớ", exact: true });
  await expect(remember).toBeDisabled();
  // Ensure the one-shot page-enter transform finishes before snapshotting exact y coordinate.
  await page.locator("main.page-enter").evaluate(async main => {
    await Promise.all(main.getAnimations().map(animation => animation.finished.catch(() => undefined)));
  });
  const boxBefore = await remember.boundingBox();
  await capture(page, "r-flashcard-front", false);

  // Drag card horizontally past threshold -> flips only, never grades.
  const card = page.locator(".flash-drag");
  const rect = await card.boundingBox();
  const startX = rect!.x + rect!.width * 0.6;
  const startY = rect!.y + rect!.height * 0.45;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 150, startY, { steps: 10 });
  await page.mouse.up();

  await expect(page.locator(".flash-stage")).toHaveAttribute("data-flipped", "true");
  await expect(page.getByText("みず", { exact: true })).toBeVisible();
  await expect(remember).toBeEnabled();
  expect(reviewPosts).toBe(0);
  expect(await remember.boundingBox()).toEqual(boxBefore);
  if (process.env.HANAMI_ARTIFACTS) await page.waitForTimeout(300);
  await capture(page, "r-flashcard-back", false);

  await page.setViewportSize({ width: 360, height: 800 });
  await fit(page);
  await capture(page, "r-flashcard-mobile", false);

  // Reduced motion renders single flat face without 3D transform container.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator(".flash-flat")).toBeVisible();
  await expect(page.locator(".flash-flip")).toHaveCount(0);
  await page.getByRole("button", { name: "Xem đáp án" }).click();
  await expect(page.locator(".card-answer")).toHaveCSS("animation-name", "none");
  await expect(page.getByText("みず", { exact: true })).toBeVisible();
});

test("Redesign · Quiz chuyển câu theo hướng, JLPT tắt trang trí, CompletionSeal không phát lại", async ({
  page,
}) => {
  await login(page);
  await page.setViewportSize({ width: 1366, height: 768 });

  // Quick practice directional transitions + neutral SVG tick.
  await page.goto("/luyen-tap");
  await page.getByRole("button", { name: "Bắt đầu (7 câu)" }).click();
  await page.getByRole("button", { name: "Làm 7 câu hiện có" }).click();
  await expect(page.locator(".quiz-option-text").first()).toBeVisible();
  const fieldset = page.locator(".quiz-fieldset");
  await expect(fieldset).toHaveAttribute("data-motion", "on");
  await expect(fieldset).toHaveAttribute("data-dir", "none");

  await page.locator(".quiz-option").first().click();
  await expect(page.locator(".quiz-option input:checked + .quiz-option-index .quiz-tick")).toHaveCSS(
    "opacity",
    "1",
  );
  await capture(page, "r-quiz-desktop", false);

  await page.getByRole("button", { name: "Câu tiếp" }).click();
  await expect(page.locator(".quiz-fieldset")).toHaveAttribute("data-dir", "next");
  await page.getByRole("button", { name: "Câu trước" }).click();
  await expect(page.locator(".quiz-fieldset")).toHaveAttribute("data-dir", "prev");

  // IME Enter does not submit.
  const quizUrl = page.url();
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, keyCode: 229 }));
  });
  await expect(page).toHaveURL(quizUrl);

  // JLPT mode disables decorative motion.
  await page.goto("/jlpt");
  await page.getByRole("button", { name: /Từ vựng/ }).click();
  await page.getByRole("button", { name: "Bắt đầu luyện N5 rút gọn" }).click();
  await page.getByRole("button", { name: /Làm \d+ câu hiện có/ }).click();
  await expect(page.locator(".quiz-fieldset")).toHaveAttribute("data-motion", "off");

  // Passed lesson shows CompletionSeal once and does not replay on reload.
  state.useUnifiedLessonQuiz = true;
  state.quiz.setLessonPassMode(true);
  state.quiz.setNow(new Date().toISOString());
  await page.goto("/bai-hoc");
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await page.getByRole("button", { name: /Đã đọc · Câu tiếp/ }).click();
  await page.getByRole("button", { name: /Đã đọc · Từ vựng/ }).click();
  await page.getByRole("button", { name: "Xem nghĩa và cách đọc" }).click();
  await page.getByRole("navigation", { name: "Các bước học" }).getByRole("button", { name: /Kiểm tra/ }).click();
  const picks = ["A", "B", "B", "A", "B"];
  for (let i = 0; i < picks.length; i++) {
    await page.locator(`.quiz-option input[value="${picks[i]}"]`).check({ force: true });
    if (i < picks.length - 1) await page.getByRole("button", { name: "Câu tiếp" }).click();
  }
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByRole("heading", { name: "4/5 câu đúng · 80%" })).toBeVisible();
  await expect(page.locator(".result-hero")).toHaveAttribute("data-play", "true");
  await expect(page.locator(".seal")).toHaveAttribute("data-passed", "true");
  await capture(page, "r-result-passed");

  await page.reload();
  await expect(page.getByRole("heading", { name: "4/5 câu đúng · 80%" })).toBeVisible();
  await expect(page.locator(".result-hero")).not.toHaveAttribute("data-play", "true");
});

test("Redesign · Thanh menu quản trị và thống kê thích ứng theo chiều rộng", async ({ page }) => {
  state.role = "admin";
  await login(page);
  await page.setViewportSize({ width: 1863, height: 930 });
  await page.locator(".learn-nav-desktop").getByRole("link", { name: "Thống kê" }).click();
  await expect(page.locator(".analytics-layout")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await capture(page, "wide-stats", false);
  const header = page.locator(".site-header");
  for (const width of [1863, 1581, 1440, 1341, 1180, 1024, 932, 901, 721, 640, 390, 360]) {
    await page.setViewportSize({ width, height: 930 });
    const bounds = await header.evaluate(h => {
      const parts = [".brand", ".learn-nav-wrap", ".site-actions"].map(selector =>
        h.querySelector(selector)!.getBoundingClientRect());
      return { height: h.clientHeight, overflow: document.documentElement.scrollWidth - innerWidth,
        gaps: [parts[1].left - parts[0].right, parts[2].left - parts[1].right] };
    });
    expect(bounds.overflow, String(width)).toBeLessThanOrEqual(0);
    if (width >= 1180) {
      expect(bounds.height, String(width)).toBeLessThanOrEqual(84);
      expect(Math.min(...bounds.gaps), String(width)).toBeGreaterThanOrEqual(8);
    }
    if ([1863, 360].includes(width)) {
      await page.locator(".learn-nav-more:visible").click();
      await expect(page.getByRole("menu")).toBeVisible();
      await capture(page, "tools-" + width, false);
      await fit(page);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toBeHidden();
    }
  }
  // Resize before ResizeObserver runs, while the active marker is on the last mobile tab.
  const nav = page.locator(".learn-nav-mobile");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const overflow = await nav.evaluate(el => {
    el.style.width = "calc(100% - 30px)";
    const extra = el.scrollWidth - el.clientWidth;
    el.style.removeProperty("width");
    return extra;
  });
  expect(overflow).toBe(0);
});

test("Redesign · Điều hướng nav-ink, bảng chữ kana-mark, sóng nước 水 và thống kê dark", async ({ page }) => {
  state.analyticsFixture = {
    available_filters: { skills: ["vocab", "particle"], topics: ["Ăn uống"] },
    cohorts: {
      first_attempt_items: 10,
      retry_items: 1,
      hinted_items: 0,
      excluded_technical: 0,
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

  const ink = page.locator(".learn-nav-desktop .nav-ink");
  const homeTransform = await ink.evaluate((el) => getComputedStyle(el).transform);
  await page.locator(".learn-nav-desktop").getByRole("link", { name: "Thống kê" }).click();
  await expect(page).toHaveURL(/\/thong-ke$/);
  await expect
    .poll(() => ink.evaluate((el) => getComputedStyle(el).transform))
    .not.toBe(homeTransform);

  const firstSelect = page.locator(".account select").first();
  await expect(firstSelect).toHaveCSS("background-repeat", "no-repeat");
  await expect(firstSelect).not.toHaveCSS("background-image", "none");

  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(firstSelect).toHaveCSS("background-repeat", "no-repeat");
  await expect(firstSelect).not.toHaveCSS("background-image", "none");
  await fit(page);
  await capture(page, "r-stats-dark");

  // Back to light mode for kana chart capture.
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await page.goto("/bang-chu");
  await page.getByRole("button", { name: "し", exact: true }).click();
  await expect(page.locator(".kana-hero")).toHaveText("し");
  await expect(page.locator(".kana-mark")).toHaveCount(1);
  await capture(page, "r-kana-desktop");

  // Water ripple on /tra-tu at 360px does not overflow.
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/tra-tu");
  await page.getByRole("searchbox").fill("水");
  await page.locator(".definition h2").click();
  await expect(page.locator(".definition .ripple")).toHaveCount(2);
  await fit(page);
});
