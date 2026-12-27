import { test, expect, type Page } from "@playwright/test";
import { fixture } from "./fixtures/auth-server";
import { choices } from "../src/features/word-sets/course-review";
import type { Term } from "../src/features/word-sets/course";
import { readFileSync } from "node:fs";

const { state, server, accountId, resetCourse } = fixture();
const url = "/bo-tu-vung?cap=N3&bai=1&phan=1";
const endpoint = "/api/v1/course-progress";
const key = "hanami:vocab:v1:" + accountId;
const synced = (page: Page) => expect(page.getByText("Đã đồng bộ với tài khoản")).toBeVisible({ timeout: 12000 });
const totals = (page: Page) => page.locator(".vocab-counts");
const reveal = (page: Page) => page.getByRole("button", { name: "Xem nghĩa" }).click();

test.beforeAll(async () => {
  state.profile = { target_level: "N3", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" };
  await new Promise<void>(resolve => server.listen(3211, "127.0.0.1", resolve));
});
test.afterAll(() => { server.close(); });
test.beforeEach(() => { resetCourse(); });

async function signIn(page: Page, email = "test@example.invalid") {
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi liên kết đăng nhập" }).click();
  await expect(page.locator("h1")).toHaveText("Kiểm tra hộp thư");
  const inbox = await page.request.get("http://127.0.0.1:9099/emulator/v1/projects/demo-hanami/oobCodes");
  const messages = await inbox.json();
  const latest = [...messages.oobCodes].reverse().find((c: { email: string }) => c.email === email);
  await page.goto(latest.oobLink);
}

test("Thẻ tài khoản · màn hình rộng, công cụ và lịch Dễ đầu tiên", async ({ page }) => {
  await page.setViewportSize({ width: 1863, height: 930 });
  await signIn(page);
  await page.goto(url + "&tu=10");
  await synced(page);
  await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
  await reveal(page);
  await expect(page.locator(".flash-flip")).toHaveCSS("transform", /matrix3d\(-1,/);
  await expect(page.locator('[data-grade="4"]')).toHaveText("4Dễ3 ngày");
  await expect(page.locator('[data-grade="4"]')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: test.info().outputPath("account.png") });
  await page.getByRole("button", { name: "Hồ sơ cá nhân" }).click();
  await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Công cụ", exact: true }).click();
  const menu = page.getByRole("menu", { name: "Công cụ học tập" });
  await expect(menu).toHaveCSS("opacity", "1");
  await page.screenshot({ path: test.info().outputPath("tools.png") });
  await page.keyboard.press("Escape");
  const saved = page.waitForResponse(r => r.url().endsWith(endpoint) && r.request().postDataJSON()?.action === "grade");
  await page.keyboard.press("4");
  const response = await saved;
  expect(response.ok()).toBe(true);
  const { schedule } = (await response.json()).changes.find((c: { id: string }) => c.id === "mimi-n3-u01-010").value;
  expect(Date.parse(schedule.due) - Date.parse(schedule.last_review)).toBe(3 * 86400000);
  await synced(page);
  await expect(page.locator(".tree-leaf[aria-current] .tree-new")).toHaveText("16 thẻ mới");
});

test("Lịch tài khoản · hai thiết bị, giữ lịch cũ, hoàn tác, lỗi mạng và tách khách", async ({ page, browser, baseURL }) => {
  test.setTimeout(120000);
  const phone = await browser.newPage({ baseURL, viewport: { width: 360, height: 780 }, reducedMotion: "reduce" });
  const other = await browser.newPage({ baseURL });
  const post = (p: Page, data: unknown) => p.request.post(endpoint, { headers: { origin: baseURL! }, data });
  const read = { action: "read", owner: accountId, since: 0 };
  try {
    expect((await post(page, read)).status()).toBe(401);
    await page.goto(url);
    const terms: Term[] = JSON.parse(readFileSync("seed/bo-tu-vung-full-N5-N1/levels/N3.json", "utf8"));
    const old = { [terms[3].id]: choices(terms[3], undefined, Date.now())[3].entry };
    const guest = { [terms[6].id]: choices(terms[6], undefined, Date.now())[3].entry };
    await page.evaluate(({ key, old, guest }) => {
      localStorage.setItem(key + ":fsrs", JSON.stringify(old));
      localStorage.setItem(key, "N3/1/5");
      localStorage.setItem("hanami:vocab:v1:guest:fsrs", JSON.stringify(guest));
    }, { key, old, guest });
    await signIn(page);
    await imported(page);
    await page.goto(url);
    await synced(page);
    await expect(totals(page)).toContainText("2 đã học");
    await expect(page.getByText(/Học tiếp N3 .*#5/)).toBeVisible();
    expect(await page.evaluate(k => localStorage.getItem(k + ":fsrs"), key)).toBeNull();
    expect(await page.evaluate(() => localStorage.getItem("hanami:vocab:v1:guest:fsrs"))).toEqual(JSON.stringify(guest));
    expect((await post(page, { ...read, owner: "10000000-0000-4000-8000-000000000009" })).status()).toBe(403);
    expect((await post(page, { ...read, action: "position", last: "N3/1/999" })).status()).toBe(400);
    await signIn(phone);
    await phone.goto(url);
    await synced(phone);
    await expect(totals(phone)).toContainText("2 đã học");
    await page.getByRole("button", { name: "Học bằng thẻ" }).click();
    await synced(page);
    await reveal(page);
    await page.locator('[data-grade="3"]').click();
    await synced(page);
    const first = await (await post(page, read)).json();
    expect(first.last).toBe("N3/1/2");
    expect(first.changes.find((c: { id: string }) => c.id === terms[0].id).value.schedule.reps).toBe(1);
    await phone.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(totals(phone)).toContainText("3 đã học");
    await phone.getByText(/Học tiếp N3 .*#2/).click();
    await expect(phone.getByText("Thẻ mới · #2")).toBeVisible();
    await synced(phone);
    await expect(page.getByRole("button", { name: /Hoàn tác #1/ })).toBeEnabled();
    await page.keyboard.press("Control+z");
    await expect(page.getByText("Thẻ mới · #1", { exact: true })).toBeVisible();
    await synced(page);
    await phone.goto(url);
    await synced(phone);
    await expect(totals(phone)).toContainText("2 đã học");
    await expect(phone.getByText(/Học tiếp N3 .*#1/)).toBeVisible();

    // Lose the response after the server accepted the grade.
    let sent = "";
    await page.route("**" + endpoint, async route => {
      const body = route.request().postDataJSON();
      if (body.action === "grade" && !sent) {
        sent = body.event;
        await route.fetch();
        await route.abort();
      } else await route.continue();
    });
    await reveal(page);
    await page.locator('[data-grade="1"]').click();
    await page.getByRole("button", { name: "Thử lại" }).click();
    await synced(page);
    expect(sent).toBeTruthy();
    const saved = await (await post(page, read)).json();
    const updated = saved.changes.find((c: { id: string }) => c.id === terms[0].id);
    expect(updated.value.schedule.reps).toBe(1);
    expect(Date.parse(updated.value.schedule.due) - Date.parse(updated.value.schedule.last_review)).toBe(60000);
    await phone.reload();
    await synced(phone);
    await expect(totals(phone)).toContainText("3 đã học");
    expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    await signIn(other, "other@example.invalid");
    await other.goto(url);
    await synced(other);
    await expect(totals(other)).toContainText("0 đã học");
    await expect(other.getByText(/Học tiếp N3/)).toHaveCount(0);
    expect((await post(other, read)).status()).toBe(403);
  } finally {
    await other.close();
    await phone.close();
  }
});

const guestKey = "hanami:vocab:v1:guest";
const imported = (page: Page) => expect(page.getByText(/Đã đồng bộ tiến độ từ vựng/)).toBeVisible({ timeout: 12000 });
const noConfirmation = (page: Page) =>
  expect(page.getByRole("button", { name: /Đồng bộ ngay|Đồng bộ tiến độ trên máy|Để sau/ })).toHaveCount(0);

test("N2 và N1 · đồng bộ khách, chấm và hoàn tác không đổi lịch cấp khác", async ({ page, baseURL }) => {
  const read = async () => (await page.request.post(endpoint, { headers: { origin: baseURL! },
    data: { action: "read", owner: accountId, since: 0 } })).json();
  await page.goto("/bo-tu-vung?cap=N2&bai=4&tu=371");
  await reveal(page);
  await page.keyboard.press("4");
  await expect(page).toHaveURL(/tu=372$/);
  await expect.poll(() => page.evaluate(k => localStorage.getItem(k), guestKey)).toBe("N2/4/372");
  await signIn(page);
  await imported(page);
  const original = await read();
  expect(original.last).toBe("N2/4/372");
  expect(original.changes[0].id).toBe("mimi-n2-u04-101");
  await page.goto("/bo-tu-vung?cap=N1&bai=14&tu=1170");
  await synced(page);
  await reveal(page);
  await page.keyboard.press("3");
  await expect(page.getByRole("button", { name: "Hoàn tác #1170" })).toBeEnabled();
  expect((await read()).changes).toContainEqual(expect.objectContaining({
    id: "mimi-n1-u14-060", value: expect.objectContaining({ level: "N1", stt: 1170 }),
  }));
  await page.keyboard.press("Control+z");
  await expect(page.getByText("Thẻ mới · #1170")).toBeVisible();
  await synced(page);
  const restored = await read();
  expect(restored.last).toBe("N1/14/1170");
  expect(restored.changes).toContainEqual(original.changes[0]);
  expect(restored.changes).toContainEqual(expect.objectContaining({ id: "mimi-n1-u14-060", value: null }));
});

test("Tự động nhập khi đăng nhập lần đầu và giữ nguyên lịch ôn khi đổi tài khoản", async ({ page, baseURL }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  await page.getByRole("button", { name: "Học bằng thẻ" }).click();
  await reveal(page);
  await page.locator('[data-grade="3"]').click();
  await expect(page).toHaveURL(/tu=2$/);
  await expect.poll(() => page.evaluate(k => localStorage.getItem(k), guestKey)).toBe("N3/1/2");
  const original = await page.evaluate(k => localStorage.getItem(k + ":fsrs"), guestKey);
  const requests: string[] = [];
  page.on("request", req => { if (req.url().endsWith(endpoint)) requests.push(req.postDataJSON().action); });
  await signIn(page);
  await imported(page);
  await noConfirmation(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath("guest-mobile.png") });
  const response = await page.request.post(endpoint, { headers: { origin: baseURL! },
    data: { action: "read", owner: accountId, since: 0 } });
  const data = await response.json();
  expect(data.last).toBe("N3/1/2");
  expect(data.changes).toHaveLength(1);
  expect(data.changes[0].value).toEqual(Object.values(JSON.parse(original!))[0]);
  expect(await page.evaluate(k => localStorage.getItem(k + ":fsrs"), guestKey)).toBe(original);
  await page.getByRole("status").getByRole("link", { name: "Học tiếp", exact: true }).click();
  await synced(page);
  await expect(page.getByText("Thẻ mới · #2")).toBeVisible();
  await page.reload();
  await synced(page);
  await noConfirmation(page);
  await page.context().clearCookies();
  await signIn(page, "other@example.invalid");
  await page.goto(url);
  await synced(page);
  await expect(totals(page)).toContainText("0 đã học");
  await expect(page.getByText(/Học tiếp N3/)).toHaveCount(0);
  expect(requests.filter(action => action === "import")).toHaveLength(1);
});

test("Tự gửi lại sau mất mạng · ưu tiên lịch tài khoản và chỉ thêm thẻ còn thiếu", async ({ page, browser, baseURL }) => {
  test.setTimeout(90000);
  const terms: Term[] = JSON.parse(readFileSync("seed/bo-tu-vung-full-N5-N1/levels/N3.json", "utf8"));
  const [first, second, third] = terms;
  const old = choices(first, undefined, Date.now() - 3600000)[3].entry;
  const local = choices(second, undefined, Date.now() - 3600000)[2].entry;
  const guest = Object.fromEntries([first, second, third].map(t => [t.id, choices(t, undefined, Date.now())[0].entry]));
  const other = await browser.newPage({ baseURL });
  await signIn(other);
  const post = async (cmd: object) => (await other.request.post(endpoint, { headers: { origin: baseURL! },
    data: { owner: accountId, since: 0, ...cmd } })).json();
  await post({ action: "import", last: "N3/1/9", cards: { [first.id]: old } });
  await page.goto(url);
  await page.evaluate(({ guestKey, guest, key, local, id }) => {
    localStorage.setItem(guestKey + ":fsrs", JSON.stringify(guest));
    localStorage.setItem(guestKey, "N3/1/4");
    localStorage.setItem(key + ":fsrs", JSON.stringify({ [id]: local }));
    sessionStorage.setItem(key + ":later", "1");
  }, { guestKey, guest, key, local, id: second.id });
  let attempts = 0;
  await page.route("**" + endpoint, async route => {
    if (route.request().postDataJSON().action === "import" && ++attempts === 1) {
      await route.fetch();
      await route.abort();
    } else await route.continue();
  });
  await signIn(page);
  await expect(page.getByText(/sẽ tự thử đồng bộ lại/)).toBeVisible();
  expect(await page.evaluate(k => localStorage.getItem(k + ":imported"), guestKey)).toBeNull();
  await noConfirmation(page);
  await imported(page);
  expect(attempts).toBe(2);
  await page.screenshot({ path: test.info().outputPath("guest-desktop.png") });
  const result = await post({ action: "read" });
  expect(result.last).toBe("N3/1/9");
  expect(result.version).toBe(2);
  expect(Object.fromEntries(result.changes.map((c: { id: string; value: unknown }) => [c.id, c.value]))).toEqual({
    [first.id]: old, [second.id]: local, [third.id]: guest[third.id],
  });
  await other.goto(url);
  await synced(other);
  await expect(totals(other)).toContainText("3 đã học");
  await other.close();
  expect(await page.evaluate(k => localStorage.getItem(k + ":fsrs"), guestKey)).toBe(JSON.stringify(guest));
  await page.goto(url);
  await synced(page);
  await expect(totals(page)).toContainText("3 đã học");
  await noConfirmation(page);
});

test("Đổi tài khoản giữa lúc lỗi mạng không được nhận nhầm lịch ôn đang chờ", async ({ page }) => {
  test.setTimeout(90000);
  const [first]: Term[] = JSON.parse(readFileSync("seed/bo-tu-vung-full-N5-N1/levels/N3.json", "utf8"));
  const guest = { [first.id]: choices(first, undefined, Date.now())[2].entry };
  await page.goto(url);
  await page.evaluate(({ guestKey, guest }) => {
    localStorage.setItem(guestKey + ":fsrs", JSON.stringify(guest));
    localStorage.setItem(guestKey, "N3/1/2");
  }, { guestKey, guest });
  await page.route("**" + endpoint, route => route.abort());
  await signIn(page);
  await expect(page.getByText(/sẽ tự thử đồng bộ lại/)).toBeVisible();
  await page.goto("/dang-nhap?loi=phien");
  await page.context().clearCookies();
  await page.unroute("**" + endpoint);
  await signIn(page, "other@example.invalid");
  await page.goto(url);
  await synced(page);
  await expect(totals(page)).toContainText("0 đã học");
  await expect(page.getByText(/Học tiếp N3/)).toHaveCount(0);
  await page.context().clearCookies();
  await signIn(page);
  await imported(page);
  await page.goto(url);
  await synced(page);
  await expect(totals(page)).toContainText("1 đã học");
  await expect(page.getByText(/Học tiếp N3 .*#2/)).toBeVisible();
});
