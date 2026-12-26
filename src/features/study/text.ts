export const normalize = (value: string) =>
  value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
export function search<T extends { surface: string; reading: string; gloss_vi: string }>(
  words: T[],
  query: string,
) {
  const q = normalize(query);
  if (!q) return words;
  return words
    .map((word) => ({
      word,
      rank: Math.min(
        ...[word.surface, word.reading, word.gloss_vi]
          .map(normalize)
          .map((s) => (s === q ? 0 : s.startsWith(q) ? 1 : s.includes(q) ? 2 : 3)),
      ),
    }))
    .filter((x) => x.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.word);
}
export function segments(text: string, terms: { surface: string; sense_id: string; reading?: string }[]) {
  const parts: { text: string; term?: (typeof terms)[number] }[] = [];
  let rest = text;
  const sorted = [...terms].sort((a, b) => b.surface.length - a.surface.length);
  while (rest) {
    const match = sorted
      .map((term) => ({ index: rest.indexOf(term.surface), term }))
      .filter((p) => p.index >= 0 && p.term.surface)
      .sort((a, b) => a.index - b.index)[0];
    if (!match) {
      parts.push({ text: rest });
      break;
    }
    if (match.index > 0) parts.push({ text: rest.slice(0, match.index) });
    parts.push({ text: match.term.surface, term: match.term });
    // Multiple links for the same spelling are listed in occurrence order.
    // A single remaining link can still describe repeated uses of the same sense.
    if (sorted.some(t => t !== match.term && t.surface === match.term.surface))
      sorted.splice(sorted.indexOf(match.term), 1);
    rest = rest.slice(match.index + match.term.surface.length);
  }
  return parts;
}
export function rubyParts(surface: string, reading: string) {
  let cut = surface.length;
  while (cut > 0 && surface[cut - 1] === reading[reading.length - surface.length + cut - 1]) cut--;
  return {
    base: surface.slice(0, cut),
    kana: reading.slice(0, reading.length - surface.length + cut),
    suffix: surface.slice(cut),
  };
}
export function availableTime(
  now: number,
  lastInput: number,
  lastTick: number,
  visible: boolean,
  playing: boolean,
) {
  if (!visible || (!playing && now - lastInput > 60000)) return 0;
  return Math.min(15, Math.max(0, Math.floor((now - lastTick) / 1000)));
}
