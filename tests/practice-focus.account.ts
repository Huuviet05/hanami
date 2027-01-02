import { test, expect, type Page } from "@playwright/test";
import { login } from "./fixtures/auth-emulator";
import { fixture } from "./fixtures/auth-server";
import { fixtureBank, quizFixture } from "./fixtures/quiz";

const { state, server } = fixture();
const bank = fixtureBank.map((q, i) => i < 5 ? q : { ...q, topic: "Nhà hàng", level: "N3" as const });
const history = [
  { topic: "Chưa đủ", correct: 0, total: 4, percent: 0 },
  { topic: "Nhà hàng", correct: 4, total: 5, percent: 80 },
  { topic: "Đã gỡ", correct: 0, total: 8, percent: 0 },
  { topic: "Ăn uống", correct: 2, total: 6, percent: 33.3 },
];
function scores(by_topic = history) {
  state.analyticsFixture = {
    by_topic, available_filters: { skills: [], topics: by_topic.map(x => x.topic) },
    by_skill: [], by_mode: [], trend_days: [], study_seconds: 0,
    cohorts: { first_attempt_items: 0, retry_items: 0, hinted_items: 0, excluded_technical: 0, excluded_cancelled: 0 },
    flashcards: { reviews_in_range: 0, remembered_in_range: 0, retention_percent: null },
  };
}
test.beforeAll(async () => {
  await new Promise<void>(resolve => server.listen(3211, "127.0.0.1", resolve));
});
test.afterAll(() => { server.close(); });
test.beforeEach(() => {
  state.profile = { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  state.quiz = quizFixture(bank);
  state.published = true;
  state.active = false;
  state.graded = false;
  state.progress.version = 0;
  scores();
});

async function fit(page: Page, name: string) {
  const guide = page.locator("#goi-y");
  await guide.scrollIntoViewIfNeeded();

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await guide.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  if (process.env.HANAMI_ARTIFACTS) await page.screenshot({ path: process.env.HANAMI_ARTIFACTS + "/" + name + ".png" });
}

test("PLN-07 · chọn chủ đề khác từ thống kê, giữ mục tiêu, chỉ dùng câu có sẵn", async ({ page }) => {
  await login(page);
  await page.goto("/thong-ke");
  await page.getByRole("link", { name: "Luyện theo kết quả 14 ngày" }).click();
  const guide = page.locator("#goi-y");
  await expect(guide.getByRole("heading")).toHaveText("Ăn uống");
  await expect(guide).toContainText("đúng 2/6 câu");
  await expect(guide.getByRole("button")).toHaveText("Luyện 5 câu N5");
  await fit(page, "focus-wide");
  const choose = guide.getByRole("combobox", { name: "Đổi chủ đề" });
  await expect(choose.locator("option")).toHaveCount(2);
  await page.setViewportSize({ width: 360, height: 800 });
  await choose.focus();
  await choose.press("ArrowDown");
  await expect(guide.getByRole("heading")).toHaveText("Nhà hàng");
  await expect(guide).toContainText("đúng 4/5 câu");
  await fit(page, "focus-small");
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await fit(page, "focus-dark");
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await fit(page, "focus-large");
  await guide.getByRole("button", { name: "Luyện 2 câu N3" }).click();
  await page.waitForURL(/\/luyen-tap\/[a-f0-9-]+$/);
  const attempt = [...state.quiz.attempts.values()][0];
  expect(attempt.items).toHaveLength(2);
  expect(attempt.items.every(item => item.question.topic === "Nhà hàng" && item.question.level === "N3")).toBe(true);
  expect(state.profile?.target_level).toBe("N5");
});

test("PLN-07 · dưới 5 câu quay lại bài dở, tôn trọng liên kết đã lọc", async ({ page }) => {
  state.progress.version = 2;
  scores([history[0]]);
  await login(page);
  await page.goto("/luyen-tap");
  const guide = page.locator("#goi-y");
  await expect(guide.getByRole("link")).toHaveAttribute("href", "/luot-hoc/" + state.attemptId);
  await expect(guide).toContainText("Bài kiểm thử");
  scores();
  await page.goto("/luyen-tap?level=N3&group=listening");
  await expect(page.getByRole("combobox", { name: "Cấp độ", exact: true })).toHaveValue("N3");
  await expect(guide).toHaveCount(0);
  expect(state.quiz.attempts.size).toBe(0);
});

test("PLN-07 · không tạo hai lượt khi phản hồi bị mất, tiêu đề và thao tác đa ngôn ngữ", async ({ page }) => {
  await login(page);
  const guide = page.locator("#goi-y");
  for (const [value, label] of [["ja", "N5を5問練習"], ["en", "Practise 5 N5 questions"]]) {
    await page.context().addCookies([{ name: "hanami-language", value, url: new URL(page.url()).origin }]);
    await page.goto("/luyen-tap");
    await expect(guide.getByRole("button")).toHaveText(label);
  }
  await page.route("**/api/v1/attempts", async route => {
    expect((await route.fetch()).ok()).toBeTruthy();
    await route.abort();
  }, { times: 1 });
  await guide.getByRole("button").click();
  await expect(guide.getByRole("alert")).toBeVisible();
  expect(state.quiz.attempts.size).toBe(1);
  await guide.getByRole("button", { name: "Practise 5 N5 questions" }).click();
  await page.waitForURL(/\/luyen-tap\/[a-f0-9-]+$/);
  expect(state.quiz.attempts.size).toBe(1);
  expect([...state.quiz.attempts.values()][0].items).toHaveLength(5);
});

test("PLN-07 · không đủ mẫu, thống kê lỗi hoặc kho thay đổi vẫn tự chọn được bài", async ({ page }) => {
  state.analyticsFixture = null;
  await login(page);
  await page.goto("/luyen-tap");
  const guide = page.locator("#goi-y");
  await expect(guide).toContainText("ít nhất 5 câu");
  scores([{ ...history[1], total: -1 }]);
  await page.reload();
  await expect(guide).toContainText("Chưa tải được gợi ý");
  await expect(page.getByRole("button", { name: "Bắt đầu (5 câu)" })).toBeEnabled();
  scores();
  await guide.getByRole("button", { name: "Thử lại" }).click();
  await expect(guide.getByRole("heading")).toHaveText("Ăn uống");
  state.quiz = quizFixture(bank.slice(5));
  await guide.getByRole("button", { name: "Luyện 5 câu N5" }).click();
  await expect(guide.getByRole("alert")).toContainText("đã thay đổi");
  await guide.getByRole("button", { name: "Cập nhật gợi ý" }).click();
  await expect(guide.getByRole("heading")).toHaveText("Nhà hàng");
  expect(state.quiz.attempts.size).toBe(0);
});
