import { z } from "zod";
import { maxBytes, maxDuration, partBytes, parseTrack, track, type Cue } from "./captions";
import type { Command } from "./model";

const reply = z.object({
  id: z.uuid().optional(),
  version: z.int().optional(),
  state: z.string().optional(),
  ok: z.boolean().optional(),
  error: z.string().optional(),
  cues: track.optional(),
});
export async function send(cmd: Command, signal?: AbortSignal, keepalive = false) {
  const body = JSON.stringify(cmd);
  if (new Blob([body]).size > 3000000) throw Error("Phụ đề quá lớn. Hãy chia nhỏ rồi thử lại.");
  const res = await fetch("/api/v1/library", {
    method: "POST",
    body,
    signal,
    keepalive,
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  }).catch(() => null);
  if (!res) throw Error("Kết nối bị gián đoạn. Thử lại khi có mạng.");
  const data = reply.safeParse(await res.json().catch(() => null)).data;
  if (data?.error === "expired") throw Error("Mã xuất đã hết hạn. Chọn định dạng để tạo lượt xuất mới.");
  if (data?.error === "conflict") throw Error("Bản trên máy chủ đã thay đổi. Bản sửa của bạn vẫn ở đây.");
  if (data?.error === "resume") throw Error("Tệp này khác nguồn đã chọn. Hãy chọn lại đúng tệp ban đầu.");
  if (data?.error === "unavailable") throw Error("Nguồn đã hết hạn hoặc đang được xóa.");
  if (data?.error === "quota") throw Error("Kho đã đầy. Xóa bớt nguồn trước khi nhập.");
  if (res.status === 404) throw Error("Nguồn không còn khả dụng.");
  if (res.status === 401 || res.status === 403) throw Error("Hãy đăng nhập lại rồi thử tiếp.");
  if (!res.ok || !data) throw Error("Chưa lưu được. Kiểm tra dữ liệu, loại tệp và thời lượng rồi thử lại.");
  return data;
}

export async function readCaptions(file: File, duration?: number) {
  if (file.size > 1024 * 1024) throw Error("Chọn phụ đề UTF-8 tối đa 1 MB.");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw Error("Lưu phụ đề với mã hóa UTF-8 rồi thử lại.");
  }
  return parseTrack(text, file.name, duration);
}
async function mediaDuration(file: File) {
  if (file.size > maxBytes || !file.size) throw Error("Chọn đoạn MP3 hoặc MP4 tối đa 100 MB.");
  if (!/\.(mp3|mp4)$/i.test(file.name)) throw Error("Chỉ nhận tệp .mp3 hoặc .mp4.");
  const el = document.createElement("video");
  const url = URL.createObjectURL(file);
  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error("Không đọc được thời lượng.")), 20000);
      el.onloadedmetadata = () => {
        clearTimeout(timeout);
        resolve(Math.round(el.duration * 1000));
      };
      el.onerror = () => {
        clearTimeout(timeout);
        reject(Error("Trình duyệt không phát được tệp này."));
      };
      el.preload = "metadata";
      el.src = url;
    });
    if (!Number.isFinite(duration) || duration < 1 || duration > maxDuration)
      throw Error("Chọn đoạn âm thanh hoặc video không quá 30 phút.");
    return duration;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function prepare(media?: File, subtitles?: File) {
  const duration = media ? await mediaDuration(media) : undefined;
  const { rows, warnings } = subtitles ? await readCaptions(subtitles, duration) : { rows: [], warnings: [] };
  const kind = !media ? "text" : /\.mp4$/i.test(media.name) ? "mp4" : "mp3";
  if (!media && !rows.length) throw Error("Chọn ít nhất một tệp.");
  return {
    kind: kind as "text" | "mp4" | "mp3",
    duration: duration ?? Math.max(...rows.map((c) => c.end)),
    cues: rows,
    warnings,
    media,
  };
}
export type Preview = Awaited<ReturnType<typeof prepare>>;
export async function fingerprint(media: File | undefined, cues: Cue[]) {
  const bytes = media ? await media.arrayBuffer() : new TextEncoder().encode(JSON.stringify(cues));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function upload(id: string, media: File, signal: AbortSignal, progress: (n: number) => void) {
  for (let offset = 0; offset < media.size; offset += partBytes) {
    const res = await fetch("/api/v1/library/" + id + "?part=" + offset / partBytes, {
      method: "PUT",
      signal,
      headers: { "Content-Type": "application/octet-stream" },
      body: media.slice(offset, offset + partBytes),
    }).catch(() => null);
    if (!res?.ok) throw Error("Tải bị ngắt. Chọn lại đúng tệp để tiếp tục cùng mã.");
    progress(Math.min(100, Math.round((100 * (offset + partBytes)) / media.size)));
  }
}
