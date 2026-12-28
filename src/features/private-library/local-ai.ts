import { UserFacingError } from "../../i18n/service-errors";
import { automaticRows, fillTranslations, translationInput } from "./transcript";
import { maxBytes, maxDuration, type Cue } from "./captions";
import type { Source } from "./model";

export type Task = { signal: AbortSignal; status: (text: string) => void };
function run(input: { samples: Float32Array<ArrayBuffer> } | { texts: string[] }, task: Task): Promise<unknown> {
  task.signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const worker = new Worker("/hanami-speech.js", { type: "module" });
    function stop() {
      worker.terminate();
      task.signal.removeEventListener("abort", cancel);
    }
    function cancel() {
      stop();
      reject(task.signal.reason);
    }
    task.signal.addEventListener("abort", cancel, { once: true });
    worker.onerror = () => {
      stop();
      reject(new UserFacingError("Không mở được bộ xử lý. Thử dùng Chrome trên máy tính."));
    };
    worker.onmessage = ({ data }) => {
      if (data.status) {
        task.status(data.status);
        return;
      }
      stop();
      if (data.error) reject(new UserFacingError("Máy chưa tải hoặc chạy được mô hình. Kiểm tra mạng và bộ nhớ rồi thử lại."));
      else resolve(data.result);
    };
    worker.postMessage(input, "samples" in input ? [input.samples.buffer] : []);
  });
}

async function decode(file: Blob, rate: number) {
  if (!file.size || file.size > maxBytes) throw new UserFacingError("Tệp cần có âm thanh và nhỏ hơn hoặc bằng 100 MB.");
  const audio = new OfflineAudioContext(1, 1, rate);
  const raw = await audio.decodeAudioData(await file.arrayBuffer()).catch(() => null);
  if (!raw?.length) throw new UserFacingError("Trình duyệt không đọc được âm thanh. Thử tệp MP3 hoặc video MP4 có tiếng.");
  if (raw.duration * 1000 > maxDuration + 100) throw new UserFacingError("Chọn đoạn tối đa 30 phút.");
  const mono = new Float32Array(raw.length);
  for (let c = 0; c < raw.numberOfChannels; c++) {
    const channel = raw.getChannelData(c);
    for (let i = 0; i < raw.length; i++) mono[i] += channel[i] / raw.numberOfChannels;
  }
  return mono;
}

// Imported audio stays compatible with existing Storage checks and immutable MP3 backups.
export async function asMp3(file: File, signal: AbortSignal) {
  const [{ Mp3Encoder }, samples] = await Promise.all([import("@breezystack/lamejs"), decode(file, 32000)]);
  const encoder = new Mp3Encoder(1, 32000, 96);
  const parts: BlobPart[] = [];
  for (let offset = 0; offset < samples.length; offset += 1152) {
    if (offset % (1152 * 80) === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      signal.throwIfAborted();
    }
    const frames = Int16Array.from(samples.subarray(offset, offset + 1152), (n) =>
      Math.floor(Math.min(1, Math.max(-1, n)) * 32767),
    );
    parts.push(new Uint8Array(encoder.encodeBuffer(frames)));
  }
  parts.push(new Uint8Array(encoder.flush()));
  return new File(parts, file.name.replace(/\.[^.]+$/, ".mp3"), { type: "audio/mpeg" });
}
export async function transcribe(blob: Blob, duration: number, task: Task) {
  task.status("Đang tách tiếng trên thiết bị…");
  const samples = await decode(blob, 16000);
  if (!samples.some((n) => Math.abs(n) > 0.003)) throw new UserFacingError("Không nghe thấy giọng nói. Kiểm tra âm lượng của tệp.");
  const raw = await run({ samples }, task);
  return automaticRows(raw, duration);
}

type BrowserTranslator = {
  availability: (options: object) => Promise<string>;
  create: (
    options: object,
  ) => Promise<{ translate: (text: string, options: object) => Promise<string>; destroy: () => void }>;
};
export async function translateMissing(rows: Cue[], task: Task) {
  const texts = rows.filter((c) => !c.vi).map((c) => translationInput(c.ja));
  if (!texts.length) return rows;
  const translator = (window as Window & { Translator?: BrowserTranslator }).Translator;
  const options = { sourceLanguage: "ja", targetLanguage: "vi" };
  if (translator && (await translator.availability(options).catch(() => "")) === "available") {
    try {
      const tr = await translator.create({ ...options, signal: task.signal });
      try {
        const output = [];
        for (const text of texts) {
          task.status("Đang dịch tại máy · " + (output.length + 1) + "/" + texts.length);
          output.push(await tr.translate(text, { signal: task.signal }));
        }
        return fillTranslations(rows, output);
      } finally {
        tr.destroy();
      }
    } catch {
      task.signal.throwIfAborted();
    }
  }
  const result = await run({ texts }, task);
  if (!Array.isArray(result)) throw new UserFacingError("Không nhận được bản dịch.");
  return fillTranslations(rows, result);
}

export async function fromLibrary(source: Source, task: Task) {
  if (source.kind === "text" || source.cues.length) return source.cues;
  task.status("Đang mở tệp riêng…");
  const res = await fetch("/api/v1/library/" + source.id + "?v=" + source.version, {
    signal: task.signal,
    cache: "no-store",
  });
  if (!res.ok) throw new UserFacingError("Tệp đã đổi hoặc không còn quyền phát.");
  return transcribe(await res.blob(), source.duration_ms, task);
}
