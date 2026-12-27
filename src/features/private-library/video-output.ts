import { z } from "zod";
import { automaticRows } from "./transcript";
import { readingHints } from "./reading-hints";
import type { Clip } from "./video-parts";
import { windowFor } from "./video-parts";

export class VideoError extends Error {
  status: number;
  constructor(message: string, status = 422) {
    super(message);
    this.status = status;
  }
}

const timestamp = z.string().regex(/^(?:00:)?\d{1,2}:[0-5]?\d(?:[.,]\d{1,3})?$/);

function milliseconds(stamp: string) {
  const [minutes, seconds] = stamp.replace(",", ".").split(":").slice(-2);
  return Math.round((Number(minutes) * 60 + Number(seconds)) * 1000);
}

// Occasionally a provider drops the tens digit of seconds. Accept an
// incomplete end stamp only when the next start leaves a unique short slot.
// Never change a well-formed reversed timestamp.
function timed(row: z.infer<typeof output>[number], next?: string) {
  const start = milliseconds(row.start);
  let end = milliseconds(row.end);
  const estimated = /:\d(?:[.,]|$)/.test(row.end);
  if (estimated) {
    if (!next || /:\d(?:[.,]|$)/.test(next)) throw Error();
    const until = milliseconds(next);
    if (until <= start || until - start > 6000) throw Error();
    const fits = Array.from({ length: 6 }, (_, i) => end + i * 10000).filter(
      (value) => value > start && value <= until,
    );
    if (fits.length !== 1) throw Error();
    end = fits[0];
  }
  return { ...row, start, end, estimated };
}

const clean = (s: string) =>
  s
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
// Limit terminology corrections to automatic translations with the
// corresponding Japanese ingredient and cooking context. Keep manual edits.
function vietnamese(ja: string, vi: string) {
  if (/[麹糀]/u.test(ja) && /(?:醤油|味噌|米|塩|酒|発酵|仕込)/u.test(ja))
    return vi.replace(/(?<![\p{L}\p{N}])(?:mẻ gạo|moji)(?![\p{L}\p{N}])/giu, "men kōji");
  return vi;
}

const output = z
  .array(
    z.object({
      start: timestamp,
      end: timestamp,
      ja: z.string().max(500).transform(clean),
      vi: z.string().max(700).transform(clean).pipe(z.string().min(1)),
      readings: z.array(z.string()).optional().catch([]),
    }),
  )
  .max(1200);

export function parseVideo(candidate: unknown, duration: number, clip: Clip = windowFor(duration, 0)) {
  const reply = z
    .object({
      finishReason: z.literal("STOP"),
      content: z.object({ parts: z.array(z.object({ thought: z.boolean().optional(), text: z.string() })) }),
    })
    .safeParse(candidate);
  if (!reply.success) throw new VideoError("Chưa nhận đủ lời. Thử lại phần này hoặc dán bản chép lời.");
  try {
    const text = reply.data.content.parts
      .filter((p) => !p.thought)
      .map((p) => p.text)
      .join("");
    const parsed = output.parse(JSON.parse(text));
    if (!parsed.length && clip.total > 1) return [];
    const rows = parsed
      .map((r, i) => timed(r, parsed[i + 1]?.start))
      .filter((r) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(r.ja));
    if (!rows.length) throw new VideoError("Không nhận ra lời thoại tiếng Nhật. Thử video khác hoặc dán bản chép lời.");
    if (rows.length < parsed.length * 0.9) throw Error();
    // Allocate distinct slots only when the provider rounded several short
    // turns into the same second. People may answer with the same brief
    // phrase in quick succession. Refuse repeated full sentences.
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (row.start !== row.end || row.start % 1000 !== 0) continue;
      let last = i;
      while (rows[last + 1]?.start === row.start) last++;
      if (last === i) continue;
      const group = rows.slice(i, last + 1);
      if (
        group.length > 4 ||
        group.some((c) => c.end < c.start) ||
        group.some((c, k) => c.ja.length > 6 && group.findIndex((other) => other.ja === c.ja) !== k)
      )
        throw Error();
      const from = row.start;
      const until = Math.min(clip.end, rows[last + 1]?.start ?? clip.end, Math.max(from + 1000, rows[last].end));
      const step = Math.floor(Math.min(1000, until - from) / group.length);
      if (step < 180) throw Error();
      for (const [k, c] of group.entries()) {
        c.estimated = true;
        c.start = from + step * k;
        c.end = k === group.length - 1 ? until : c.start + step;
      }
      i = last;
    }
    for (const [i, line] of rows.entries()) {
      if (
        line.start < clip.start - (clip.index > 0 ? 3000 : 1000) ||
        line.end > clip.end + (clip.index < clip.total - 1 ? 3000 : 1000) ||
        (line.start < clip.start && line.end <= clip.start) ||
        line.start >= clip.end ||
        line.end < line.start
      )
        throw Error();
      // A turn straddling the boundary may start or end just outside
      // the requested excerpt. Only trim within the shared margin.
      if (line.start < clip.start || line.end > clip.end) line.estimated = true;
      line.start = Math.max(line.start, clip.start);
      line.end = Math.min(line.end, clip.end);
      // Some replies use whole-second resolution even for a brief interjection.
      if (line.start === line.end && line.start % 1000 === 0) {
        line.end = Math.min(clip.end, line.start + 800, rows[i + 1]?.start ?? clip.end);
        line.estimated = true;
      }
      if (i) {
        const previous = rows[i - 1];
        if (previous.start >= line.start || previous.end - line.start > 250)
          throw new VideoError("Các câu bị trùng hoặc đảo mốc. Hãy thử tạo lại phần này.");
        previous.end = Math.min(previous.end, line.start);
      }
    }
    // Reject dense output squeezed into a fraction of a clip, not a time shift
    // inferred by stretching individual words across an arbitrary silence.
    if (clip.total > 1 && rows.length >= 30 && rows.at(-1)!.end - rows[0].start < (clip.end - clip.start) * 0.5)
      throw new VideoError("Các câu bị dồn mốc trong đoạn này. Hãy thử lại phần đang dở.");
    return automaticRows(rows, duration).map((cue, i) => {
      const readings = readingHints(cue.ja, rows[i].readings);
      return {
        ...cue,
        vi: vietnamese(cue.ja, cue.vi),
        ...(readings.length ? { readings } : {}),
        ...(rows[i].estimated ? { estimated: true as const } : {}),
      };
    });
  } catch (error) {
    if (error instanceof VideoError) throw error;
    throw new VideoError("Lời dịch hoặc mốc thời gian chưa hợp lệ. Thử lại hoặc dán bản chép lời.");
  }
}
