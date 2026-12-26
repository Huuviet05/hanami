import { parseBuffer } from "music-metadata";
import { maxBytes, maxDuration } from "./captions";

// Audio track duration may be shorter than the movie. Read the movie timescale directly.
function movieDuration(data: Buffer) {
  function box(start: number, end: number, name: string) {
    for (let pos = start; pos + 8 <= end; ) {
      const bytes = data.readUInt32BE(pos);
      const header = bytes === 1 ? 16 : 8;
      const size = bytes === 1 ? Number(data.readBigUInt64BE(pos + 8)) : bytes || end - pos;
      if (size < header || pos + size > end) break;
      if (data.toString("ascii", pos + 4, pos + 8) === name) return { start: pos + header, end: pos + size };
      pos += size;
    }
    throw Error("Thiếu dữ liệu MP4.");
  }
  const moov = box(0, data.length, "moov");
  const mvhd = box(moov.start, moov.end, "mvhd");
  const long = data[mvhd.start] === 1;
  const at = mvhd.start + (long ? 20 : 12);
  if (at + (long ? 12 : 8) > mvhd.end) throw Error("Thiếu thời lượng.");
  const ticks = long ? Number(data.readBigUInt64BE(at + 4)) : data.readUInt32BE(at + 4);
  return ticks / data.readUInt32BE(at);
}

export async function inspectMedia(data: Buffer, kind: "mp3" | "mp4") {
  if (data.length < 12 || data.length > maxBytes) throw Error("Kiểm tra kích thước tệp.");
  const video = kind === "mp4";
  if (video !== (data.toString("ascii", 4, 8) === "ftyp")) throw Error("Nội dung không khớp đuôi tệp.");
  const { format } = await parseBuffer(data, undefined, { duration: true, skipCovers: true });
  if (
    video
      ? !format.trackInfo?.some((t) => t.type === 1)
      : format.container !== "MPEG" || !format.codec?.includes("Layer 3")
  )
    throw Error("Chỉ nhận MP3 hoặc MP4 có hình.");
  const duration = Math.round((video ? movieDuration(data) : (format.duration ?? 0)) * 1000);
  if (!Number.isSafeInteger(duration) || duration <= 0 || duration > maxDuration)
    throw Error("Tệp phải dài tối đa 30 phút.");
  return duration;
}
