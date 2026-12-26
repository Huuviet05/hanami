import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { analyzeContentDirectory } from "./validate.mjs";

// Single offline listening sheet. Never embed a whole lesson, quiz or answer key.
const root = resolve("seed");
const mediaDir = join(root, "media");
const report = analyzeContentDirectory(root, { mediaDir, checkN5: true });
if (!report.ok || report.summary.missing_audio) throw Error("Kiểm tra lại gói N5 trước khi tạo trang nghe.");
const books = report.lessons.map(({ id }) => {
  const lesson = JSON.parse(readFileSync(join(root, id + ".json"), "utf8"));
  return {
    title: lesson.title_vi,
    lines: lesson.dialogue.map(({ speaker_vi, ja, vi, audio_asset_id }) => ({
      speaker: speaker_vi, ja, vi,
      audio: readFileSync(join(mediaDir, "lesson-audio", audio_asset_id)).toString("base64"),
    })),
  };
});
const template = readFileSync(new URL("./listen.html", import.meta.url), "utf8");
const html = template.replace("<!--data-->", () => JSON.stringify(books).replaceAll("<", "\\u003c"));
mkdirSync("out", { recursive: true });
const target = resolve("out/nghe-n5.html");
writeFileSync(target, html);
console.log("Đã tạo trang nghe ngoại tuyến tại " + target);
