import { readFile, writeFile } from "node:fs/promises";
import JSZip from "jszip";

const zip = new JSZip();
for (const file of ["manifest.json", "relay.js", "lesson.js", "video.js"]) {
  const bytes = await readFile(new URL("../companion/" + file, import.meta.url));
  zip.file(file, bytes, { date: new Date("2026-01-01T00:00:00Z") });
}
await writeFile(
  new URL("../public/hanami-youtube.zip", import.meta.url),
  await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }),
);
