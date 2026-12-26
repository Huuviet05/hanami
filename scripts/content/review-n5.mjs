import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { analyzeContentDirectory, analyzeContentFile } from "./validate.mjs";

const json = path => JSON.parse(readFileSync(path, "utf8"));
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");

// Approval belongs to one reviewed set of documents, not to any future file with the same name.
export function applyReview(review, drafts, index) {
  if (review.rights_status !== "approved" || review.credit !== "VOICEVOX Nemo" ||
      index.engine !== review.credit || hash(index) !== review.media_index_sha256 ||
      index.clips.length !== 52 || drafts.length !== 10 || review.lessons.length !== drafts.length)
    throw Error("Cần rà lại phiếu duyệt hoặc danh mục âm thanh N5.");
  return drafts.map((lesson, i) => {
    const entry = review.lessons[i];
    if (lesson.id !== "LES-N5-" + String(i + 1).padStart(3, "0") ||
        lesson.id !== entry.id || lesson.revision !== entry.revision || lesson.status !== "draft" ||
        lesson.rights_status !== "pending_editor_review" || !lesson.source.includes(review.credit) ||
        hash(lesson) !== entry.sha256)
      throw Error("Nội dung thay đổi hoặc chưa được duyệt ở bài N5 số " + (i + 1));
    return { ...lesson, rights_status: "approved" };
  });
}

export function reviewedN5(root = "seed") {
  const mediaDir = join(root, "media");
  const report = analyzeContentDirectory(root, { mediaDir, checkN5: true });
  if (!report.ok || report.warnings.length || report.summary.audio_refs !== 52)
    throw Error("Kiểm tra lại dữ liệu và âm thanh N5.");
  const review = json(join(root, "review", "n5-v1.json"));
  const index = json(join(mediaDir, "index.json"));
  const drafts = Array.from({ length: 10 }, (_, i) =>
    json(join(root, "LES-N5-" + String(i + 1).padStart(3, "0") + ".json")));
  const approved = applyReview(review, drafts, index);
  if (!analyzeContentFile(JSON.stringify(approved), { mediaDir }).publish_ready)
    throw Error("Gói N5 còn điều kiện chặn sau duyệt.");
  return { drafts, approved, clips: index.clips, digest: hash(review) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { approved, clips, digest } = reviewedN5();
  console.log("N5 · " + approved.length + " bài khớp phiếu duyệt, " + clips.length +
    " WAV đã kiểm tra. Trạng thái xuất bản cần đối chiếu trên CMS.\nSHA-256 " + digest);
}
