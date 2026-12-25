import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import seed from "../seed/LES-N5-001.json" with { type: "json" };
import { analyzeContentFile } from "../scripts/content/validate.mjs";

test("CMS · bản nháp LES-N5-001 đã làm giàu hợp lệ schema và chỉ còn chặn quyền + âm thanh thật", async () => {
  const raw = await readFile(new URL("../seed/LES-N5-001.json", import.meta.url), "utf8");
  const report = analyzeContentFile(raw, { file: "LES-N5-001.json" });
  assert.equal(report.ok, true);
  assert.equal(report.publish_ready, false);
  assert.equal(report.errors.length, 0);
  assert.equal(report.warnings.length, 0);
  assert.equal(report.summary.vocabulary, 5);
  assert.equal(report.summary.grammar, 1);
  assert.equal(report.summary.questions, 5);
  assert.deepEqual(report.blockers, [
    "LES-N5-001: Chưa xác nhận quyền sử dụng.",
    "LES-N5-001: Thiếu âm thanh ở s-01.",
    "LES-N5-001: Thiếu âm thanh ở s-02.",
  ]);
});

test("CMS · báo lỗi khóa trùng, thiếu ngữ pháp và thiếu tệp media thực tế", async (t) => {
  const dup = analyzeContentFile('{"id":"A","id":"B"}', { file: "dup.json" });
  assert.equal(dup.ok, false);
  assert.match(dup.errors[0], /trùng trường id/);

  const missingGrammar = structuredClone(seed);
  delete missingGrammar.grammar[0].note_vi;
  const grammarReport = analyzeContentFile(JSON.stringify(missingGrammar), { file: "grammar.json" });
  assert.equal(grammarReport.ok, true);
  assert.equal(grammarReport.publish_ready, false);
  assert.equal(
    grammarReport.blockers.some((b) => b.includes("Bổ sung cấu trúc, ngữ cảnh, lưu ý và ví dụ song ngữ cho request-01.")),
    true,
  );

  const mediaRoot = await mkdtemp(join(tmpdir(), "hanami-media-"));
  t.after(() => rm(mediaRoot, { recursive: true, force: true }));
  const approved = structuredClone(seed);
  approved.rights_status = "approved";
  approved.dialogue[0].audio_asset_id = "s-01.mp3";
  approved.dialogue[1].audio_asset_id = "s-02.wav";
  approved.quiz.questions[0].image_asset_id = "mizu-card.png";

  const missingMedia = analyzeContentFile(JSON.stringify(approved), {
    file: "approved.json",
    mediaDir: mediaRoot,
  });
  assert.equal(missingMedia.ok, true);
  assert.equal(missingMedia.publish_ready, false);
  assert.equal(missingMedia.blockers.length, 3);

  await mkdir(join(mediaRoot, "lesson-audio"), { recursive: true });
  await mkdir(join(mediaRoot, "lesson-media"), { recursive: true });
  await writeFile(join(mediaRoot, "lesson-audio", "s-01.mp3"), Buffer.from("ID3placeholder"));
  await writeFile(join(mediaRoot, "lesson-audio", "s-02.wav"), Buffer.from("RIFF1234WAVE"));
  await writeFile(join(mediaRoot, "lesson-media", "mizu-card.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

  const ready = analyzeContentFile(JSON.stringify(approved), {
    file: "approved.json",
    mediaDir: mediaRoot,
  });
  assert.equal(ready.ok, true);
  assert.equal(ready.publish_ready, true);
  assert.equal(ready.blockers.length, 0);
});
