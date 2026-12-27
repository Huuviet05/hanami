import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { sectionsFor, sectionLink } from "../src/features/word-sets/sections";
import type { Term, Unit } from "../src/features/word-sets/course";

async function fit(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test("Từ vựng · đối chiếu mọi dòng hiển thị với 89 tệp bài của người soạn", async ({ page, request }) => {
  test.setTimeout(240000);
  const read = (file: string) => JSON.parse(readFileSync("seed/bo-tu-vung-full-N5-N1/" + file, "utf8"));
  const units: (Unit & { path: string })[] = read("mucluc.json");
  let count = 0;
  const parts = units.flatMap(unit => sectionsFor(unit).map(part => ({ unit, part })));
  expect(parts).toHaveLength(242);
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
  expect(count).toBe(5153);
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
  await expect(page.getByText("5.153 mục từ · 242 bài")).toBeVisible();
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
  await expect(page.getByText("đồ trang trí", { exact: true })).toBeVisible();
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
  const undo = page.getByRole("button", { name: /Hoàn tác #221/ });
  await expect(undo).toHaveAttribute("aria-keyshortcuts", "Control+Z");
  await page.keyboard.press("Control+Shift+z");
  const search = page.locator(".vocab-search input");
  await search.pressSequentially("a");
  await search.press("Control+z");
  await expect(search).toHaveValue("");
  await expect(undo).toBeEnabled();
  await page.locator(".vocab-lesson").focus();
  await page.evaluate(() => {
    for (const options of [{ isComposing: true }, { repeat: true }]) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, ...options }));
    }
  });
  await expect(page).toHaveURL(/tu=222/);
  await page.keyboard.press("Control+z");
  await expect(page).toHaveURL(/tu=221/);
  await expect(undo).toHaveCount(0);
  await expect(page.locator("[data-grade]")).toHaveCount(0);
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
  const current = page.locator(".tree-leaf[aria-current]");
  await expect(current.locator(".tree-learning")).toHaveText("2 đang học");
  await expect(current.locator(".tree-due")).toHaveText("0 đến hạn");
  await expect(page.getByRole("button", { name: "Ôn sớm thẻ #751" })).toBeVisible();
  await page.clock.fastForward(65000);
  await expect(page.getByRole("button", { name: /Ôn sớm/ })).toHaveCount(0);
  await expect(current.locator(".tree-learning")).toHaveText("1 đang học");
  await expect(current.locator(".tree-due")).toHaveText("1 đến hạn");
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
  await page.getByRole("button", { name: "Ôn thẻ" }).click();
  await page.getByRole("button", { name: "Xem nghĩa" }).click();
  await page.locator('[data-grade="4"]').click();
  await page.getByRole("button", { name: "Ôn sớm thẻ #753" }).click();
  await expect(page.getByText("Ôn sớm · #753")).toBeVisible();
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("hanami:vocab:v1:guest:fsrs")!));
  const before = await saved();
  await page.getByRole("button", { name: "Xem nghĩa" }).click();
  await expect(page.locator('[data-grade="2"] small')).toHaveText("<10 phút");
  await page.locator('[data-grade="2"]').click();
  await expect(page.getByText("Bạn đã học hết thẻ đến hạn")).toBeVisible();
  expect(await saved()).not.toEqual(before);
  await page.keyboard.press("Control+z");
  await expect(page.getByText("Ôn sớm · #753")).toBeVisible();
  expect(await saved()).toEqual(before);
  await page.keyboard.press("Control+z");
  expect(await saved()).toEqual(before);
});

test("Màn hình rộng · nghe từ, lật xem câu, đổi màu và đếm lại sau hoàn tác", async ({ page }) => {
  await page.setViewportSize({ width: 1863, height: 930 });
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [],
      cancel: () => { delete document.body.dataset.spoken; },
      speak: (u: SpeechSynthesisUtterance) => { document.body.dataset.spoken = u.lang + "/" + u.text; },
    } });
  });
  await page.goto("/bo-tu-vung?cap=N3&bai=1&tu=10");
  const flip = page.getByRole("button", { name: "Xem nghĩa" });
  await expect(flip).toBeEnabled();
  expect((await page.locator(".vocab-layout").boundingBox())!.width).toBeGreaterThan(1550);
  await expect(page.locator(".vocab-example")).toHaveCount(0);
  await page.keyboard.press("Shift+r");
  await expect(page.locator("body")).not.toHaveAttribute("data-spoken");
  await page.keyboard.press("r");
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "ja-JP/しりあい");
  await page.getByRole("button", { name: "Dừng phát âm" }).click();
  await expect(page.locator("body")).not.toHaveAttribute("data-spoken");
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await expect(page.locator(".theme-switch .lucide-sun")).toHaveCSS("opacity", "1");
  await expect(page.locator(".theme-switch .lucide-sun")).toHaveCSS("transition-duration", /0.3s/);
  await expect(page.locator("html")).not.toHaveAttribute("data-theme-change");
  const top = (await flip.boundingBox())!.y;
  await flip.click();
  await expect(page.locator("body")).not.toHaveAttribute("data-spoken");
  await page.getByRole("button", { name: "Nghe phát âm" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "ja-JP/しりあい");
  await expect(page.locator(".vocab-example rt")).toHaveText(["えき", "し", "あ", "あ"]);
  await expect(page.locator(".vocab-example .example-vi")).toHaveText("Tôi đã gặp người quen ở ga.");
  expect((await page.locator(".vocab-example mark").allTextContents()).join("")).toBe("知り合い");
  const exampleAudio = page.getByRole("button", { name: "Nghe câu ví dụ" });
  await expect(exampleAudio).toHaveAttribute("aria-keyshortcuts", "Shift+R");
  await page.keyboard.press("Shift+r");
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "ja-JP/駅で知り合いに会いました。");
  await page.keyboard.press("r");
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "ja-JP/しりあい");
  await expect(page.locator(".flash-flip")).toHaveCSS("transform", /matrix3d\(-1,/);
  await exampleAudio.click();
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "ja-JP/駅で知り合いに会いました。");
  const easy = page.locator('[data-grade="4"]');
  expect((await easy.boundingBox())!.y).toBeCloseTo(top, 0);
  await expect(page.locator("[data-grade] small")).toHaveText(["<1 phút", "<6 phút", "<10 phút", "3 ngày"]);
  // Moving focus to the search field can scroll the viewport, so check the grade position first.
  await page.locator(".vocab-search input").press("Shift+r");
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "ja-JP/駅で知り合いに会いました。");
  await easy.click();
  const schedule = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("hanami:vocab:v1:guest:fsrs")!)["mimi-n3-u01-010"].schedule);
  expect(Date.parse(schedule.due) - Date.parse(schedule.last_review)).toBe(3 * 86400000);
  await page.keyboard.press("Shift+r");
  await expect(page.locator("body")).not.toHaveAttribute("data-spoken");
  const active = page.locator(".tree-leaf[aria-current]");
  await expect(active.locator(".tree-new")).toHaveText("16 thẻ mới");
  await expect(page.locator('.tree-unit[aria-expanded="true"] .tree-new')).toHaveText("119 thẻ mới");
  await expect(page.locator('.tree-level[aria-expanded="true"] .tree-new')).toHaveText("879 thẻ mới");
  await page.getByRole("button", { name: "Hoàn tác #10" }).click();
  await expect(active.locator(".tree-new")).toHaveText("17 thẻ mới");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".theme-switch .lucide-sun")).toHaveCSS("transition-duration", "0s");
  await fit(page);
});

test("Từ vựng · ghi nhớ mục lục, lật thẻ im lặng kể cả khi từng bật tự đọc", async ({ page }) => {
  await page.setViewportSize({ width: 1863, height: 930 });
  await page.addInitScript(() => {
    localStorage.setItem("hanami:vocab:autoplay", "1");
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [],
      cancel() {},
      speak(u: SpeechSynthesisUtterance) {
        document.body.dataset.spoken = (document.body.dataset.spoken ?? "") + u.text;
      },
    } });
  });
  await page.goto("/bo-tu-vung?cap=N5&bai=1&tu=1");
  const flip = page.getByRole("button", { name: "Xem nghĩa" });
  const tree = page.locator("#vocab-tree");
  await expect(flip).toBeEnabled();
  await expect(page.getByRole("button", { name: "Tự phát âm khi lật thẻ" })).toHaveCount(0);
  await page.getByRole("button", { name: "Ẩn mục lục" }).click();
  await expect(tree).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: "Hiện mục lục" })).toBeVisible();
  await expect(flip).toBeEnabled();
  await expect(page.locator("body")).not.toHaveAttribute("data-spoken");
  await page.keyboard.press("Space");
  await expect(page.locator(".example-ja rt")).toHaveText(["わたし", "がくせい"]);
  await expect(page.locator(".example-vi")).toHaveText("Tôi là sinh viên.");
  await expect(page.locator("body")).not.toHaveAttribute("data-spoken");
  await page.getByRole("button", { name: "Nghe phát âm" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "わたし");
  await page.reload();
  await page.getByRole("button", { name: "Hiện mục lục" }).click();
  await expect(tree).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(tree).toBeHidden();
  const toggle = page.locator(".tree-toggle");
  await toggle.click();
  await expect(tree).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tree).toBeHidden();
  await flip.click();
  await expect(page.locator(".example-vi")).toBeVisible();
  await expect(page.locator("body")).not.toHaveAttribute("data-spoken");
  await expect(page.locator(".flash-flip")).toHaveCSS("transform", /matrix3d\(-1,/);
  for (const button of await page.locator("[data-grade], .vocab-audio").all()) {
    const bounds = (await button.boundingBox())!;
    expect(Math.min(bounds.width, bounds.height)).toBeGreaterThanOrEqual(44);
  }
  await page.goto("/bo-tu-vung?cap=N5&bai=2&tu=93");
  await flip.click();
  await expect(page.locator(".vocab-answer-word rt")).toHaveText("ねが");
  expect(await page.locator(".flash-scroll").evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  await fit(page);
});

test("N2 và N1 · mở phần tổng hợp, tìm thẻ, nghe từ và hoàn tác theo đúng cấp", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 860 });
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [], cancel() {},
      speak: (u: SpeechSynthesisUtterance) => { document.body.dataset.spoken = u.text; },
    } });
  });
  await page.goto("/bo-tu-vung");
  const tree = page.locator("#vocab-tree");
  await tree.getByRole("button", { name: /^N2/ }).click();
  await tree.getByRole("button", { name: /^Unit 04/ }).click();
  await tree.getByRole("link", { name: /Tổng hợp 1 .*371–390/ }).click();
  await expect(page.locator("#lesson-title")).toHaveText("Động từ ghép");
  await page.locator("#mimi-n2-u04-101").click();
  await page.keyboard.press("Shift+r");
  await expect(page.locator("body")).not.toHaveAttribute("data-spoken");
  await page.keyboard.press("Space");
  await expect(page.getByText("đứng dậy, vùng lên", { exact: true })).toBeVisible();
  await expect(page.locator(".example-vi")).toHaveText("Tôi từ từ đứng dậy khỏi ghế.");
  await expect(page.locator(".example-ja ruby rt")).toHaveText(["いす", "た", "あ"]);
  await expect(page.locator("body")).not.toHaveAttribute("data-spoken");
  await page.keyboard.press("Shift+r");
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "椅子からゆっくり立ち上がる。");
  await page.keyboard.press("r");
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "たちあがる");
  await page.keyboard.press("4");
  await expect(page).toHaveURL(/tu=372$/);
  await page.keyboard.press("Control+z");
  await expect(page).toHaveURL(/tu=371$/);
  await page.setViewportSize({ width: 360, height: 800 });
  const search = page.getByRole("searchbox");
  await search.fill("ついきゅう");
  await search.press("Enter");
  await expect(page.locator(".vocab-result strong")).toHaveText(["追及", "追求", "追究"]);
  await page.locator(".vocab-result").filter({ hasText: "追求" }).click();
  await expect(page.getByText("Thẻ mới · #369")).toBeVisible();
  await page.getByRole("button", { name: "Xem nghĩa" }).click();
  await expect(page.getByText("theo đuổi mục tiêu, lợi ích", { exact: true })).toBeVisible();
  await expect(page.locator(".example-vi")).toHaveText("Tôi theo đuổi lý tưởng.");
  await expect(page.locator(".example-ja ruby rt")).toHaveText(["りそう", "ついきゅう"]);
  await page.keyboard.press("Shift+r");
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "理想を追求する。");
  await page.keyboard.press("r");
  await expect(page.locator("body")).toHaveAttribute("data-spoken", "ついきゅう");
  await fit(page);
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

test("Thanh logo và menu cố định khi cuộn, nhớ thu gọn và chuyển sang di động", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 720 });
  await page.goto("/bo-tu-vung");
  const header = page.locator(".site-header");
  const rail = page.locator(".sidebar");
  const up = page.locator(".back-to-top");
  await expect(rail).toHaveCSS("width", "244px");
  const index = page.locator(".tree-leaf .tree-name small:first-child").first();
  await expect(index).toHaveText("01");
  expect(await index.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length;
  })).toBe(1);
  await page.locator(".rail-toggle").click();
  await expect(rail).toHaveCSS("width", "76px");
  await page.reload();
  await expect(page.locator(".rail-toggle")).toHaveAttribute("aria-expanded", "false");
  await expect(rail).toHaveCSS("width", "76px");
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(header).toHaveAttribute("data-scrolled", "");
  expect((await header.boundingBox())!.y).toBe(0);
  expect((await rail.boundingBox())!.y).toBe(70);
  await up.click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(up).toBeHidden();
  await expect(page.locator("main")).toBeFocused();
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(rail).toBeHidden();
  await expect(page.locator(".app-shell")).toHaveCSS("padding-left", "0px");
  await expect(page.locator(".mobile-nav")).toBeVisible();
  await page.goto("/bo-tu-vung?cap=N3&bai=1&tu=10");
  const grades = page.locator(".vocab-grades");
  await expect(grades.locator("button")).toBeEnabled();
  await expect.poll(() => grades.evaluate(el => el.getBoundingClientRect().bottom))
    .toBeLessThanOrEqual((await page.locator(".mobile-nav").boundingBox())!.y);
  await page.locator(".mobile-nav a[href*='#lookup']").click();
  await expect(page.locator("#lookup")).toBeFocused();
  await expect(page).toHaveURL(/tu=10#lookup$/);
  await expect(page.locator(".brand img")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".focus-toggle").press("Enter");
  await expect(page.locator(".mobile-nav")).toBeHidden();
  await expect(header).toHaveCSS("position", "fixed");
  await page.locator(".focus-toggle").press("Enter");
  await expect(page.locator(".mobile-nav")).toBeVisible();
});
