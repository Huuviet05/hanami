// Dedicated worker. Its only network reads are pinned model weights and our runtime.
import { env, pipeline } from "./hanami-runtime/transformers.min.js";
env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL("./hanami-runtime/", self.location.href).href;
const models = {
  ja: ["onnx-community/whisper-base", "27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c"],
  en: ["Xenova/opus-mt-ja-en", "1a906cfaaf7c8f4193f67f5885c082aa6dbd9d16"],
  vi: ["Xenova/opus-mt-en-vi", "30bcd461c0d7338ad106b36314d3eedc2d4e998c"],
};
const rate = 16000;
const status = (message) => self.postMessage({ status: message });
async function load(key) {
  const [name, revision] = models[key];
  const label = { ja: "nhận diện tiếng Nhật", en: "dịch Nhật – Anh", vi: "dịch Anh – Việt" }[key];
  status("Đang chuẩn bị bộ " + label + "…");
  const files = new Map();
  let shown = 0;
  return pipeline(key === "ja" ? "automatic-speech-recognition" : "translation", name, {
    device: "wasm",
    dtype: "q8",
    revision,
    progress_callback: (p) => {
      if (p.status !== "progress") return;
      files.set(p.file, p.loaded || 0);
      const mb = Math.floor([...files.values()].reduce((a, b) => a + b, 0) / 1048576);
      if (mb > shown) {
        shown = mb;
        status("Đang nạp bộ " + label + " · " + mb + " MB");
      }
    },
  });
}
// Split at the quietest 100 ms before each 27 s boundary to limit cuts through words.
function boundary(samples, start) {
  if (samples.length - start <= rate * 29) return samples.length;
  let low = Infinity,
    end = start + rate * 27;
  for (let i = start + rate * 27; i >= start + rate * 21; i -= 800) {
    let energy = 0;
    for (let j = i - 800; j < i + 800; j += 4) energy += samples[j] * samples[j];
    if (energy < low) {
      low = energy;
      end = i;
    }
  }
  return end;
}
async function listen(samples) {
  const asr = await load("ja");
  const segments = [];
  for (let at = 0; at < samples.length; ) {
    const end = boundary(samples, at);
    status("Đang nghe tiếng Nhật · " + Math.floor((100 * at) / samples.length) + "%");
    const input = samples.subarray(at, end);
    if (input.some((n) => Math.abs(n) > 0.003)) {
      const result = await asr(input, {
        language: "japanese",
        task: "transcribe",
        return_timestamps: true,
        max_new_tokens: 360,
        do_sample: false,
      });
      const rows = result.chunks?.length ? result.chunks : [{ text: result.text, timestamp: [0, null] }];
      for (const {
        text,
        timestamp: [a, b],
      } of rows) {
        const start = Math.round(1000 * (at / rate + (a ?? 0)));
        const stop = Math.round(1000 * Math.min(end / rate, b == null ? end / rate : at / rate + b));
        if (text.trim() && start < stop) segments.push({ ja: text.trim(), start, end: stop });
      }
    }
    at = end;
  }
  return segments;
}
async function translate(texts) {
  let values = texts;
  for (const lang of ["en", "vi"]) {
    const model = await load(lang);
    const output = [];
    for (let i = 0; i < values.length; i++) {
      status("Đang dịch " + (lang === "en" ? "bước 1" : "bước 2") + " · " + (i + 1) + "/" + values.length);
      const [result] = await model(values[i], {
        max_new_tokens: 200,
        num_beams: lang === "en" ? 3 : 2,
        do_sample: false,
      });
      output.push(result.translation_text.trim());
    }
    await model.dispose();
    values = output;
  }
  return values;
}
self.onmessage = async ({ data }) => {
  try {
    const result = data.samples ? await listen(data.samples) : await translate(data.texts);
    self.postMessage({ result });
  } catch {
    self.postMessage({ error: "Máy chưa tải hoặc chạy được mô hình. Kiểm tra mạng và bộ nhớ rồi thử lại." });
  }
};
