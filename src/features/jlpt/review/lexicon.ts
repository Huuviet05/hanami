import type { Term } from "../../word-sets/course";
import { normalizeJa } from "../../content/shared/text";

export type Lookup = { surface: string; reading?: string; lemma?: string };
export type Hit = { surface: string; reading: string; gloss: string; level?: string; exact: boolean };

export function lookupWords(search: (word:string) => Term[], query: Lookup, hints: string[] = []) {
  const terms = [...new Set([query.surface, query.lemma].filter((s): s is string => !!s && s !== "*").map(normalizeJa))];
  const found = new Map<string, Hit>();
  function add(hit: Hit) {
    const id = [hit.surface, hit.reading, hit.gloss].map(normalizeJa).join("\n");
    if (!found.has(id)) found.set(id,hit);
  }
  for (const term of terms) {
    for (const row of search(term).slice(0,20)) {
      const exact = [row.word,row.kana,row.dictionary_form].some(v =>
        v?.split(/[／,]/).some(w => terms.includes(normalizeJa(w))));
      if (!exact && term.length < 2) continue;
      add({surface:row.word, reading:row.kana, gloss:row.meaning_vi, level:row.level, exact});
    }
  }
  // Only take well-formed, unambiguous triples from this question's approved glossary.
  for (const line of hints) {
    const [surface,reading,...meaning] = line.split(" · ");
    const gloss = meaning.join(" · ").trim();
    if (!surface || !reading || !/^[ぁ-ゖァ-ヶー]+$/u.test(reading) || !gloss || gloss.length > 500) continue;
    if (terms.includes(normalizeJa(surface)) || terms.includes(normalizeJa(reading)))
      add({surface, reading, gloss, exact:true});
  }
  const rank = (r: Hit) => (r.exact ? 4 : 0) + Number(normalizeJa(r.surface) === terms[0]) +
    2 * Number(normalizeJa(r.reading) === normalizeJa(query.reading ?? ""));
  return [...found.values()].sort((a,b) => rank(b)-rank(a)).slice(0,8);
}

export function plain(text: string) {
  return text.replace(/｜([^｜《》\n]+)《[^《》\n]+》/gu,"$1").replace(/[【】]/gu,"");
}
export function excerpt(line: string, word: string) {
  const text = plain(line);
  const sentence = text.split(/(?<=[。！？])|\n/u).find(s => s.includes(word))?.trim() || word;
  if (sentence.length <= 400) return sentence;
  const i = sentence.indexOf(word);
  return sentence.slice(Math.max(0,i-140),i+word.length+140);
}
