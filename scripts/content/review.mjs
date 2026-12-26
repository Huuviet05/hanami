import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { analyzeContentDirectory, analyzeContentFile } from "./validate.mjs";

const json = path => JSON.parse(readFileSync(path, "utf8"));
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");

// Approval belongs to one reviewed set of documents, not to any future file with the same name.
export function applyReview(review, drafts, index, level = "N5") {
  if (review.rights_status !== "approved" || review.credit !== "VOICEVOX Nemo" ||
      index.engine !== review.credit || hash(index) !== review.media_index_sha256 ||
      index.clips.length !== (level === "N3" ? 60 : 52) || drafts.length !== 10 || review.lessons.length !== drafts.length)
    throw Error("Cần rà lại phiếu duyệt hoặc danh mục âm thanh " + level + ".");
  return drafts.map((lesson, i) => {
    const entry = review.lessons[i];
    if (lesson.level !== level || lesson.id !== "LES-" + level + "-" + String(i + 1).padStart(3, "0") ||
        lesson.id !== entry.id || lesson.revision !== entry.revision || lesson.status !== "draft" ||
        lesson.rights_status !== "pending_editor_review" || !lesson.source.includes(review.credit) ||
        hash(lesson) !== entry.sha256)
      throw Error("Nội dung thay đổi hoặc chưa được duyệt ở bài " + level + " số " + (i + 1));
    return { ...lesson, rights_status: "approved" };
  });
}

export const reviewedN5 = (root = "seed") => reviewedPack(root, "N5", 52);
export const reviewedN3 = (root = "seed/n3") => reviewedPack(root, "N3", 70);

function reviewedPack(root, level, audioRefs) {
  const mediaDir = join(root, "media");
  const report = analyzeContentDirectory(root, { mediaDir, audioLevel: level });
  if (!report.ok || report.warnings.length || report.summary.audio_refs !== audioRefs)
    throw Error("Kiểm tra lại dữ liệu và âm thanh " + level + ".");
  const review = json(join(root, "review", level.toLowerCase() + "-v1.json"));
  const index = json(join(mediaDir, "index.json"));
  const drafts = Array.from({ length: 10 }, (_, i) =>
    json(join(root, "LES-" + level + "-" + String(i + 1).padStart(3, "0") + ".json")));
  const approved = applyReview(review, drafts, index, level);
  if (!analyzeContentFile(JSON.stringify(approved), { mediaDir }).publish_ready)
    throw Error("Gói " + level + " còn điều kiện chặn sau duyệt.");
  return { drafts, approved, clips: index.clips, digest: hash(review) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n3 = process.argv.includes("--n3");
  const { drafts, approved, clips, digest } = n3 ? reviewedN3() : reviewedN5();
  if (n3 && process.argv.includes("--export")) {
    mkdirSync("out", { recursive: true });
    writeFileSync("out/hanami-n3-v1.json", JSON.stringify(drafts));
    console.log("Gói CMS riêng có đáp án · out/hanami-n3-v1.json");
  }
  console.log(approved[0].level + " · " + approved.length + " bài khớp phiếu duyệt, " + clips.length +
    " WAV đã kiểm tra. Trạng thái xuất bản cần đối chiếu trên CMS.\nSHA-256 " + digest);
}
