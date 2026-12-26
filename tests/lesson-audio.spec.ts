import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import n3 from "../seed/n3/media/index.json" with { type: "json" };
import index from "../seed/media/index.json" with { type: "json" };

for (const [level, clips, expected, root] of [
  ["N5", index.clips, 52, "seed/media"],
  ["N3", n3.clips, 60, "seed/n3/media"],
] as const) {
  test(`Chrome giải mã đủ ${expected} câu thoại ${level}, đúng thời lượng và một kênh`, async ({ page }) => {
    expect(clips).toHaveLength(expected);
    for (const clip of clips) {
      const bytes = await readFile(join(root, "lesson-audio", clip.file));
      const actual = await page.evaluate(async encoded => {
        const context = new OfflineAudioContext(1, 24000, 24000);
        const decoded = await context.decodeAudioData(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)).buffer);
        return { channels: decoded.numberOfChannels, ms: decoded.duration * 1000 };
      }, bytes.toString("base64"));
      expect(actual.channels, clip.file).toBe(1);
      expect(Math.abs(actual.ms - clip.duration_ms), clip.file).toBeLessThan(1);
    }
  });
}

test("Gọi món · thử lại, chuyển giọng và không lộ tệp của bài khác", async ({ page }) => {
  const path = "/am-thanh/mau/";
  expect((await page.request.get(path + index.clips[2].file)).status()).toBe(404);
  expect((await page.request.get(path + n3.clips[0].file)).status()).toBe(404);
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/bai-hoc/goi-mon");
  await page.route("**" + path + index.clips[0].file, r => r.abort(), { times: 1 });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Nghe khách").click();
  await expect(page.getByRole("alert").filter({ hasText: "Chưa phát được" })).toBeVisible();
  await button("Thử nghe lại khách").click();
  await expect(button("Dừng khách")).toBeVisible();
  await button("Nghe nhân viên").click();
  await expect(button("Nghe khách")).toBeVisible();
  await expect(button("Dừng nhân viên")).toBeVisible();
  await expect(button("Nghe nhân viên")).toBeVisible();
  await expect(page.getByText(/VOICEVOX Nemo/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (process.env.HANAMI_ARTIFACTS) {
    for (const width of [360, 1366]) {
      await page.setViewportSize({ width, height: 820 });
      await page.screenshot({ path: join(process.env.HANAMI_ARTIFACTS, "n5-" + width + ".png") });
    }
  }
});
