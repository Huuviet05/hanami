import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// This is the PCM profile of the Hanami master clips, not a constraint on CMS uploads.
export function inspectLessonWave(buffer) {
  const tag = (i) => buffer.toString("ascii", i, i + 4);
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE" || buffer.readUInt32LE(4) + 8 !== buffer.length)
    throw Error("Sai kích thước WAV");
  let samples;
  let pcm = false;
  for (let i = 12; i < buffer.length; ) {
    const size = buffer.readUInt32LE(i + 4);
    const end = i + 8 + size;
    if (end > buffer.length) throw Error("WAV bị cắt");
    if (tag(i) === "fmt " && size >= 16) {
      pcm = buffer.readUInt16LE(i + 8) === 1 && buffer.readUInt16LE(i + 10) === 1
        && buffer.readUInt32LE(i + 12) === 24000 && buffer.readUInt16LE(i + 22) === 16;
    }
    if (tag(i) === "data") samples = buffer.subarray(i + 8, end);
    i = end + size % 2;
  }
  if (!pcm || !samples || samples.length % 2 || samples.length < 24000 || samples.length > 48000 * 15)
    throw Error("Sai định dạng hoặc thời lượng");
  let peak = 0, voiced = 0;
  for (let i = 0; i < samples.length; i += 2) {
    const amplitude = Math.abs(samples.readInt16LE(i));
    if (amplitude > 350) voiced++;
    peak = Math.max(peak, amplitude);
  }
  if (peak < 2500 || peak >= 32767 || voiced < 2400) throw Error("Tín hiệu quá nhỏ, im lặng hoặc bị cắt đỉnh");
  const sha256 = createHash("sha256").update(samples).digest("hex");
  return { duration: samples.length / 48, pcmHash: sha256 };
}

export function checkLessonAudio(directory, lessons, level) {
  const errors = [];
  const folder = join(directory, "lesson-audio");
  const files = new Set();
  const audio = new Set();
  let index, disk;
  try {
    index = JSON.parse(readFileSync(join(directory, "index.json"), "utf8"));
    disk = readdirSync(folder).filter(name => /\.(wav|mp3)$/i.test(name));
    if (!Array.isArray(index.clips) || index.engine !== "VOICEVOX Nemo") throw Error();
  } catch {
    return ["Không đọc được danh mục VOICEVOX Nemo hoặc thư mục âm thanh."];
  }
  const clips = new Map(index.clips.map(c => [c?.file, c]));
  if (clips.size !== index.clips.length) errors.push("Tên tệp lặp trong danh mục giọng đọc.");
  for (const lesson of lessons) {
    const voices = new Map();
    for (const line of lesson.dialogue) {
      const file = line.audio_asset_id;
      const clip = clips.get(file);
      const at = lesson.id + "/" + line.id;
      const expected = "hanami-" + lesson.id.slice(4).toLowerCase() + "-" + line.id + "-v" + lesson.revision + ".wav";
      if (lesson.level !== level || file !== expected || !/^hanami-n[35]-\d{3}-s-\d{2}-v\d+\.wav$/.test(file)
        || files.has(file) || !clip || clip.text !== line.ja || !clip.reading || !Number.isInteger(clip.voice)) {
        errors.push(at + " · Tệp âm thanh không khớp lời thoại, phiên bản hoặc danh mục.");
        continue;
      }
      if (voices.has(line.speaker_vi) && voices.get(line.speaker_vi) !== clip.voice)
        errors.push(at + " · Thay đổi giọng giữa các câu của cùng một vai.");
      voices.set(line.speaker_vi, clip.voice);
      files.add(file);
      try {
        const path = join(folder, file);
        if (statSync(path).size > 8 * 1024 * 1024) throw Error();
        const bytes = readFileSync(path);
        const { pcmHash, duration } = inspectLessonWave(bytes);
        if (audio.has(pcmHash) || Math.abs(duration - clip.duration_ms) > 1 ||
          !Number.isSafeInteger(clip.duration_ms) || !bytes.includes("VOICEVOX Nemo") ||
          createHash("sha256").update(bytes).digest("hex") !== clip.sha256) throw Error();
        audio.add(pcmHash);
      } catch {
        errors.push(at + " · Kiểm tra tệp WAV, tín hiệu, thời lượng, trùng âm thanh và SHA-256.");
      }
    }
  }
  if (files.size !== clips.size || disk.length !== files.size || disk.some(f => !files.has(f)))
    errors.push("Danh mục, thư mục và các câu thoại có số tệp hoặc tên tệp khác nhau.");
  return errors;
}
