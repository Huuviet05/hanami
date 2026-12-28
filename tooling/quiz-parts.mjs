// Run from the project root after updating the course. Do not ship the
// tokenizer in the server function or classify private notes in a web service.
import { readFileSync, writeFileSync } from "node:fs";
import kuromoji from "kuromoji";

const terms = JSON.parse(readFileSync("seed/bo-tu-vung-full-N5-N1/Tu-vung-N5-N4-N3.json", "utf8"));
const tokenizer = await new Promise((resolve, reject) =>
  kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((e, t) => e ? reject(e) : resolve(t)));
const labels = { 名詞: "noun", 動詞: "verb", 形容詞: "adj", 副詞: "adv", 接続詞: "conjunction" };
const groups = {};
for (const term of terms) {
  if (term.is_proper_name) continue;
  const word = term.word.split("／")[0];
  const section = term.section_title_vi;
  const token = tokenizer.tokenize(term.dictionary_form || word);
  const group = /^Danh từ/.test(section) ? "noun"
    : /^Động từ/.test(section) || (term.dictionary_form && word.endsWith("ます")) ? "verb"
    : /^Tính từ/.test(section) ? "adj"
    : /^Phó từ [A-Z]$/.test(section) ? "adv"
    : token.length === 1 && token[0].word_type === "KNOWN" && token[0].pos_detail_1 !== "非自立"
      ? token[0].pos_detail_1 === "形容動詞語幹" ? "adj" : labels[token[0].pos]
    : token.every(t => t.pos === "名詞" && t.word_type === "KNOWN") ? "noun" : undefined;
  if (group) (groups[group] ??= []).push(term.id);
}
const rows = Object.entries(groups).map(([key, ids]) => {
  const chunks = [];
  for (let i = 0; i < ids.length; i += 8) chunks.push("    " + ids.slice(i, i + 8).map(id => JSON.stringify(id)).join(", "));
  return '  "' + key + '": [\n' + chunks.join(",\n") + "\n  ]";
});
writeFileSync("src/features/deck-quiz/parts.json", "{\n" + rows.join(",\n") + "\n}\n");
console.log(Object.entries(groups).map(([key, ids]) => [key, ids.length]));
