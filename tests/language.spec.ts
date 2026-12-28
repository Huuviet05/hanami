import { expect, test, type Page } from "@playwright/test";
import seed from "../seed/LES-N5-001.json" with { type: "json" };

const names = { vi: "Tiếng Việt", en: "English", ja: "日本語" };

async function switchTo(page: Page, locale: keyof typeof names) {
  const trigger = page.locator(".language-trigger");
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
