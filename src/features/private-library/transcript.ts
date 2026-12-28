import { UserFacingError } from "../../i18n/service-errors";
import { z } from "zod";
import { contextualTokens, type Reading } from "./reading-hints";
import { checkTrack, maxDuration, type Cue } from "./captions";

export function youtubeId(value: string) {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const standard = ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"].includes(url.hostname);
    const id =
      url.hostname === "youtu.be"
        ? url.pathname.slice(1)
        : !standard
          ? null
          : url.pathname === "/watch"
            ? url.searchParams.get("v")
            : /^\/(?:shorts|embed|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
export const watch = (id: string) => "https://www.youtube.com/watch?v=" + id;
export const videoOrigin = (id: string) => "YouTube · " + watch(id);
export function linkedVideo(source: { kind: string; origin: string }) {
  if (source.kind !== "text" || !source.origin.startsWith("YouTube · ")) return null;
  return youtubeId(source.origin.substring("YouTube · ".length));
}

const segment = z.object({
  start: z.number().finite(),
  end: z.number().finite(),
  ja: z.string().trim().min(1).max(500),
  vi: z.string().trim().max(700).optional(),
});
export function automaticRows(raw: unknown, duration: number) {
  const result = z.array(segment).min(1).max(1200).safeParse(raw);
  if (!result.success) throw new UserFacingError("Không nhận được câu tiếng Nhật hợp lệ. Thử đoạn có giọng nói rõ hơn.");
  const rows: Cue[] = [];
  for (const part of result.data) {
    if (part.start < 0 || part.end <= part.start || part.start >= duration || part.end > duration + 1000)
      throw new UserFacingError("Mốc tự tạo vượt thời lượng. Thử đoạn ngắn hơn.");
    const start = Math.round(part.start),
      end = Math.min(duration, Math.round(part.end));
    const ja = part.ja.replace(/\s+/g, " ");
    if (!/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(ja)) continue;
    rows.push({ id: "a" + rows.length, start, end, ja, vi: part.vi ?? "", autoJa: true, autoVi: !!part.vi });
  }
  if (!rows.length) throw new UserFacingError("Chưa nhận ra tiếng Nhật trong đoạn này.");
  checkTrack(rows, duration);
  return rows;
}

// Accept pasted transcripts with a separate timestamp, or timestamp and caption on one line.
export function pastedTranscript(raw: string, duration = maxDuration) {
  const rows: Cue[] = [];
  for (const [n, line] of raw.split(/\r?\n/).entries()) {
    const text = line.trim();
    if (!text) continue;
    const stamp = /^(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)(?:\s+(.+))?$/.exec(text);
    const prev = rows.at(-1);
    if (stamp) {
      const start = (Number(stamp[1] ?? 0) * 3600 + Number(stamp[2]) * 60 + Number(stamp[3])) * 1000;
      if (start >= duration || (prev && start <= prev.start))
        throw new UserFacingError("Dòng " + (n + 1) + " cần mốc tăng dần trong video.");
      if (prev) prev.end = start;
      rows.push({ id: "y" + n, start, end: Math.min(start + 6000, duration), ja: stamp[4] ?? "", vi: "" });
    } else if (prev) prev.ja += (prev.ja ? " " : "") + text;
    else throw new UserFacingError("Dòng " + (n + 1) + " cần mốc thời gian, ví dụ 0:12.");
  }
  if (!rows.length) throw new UserFacingError("Dán bản chép lời kèm mốc thời gian.");
  checkTrack(rows, duration);
  return rows;
}

export type { Reading } from "./reading-hints";
const kana = (text: string) => text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
// Strip okurigana, keeping irregular compounds such as 今日 together.
export function rubyParts(text: string, tokens: Reading[], hints: string[] = []): Reading[] {
  if (tokens.map(([base]) => base).join("") !== text) return [[text, ""]];
  return contextualTokens(text, tokens, hints).flatMap(([base, pronunciation]) => {
    let word = base,
      reading = kana(pronunciation),
      left = "",
      right = "";
    if (!reading || !/[\p{Script=Han}々]/u.test(word)) return [[base, ""] as Reading];
    while (word && reading && kana(word[0]) === reading[0]) {
      left += word[0];
      word = word.slice(1);
      reading = reading.slice(1);
    }
    while (word && reading && kana(word.slice(-1)) === reading.slice(-1)) {
      right = word.slice(-1) + right;
      word = word.slice(0, -1);
      reading = reading.slice(0, -1);
    }
    return (
      [
        [left, ""],
        [word, reading],
        [right, ""],
      ] as Reading[]
    ).filter(([w]) => w);
  });
}

// Whisper often omits terminal punctuation. Keep the learner's source untouched.
export function translationInput(ja: string) {
  const text = ja.trim();
  if (!/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]$/u.test(text)) return text;
  return text + (/(?:ですか|ますか|ませんか|でしょうか)$/.test(text) ? "？" : "。");
}

export function fillTranslations(rows: Cue[], translations: string[]) {
  const result = z
    .array(z.string().trim().min(1).max(700))
    .length(rows.filter((row) => !row.vi).length)
    .parse(translations);
  let next = 0;
  return rows.map((row) => (row.vi ? row : { ...row, vi: result[next++], autoVi: true }));
}
