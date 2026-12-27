import type { Cue } from "./captions";
import { readingHints } from "./reading-hints";

// Split only when both languages have matching sentence boundaries. The
// inner times are estimates. Never extend the original outer time span.
export function splitTurns(cue: Cue): Cue[] {
  const length = cue.end - cue.start;
  if (length < 6000) return [cue];
  const ja = cue.ja.split(/(?<=[。！？!?])(?=[^。！？!?」』])/u);
  const vi = cue.vi.split(/(?<=[.!?])\s+(?=[\p{Lu}“"'‘0-9])/u);
  if (
    ja.length < 2 ||
    ja.length !== vi.length ||
    length < ja.length * 600 ||
    ja.some((part) => !/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(part))
  )
    return [cue];
  const weights = ja.map((part) => Math.max(3, part.replace(/[\s\p{P}]/gu, "").length));
  const sum = weights.reduce((a, b) => a + b, 0);
  let previous = cue.start,
    consumed = 0;
  return ja.map((sentence, i) => {
    const start = previous;
    consumed += weights[i];
    previous = cue.start + 400 * (i + 1) + Math.round(((length - 400 * ja.length) * consumed) / sum);
    const readings = readingHints(sentence, cue.readings);
    return {
      ...cue,
      id: cue.id + "-" + i,
      start,
      end: previous,
      ja: sentence.trim(),
      vi: vi[i].trim(),
      estimated: true,
      readings,
    };
  });
}
