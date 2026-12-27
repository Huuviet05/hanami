export type CourseExample = [sentence: string, translation: string, readings: string];

// Reviewed spellings in the examples. Always prefer the original headword
// when it occurs verbatim, including in other courses.
const exampleForms: Record<string, string> = {
  "こちらは～さんです": "こちらは田中さんです",
  "もう～ですね": "もう九時ですね",
  "～や～など": "本や雑誌など",
  "ちょっと～まで": "ちょっと駅まで",
  "もし～たら": "もし雨が降ったら",
  "～とか～とか": "水とかパンとか",
  "いくら～ても": "いくら食べても",
  亡くす: "亡くした",
  誘い合わせる: "誘い合わせて",
  隣り合わせる: "隣り合わせ",
  持ち合わせる: "持ち合わせて",
  承る: "承ります",
  落ちかかる: "落ちかかって",
  溺れかける: "溺れかけた",
  遣りつける: "遣りつけた",
  行きつける: "行きつけ",
  分かり切る: "分かり切って",
  困り切る: "困り切った",
  押し切る: "押し切って",
  突き止める: "突き止めた",
  兼ねて: "かねて",
  見損なう: "見損なった",
  有り触れる: "有り触れた",
  ずば抜ける: "ずば抜けて",
  遂げる: "遂げた",
};

export function exampleFocus(word: string, sentence: string) {
  for (const form of word.split("／")) {
    const stem = form.replaceAll("～", "");
    const match = [stem, stem.replace(/な$/, ""), exampleForms[form]].find(w => w && sentence.includes(w));
    if (match) return match;
  }
  return "";
}

// Speech engines can choose a different reading for identical spellings.
const ambiguous = new Set([
  "日本橋", "紅葉", "故郷", "110番", "119番", "2、3日",
  "縁", "潜る", "直に", "脅かす", "注ぐ", "便", "避ける", "人気", "来る", "品", "解く", "解ける", "空", "外",
]);

export function spokenExample(sentence: string, focus: string, kana: string) {
  if (focus === "2、3") return sentence.replace("2、3人", "にさんにん");
  return ambiguous.has(focus) || /^\d+日$/.test(focus) ? sentence.replace(focus, kana.split("／")[0]) : sentence;
}

// Readings follow the kanji groups in order. A prefix separates adjacent
// words (毎日勉強 → 毎日=まいにち べんきょう) without changing the original text.
export function exampleParts([sentence, , readings]: CourseExample, focus = "") {
  const kana = readings.split(" ");
  const start = focus ? sentence.indexOf(focus) : -1;
  const end = start + focus.length;
  const parts: { base: string; reading: string | null; highlight: boolean }[] = [];
  let i = 0;
  for (const match of sentence.matchAll(/(?:\d+(?:、\d+)?)?[\p{Script=Han}々]+|./gu)) {
    const kanji = /[\p{Script=Han}々]/u.test(match[0]);
    let offset = match.index;
    let rest = match[0];
    while (rest) {
      const token = kanji ? kana[i++] : "";
      const [prefix, kanaForPrefix] = token.split("=");
      const base = prefix && kanaForPrefix ? prefix : rest;
      const reading = kanji ? kanaForPrefix ?? token : null;
      parts.push({ base, reading, highlight: start >= 0 && offset < end && offset + base.length > start });
      offset += base.length;
      rest = rest.slice(base.length);
    }
  }
  return parts;
}
