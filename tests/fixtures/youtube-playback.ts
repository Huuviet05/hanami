import { expect, type Page } from "@playwright/test";

import { windowFor } from "../../src/features/private-library/video-parts";
// Only the transcription response is a fixture. The iframe, stream, application
// clock and position writes must all run as they do for a library item.
export async function openInterview(page: Page) {
  const times = [0, 9.2, 36.5, 72.5, 265.5, 674.2, 835.25, 1100.5, 1384, 1560.5];
  const positions: number[] = [];
  const standard = process.env.HANAMI_YOUTUBE_STANDARD === "1";
  const host = standard ? "https://www.youtube.com" : "https://www.youtube-nocookie.com";
  let frames = 0;
  page.on("framenavigated", (frame) => {
    if (frame.url().startsWith(host + "/embed/")) frames++;
  });
  page.on("request", (req) => {
    if (!req.url().endsWith("/api/v1/library") || req.method() !== "POST") return;
    const body = req.postDataJSON();
    if (body.action === "position") positions.push(body.position);
  });
  await page.route("**/api/v1/library/youtube", (route) => {
    const { index, total, from, until } = windowFor(1584000, Number(route.request().postDataJSON().cursor ?? 0));
    return route.fulfill({
      json: {
        index,
        total,
        next: index + 1 < total ? String(index + 1) : null,
        title: "Phỏng vấn · thử trình phát",
        duration: 1584000,
        cues: times
          .map((s, i) => ({
            id: "t" + i,
            ja: "テスト " + i,
            vi: "Mốc thử " + i,
            start: Math.round(s * 1000),
            end: Math.round(s * 1000) + 3800,
          }))
          .filter((c) => c.start >= from && c.start < until),
      },
    });
  });
  const by = (name: string) => page.getByRole("button", { name, exact: true });
  await by("Thêm học liệu").click();
  await by("YouTube").click();
  await page.getByLabel("Liên kết YouTube").fill("https://youtu.be/5or-xr1OIWY");
  await by("Đồng ý và tạo phụ đề").click();
  const rows = page.locator(".private-lines button");
  await expect(rows).toHaveCount(times.length);
  await page.unroute("**/api/v1/library/youtube");
  if (standard) {
    await page.getByText("Tùy chọn trình phát", { exact: true }).click();
    await by("Dùng YouTube tiêu chuẩn").click();
  }
  const iframe = page.frameLocator('iframe[src^="' + host + '/embed/"]');
  const player = iframe.locator("video").first();
  const workspace = page.locator(".private-workspace");
  await expect(player).toBeAttached({ timeout: 25_000 });
  const clock = workspace.locator("p.tabular-nums").first();
  async function sample() {
    const actual = await player.evaluate(
      (el) => {
        const v = el as HTMLVideoElement;
        return {
          t: v.currentTime,
          duration: v.duration,
          ended: v.ended,
          paused: v.paused,
          seeking: v.seeking,
          ready: v.readyState,
          rate: v.playbackRate,
        };
      },
      undefined,
      { timeout: 12000 },
    );
    const [hh, mm, ss] = (await clock.innerText()).split(" / ")[0].split(":").map(Number);
    return { ...actual, ui: hh * 3600 + mm * 60 + ss, frames, saved: (positions.at(-1) ?? 0) / 1000 };
  }
  return { rows, sample, positions, times };
}

export async function runInterview(page: Page, mode: "continuous" | "seek") {
  const { rows, sample, positions, times } = await openInterview(page);
  if (mode === "seek") {
    for (const i of [1, 6, 9, 2]) {
      const at = times[i],
        begin = positions.length;
      await rows.nth(i).click();
      const fail = page.locator(".private-workspace [role=alert]").first();
      let landed = false;
      const deadline = Date.now() + 40_000;
      while (Date.now() < deadline) {
        await page.waitForTimeout(500);
        if (await fail.isVisible()) break;
        const s = await sample();
        if (
          s.duration > 1500 &&
          !s.paused &&
          !s.seeking &&
          s.ready >= 2 &&
          s.t > at + 1 &&
          s.t < at + 12 &&
          Math.abs(s.ui - s.t) < 0.6 &&
          positions.slice(begin).some((ms) => ms >= at * 1000 - 250 && ms <= at * 1000 + 12000)
        ) {
          landed = true;
          break;
        }
      }
      console.log("Tua", at, landed, JSON.stringify(await sample()), await fail.allTextContents());
      expect.soft(landed, "Tua đến " + at + " s, phát và lưu mốc thật").toBe(true);
      if (!landed)
        expect(
          positions.slice(begin).some((ms) => Math.abs(ms - at * 1000) < 1000),
          "Không được lưu mốc lỗi",
        ).toBe(false);
    }
    return;
  }

  const start = Date.now();
  if (process.env.HANAMI_YOUTUBE_STANDARD !== "1") await rows.first().click();
  let last = 0,
    motion = start,
    lastLog = -1,
    previous = start;
  while (true) {
    await page.waitForTimeout(1000);
    const s = await sample(),
      now = Date.now();
    if (s.duration > 1500 && !s.seeking && !s.paused && s.ready >= 2 && s.t > last) {
      expect(s.rate).toBe(1);
      expect(s.t - last, "Không được nhảy cóc").toBeLessThan((now - previous) / 1000 + 1.5);
      expect(Math.abs(s.ui - s.t), "Phụ đề phải theo video").toBeLessThan(1.5);
      last = s.t;
      motion = now;
    }
    previous = now;
    if (Math.floor(last / 15) > lastLog || s.ended || now - motion > 10000 || s.frames !== 1) {
      lastLog = Math.floor(last / 15);
      console.log("YouTube", Math.round((now - start) / 1000), "s, last", last, JSON.stringify(s));
    }
    expect(s.frames, "Không thay khung giữa chừng").toBe(1);
    expect(now - motion, "Không có tiến triển trong 30 giây").toBeLessThan(30000);
    if (s.ended && s.duration > 1500) {
      expect(last).toBeGreaterThan(s.duration - 3);
      expect((now - start) / 1000).toBeGreaterThan(s.duration - 3);
      await expect.poll(() => positions.at(-1) ?? 0).toBeGreaterThan((s.duration - 3) * 1000);
      return;
    }
  }
}
