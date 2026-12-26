import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { sectionsFor, sectionLink } from "../src/features/word-sets/sections";
import type { Term, Unit } from "../src/features/word-sets/course";

async function fit(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test("Từ vựng · đối chiếu mọi dòng hiển thị với 62 tệp bài của người soạn", async ({ page, request }) => {
  test.setTimeout(240000);
  const read = (file: string) => JSON.parse(readFileSync("seed/bo-tu-vung-N5-N4-N3/" + file, "utf8"));
  const units: (Unit & { path: string })[] = read("mucluc.json");
  let count = 0;
  const parts = units.flatMap(unit => sectionsFor(unit).map(part => ({ unit, part })));
  expect(parts).toHaveLength(116);
  for (const { unit, part } of parts) {
    const url = sectionLink(part);
    const response = await request.get(url, { maxRedirects: 0 });
    expect(response.status(), url).toBe(200);
    const html = await response.text();
    expect(html.includes("source_url"), url).toBe(false);
    const { title, rows } = await page.evaluate(source => {
      const doc = new DOMParser().parseFromString(source, "text/html");
      const rows = Array.from(doc.querySelectorAll("button.vocab-row"), row => ({
        id: row.id,
        stt: Number(row.firstElementChild?.textContent),
        word: row.querySelector("strong")?.textContent,
        kana: row.querySelector("strong + span")?.textContent ?? row.querySelector("strong")?.textContent,
        meaning: row.querySelector(".vocab-meaning > span")?.textContent,
        dictionary: row.querySelector('.vocab-meaning [lang="ja"]')?.textContent ?? null,
      }));
      return { title: doc.querySelector("#lesson-title")?.textContent, rows };
    }, html);
    await response.dispose();
    const terms: Term[] = read(unit.path).filter((t: Term) => t.stt >= part.from && t.stt <= part.to);
    expect(title, url).toBe(part.summary ? terms[0].section_title_vi : unit.title_vi);
    expect(rows, url).toEqual(terms.map(t => ({
      id: t.id, stt: t.stt, word: t.word, kana: t.kana, meaning: t.meaning_vi,
      dictionary: t.dictionary_form && t.dictionary_form !== t.word ? t.dictionary_form : null,
    })));
    count += rows.length;
  }
  expect(count).toBe(2823);
});

test("Từ vựng · khách xem bài, lật thẻ và học tiếp theo STT gốc", async ({ page, context }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(page.url() + " " + error.message));
  const privateCalls: string[] = [];
  page.on("request", req => {
    if (req.url().includes("/api/v1/word-sets") || req.url().includes("/api/hoat-dong") ||
        req.url().includes("/api/v1/course-progress")) privateCalls.push(req.url());
  });
  await page.setViewportSize({ width: 1366, height: 850 });
  const response = await page.goto("/bo-tu-vung");
  expect(response?.status()).toBe(200);
  expect(await response!.text()).not.toMatch(/source_url|minhsensei\.com|correct_option_id|explanation_vi/);
  await expect(page.getByText("2.823 mục từ · 116 bài")).toBeVisible();
  await expect(page.locator(".vocab-list li")).toHaveCount(47);
  await expect(page.getByRole("navigation", { name: "Mục lục" }).getByRole("link")).toHaveCount(25);
  await fit(page);
  await page.screenshot({ path: test.info().outputPath("desktop.png") });
  const tree = page.getByRole("navigation", { name: "Mục lục" });
  await tree.getByRole("button", { name: /N4/ }).click();
  await tree.getByRole("link", { name: /^26 / }).click();
  await expect(page.getByText("見ます／診ます", { exact: true })).toBeVisible();
  await expect(page.locator(".vocab-list li")).toHaveCount(38);
  await page.setViewportSize({ width: 360, height: 780 });
  await fit(page);
  const menu = page.getByRole("button", { name: /^Mục lục/ });
  await menu.click();
  await tree.getByRole("button", { name: /N3/ }).click();
  await tree.getByRole("button", { name: /Unit 01/ }).click();
  await expect(tree.getByRole("link")).toHaveCount(8);
  await fit(page);
  await page.screenshot({ path: test.info().outputPath("mobile.png") });
  await tree.getByRole("link", { name: /Bài 2 .*18–34/ }).click();
  await expect(page.locator(".vocab-list li")).toHaveCount(17);
  await expect(page.locator(".vocab-list li").first()).toHaveAttribute("value", "18");
  await menu.click();
  await tree.getByRole("button", { name: /Unit 02/ }).click();
  await tree.getByRole("link", { name: /Tổng hợp/ }).click();
  await expect(page.locator(".vocab-list li")).toHaveCount(38);
  await page.locator("#mimi-n3-u02-101").click();
  await expect(page.getByText("Thẻ mới · #221")).toBeVisible();
  await expect(page.getByText("đồ trang trí")).toHaveCount(0);
  await page.keyboard.press("3");
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true })));
  await expect(page.getByText("đồ trang trí")).toHaveCount(0);
  await expect(page.locator("[data-grade]")).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(page.getByText("đồ trang trí")).toBeVisible();
  await expect(page.locator(".flash-flip")).toHaveCSS("transform", /matrix3d\(-1,/);
  await expect(page.locator("[data-grade]")).toHaveCount(4);
  for (const button of await page.locator("[data-grade]").all()) {
    const box = await button.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await fit(page);
  await page.screenshot({ path: test.info().outputPath("card.png") });
  await page.keyboard.press("1");
  await expect(page).toHaveURL(/tu=222/);
  await page.getByRole("button", { name: /Hoàn tác #221/ }).click();
  await expect(page).toHaveURL(/tu=221/);
  await page.getByRole("button", { name: "Xem nghĩa" }).click();
  await page.locator('[data-grade="3"]').click();
  await expect(page).toHaveURL(/tu=222/);
  await page.reload();
  await expect(page.getByText("Thẻ mới · #222")).toBeVisible();
  await page.goto("/bo-tu-vung");
  await page.getByRole("link", { name: /Học tiếp N3/ }).click();
  await expect(page.getByText("Thẻ mới · #222")).toBeVisible();
  await page.getByRole("button", { name: "Danh sách" }).click();
  await expect(page.locator("#mimi-n3-u02-102")).toBeFocused();
  await expect(page.locator(".vocab-counts")).toContainText("1 đã học");
  await page.setViewportSize({ width: 640, height: 400 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/bo-tu-vung?cap=N3&bai=12&tu=880");
  await expect(page.locator(".flash-flat")).toBeVisible();
  await page.getByRole("button", { name: "Xem nghĩa" }).click();
  await expect(page.getByText("tóm lại, nói cách khác")).toBeVisible();
  await fit(page);
  expect(await context.cookies().then(c => c.some(x => x.name === "hanami-session"))).toBe(false);
  expect(privateCalls).toEqual([]);
  expect(errors).toEqual([]);
});

test("Hẹn giờ lại thẻ Quên, tự học và mở bài qua liên kết cũ", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: new Date("2026-12-27T10:00:00Z") });
  await page.goto("/bo-tu-vung?cap=N3&bai=10&phan=4");
  await expect(page.locator(".vocab-list li")).toHaveCount(3);
  await page.getByRole("button", { name: "Học bằng thẻ" }).click();
  for (const [stt, grade] of [[751, 1], [752, 4], [753, 3]]) {
    await expect(page).toHaveURL(new RegExp("tu=" + stt));
    await page.getByRole("button", { name: "Xem nghĩa" }).click();
    await page.locator('[data-grade="' + grade + '"]').click();
  }
  await expect(page.getByText("Bạn đã học hết thẻ đến hạn")).toBeVisible();
  await page.clock.fastForward(65000);
  await page.getByRole("button", { name: "Ôn tiếp" }).click();
  await expect(page.getByText("Ôn tập · #751")).toBeVisible();
  await page.getByRole("button", { name: "Danh sách" }).click();
  await page.getByRole("button", { name: "Luyện tự do" }).click();
  await page.getByRole("button", { name: "Xem nghĩa" }).click();
  await expect(page.locator("[data-grade]")).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/tu=752/);
  await page.getByRole("button", { name: "Danh sách" }).click();
  await expect(page.locator(".vocab-counts")).toContainText("1 đến hạn");
});

test("Từ vựng · tra từ không dấu, tiếng Nhật và hai cách dùng います", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/dang-nhap");
  await page.getByRole("link", { name: /Học từ vựng không cần đăng nhập/ }).click();
  const input = page.getByRole("searchbox");
  await input.fill("do trang tri");
  await input.press("Enter");
  await expect(page.locator(".vocab-result").filter({ hasText: "飾り" }).first()).toBeVisible();
  await input.fill("います");
  await page.getByRole("button", { name: "Tìm từ" }).click();
  await expect(page.locator(".vocab-result").filter({ hasText: "có con, có người thân" })).toBeVisible();
  await expect(page.locator(".vocab-result").filter({ hasText: "đang ở một nơi" })).toBeVisible();
  await fit(page);
  await input.fill("#600");
  await input.press("Enter");
  await page.locator(".vocab-result").filter({ hasText: "すっかり" }).click();
  await expect(page).toHaveURL(/cap=N3&bai=8&tu=600/);
  await expect(page.getByText("すっかり", { exact: true })).toBeVisible();
  await fit(page);
});
