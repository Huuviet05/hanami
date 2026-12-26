import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chromium, expect as baseExpect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { reviewedN5 } from "./review-n5.mjs";
import { checkLearner, exerciseLessons, noKeys } from "./learner-n5.mjs";
import { learningOrigin } from "../release/beta.mjs";

const expect = baseExpect.configure({ timeout: 20000 });
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" });

async function audio(context, clips) {
  const queue = [...clips];
  const verify = async () => {
    while (queue.length) {
      const clip = queue.shift();
      const response = await context.request.get("/am-thanh/" + clip.file, { maxRedirects: 0 });
      assert.equal(response.status(), 200, clip.file);
      assert.match(response.headers()["cache-control"], /private.*no-store/);
      assert.equal(createHash("sha256").update(await response.body()).digest("hex"), clip.sha256);
      await response.dispose();
    }
  };
  await Promise.all([verify(), verify(), verify()]);
  console.log("PASS 52 authenticated audio responses from Storage");
}

async function lesson(page, doc) {
  await page.goto("/bai-hoc");
  await expect(page.locator("article[id^='LES-N5-']")).toHaveCount(10);
  await page.locator("#LES-N5-001").getByText(/Bắt đầu|Học tiếp/).click();
  await expect(page.locator("h1")).toContainText(doc.title_vi);
  const raw = await page.request.get(page.url());
  noKeys(await raw.text(), [doc]);
  await button(page, "Hiện bản dịch").click();
  await expect(page.getByText(doc.dialogue[0].vi, { exact: true })).toBeVisible();
  await button(page, "Nghe câu").click();
  await expect.poll(() => page.locator("audio").first().evaluate(el => el.currentTime)).toBeGreaterThan(0);
  await button(page, "Phát lại").click();
  await page.locator(".phrase").filter({ hasText: "水" }).click();
  await button(page, "Lưu từ").click();
  await page.getByRole("dialog", { name: "Lưu từ vào bộ thẻ" }).getByRole("button", { name: "Lưu thẻ" }).click();
  await expect(page.getByText("Đã lưu 1 thẻ")).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, /Đã đọc · Câu tiếp/).click();
  await expect(page.getByText("Đã lưu", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nhân viên", { exact: true })).toBeVisible();
  await button(page, /Đã đọc · Từ vựng/).click();
  const steps = page.getByRole("navigation", { name: "Các bước học" });
  await button(steps, /Ngữ pháp/).click();
  await expect(page.getByText(doc.grammar[0].example_ja).first()).toBeVisible();
  await button(steps, /Kiểm tra/).click();
  for (const [i, q] of doc.quiz.questions.entries()) {
    const key = i === 1 ? Object.keys(q.choices).find(k => k !== q.correct_option_id) : q.correct_option_id;
    await page.locator('.quiz-option input[value="' + key + '"]').check({ force: true });
    if (i < 4) await button(page, "Câu tiếp").click();
  }
  await expect(page.getByText(/Đã lưu \(5\/5 câu\)/)).toBeVisible();
  await button(page, "Nộp bài").click();
  await expect(page.getByRole("heading", { name: "4/5 câu đúng · 80%" })).toBeVisible();
  console.log("PASS lesson UI, mobile, translation, audio, vocabulary, resume, grammar, saved answers and 4/5");
}

async function review(page) {
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto("/on-the");
  await button(page, "Xem đáp án").click();
  await expect(page.getByText("みず", { exact: true })).toBeVisible();
  await button(page, "Nhớ").click();
  await expect(page.getByText(/Đã lưu · Ôn lại/)).toBeVisible();
  console.log("PASS flashcard review");
}

async function mistakes(page, correction) {
  await page.goto("/so-loi");
  await page.getByRole("checkbox", { name: /Chọn câu q-02/ }).check();
  await button(page, /Luyện lại \(1 câu\)/).click();
  await page.locator('.quiz-option input[value="' + correction + '"]').check({ force: true });
  await expect(page.getByText(/Đã lưu \(1\/1 câu\)/)).toBeVisible();
  await button(page, "Nộp bài").click();
  await expect(page.getByText(/Đang củng cố/).first()).toBeVisible();
  console.log("PASS mistakes and retry");
}

async function practice(page) {
  for (const path of ["/luyen-tap", "/luyen-tap/tro-tu", "/jlpt"]) {
    await page.goto(path);
    await button(page, path === "/jlpt" ? /Bắt đầu luyện N5/ : /Bắt đầu \(/).click();
    await page.locator(".quiz-option").first().click();
    await button(page, "Nộp bài").click();
    await expect(page.getByRole("heading", { name: /câu đúng/ }).first()).toBeVisible();
    console.log("PASS", path);
  }
}

async function kana(page) {
  await page.goto("/bang-chu?tab=luyen");
  await button(page, "Bỏ chọn").click();
  await button(page, /Hàng か/).click();
  await button(page, "Katakana").click();
  await button(page, "Âm → Chữ").click();
  await button(page, "Bắt đầu luyện chữ").click();
  await expect(page.locator(".quiz-option-text")).toHaveCount(4);
  await page.locator(".quiz-option").first().click();
  await button(page, "Nộp bài").click();
  await expect(page.getByRole("heading", { name: /câu đúng/ }).first()).toBeVisible();
  console.log("PASS kana quiz");
}

async function progress(page) {
  await page.goto("/");
  await expect(page.getByText("10/10 bài đã hoàn thành")).toBeVisible();
  await page.goto("/bai-hoc");
  await page.getByLabel("Trạng thái").selectOption("Đã hoàn thành");
  await expect(page.locator("article[id^='LES-N5-']")).toHaveCount(10);
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto("/thong-ke");
  await expect(page.getByText(/Tỷ lệ chính xác \(/)).toBeVisible();
  await button(page, "Đổi chế độ sáng tối").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.locator(".skill-bar-fill").first()).toBeVisible();
  console.log("PASS 10/10 dashboard, completed filter, analytics and dark mode");
}

// Opt in from a trusted server process only. The same disposable session must be used
// for the role check, the application cookie and the API exercises.
export async function browserN5(token, phases = [
  "setup", "lesson", "review", "mistakes", "practice", "kana", "audio", "pages", "lessons", "progress",
]) {
  const origin = learningOrigin(process.env.APP_ORIGIN, process.env.SUPABASE_URL);
  if (!/^[a-f0-9]{64}$/.test(token)) throw Error("Cần phiên thử nghiệm hợp lệ.");
  const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { "x-hanami-session": token } },
  });
  const { data: account } = await db.rpc("current_account");
  checkLearner(account);
  const { approved, clips } = reviewedN5();
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const context = await browser.newContext({ baseURL: origin, viewport: { width: 360, height: 800 }, locale: "vi-VN" });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    await context.addCookies([{
      name: "hanami-session", value: token, url: origin,
      httpOnly: true, secure: origin.startsWith("https:"), sameSite: "Lax",
    }]);
    if (phases.includes("setup")) {
      await page.goto("/muc-tieu");
      await button(page, "Lưu mục tiêu").click();
      await expect(page.locator("h1")).toContainText("N5 · 15 phút");
      await page.goto("/quan-tri/hoc-lieu");
      await expect(page.locator("h1")).toContainText("Không tìm thấy");
      console.log("PASS goal, dashboard, no CMS access");
    }
    if (phases.includes("lesson")) await lesson(page, approved[0]);
    if (phases.includes("review")) await review(page);
    if (phases.includes("mistakes")) await mistakes(page, approved[0].quiz.questions[1].correct_option_id);
    if (phases.includes("practice")) await practice(page);
    if (phases.includes("kana")) await kana(page);
    if (phases.includes("audio")) await audio(context, clips);
    if (phases.includes("pages")) {
      for (const path of ["/", "/bai-hoc", "/tra-tu", "/ngu-phap", "/bang-chu", "/bo-the", "/thong-ke", "/cai-dat"]) {
        const response = await page.goto(path);
        assert.equal(response.status(), 200, path);
        assert.equal(new URL(page.url()).pathname, path);
        await expect(page.locator("h1").first()).toBeVisible();
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
        if (path === "/tra-tu") {
          await page.getByRole("searchbox").fill("みず");
          await expect(page.getByText("水", { exact: true }).first()).toBeVisible();
        }
        console.log("PASS", path);
      }
    }
    if (phases.includes("lessons")) await exerciseLessons(db);
    if (phases.includes("progress")) await progress(page);
  } finally {
    await browser.close();
  }
}
