import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import seed from "../seed/LES-N5-001.json" with { type: "json" };
import { analyzeContentDirectory, analyzeContentFile } from "../scripts/content/validate.mjs";

test("CMS · bản nháp LES-N5-001 đã làm giàu hợp lệ schema và đủ âm thanh và chờ duyệt quyền", async () => {
  const raw = await readFile(new URL("../seed/LES-N5-001.json", import.meta.url), "utf8");
  const report = analyzeContentFile(raw, { file: "LES-N5-001.json", mediaDir: "seed/media" });
  assert.equal(report.ok, true);
  assert.equal(report.structure_valid, true);
  assert.equal(report.links_valid, true);
  assert.equal(report.rights_approved, false);
  assert.equal(report.media_status, "verified");
  assert.equal(report.publish_ready, false);
  assert.equal(report.errors.length, 0);
  assert.equal(report.warnings.length, 0);
  assert.equal(report.summary.vocabulary, 5);
  assert.equal(report.summary.grammar, 1);
  assert.equal(report.summary.questions, 5);
  assert.deepEqual(report.blockers, [
    "LES-N5-001: Chưa xác nhận quyền sử dụng.",
  ]);
});

test("CMS · không bao giờ trả publish_ready=true khi chưa truyền mediaDir hoặc tệp hỏng/rỗng/sai định dạng", async (t) => {
  const approved = structuredClone(seed);
  approved.rights_status = "approved";
  approved.dialogue[0].audio_asset_id = "s-01.mp3";
  approved.dialogue[1].audio_asset_id = "s-02.wav";
  approved.quiz.questions[0].image_asset_id = "mizu-card.png";

  // Without mediaDir -> MUST be unverified and publish_ready=false
  const unverified = analyzeContentFile(JSON.stringify(approved), { file: "approved.json" });
  assert.equal(unverified.ok, true);
  assert.equal(unverified.media_status, "unverified");
  assert.equal(unverified.publish_ready, false);
  assert.equal(unverified.unverified_assets.length, 3);
  assert.equal(unverified.status_code, "unverified_media");

  const mediaRoot = await mkdtemp(join(tmpdir(), "hanami-media-"));
  t.after(() => rm(mediaRoot, { recursive: true, force: true }));
  await mkdir(join(mediaRoot, "lesson-audio"), { recursive: true });
  await mkdir(join(mediaRoot, "lesson-media"), { recursive: true });

  // Empty file & mismatched magic bytes
  await writeFile(join(mediaRoot, "lesson-audio", "s-01.mp3"), Buffer.alloc(0));
  await writeFile(join(mediaRoot, "lesson-audio", "s-02.wav"), Buffer.from("NOT_A_WAV_FILE_CONTENT"));
  await writeFile(join(mediaRoot, "lesson-media", "mizu-card.png"), Buffer.from("FAKE_PNG_DATA_1234"));

  const badMagic = analyzeContentFile(JSON.stringify(approved), {
    file: "approved.json",
    mediaDir: mediaRoot,
  });
  assert.equal(badMagic.publish_ready, false);
  assert.equal(badMagic.media_status, "missing_or_invalid");
  assert.equal(badMagic.blockers.some((b) => b.includes("rỗng (0 byte)")), true);
  assert.equal(badMagic.blockers.some((b) => b.includes("không khớp định dạng .wav")), true);
  assert.equal(badMagic.blockers.some((b) => b.includes("không khớp định dạng .png")), true);

  // Oversized image (> 4 MB)
  await writeFile(join(mediaRoot, "lesson-audio", "s-01.mp3"), Buffer.from("ID3placeholder1234"));
  await writeFile(join(mediaRoot, "lesson-audio", "s-02.wav"), Buffer.from("RIFF1234WAVE"));
  await writeFile(join(mediaRoot, "lesson-media", "mizu-card.png"), Buffer.alloc(4 * 1024 * 1024 + 1));
  const oversized = analyzeContentFile(JSON.stringify(approved), {
    file: "approved.json",
    mediaDir: mediaRoot,
  });
  assert.equal(oversized.publish_ready, false);
  assert.equal(oversized.blockers.some((b) => b.includes("vượt giới hạn 4 MB")), true);

  // Valid magic bytes & sizes -> publish_ready=true
  await writeFile(
    join(mediaRoot, "lesson-media", "mizu-card.png"),
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]),
  );
  const ready = analyzeContentFile(JSON.stringify(approved), {
    file: "approved.json",
    mediaDir: mediaRoot,
  });
  assert.equal(ready.ok, true);
  assert.equal(ready.media_status, "verified");
  assert.equal(ready.publish_ready, true);
  assert.equal(ready.status_code, "ready_to_publish");
});

test("CMS · báo lỗi khóa trùng, thiếu ngữ pháp và quét toàn bộ thư mục", async (t) => {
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

  const dir = await mkdtemp(join(tmpdir(), "hanami-dir-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, "a.json"), JSON.stringify(seed));
  await writeFile(join(dir, "b.json"), JSON.stringify(seed));
  const dirReport = analyzeContentDirectory(dir);
  assert.equal(dirReport.ok, false);
  assert.equal(dirReport.errors.some((e) => e.includes("Trùng mã bài và phiên bản LES-N5-001@1")), true);
});

test("CMS · toàn bộ 10 bản nháp N5 trong seed/ hợp lệ schema, không trùng mã và giữ trạng thái nháp", async () => {
  const report = analyzeContentDirectory("seed", { mediaDir: "seed/media", audioLevel: "N5" });
  assert.equal(report.summary.dialogue_lines, 52);
  assert.equal(report.summary.audio_refs, 52);
  assert.equal(report.summary.missing_audio, 0);
  assert.equal(report.ok, true);
  assert.equal(report.file_count, 10);
  assert.equal(report.summary.lessons, 10);
  assert.equal(report.errors.length, 0);
  assert.equal(report.warnings.length, 0);
  assert.equal(report.publish_ready, false);
  assert.equal(report.summary.publish_ready_count, 0);
  for (const lesson of report.lessons) {
    assert.equal(lesson.status, "draft");
    assert.equal(lesson.rights_status, "pending_editor_review");
    assert.equal(lesson.counts.missing_audio, 0);
    assert.equal(lesson.media_status, "verified");
    assert.equal(lesson.grammar_complete, true);
  }
});
