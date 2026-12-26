import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { betaOrigin, learningOrigin } from "../scripts/release/beta.mjs";
import { fileSizeError, uploadLimits } from "../src/features/content/upload-limits.ts";

test("Chỉ gửi phiên thử tới localhost hoặc cặp Beta và Supabase của Hanami", () => {
  const database = "https://xhpdijlcdhuoyyinxwxj.supabase.co";
  assert.equal(learningOrigin("http://localhost:3000", database), "http://localhost:3000");
  assert.equal(learningOrigin(betaOrigin, database), betaOrigin);
  for (const origin of [undefined, betaOrigin + ".example.org", betaOrigin + "/", betaOrigin.replace("https", "http")]) {
    assert.throws(() => learningOrigin(origin, database));
  }
  assert.throws(() => learningOrigin(betaOrigin, "https://example.org"));
});

test("Vercel tắt xem thử cả khi thiếu cấu hình hoặc bật nhầm cờ cục bộ", () => {
  const code = `
    import { previewEnabled } from "./src/features/shell/preview-enabled.ts";
    import assert from "node:assert/strict";
    delete process.env.SUPABASE_URL;
    delete process.env.ENABLE_PREVIEW;
    process.env.VERCEL = "1";
    assert.equal(previewEnabled(), false);
    process.env.ENABLE_PREVIEW = "1";
    assert.equal(previewEnabled(), false);
    delete process.env.VERCEL;
    assert.equal(previewEnabled(), true);
  `;
  execFileSync(process.execPath, ["--conditions=react-server", "--input-type=module", "-e", code]);
});

test("CMS dành chỗ cho multipart trên Hobby và giữ giới hạn gốc khi chạy riêng", () => {
  const hosted = uploadLimits(true);
  assert.deepEqual(hosted, { audio: 4, image: 4, data: 4 });
  assert.deepEqual(uploadLimits(false), { audio: 8, image: 4, data: 10 });
  assert.equal(fileSizeError(4 * 1024 ** 2, hosted.data), "");
  assert.match(fileSizeError(4 * 1024 ** 2 + 1, hosted.audio), /4 MB/);
});
