import { UserFacingError } from "../../i18n/service-errors";
import { z } from "zod";

export const maxBytes = 100 * 1024 * 1024;
export const maxDuration = 1800000;
export const partBytes = 3 * 1024 * 1024;
export const cue = z.strictObject({
  id: z.string().regex(/^[\w-]{1,60}$/),
  start: z.int().nonnegative(),
  end: z.int().positive(),
  ja: z.string().trim().min(1).max(500),
  vi: z.string().trim().max(700),
  autoJa: z.boolean().optional(),
  autoVi: z.boolean().optional(),
  manualTiming: z.literal(true).optional(),
  estimated: z.literal(true).optional(),
  readings: z
    .array(z.string().regex(/^[\p{Script=Han}々]{1,16}=[ぁ-ゖー]{1,32}$/u))
    .max(12)
    .optional(),
});
export type Cue = z.infer<typeof cue>;
export const track = z.array(cue).max(1200);
export function time(ms: number, srt = false) {
  const two = (n: number) => String(Math.floor(n)).padStart(2, "0");
  return (
    [two(ms / 3600000), two((ms / 60000) % 60), two((ms / 1000) % 60)].join(":") +
    (srt ? "," : ".") +
    String(ms % 1000).padStart(3, "0")
  );
}
export function milliseconds(raw: string) {
  const m = /^(?:(\d{1,2}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(raw.trim());
  return m ? (Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000 + Number(m[4]) : -1;
}
export function checkTrack(rows: Cue[], duration: number, numbers?: number[]) {
  if (rows.length > 1200) throw new UserFacingError("Tối đa 1.200 câu. Hãy chia nhỏ phụ đề.");
  const warnings: string[] = [];
  const seen = new Set<string>();
  let last = 0;
  rows.forEach((row, i) => {
    const place = numbers ? "Dòng " + numbers[i] : "Câu " + (i + 1);
    if (row.start < 0 || row.end < 0) throw new UserFacingError(place + " cần mốc phút:giây.mili giây hợp lệ.");
    if (row.start >= row.end) throw new UserFacingError(place + " cần kết thúc sau khi bắt đầu.");
    if (row.end > duration) throw new UserFacingError(place + " vượt thời lượng nguồn.");
    if (!cue.safeParse(row).success || seen.has(row.id) || /\0/.test(row.ja + row.vi))
      throw new UserFacingError(place + " cần lời Nhật 1–500 ký tự, bản dịch tối đa 700 ký tự và mã riêng.");
    if (i && rows[i - 1].start > row.start) throw new UserFacingError(place + " cần xếp theo thời gian bắt đầu.");
    if (last > row.start) warnings.push(place + " chồng lên câu trước.");
    last = Math.max(last, row.end);
    seen.add(row.id);
  });
  return warnings;
}

export function parseTrack(raw: string, name: string, duration = maxDuration) {
  const vtt = /\.vtt$/i.test(name);
  if (!vtt && !/\.srt$/i.test(name)) throw new UserFacingError("Chọn phụ đề .srt hoặc .vtt.");
  const lines = raw
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n");
  const rows: Cue[] = [],
    numbers: number[] = [];
  let i = 0;
  if (vtt) {
    if (!/^WEBVTT(?:[ \t].*)?$/.test(lines[0])) throw new UserFacingError("Dòng 1 thiếu WEBVTT.");
    while (lines[i]?.trim() && !lines[i].includes("-->")) i++;
  }
  while (i < lines.length) {
    if (!lines[i].trim()) {
      i++;
      continue;
    }
    if (vtt && /^(NOTE|STYLE|REGION)(?:\s|$)/.test(lines[i])) {
      while (lines[i]?.trim()) i++;
      continue;
    }
    if (!lines[i].includes("-->") && (vtt || /^\d+$/.test(lines[i].trim()))) i++;
    const n = i + 1;
    const pair = /^\s*(\S+)\s+-->\s+(\S+)(?:\s+.*)?$/.exec(lines[i++] ?? "");
    if (!pair) throw new UserFacingError("Dòng " + n + " thiếu mốc đầu và cuối, ngăn bằng -->.");
    const text: string[] = [];
    while (lines[i]?.trim()) {
      if (lines[i].includes("-->")) throw new UserFacingError("Dòng " + (i + 1) + " cần dòng trống trước mốc mới.");
      const s = lines[i++]
        .trim()
        .replace(/<[^>]*>/g, "")
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&");
      if (s) text.push(s);
    }
    const vi = text.findIndex((s, j) => j > 0 && !/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(s));
    numbers.push(n);
    rows.push({
      id: "c" + n,
      start: milliseconds(pair[1]),
      end: milliseconds(pair[2]),
      ja: (vi < 0 ? text : text.slice(0, vi)).join(" "),
      vi: vi < 0 ? "" : text.slice(vi).join(" "),
    });
  }
  if (!rows.length) throw new UserFacingError("Tệp chưa có câu nào.");
  return { rows, warnings: checkTrack(rows, duration, numbers) };
}

export function exportTrack(rows: Cue[], srt = false) {
  const escape = (s: string) =>
    s
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replace(/[\r\n]+/g, " ");
  return (
    (srt ? "" : "WEBVTT\n\n") +
    rows
      .map((c, i) =>
        [String(i + 1), time(c.start, srt) + " --> " + time(c.end, srt), escape(c.ja), escape(c.vi)]
          .filter(Boolean)
          .join("\n"),
      )
      .join("\n\n") +
    "\n"
  );
}

export function byteRange(range: string | null, size: number) {
  if (!range) return { start: 0, end: size - 1 };
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start <= end && start < size ? { start, end } : null;
}
