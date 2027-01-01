import type { GrammarEntry, GrammarPart } from "./model";

export type WritingPrompt = Pick<GrammarEntry, "id" | "stt" | "structure" | "formula"> & {
  translation: string;
  meaning: string;
};

export const WRITING_LIMIT = 280;

export function canCompareSentence(value: string) {
  return value.length <= WRITING_LIMIT && /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(value);
}

export type WritingRecord = { draft: string; first: string; latest: string };

export function writingKey(owner: string | undefined, id: string) {
  return `hanami:writing:v1:${owner || "guest"}:${id}`;
}

export function parseWriting(raw: string | null): WritingRecord {
  const record = raw ? JSON.parse(raw) : {};
  function field(value: unknown) {
    return typeof value === "string" && value.length <= WRITING_LIMIT ? value : "";
  }
  return { draft: field(record?.draft), first: field(record?.first), latest: field(record?.latest) };
}

export function submitWriting(record: WritingRecord): WritingRecord {
  const text = record.draft.trim();
  return { first: record.first || text, latest: text, draft: text };
}

export type SentencePrompt = {
  id: string;
  stt: number;
  translation: string;
  parts: (GrammarPart | null)[];
};

function normalize(text: string) {
  return text.normalize("NFKC").replace(/\s+/gu, "")
    .replace(/[ァ-ヶ]/gu, (letter) => String.fromCharCode(letter.charCodeAt(0) - 96));
}

// Compare with this one example, accepting kana, kanji and mixed spellings.
// Other valid paraphrases are not graded as incorrect.
export function compareGaps(parts: GrammarPart[], typed: string[]) {
  const groups: GrammarPart[][] = [];
  let inside = false;
  for (const part of parts) {
    if (part[2]) {
      if (!inside) groups.push([]);
      groups.at(-1)!.push(part);
    }
    inside = Boolean(part[2]);
  }
  return groups.map((group, i) => {
    const input = normalize(typed[i] ?? "");
    let forms = [""];
    for (const [base, reading] of group) {
      forms = forms.flatMap(prefix => (reading ? [base, reading] : [base]).map(text => prefix + normalize(text)));
    }
    return { expected: group.map(([text]) => text).join(""), matches: forms.includes(input) };
  });
}
