import { test, expect, type Page } from "@playwright/test";

const fit = async (page: Page) =>
  expect(await page.evaluate(() => innerWidth >= document.documentElement.scrollWidth)).toBe(true);

test.describe("Hệ thống Ngữ pháp JLPT N5–N1 (khách)", () => {
  test("Tổng quan 3 tab, chọn 5 cấp N5–N1, không render 632 mẫu cùng lúc", async ({ page }) => {
    await page.goto("/ngu-phap");
    await expect(page.getByRole("heading", { level: 1, name: "Ngữ pháp" })).toBeVisible();
    await expect(page.getByText(/632 mẫu JLPT N5–N1 · 53 Unit/)).toBeVisible();

    // 3 main tabs visible
    await expect(page.getByRole("tab", { name: /Ngữ pháp JLPT/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tab", { name: /Ngữ pháp theo bài học/ })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Đã lưu/ })).toBeVisible();

    // All 5 JLPT levels present with exact totals
    for (const [lv, count] of [
      ["N5", "0/100"],
      ["N4", "0/113"],
      ["N3", "0/140"],
      ["N2", "0/141"],
      ["N1", "0/138"],
    ]) {
      await expect(page.getByRole("button", { name: new RegExp(`${lv}.*${count}`) })).toBeVisible();
    }

    // Switch to N3 and verify Unit directory updates & URL reflects level
    await page.getByRole("button", { name: /N3.*0\/140/ }).click();
    await expect(page).toHaveURL(/cap=N3/);
    await expect(page.getByRole("heading", { level: 2, name: /Ngữ pháp JLPT N3/ })).toBeVisible();
    const unitCardCount = await page.locator(".grm-unit-card").count();
    expect(unitCardCount).toBe(13);

    // Performance guard: never renders all 632 pattern cards at once
    expect(await page.locator(".grm-pattern-row").count()).toBeLessThanOrEqual(20);
  });

  test("Tìm kiếm thông minh (Nhật, Việt không dấu, #STT), đồng bộ URL, xóa lọc & empty state", async ({ page }) => {
    await page.goto("/ngu-phap");
    const search = page.getByRole("searchbox", { name: "Tìm mẫu ngữ pháp" });

    // Search Vietnamese unaccented -> highlights accented Vietnamese result
    await search.fill("dieu kien");
    await expect(page).toHaveURL(/q=dieu\+kien|q=dieu%20kien/);
    await expect(page.getByRole("heading", { name: /\d+ kết quả phù hợp/ })).toBeVisible();
    await expect(page.locator("mark.grm-mark").first()).toBeVisible();
    expect(await page.locator(".grm-pattern-row").count()).toBeLessThanOrEqual(20);

    // Search Japanese structure
    await search.fill("によって");
    await expect(page.getByRole("heading", { name: /\d+ kết quả phù hợp/ })).toBeVisible();
    await expect(page.locator(".grm-pattern-row").first()).toContainText("によって");

    // Search by #stt
    await search.fill("#25");
    await expect(page.locator(".grm-pattern-row").first()).toContainText("#25");

    // Empty state + clear filters
    await search.fill("khongtonTaiMauNay99999");
    await expect(page.getByText("Không tìm thấy mẫu ngữ pháp phù hợp")).toBeVisible();
    await page.getByRole("button", { name: "Xóa bộ lọc" }).first().click();
    await expect(page.locator(".grm-unit-card").first()).toBeVisible();
  });

  test("Lọc danh sách dài trước khi phân trang và khôi phục trang đã lưu", async ({ page, request }) => {
    const ids: string[] = [];
    for (const pageNum of [1, 2, 3]) {
      const response = await request.get(`/api/v1/grammar/search?limit=60&page=${pageNum}`);
      expect(response.ok()).toBeTruthy();
      const data = await response.json();
      ids.push(...data.items.map((item: { id: string }) => item.id));
    }
    expect(ids).toHaveLength(180);
    const empty = await request.post("/api/v1/grammar/search", { data: [] });
    expect((await empty.json()).total).toBe(0);
    const invalid = await request.post("/api/v1/grammar/search", { data: ["bad"] });
    expect(invalid.status()).toBe(400);
    await page.addInitScript((entries) => {
      const state = { status: "mastered", favorite: true, updated_at: new Date().toISOString() };
      const items = Object.fromEntries(entries.map((id) => [id, state]));
      localStorage.setItem("hanami:grammar:v1:guest", JSON.stringify({ items, last: null }));
    }, ids);
    await page.goto("/ngu-phap?trangthai=mastered&trang=9");
    await expect(page.getByRole("heading", { name: "180 kết quả phù hợp" })).toBeVisible();
    await expect(page.locator(".grm-pattern-row").last().locator(`a[href="/ngu-phap/mau/${ids[179]}"]`).first()).toBeVisible();
    await page.goto("/ngu-phap?tab=da-luu&trang=9");
    await expect(page.getByText("Trang 9 / 9")).toBeVisible();
    await expect(page.locator(".grm-pattern-row").last().locator(`a[href="/ngu-phap/mau/${ids[179]}"]`).first()).toBeVisible();
    await page.goto("/ngu-phap?trangthai=unseen");
    await expect(page.getByRole("heading", { name: "452 kết quả phù hợp" })).toBeVisible();
    await page.getByRole("searchbox", { name: "Tìm mẫu ngữ pháp" }).fill("jlpt-n3");
    await expect(page.getByRole("heading", { name: "140 kết quả phù hợp" })).toBeVisible();
    await page.getByRole("button", { name: "Sau", exact: true }).click();
    await expect(page.getByText("Trang 2 / 7")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Trang 2 / 7")).toBeVisible();
  });

  test("Furigana có thể tải lại nếu trình duyệt chặn lần đầu", async ({ page }) => {
    await page.addInitScript(() => {
      const original = window.Worker;
      window.Worker = new Proxy(original, {
        construct(target, args) {
          if (String(args[0]).endsWith("/hanami-reading.js") && !sessionStorage.getItem("allow-readings")) {
            throw new DOMException("Unavailable", "SecurityError");
          }
          return Reflect.construct(target, args);
        },
      });
    });
    await page.goto("/ngu-phap/n5/1");
    await expect(page.locator(".grm-pattern-row").first()).toContainText("父は医者です");
    const retry = page.getByRole("button", { name: "Thử lại Furigana" });
    await expect(retry).toBeVisible();
    await page.evaluate(() => sessionStorage.setItem("allow-readings", "1"));
    await retry.click();
    await expect(page.locator("ruby rt").first()).toBeVisible({ timeout: 15000 });
  });

  test("Trang học Unit, chi tiết mẫu, ký hiệu, lưu tiến độ localStorage & đồng bộ lại trang Tổng quan", async ({ page }) => {
    await page.goto("/ngu-phap/n5/1");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // Hide all translations -> reveal single translation
    await page.getByRole("button", { name: "Ẩn tất cả bản dịch" }).click();
    await expect(page.getByText("Bản dịch đang ẩn để tự đọc hiểu").first()).toBeVisible();
    await page.getByRole("button", { name: "Hiện bản dịch" }).first().click();
    await expect(page.locator(".grm-trans-reveal").first()).toBeVisible();

    // Default Furigana is enabled -> renders real <ruby><rt>, and toggling turns it off & back on
    await expect(page.locator("ruby rt").first()).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Furigana/ }).click();
    await expect(page.locator("ruby rt")).toHaveCount(0);
    await page.getByRole("button", { name: /Furigana/ }).click();
    await expect(page.locator("ruby rt").first()).toBeVisible({ timeout: 15000 });

    // Favorite & mark mastered on first pattern
    const firstRow = page.locator(".grm-pattern-row").first();
    await firstRow.getByRole("button", { name: "Lưu yêu thích" }).click();
    await firstRow.getByRole("button", { name: "Đánh dấu đã thuộc" }).click();
    await expect(firstRow).toHaveAttribute("data-mastered", "true");

    // Reload persists via localStorage
    await page.reload();
    await expect(page.locator(".grm-pattern-row").first()).toHaveAttribute("data-mastered", "true");
    await expect(page.getByText(/1\/\d+ mẫu đã thuộc/)).toBeVisible();

    // Open Detail page -> verifies notation table, sibling rail & prev/next navigation
    await page.locator(".grm-pattern-row").first().getByRole("link", { name: "Chi tiết" }).click();
    await expect(page).toHaveURL(/\/ngu-phap\/mau\/jlpt-n5-u01-001/);
    await expect(page.getByRole("heading", { name: "Bảng giải thích ký hiệu" })).toBeVisible();
    await expect(page.getByText("Aい / Aな")).toBeVisible();
    await expect(page.locator('.grm-sibling-item[aria-current="page"]')).toBeVisible();

    // Navigate to next pattern
    await page.getByRole("link", { name: /Mẫu tiếp theo/ }).click();
    await expect(page).toHaveURL(/\/ngu-phap\/mau\/jlpt-n5-u01-002/);

    // Return to Overview: Continue Learning banner + Tab "Đã lưu" both reflect real progress
    await page.goto("/ngu-phap");
    await expect(page.getByRole("region", { name: "Tiếp tục học ngữ pháp" })).toBeVisible();
    await page.getByRole("tab", { name: /Đã lưu/ }).click();
    await expect(page.locator(".grm-pattern-row")).toHaveCount(1);
  });

  test("Chế độ học tập trung: hiện từng phần, phím tắt, IME an toàn & tổng kết hoàn thành Unit", async ({ page }) => {
    await page.goto("/ngu-phap/n5/8/hoc");
    await expect(page.getByRole("button", { name: /Lưu yêu thích/ })).toBeEnabled();
    await expect(page.getByRole("button", { name: /Chưa nhớ/ })).toBeDisabled();
    const counter = page.getByText(/^1 \/ \d+$/);
    await expect(counter).toBeVisible();
    const total = Number((await counter.textContent())!.split("/")[1]!.trim());

    // Progressive reveal via keyboard Space / E / T
    await page.keyboard.press("2");
    await expect(counter).toBeVisible();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /Chưa nhớ/ })).toBeEnabled();
    await expect(page.getByText("Ý nghĩa", { exact: true })).toBeVisible();
    await page.keyboard.press("e");
    await expect(page.getByText("Ví dụ tiếng Nhật", { exact: true })).toBeVisible();
    await page.keyboard.press("t");
    await expect(page.getByText("Bản dịch", { exact: true })).toBeVisible();

    // IME composition must NOT trigger navigation/grading shortcuts
    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "2", isComposing: true, bubbles: true }));
    });
    await expect(page.getByText(`1 / ${total}`)).toBeVisible();

    // Grade first item as "Chưa nhớ" (1) and rest as "Đã thuộc" (2) to reach Unit completion summary
    await page.keyboard.press("1");
    await expect(page.getByText(`2 / ${total}`)).toBeVisible();

    for (let i = 2; i <= total; i++) {
      await page.keyboard.press("Space");
      await page.keyboard.press("2");
    }

    await expect(page.getByRole("region", { name: "Tổng kết hoàn thành Unit" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Ôn lại 1 mẫu chưa nhớ/ })).toBeVisible();

    // Clicking "Ôn lại 1 mẫu chưa nhớ" starts a focused 1-card review
    await page.getByRole("button", { name: /Ôn lại 1 mẫu chưa nhớ/ }).click();
    await expect(page.getByText("1 / 1")).toBeVisible();
    await expect(page.getByText("Ôn mẫu chưa nhớ")).toBeVisible();
  });

  test("Tìm ngay trong Unit, lọc theo tiến độ và bỏ lọc", async ({ page }) => {
    await page.goto("/ngu-phap/n5/1");
    const input = page.getByRole("searchbox", { name: "Tìm trong Unit" });
    await input.fill("bo toi la bac si");
    const rows = page.locator(".grm-pattern-row");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("NはNです");
    await rows.first().getByRole("button", { name: "Đánh dấu đã thuộc" }).click();
    await input.clear();
    await page.getByRole("combobox", { name: "Lọc theo trạng thái học" }).selectOption("mastered");
    await expect(rows).toHaveCount(1);
    await input.fill("khongkhop");
    await expect(rows).toHaveCount(0);
    await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
    await expect(rows).toHaveCount(11);
  });

  test("Màn hình hẹp giữ ba tab, vị trí tự chấm và mẫu đang học khi tải lại", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/ngu-phap");
    const tabs = page.getByRole("tab");
    for (const tab of await tabs.all()) await expect(tab).toBeInViewport({ ratio: 1 });
    await tabs.first().focus();
    await page.keyboard.press("ArrowLeft");
    await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await page.getByRole("link", { name: "Bắt đầu học" }).click();
    const grade = page.getByRole("button", { name: /Đã thuộc/ });
    await expect(grade).toBeDisabled();
    const top = (await grade.boundingBox())!.y;
    await page.getByRole("button", { name: "Hiện toàn bộ nội dung" }).click();
    await expect(grade).toBeEnabled();
    await expect(page.getByText("Bố tôi là bác sĩ.")).toBeInViewport({ ratio: 1 });
    expect(Math.abs((await grade.boundingBox())!.y - top)).toBeLessThan(1);
    await grade.click();
    await expect(page).toHaveURL(/id=jlpt-n5-u01-002/);
    await page.reload();
    await expect(page.getByText("2 / 11", { exact: true })).toBeVisible();
    await expect(page.locator(".grm-formula")).toHaveText("Nだ");
  });

  test("Không tự chuyển mẫu nếu trình duyệt từ chối lưu kết quả", async ({ page }) => {
    await page.addInitScript(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === "hanami:grammar:v1:guest") throw new DOMException("Storage full", "QuotaExceededError");
        original.call(this, key, value);
      };
    });
    await page.goto("/ngu-phap/n5/1/hoc");
    await page.getByRole("button", { name: /Hiện ý nghĩa tiếng Việt/ }).click();
    await page.getByRole("button", { name: /Đã thuộc/ }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Trình duyệt không cho phép lưu" })).toBeVisible();
    await expect(page.getByText("1 / 11", { exact: true })).toBeVisible();
  });

  test("Responsive 360/390/768/1440px, nút chạm >= 44px, Dark mode & prefers-reduced-motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of ["/ngu-phap", "/ngu-phap/n5/1", "/ngu-phap/mau/jlpt-n5-u01-001", "/ngu-phap/n5/1/hoc"]) {
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();
      for (const width of [360, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 820 });
        await fit(page);
      }
    }

    // Verify primary study buttons meet >= 44px touch height on mobile 360px
    await page.setViewportSize({ width: 360, height: 820 });
    await page.goto("/ngu-phap/n5/1/hoc");
    for (const name of ["Chưa nhớ", "Đã thuộc", "Lưu"]) {
      const box = await page.getByRole("button", { name: new RegExp(name) }).first().boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    // Dark mode via real ThemeSwitch button renders cleanly without overflow
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.goto("/ngu-phap");
    await page.getByRole("button", { name: "Đổi chế độ sáng tối" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await fit(page);
  });
});
