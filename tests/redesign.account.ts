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
  await expect(page.locator(".home-petals .home-petal")).toHaveCount(22);
  await expect(page.locator(".maple-field[data-depth=near]")).toHaveCSS("pointer-events", "none");
  await expect(page.locator(".home-petal").first()).toHaveCSS("animation-name", "maple-fall");
  await expect(page.locator(".hero-art-layer .hero-art-bg")).toBeVisible();
  await expect(page.locator(".hero-atmosphere .hero-branch-petal")).toHaveCount(0);
  await expect(page.locator(".hero-atmosphere .hero-light-mote")).toHaveCount(24);
  const glowNames = await page
    .locator(".hero-atmosphere .hero-light-mote")
    .evaluateAll((els) => [...new Set(els.map((el) => getComputedStyle(el).animationName))]);
  expect(glowNames.length).toBeGreaterThanOrEqual(4);
  const pathNames = await page
    .locator(".hero-atmosphere .hero-mote-drift")
    .evaluateAll((els) => [...new Set(els.map((el) => getComputedStyle(el).animationName))]);
  expect(pathNames.length).toBeGreaterThanOrEqual(3);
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

  // Check the live paint before seeking animations. Chrome can report correct
  // SVG bounds while its compositor draws the cranes against the top edge.
  const scene = page.locator(".jlpt-scene");
  // The JLPT section fades in independently of main. Wait for the two
  // containers, leaving the infinite animations inside the scene running.
  await scene.evaluate(async el => {
    const containers = [el.closest("main.page-enter"), el.closest(".jlpt")];
    await Promise.all(containers.flatMap(node => node?.getAnimations().map(a => a.finished) ?? []));
  });
  await scene.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  // Chromium can return a background-only frame immediately after reload.
  // Wait for ink, then check the very first painted row, including row zero.
  let firstInkRow = -1;
  await expect.poll(async () => {
    const frame = await scene.screenshot({
      path: test.info().outputPath("jlpt-live.png"), animations: "allow", scale: "css",
    });
    firstInkRow = await page.evaluate(async png => {
      const bytes = Uint8Array.from(atob(png), c => c.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const ctx = new OffscreenCanvas(image.width, 66).getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      image.close();
      const { data, width } = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
      // The cranes are the only dark blue shapes in the light sky above the title.
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] < 100 && data[i + 2] > data[i]) return Math.floor(i / (4 * width));
      }
      return -1;
    }, frame.toString("base64"));
    return firstInkRow;
  }, { message: "Live JLPT scene must paint the cranes" }).toBeGreaterThanOrEqual(0);
  expect(firstInkRow).toBeGreaterThanOrEqual(5);

  for (const vp of [
    { w: 1920, h: 1080, name: "r-today-1920" },
    { w: 1366, h: 768, name: "r-today-desktop" },
    { w: 768, h: 1024, name: "r-today-tablet" },
    { w: 390, h: 844, name: "r-today-390" },
    { w: 360, h: 800, name: "r-today-mobile" },
  ]) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    await fit(page);
    await expect(page.locator(".home-petal:visible")).toHaveCount(vp.w <= 640 ? 11 : 22);
    const paths = await scene.evaluate(card => {
      const bounds = card.getBoundingClientRect();
      const text = [...card.querySelectorAll("h2, .level-progress, .track, :scope > p")]
        .map(el => el.getBoundingClientRect());
      return [...card.querySelectorAll(".crane-route")].map(bird => {
        const animations = bird.getAnimations({ subtree: true });
        const crossing = animations.find(a => (a as CSSAnimation).animationName === "crane-traverse")!;
        const { delay = 0, duration } = crossing.effect!.getComputedTiming();
        const saved = animations.map(a => a.currentTime);
        animations.forEach(a => a.pause());
        const samples = Array.from({ length: 41 }, (_, i) => {
          // Sample just inside both ends of the cycle to avoid rounding
          // across the exact instant when the horizontal position resets.
          const phase = Math.max(.001, Math.min(i / 40, .999));
          const at = Number(duration) * (1 + phase) + delay;
          animations.forEach(a => { a.currentTime = at; });
          const r = bird.getBoundingClientRect();
          return {
            left: r.left - bounds.left, right: r.right - bounds.right, width: r.width,
            clear: r.top >= bounds.top + 5 && r.bottom < bounds.bottom &&
              text.every(t => r.bottom <= t.top || r.left >= t.right || r.top >= t.bottom),
            opaque: getComputedStyle(bird).opacity === "1",
          };
        });
        animations.forEach((a, index) => { a.currentTime = saved[index]; a.play(); });
        const distance = samples.at(-1)!.left - samples[0].left;
        const pixelsPerSecond = distance / (.998 * Number(duration) / 1000);
        return { samples, pixelsPerSecond };
      });
    });
    expect(paths).toHaveLength(3);
    for (const { samples: path, pixelsPerSecond } of paths) {
      // A wider card should extend the trip rather than speed up the flock.
      expect(pixelsPerSecond).toBeGreaterThan(14);
      expect(pixelsPerSecond).toBeLessThan(23);
      expect(path[0].left + path[0].width).toBeLessThan(0);
      expect(path.at(-1)!.right - path.at(-1)!.width).toBeGreaterThan(0);
      expect(path.every((point, i) => !i || point.left > path[i - 1].left)).toBe(true);
      expect(path.filter(p => !p.clear || !p.opaque)).toEqual([]);
    }
    expect(paths[2].samples[20].width).toBeGreaterThan(49);
    for (const link of await page.locator(".jlpt-actions a").all()) {
      // During resize Chrome may still be applying a fractional translation.
      await expect.poll(async () => (await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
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
  await expect(page.locator(".crane-route").first()).toHaveCSS("animation-name", "none");
  await expect(page.locator(".fuji-wing").first()).toHaveCSS("animation-name", "none");
  await expect(page.locator(".fuji-flock")).toBeVisible();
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
      const parts = [".brand-row", ".site-actions"].map(selector =>
        h.querySelector(selector)!.getBoundingClientRect());
      return { height: h.clientHeight, overflow: document.documentElement.scrollWidth - innerWidth,
        gap: parts[1].left - parts[0].right, right: parts[1].right };
    });
    expect(bounds.overflow, String(width)).toBeLessThanOrEqual(0);
    expect(bounds.height, String(width)).toBeLessThanOrEqual(width <= 900 ? 60 : 72);
    expect(bounds.gap, String(width)).toBeGreaterThanOrEqual(8);
    expect(bounds.right, String(width)).toBeLessThanOrEqual(width);
    await expect(page.locator(width <= 900 ? ".mobile-nav" : ".sidebar")).toBeVisible();
    await expect(page.locator(width <= 900 ? ".sidebar" : ".mobile-nav")).toBeHidden();
    if ([1863, 360].includes(width)) {
      await page.locator(".learn-nav-more:visible").click();
      await expect(page.getByRole("menu")).toBeVisible();
      await capture(page, "tools-" + width, false);
      await fit(page);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toBeHidden();
    }
  }
  // Ensure the last action stays inside the mobile bar as its width changes.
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

test("Redesign · Mục đang chọn trên thanh bên, bảng chữ kana-mark, sóng nước 水 và thống kê dark", async ({ page }) => {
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

  const current = page.locator('.learn-nav-desktop [aria-current="page"]');
  await expect(current).toHaveAttribute("href", "/");
  await page.locator(".learn-nav-desktop").getByRole("link", { name: "Thống kê" }).click();
  await expect(page).toHaveURL(/\/thong-ke$/);
  await expect(current).toHaveAttribute("href", "/thong-ke");
  await expect.poll(() => current.evaluate(el => getComputedStyle(el, "::before").backgroundColor))
    .not.toBe("rgba(0, 0, 0, 0)");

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

test("Audit liên màn hình · không crash, không console.error, không lỗi HTTP và không tràn ngang trên toàn bộ 29 màn hình", async ({
  page,
}) => {
  state.role = "admin";
  state.published = true;
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.analyticsFixture = {
    available_filters: { skills: ["vocab", "particle"], topics: ["Ăn uống"] },
    cohorts: {
      first_attempt_items: 10,
      retry_items: 1,
      hinted_items: 0,
      excluded_technical: 0,
      excluded_cancelled: 0,
    },
    by_skill: [{ skill: "vocab", correct: 8, wrong: 0, blank: 0, total: 8, percent: 100 }],
    by_topic: [{ topic: "Ăn uống", correct: 9, total: 10, percent: 90 }],
    by_mode: [{ mode: "quick", correct: 9, total: 10, percent: 90 }],
    trend_days: [{ day: "2026-12-26", correct: 8, total: 8, percent: 100 }],
    flashcards: { reviews_in_range: 5, remembered_in_range: 4, retention_percent: 80 },
    study_seconds: 1080,
  };

  const issues: string[] = [];
  let currentLabel = "init";
  page.on("pageerror", (err) => issues.push(`${currentLabel} [pageerror]: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") issues.push(`${currentLabel} [console.error]: ${msg.text()}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("favicon.ico")) {
      issues.push(`${currentLabel} [http-${res.status()}]: ${res.url()}`);
    }
  });

  await login(page);
  await page.setViewportSize({ width: 1366, height: 820 });

  async function inspectScreen(label: string) {
    currentLabel = label;
    await expect(page.locator("main")).toBeVisible();
    const text = await page.locator("body").innerText();
    for (const marker of ["Có sự cố tạm thời", "Chưa tải được trang này", "Application error", "Unhandled Runtime Error"]) {
      if (text.includes(marker)) issues.push(`${label} [error-boundary]: ${marker}`);
    }
    const broken = await page.evaluate(() =>
      [...document.images].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.src),
    );
    if (broken.length) issues.push(`${label} [broken-img]: ${broken.join(", ")}`);
    for (const width of [1366, 1101, 901, 640, 360]) {
      await page.setViewportSize({ width, height: 820 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (overflow > 0) issues.push(`${label} [overflow-${width}]: +${overflow}px`);
    }
    await page.setViewportSize({ width: 1366, height: 820 });
  }

  // Real user click-through across primary header navigation & tool menu
  await inspectScreen("/");
  for (const [name, urlRe] of [
    ["Bài học", /\/bai-hoc$/],
    ["Ôn thẻ", /\/on-the$/],
    ["Luyện tập", /\/luyen-tap$/],
    ["Sổ lỗi", /\/so-loi$/],
    ["Thống kê", /\/thong-ke$/],
  ] as const) {
    currentLabel = `click:${name}`;
    await page.locator(".learn-nav-desktop").getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(urlRe);
    await inspectScreen(`nav:${name}`);
  }

  // Open lesson from /bai-hoc to verify /luot-hoc/[id] transition
  currentLabel = "flow:bai-hoc->luot-hoc";
  await page.goto("/bai-hoc");
  await page.getByRole("button", { name: "Bắt đầu" }).first().click();
  await expect(page).toHaveURL(/\/luot-hoc\//);
  await inspectScreen("/luot-hoc/[id]");

  // Visit every remaining learner, library, course & admin route
  for (const route of [
    "/bo-the",
    "/bo-the?action=trash",
    "/luyen-tap/tro-tu",
    "/jlpt",
    "/bang-chu",
    "/tra-tu",
    "/ngu-phap",
    "/lo-trinh/n3",
    "/luyen-nghe/LES-N3-001",
    "/luyen-nghe/LES-N3-001/chep-chinh-ta",
    "/thu-vien",
    "/bo-tu-vung",
    "/bo-tu-vung/bo-sung",
    "/muc-tieu",
    "/cai-dat",
    "/quan-tri/hoc-lieu",
    "/quan-tri/hoc-lieu/thu-vien",
    "/quan-tri/hoc-lieu/nhap",
    "/quan-tri/hoc-lieu/lich-su-nhap",
    "/quan-tri/hoc-lieu/tai-nguyen",
    "/quan-tri/hoc-lieu/tao-moi",
    "/quan-tri/hoc-lieu/luyen-n3",
    "/quan-tri/bao-loi",
    "/quan-tri/he-thong",
  ]) {
    currentLabel = `route:${route}`;
    const res = await page.goto(route);
    if (!res || res.status() >= 400) issues.push(`${currentLabel} [nav-status]: ${res?.status() ?? "null"}`);
    await inspectScreen(route);
    if (route.endsWith("/tai-nguyen")) {
      await expect(page.locator(".wizard-dropzone input[type=file]")).toHaveCSS("width", "1px");
    }
  }

  // Dark mode + back to Home
  currentLabel = "flow:dark->home";
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.locator(".site-header .brand").click();
  await expect(page).toHaveURL(/\/$/);
  await inspectScreen("dark:/");

  expect(issues, `Phát hiện sự cố liên màn hình:\n${issues.join("\n")}`).toEqual([]);
});

test("Khung học · chuỗi ngày, nhắc ôn và tài khoản theo quyền người học", async ({ page }) => {
  state.dueReviewCount = 8;
  await login(page);
  // Wait for the final redirect to finish before sending keyboard input.
  await page.waitForURL("/");
  const header = page.locator(".site-header");
  await expect(page.locator(".sidebar .badge")).toHaveText("8");
  const streak = header.locator(".streak");
  await streak.click();
  await expect(page.locator(".streak-week [data-studied]")).toHaveCount(7);
  await page.keyboard.press("Escape");
  await expect(streak).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(streak).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(streak).toBeFocused();
  await header.getByRole("button", { name: "Thông báo" }).click();
  await expect(page.locator(".chrome-panel").getByRole("link", { name: "8 thẻ đến hạn" }))
    .toHaveAttribute("href", "/on-the?all=1");
  await page.keyboard.press("Escape");
  await header.getByRole("button", { name: "Hồ sơ cá nhân" }).click();
  await expect(page.locator(".chrome-panel a[href='/cai-dat']")).toBeVisible();
  await expect(page.locator(".chrome-panel a[href^='/quan-tri']")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 360, height: 760 });
  await expect(page.locator(".mobile-nav .badge")).toHaveText("8");
  await page.locator(".mobile-nav a[href='/on-the']").click();
  await expect(header.locator(".focus-toggle")).toBeVisible();
  await expect(header.locator(".streak")).toBeVisible();
  expect(await header.evaluate(h => h.scrollWidth <= innerWidth)).toBe(true);
  await page.locator(".focus-toggle").click();
  await expect(page.locator(".mobile-nav")).toBeHidden();
  await expect(page.locator(".brand img")).toBeVisible();
  await page.locator(".focus-toggle").click();
  await expect(page.locator(".mobile-nav")).toBeVisible();
});
