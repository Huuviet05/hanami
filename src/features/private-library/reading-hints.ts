export type Reading = [string, string];

// Keep only unambiguous word/reading pairs. Never render arbitrary model output.
export function readingHints(ja: string, raw: string[] = []) {
  const unique = new Map<string, string>();
  for (const entry of raw) {
    const pair = /^([\p{Script=Han}々]{1,16})=([ぁ-ゖー]{1,32})$/u.exec(entry.trim());
    if (!pair) continue;
    const [, word, reading] = pair;
    if (ja.indexOf(word) < 0 || ja.indexOf(word) !== ja.lastIndexOf(word)) continue;
    if (unique.has(word) && unique.get(word) !== reading) unique.set(word, "");
    else unique.set(word, reading);
  }
  return Array.from(unique)
    .filter(([, r]) => r)
    .slice(0, 12)
    .map(([w, r]) => w + "=" + r);
}

// Keep numeric counters together when IPADIC splits them into 一 + 人, 二 + 人 etc.
function people(text: string, offset: number) {
  if (offset && /[0-9０-９一二三四五六七八九十百千万第]/.test(text[offset - 1])) return;
  const hit = /^([一二１２12])人(?![前称生格物工気形類口間])/u.exec(text.slice(offset));
  if (hit) return [hit[0], /[一1１]/.test(hit[1]) ? "ひとり" : "ふたり"] as Reading;
}

export function contextualTokens(text: string, tokens: Reading[], hints: string[]): Reading[] {
  const dict = new Map(readingHints(text, hints).map((entry) => entry.split("=") as Reading));
  const parts: Reading[] = [];
  let offset = 0;
  for (let i = 0; i < tokens.length; i++) {
    const [base, reading] = tokens[i];
    const count = people(text, offset);
    let match: Reading | undefined;
    let last = i;
    let word = "";
    for (let j = i; j < tokens.length && word.length < 16; j++) {
      word += tokens[j][0];
      const kana = count?.[0] === word ? count[1] : dict.get(word);
      if (kana) {
        match = [word, kana];
        last = j;
      }
      if (!dict.size && (!count || word.length >= count[0].length)) break;
      if (!/^[\p{Script=Han}々\d０-９]+$/u.test(word)) break;
    }
    // お家 may be a single token or split as a prefix plus an ambiguous kanji.
    const house = dict.get("家") ?? "うち";
    if (base === "お家" && !/^お家[騒柄元]/.test(text.slice(offset))) match = [base, "お" + house];
    if (base === "家" && tokens[i - 1]?.[0] === "お") match = [base, house];
    // A person described by an honorific verb, not a direction or comparison.
    if (
      base === "方" &&
      !dict.has("方") &&
      /(?:いらっしゃる|ご存じの|ご存知の|お越しの|お持ちの|お探しの)$/.test(text.slice(0, offset))
    )
      match = [base, "かた"];
    const result: Reading = match ?? [base, reading];
    parts.push(result);
    i = last;
    offset += result[0].length;
  }
  return parts;
}
