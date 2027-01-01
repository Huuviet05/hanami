import assert from "node:assert/strict";
import { chromium, expect as baseExpect } from "@playwright/test";
import { betaOrigin } from "./beta.mjs";

// Public, read-only checks. Never submit the sign-in form or reuse a browser profile.
const expect = baseExpect.configure({ timeout: 20000 });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const context = await browser.newContext({
    baseURL: betaOrigin, locale: "vi-VN", viewport: { width: 360, height: 800 },
  });
  const page = await context.newPage();
  const login = betaOrigin + "/dang-nhap";
  const response = await page.goto(login);
  assert.equal(response.status(), 200);
  const headers = response.headers();
  assert.match(headers["x-robots-tag"], /noindex/);
  assert.equal(headers["x-content-type-options"], "nosniff");
  assert.match(headers["cache-control"], /no-store/);
  await expect(page.getByRole("button", { name: "Gửi liên kết đăng nhập" })).toBeVisible();
  const google = page.getByRole("button", { name: "Tiếp tục với Google" });
  await expect(google).toBeVisible();
  assert.ok((await google.boundingBox())?.height >= 44);
  await expect(page.getByRole("textbox", { name: "Email" })).toBeEditable();
  await expect(page.getByText("Xem thử Hanami")).toHaveCount(0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("PASS Trang đăng nhập 360 px, tắt xem thử và lập chỉ mục");
  await page.getByRole("link", { name: "Học từ vựng không cần đăng nhập" }).click();
  await expect(page).toHaveURL(betaOrigin + "/bo-tu-vung");
  await expect(page.getByRole("heading", { name: "Từ vựng Nhật – Việt" })).toBeVisible();
  for (const [locale, language] of [["en", "English"], ["ja", "日本語"], ["vi", "Tiếng Việt"]]) {
    const trigger = page.locator(".language-trigger");
    await expect(trigger).toBeEnabled();
    await trigger.press("Enter");
    await page.getByRole("menuitemradio", { name: language }).press("Enter");
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(trigger).toBeFocused();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(trigger).toHaveAccessibleName(new RegExp(language));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (locale === "en") await expect(page.getByRole("heading", { name: "Japanese–Vietnamese vocabulary" })).toBeVisible();
    console.log("PASS Đổi ngôn ngữ bằng bàn phím, giữ lựa chọn sau tải lại", locale);
  }
  await page.goto("/bo-tu-vung?cap=N3&bai=12&tu=880");
  await expect(page.getByText("つまり", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Xem nghĩa" }).click();
  await expect(page.getByText("tóm lại, nói cách khác", { exact: true })).toBeVisible();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.goto("/");
  await expect(page).toHaveURL(betaOrigin + "/bo-tu-vung");
  console.log("PASS Học từ vựng không cần đăng nhập từ trang chủ và trang đăng nhập");

  await page.goto("/on-the");
  await expect(page.getByRole("heading", { name: "Giáo trình Hanami" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bộ của tôi" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Thùng rác" })).toHaveCount(0);
  await page.getByRole("button", { name: "Mở N3",exact:true }).click();
  await page.getByRole("button", {name:/^Mở Unit 01/}).first().click();
  await page.locator(".deck-browser li li li .deck-name").first().click();
  await page.getByRole("link", { name: "Bắt đầu ôn" }).click();
  await expect(page).toHaveURL(betaOrigin + "/on-the?cap=N3&bai=1&phan=1");
  await expect(page.getByRole("button", {name:"Xem nghĩa"})).toBeVisible();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("PASS Cây giáo trình công khai ở 360 px, không có thẻ cá nhân");
  await page.setViewportSize({ width: 1366, height: 850 });
  for (const path of [
    "/bo-tu-vung/bo-sung", "/bo-the", "/bo-the?action=trash", "/on-the?all=1", "/on-the?deck=invalid", "/on-the?practice=invalid", "/bai-hoc", "/bai-hoc/goi-mon", "/quan-tri/hoc-lieu", "/quan-tri/he-thong",
    "/jlpt?level=N3&year=2025&month=7", "/jlpt?level=N5&view=books", "/jlpt?view=practice", "/jlpt/n3", "/jlpt/n3/theo-ky", "/jlpt/n3/thi-thu", "/jlpt/n3/san-sang",
    "/jlpt?level=N3&jlpt_group=reading&form=notice", "/lo-trinh/n3", "/luyen-nghe/LES-N3-001", "/luyen-nghe/LES-N3-001/chep-chinh-ta",
    "/quan-tri/hoc-lieu/luyen-n3", "/thong-ke", "/cai-dat", "/thu-vien",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(login);
    await expect(page.getByRole("textbox", { name: "Email" })).toBeVisible();
    console.log("PASS Khách được chuyển đến đăng nhập từ", path);
  }

  const get = path => context.request.get(path, { maxRedirects: 0 });
  assert.equal((await get("/api/v1/library/00000000-0000-4000-8000-000000000001?v=1")).status(),404);
  for (const path of ["today", "reviews/queue", "analytics/skills", "reports", "admin/health", "admin/lessons", "admin/assets"]) {
    const response = await get("/api/v1/" + path);
    assert.equal(response.status(), 401, path);
  }
  console.log("PASS Bảy API học tập và quản trị yêu cầu đăng nhập");
  const bank = await get("/api/v1/attempts/bank?mode=jlpt&bank_version=1&level=N3&jlpt_group=reading&form=notice");
  const attempt = await context.request.post("/api/v1/attempts", {
    headers: { origin: betaOrigin },
    data: { mode: "jlpt", bank_version: 1, level: "N3", jlpt_group: "listening", form: "action", count: 3 },
  });
  for (const response of [bank, attempt]) {
    assert.equal(response.status(), 401);
    assert.doesNotMatch(await response.text(), /correct_option_id|explanation_vi|facets|attempt_id/);
    console.log("PASS Khách không nhận được dữ liệu JLPT từ", new URL(response.url()).pathname);
  }
  const youtube = await context.request.post("/api/v1/library/youtube", {
    headers: { origin: betaOrigin }, data: { id: "abcdefghijk", consent: true },
  });
  assert.equal(youtube.status(), 401);
  console.log("PASS Tạo phụ đề YouTube yêu cầu đăng nhập");
  const course = await context.request.post("/api/v1/course-progress", {
    headers: { origin: betaOrigin },
    data: { action: "read", owner: "10000000-0000-4000-8000-000000000001", since: 0 },
  });
  assert.equal(course.status(), 401);
  assert.match(course.headers()["cache-control"], /no-store/);
  console.log("PASS Khách không đọc được lịch ôn của tài khoản");
  await page.goto("/phong");
  await expect(page.locator(".live-wrap h1")).toHaveText("Phòng quiz");
  await expect(page.getByRole("button", { name: "Xin vào phòng" })).toBeDisabled();
  await expect(page.locator(".avatar-line button")).toHaveCount(6);
  await page.getByRole("button",{name:"Thỏ",exact:true}).click();
  await expect(page.locator(".avatar-line [aria-pressed=true]")).toHaveAccessibleName("Thỏ");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log("PASS Chọn ảnh đại diện tại sảnh 360 px");
  await page.getByRole("button", { name: "Tạo phòng", exact: true }).click();
  await expect(page.getByRole("link", { name: "Hãy đăng nhập để tạo phòng." })).toBeVisible();
  console.log("PASS Khách vào phòng bằng PIN, tạo phòng yêu cầu đăng nhập");
  await page.goto("/quiz");
  await expect(page.locator(".studio-title")).toHaveText("Thư viện quiz");
  await expect(page.locator(".studio [role=alert]")).toHaveCount(0);
  await expect(page.locator(".studio-row").first()).toBeVisible();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("PASS Thư viện quiz công khai có nội dung, không tràn 360 px");
  for (const path of ["/quiz/soan", "/quiz/bao-cao", "/quiz/bai-giao",
    "/quiz/luot-lam", "/quiz/luot-lam/00000000-0000-4000-8000-000000000000",
    "/quiz/luot-lam/00000000-0000-4000-8000-000000000000/luyen-lai"]) {
    await page.goto(path);
    await expect(page).toHaveURL(login);
    console.log("PASS Khách cần đăng nhập", path);
  }
  const clock=await context.request.get("/api/v1/quiz-time");
  assert.equal(clock.status(),200);
  assert.ok(Number.isSafeInteger((await clock.json()).now));
  assert.match(clock.headers()["cache-control"],/no-store/);
  console.log("PASS Mốc đo thời gian quiz lấy từ máy chủ, không lưu đệm");
  await page.goto("/phong/bai/00000000-0000-4000-8000-000000000000");
  await expect(page.locator(".live-wrap [role=alert]")).toHaveText("Không tìm thấy bài giao.");
  await expect(page.locator(".live-choices")).toHaveCount(0);
  console.log("PASS Kiểm tra liên kết bài giao không tồn tại trên máy chủ");
  const readRoom = await context.request.post("/api/v1/live", {
    headers: { origin: betaOrigin }, data: { action: "read", pin: "00000000" },
  });
  assert.equal(readRoom.status(), 200);
  assert.match(readRoom.headers()["cache-control"], /no-store/);
  assert.deepEqual(await readRoom.json(), { error: "needJoin" });
  console.log("PASS Chưa vào phòng không nhận được câu hỏi hoặc bảng điểm");
  for (const path of ["/am-thanh/", "/am-thanh/mau/"]) {
    for (const level of ["n5", "n3"]) {
      const clip = await get(path + "hanami-" + level + "-001-s-01-v1.wav");
      assert.equal(clip.status(), 404, path + level);
    }
  }
  const image = await get("/api/v1/card-image/00000000-0000-4000-8000-000000000001");
  assert.equal(image.status(), 404);
  assert.equal((await get("/api/v1/subtitle/00000000-0000-4000-8000-000000000001?code=LES-N3-001&line=s-01&revision=1")).status(), 404);
  console.log("PASS Khách không tải được ảnh riêng của thẻ");
  const callback = await get("/auth/callback");
  assert.equal(callback.status(), 303);
  assert.equal(callback.headers().location, login + "?loi=lien-ket");
  assert.match(callback.headers()["cache-control"], /private.*no-store/);
  assert.equal(callback.headers()["referrer-policy"], "no-referrer");
  const googleCallback = await get("/auth/google/callback");
  assert.equal(googleCallback.status(), 303);
  assert.equal(googleCallback.headers().location, login + "?loi=google-het-han");
  assert.match(googleCallback.headers()["cache-control"], /private.*no-store/);
  assert.equal(googleCallback.headers()["referrer-policy"], "no-referrer");
  assert.equal((await context.cookies()).some(c => c.name === "hanami-session"), false);
  console.log("PASS Chặn âm thanh riêng, bản mẫu và callback Google/Email Link thiếu thông tin");
} finally {
  await browser.close();
}
