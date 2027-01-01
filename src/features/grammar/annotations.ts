import { grammarGuide } from "./guide";
import type { GrammarEntry, GrammarPart, GrammarSource } from "./model";

// Server-side only. Reject a stale or incomplete annotation instead of silently
// transferring a reading (or an exercise blank) to a different source sentence.
function parseLine(id: string, source: string, annotated: string, isExample: boolean): GrammarPart[] {
  const parts: GrammarPart[] = [];
  let target = false;
  let count = 0;
  function invalid(): never {
    throw new Error("Chú thích ngữ pháp không khớp " + id);
  }
  for (const [token, kanji, kana] of annotated.matchAll(/([\p{Script=Han}々]+)\[([ぁ-ゖー]+)\]|[【】]|[^\p{Script=Han}々【】[\]]+|./gu)) {
    if (token === "【") {
      if (target) invalid();
      target = true;
      count++;
    } else if (token === "】") {
      if (!target || !parts.at(-1)?.[2]) invalid();
      target = false;
    } else {
      if (!kanji && /[\p{Script=Han}々[\]]/u.test(token)) invalid();
      const part: GrammarPart = [kanji ?? token, kana ?? ""];
      if (target) part.push(true);
      parts.push(part);
    }
  }
  if (target || isExample !== (count > 0) || parts.map(([base]) => base).join("") !== source) invalid();
  return parts;
}

export function annotateGrammar(row: GrammarSource): GrammarEntry {
  const guide = grammarGuide[row.id];
  if (!guide) throw new Error("Thiếu chú thích ngữ pháp " + row.id);
  return {
    ...row,
    formula: parseLine(row.id, row.structure, guide[0], false),
    sentence: parseLine(row.id, row.example_ja, guide[1], true),
  };
}

// Keep the Japanese model answer on the server until the learner asks to see it.
// A gap spanning several ruby groups is still one answer and has a constant width.
export function makePrompt(entry: GrammarEntry) {
  const parts: (GrammarPart | null)[] = [];
  for (const part of entry.sentence) {
    if (!part[2]) parts.push(part);
    else if (parts.at(-1) !== null) parts.push(null);
  }
  return { id: entry.id, stt: entry.stt, translation: entry.example_vi, parts };
}

// Writing gives the learner a pattern, never a partially completed answer.
export function makeWritingPrompt({ id, stt, example_vi, structure, formula, meaning_vi }: GrammarEntry) {
  return { id, stt, translation: example_vi, structure, formula, meaning: meaning_vi };
}
