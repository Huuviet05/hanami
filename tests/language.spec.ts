import { expect, test, type Page } from "@playwright/test";
import seed from "../seed/LES-N5-001.json" with { type: "json" };

const names = { vi: "Tiếng Việt", en: "English", ja: "日本語" };

async function switchTo(page: Page, locale: keyof typeof names) {
  const trigger = page.locator(".language-trigger");
  await expect(trigger).toBeEnabled();
  await trigger.press("Enter");
  const option = page.getByRole("menuitemradio", { name: names[locale] });
  await expect(option).toBeVisible();
  await option.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
  await expect(trigger).toHaveAccessibleName(new RegExp(names[locale]));
  await expect(trigger).toBeFocused();
}

test("Language persists on reload, leaves study content and the active card intact", async ({ page }) => {
  await page.goto("/bo-tu-vung");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await switchTo(page, "en");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Japanese–Vietnamese vocabulary" })).toBeVisible();
  const word = await page.locator(".vocab-row strong").first().innerText();
  const meaning = await page.locator(".vocab-meaning [lang=vi]").first().innerText();
  await page.getByRole("button", { name: "Study flashcards" }).click();
  await page.getByRole("button", { name: "Show meaning" }).click();
  const path = page.url();
  await switchTo(page, "ja");
  await expect(page).toHaveURL(path);
  await expect(page.locator(".card-answer")).toContainText(word);
  await expect(page.locator(".card-answer")).toContainText(meaning);
  await expect(page.locator(".vocab-grades")).toContainText("難しい");
  await page.goto("/dang-nhap");
  await expect(page.getByRole("heading", { name: "ログイン" })).toBeVisible();
  await switchTo(page, "vi");
  await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
});

test("Switching languages keeps quiz answers private and preserves an in-progress selection", async ({ page }) => {
  await page.goto("/");
  await switchTo(page, "en");
  await expect(page.getByRole("link", { name: "Review 8 cards" })).toBeVisible();
  const response = await page.goto("/bai-hoc/goi-mon?buoc=3");
  const html = await response!.text();
  expect(html).not.toContain("correct_option_id");
  for (const q of seed.quiz.questions) expect(html).not.toContain(q.explanation_vi);
  const first = page.getByRole("radio").first();
  await first.check();
  await switchTo(page, "ja");
  await expect(first).toBeChecked();
  await expect(page.locator(".reader rt")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "次の問題" })).toBeVisible();
});

for (const width of [360, 640, 1366]) {
  test(`Language menu works at ${width}px with reduced motion`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 640 ? 400 : 840 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const trigger = page.locator(".language-trigger");
    await expect(trigger).toBeVisible();
    const box = await trigger.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
    await trigger.click();
    await expect(page.getByRole("menuitemradio", { checked: true })).toHaveText("Tiếng Việt");
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    for (const locale of ["en", "ja", "vi"] as const) {
      await switchTo(page, locale);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
}

test("A blocked guest schedule stays localized without turning the study card back over", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    const read = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key: string) {
      if (this === window.localStorage && key.endsWith(":fsrs")) {
        throw new DOMException("Storage unavailable", "SecurityError");
      }
      return read.call(this, key);
    };
  });
  await page.goto("/bo-tu-vung?cap=N3&bai=12&tu=880");
  const alert = page.getByRole("alert").filter({ hasText: /lịch ôn|review schedule|復習予定/ });
  const original = "Không đọc được lịch ôn. Bạn vẫn có thể học trong phiên này.";
  await expect(alert).toHaveText(original);
  await page.getByRole("button", { name: "Xem nghĩa" }).click();
  for (const [locale, message] of [
    ["en", "Could not read your review schedule. You can still study in this session."],
    ["ja", "復習予定を読み込めません。このセッションでは引き続き学習できます。"],
    ["vi", original],
  ] as const) {
    await switchTo(page, locale);
    await expect(alert).toHaveText(message);
    await expect(page.getByText("tóm lại, nói cách khác")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
