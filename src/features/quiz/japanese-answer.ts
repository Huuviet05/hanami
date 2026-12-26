import { normalize } from "../study/text";

export type JapaneseKey = {
  text: string;
  reading?: string;
  ignorePunctuation?: boolean;
} & ({ mode: "writing" } | { mode: "reading"; reading: string } |
  { mode: "variants"; variants: string[] });

export function cleanAnswer(input: string, ignorePunctuation = false) {
  const text = input.normalize("NFKC").trim();
  return ignorePunctuation ? text.replace(/[\s、。,.!?「」『』]/gu, "") : text;
}

// Character-level edit alignment. Backtracking keeps a missing small っ in place.
export function align(expected: string, typed: string) {
  const a = Array.from(expected), b = Array.from(typed);
  if (a.length > 600 || b.length > 600) throw RangeError("Câu quá dài.");
  const cost = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = 0; i <= a.length; i++) cost[i][0] = i;
  for (let j = 1; j <= b.length; j++) cost[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      cost[i][j] = Math.min(cost[i-1][j]+1, cost[i][j-1]+1,
        cost[i-1][j-1] + Number(a[i-1] !== b[j-1]));
  const parts: { expected: string; typed: string }[] = [];
  let i = a.length, j = b.length;
  while (i || j) {
    if (i && j && cost[i][j] === cost[i-1][j-1] + Number(a[i-1] !== b[j-1])) {
      parts.push({ expected: a[--i], typed: b[--j] });
    } else if (i && cost[i][j] === cost[i-1][j] + 1) {
      parts.push({ expected: a[--i], typed: "" });
    } else parts.push({ expected: "", typed: b[--j] });
  }
  return { distance: cost[a.length][b.length], parts: parts.reverse() };
}

export function compareAnswer(key: JapaneseKey, input: string) {
  const clean = (s: string) => cleanAnswer(s, key.ignorePunctuation);
  const text = clean(key.text), typed = clean(input);
  if (!typed || !text) throw RangeError("Cần nhập câu trả lời.");
  const alternatives = key.mode === "variants" ? key.variants.map(clean) : [];
  const kanaInput = /^[ぁ-ゖァ-ヺー]+$/u.test(typed);
  const soundMatch = !!key.reading && kanaInput && normalize(typed) === normalize(clean(key.reading));
  const correct = text === typed || alternatives.includes(typed) || (key.mode === "reading" && soundMatch);
  const feedback = correct ? "correct" : soundMatch ? "spelling" :
    key.reading && kanaInput ? "reading" : "different";
  if (correct) return { feedback, parts: [] } as const;
  const choices = feedback === "reading" && key.reading
    ? [align(normalize(clean(key.reading)), normalize(typed))]
    : [text, ...alternatives].map(v => align(v, typed));
  return { feedback, parts: choices.sort((x,y) => x.distance-y.distance)[0].parts } as const;
}
