import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { analyzeContentDirectory } from "./validate.mjs";

// Single offline listening sheet. Never embed a whole lesson, quiz or answer key.
const audioLevel = process.argv.includes("--n3") ? "N3" : "N5";
const root = resolve(audioLevel === "N3" ? "seed/n3" : "seed");
const mediaDir = join(root, "media");
const report = analyzeContentDirectory(root, { mediaDir, audioLevel });
if (!report.ok || report.summary.missing_audio) throw Error("Kiểm tra lại gói học liệu trước khi tạo trang nghe.");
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
const html = template.replaceAll("<!--level-->", audioLevel).replace("<!--data-->", () => JSON.stringify(books).replaceAll("<", "\\u003c"));
mkdirSync("out", { recursive: true });
const target = resolve(`out/nghe-${audioLevel.toLowerCase()}.html`);
writeFileSync(target, html);
console.log("Đã tạo trang nghe ngoại tuyến tại " + target);
