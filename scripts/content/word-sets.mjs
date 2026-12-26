import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseJsonBuffer } from "../../src/features/content/import/parsers/json.ts";
import { suggestColumnMapping } from "../../src/features/content/import/mapping/aliases.ts";
import { applyColumnMapping } from "../../src/features/content/import/mapping/apply-mapping.ts";
import { validateMappedRow } from "../../src/features/content/import/validators/validate-rows.ts";
import { normalizedImportRowSchema } from "../../src/features/content/shared/types.ts";
import { slot } from "../../src/features/content/shared/placements.ts";

export const levels = ["N3", "N2", "N1", "N5", "N4"];
const digest = data => createHash("sha256").update(data).digest("hex");
const json = path => JSON.parse(readFileSync(path, "utf8"));

export function originalWords(level) {
  assert(levels.includes(level));
  const [header, ...lines] = readFileSync("seed/word-sets/" + level + ".tsv", "utf8").trimEnd().split(/\r?\n/);
  assert.equal(header, "id\tunit\ttopic\tposition\tsurface\treading\tpart_of_speech\tgloss_vi\texample_ja\texample_vi");
  return lines.map((line, i) => {
    const fields = line.split("\t");
    assert.equal(fields.length, 10, level + " · dòng " + (i + 2));
    const [id, unit, topic, position, surface, reading, part_of_speech, gloss_vi, example_ja, example_vi] = fields;
    assert.match(id, /^[a-z0-9-]+$/);
    const word_code = "hn-" + id;
    return {
      word_code, sense_id: word_code + "-01", surface, reading, part_of_speech, gloss_vi, level,
      topic, example_ja, example_vi, source: "Tự biên soạn cho Hanami",
      placements: [{ series: "Từ vựng theo chủ đề", edition: "1", unit: Number(unit),
        title: topic, lesson: null, position: Number(position) }],
    };
  });
}

export function prepare(level, items = originalWords(level)) {
  const file = "hanami-" + level + ".json";
  const sheet = parseJsonBuffer(Buffer.from(JSON.stringify(items)), file, "vocabulary").sheets[0];
  const mapping = Object.fromEntries(suggestColumnMapping(sheet.headers, "vocabulary").map(x => [x.header, x.field]));
  const mapped = applyColumnMapping(sheet.rows, mapping, {}, sheet.name);
  const rows = mapped.map(m => {
    const result = validateMappedRow("vocabulary", m);
    assert.equal(result.status, "valid", JSON.stringify(result.issues));
    const row = normalizedImportRowSchema.parse(result.normalized);
    assert.equal(row.level, level);
    assert.deepEqual(row.data.placements, items[m.row_number - 1].placements);
    return row;
  });
  assert(rows.length > 0 && rows.length <= 500);
  return {
    entity_type: "vocabulary", source_format: "json", file_name: file, sheet_name: sheet.name,
    idempotency_key: "hanami-" + level + "-" + digest(JSON.stringify(rows)),
    duplicate_strategy: "skip", total_rows: rows.length, rows, mapping_snapshot: mapping,
  };
}

export function checkPacks(packs) {
  const ids = new Set(), spellings = new Set(), positions = new Set(), units = new Map();
  for (const level of ["N3", "N5"]) {
    for (let i = 1; i <= 10; ++i) {
      const path = (level === "N3" ? "seed/n3/" : "seed/") + "LES-" + level + "-" + String(i).padStart(3, "0");
      for (const word of json(path + ".json").vocabulary) {
        ids.add(word.sense_id);
        spellings.add(word.surface + "/" + word.reading);
      }
    }
  }
  for (const { rows } of packs) for (const row of rows) {
    const key = row.primary_text + "/" + row.reading_text;
    assert(!ids.has(row.code) && !spellings.has(key), "Cần đối chiếu mã hoặc nghĩa trùng: " + key);
    ids.add(row.code);
    spellings.add(key);
    for (const p of row.data.placements) {
      const address = row.level + slot(p);
      assert(!positions.has(address), "Trùng vị trí " + address);
      positions.add(address);
      const group = row.level + ":" + p.unit;
      const current = units.get(group) ?? { title: p.title, size: 0 };
      assert.equal(current.title, p.title);
      assert.equal(++current.size, p.position, "Thiếu hoặc sai thứ tự trong " + group);
      units.set(group, current);
    }
  }
  return Object.fromEntries(units);
}

// Dictionary data stays on the reviewer's machine. Never infer translations from a spelling match.
export function inspect(packs) {
  const candidates = new Map();
  for (const { rows } of packs) for (const row of rows) candidates.set(row.primary_text, row);
  const matches = new Map();
  const allows = (list, key) => list.includes("*") || list.includes(key);
  for (const entry of json("out/jmdict-review.json").words) for (const form of entry.kanji) {
    const row = candidates.get(form.text);
    if (!row || !entry.kana.some(k => k.text === row.reading_text && allows(k.appliesToKanji, form.text))) continue;
    for (const sense of entry.sense) {
      if (!allows(sense.appliesToKanji, form.text) || !allows(sense.appliesToKana, row.reading_text)) continue;
      if (!matches.has(row.code)) matches.set(row.code, []);
      matches.get(row.code).push(sense);
    }
  }
  const reference = json("out/jlpt-reference.json");
  let issues = 0;
  const report = [];
  for (const { rows } of packs) for (const row of rows) {
    const senses = matches.get(row.code) ?? [];
    const tags = senses.flatMap(s => s.partOfSpeech);
    const pos = row.subtype === "noun" ? tags.includes("n") : row.subtype === "verb"
      ? tags.some(t => /^v[15ks]/.test(t)) : tags.some(t => t.startsWith("adj-"));
    const level = reference[row.primary_text]?.some(x => x.reading === row.reading_text && "N" + x.level === row.level);
    if (!pos || !level) {
      issues++;
      console.error(row.code, row.primary_text, row.reading_text, { tags, level });
    }
    report.push({ level: row.level, code: row.code, word: row.primary_text, reading: row.reading_text,
      reading_match: senses.length > 0, pos_match: pos, level_match: !!level });
    if (process.argv.includes("--gloss")) console.log(row.primary_text, row.meaning_vi,
      senses.slice(0, 4).map(s => s.gloss[0].text).join(" / "));
  }
  assert.equal(issues, 0, "Cần soát lại các dòng trên.");
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const selected = process.argv.slice(2).filter(x => !x.startsWith("--"));
  const packs = (selected.length ? selected : levels).map(level => prepare(level));
  const units = checkPacks(packs);
  mkdirSync("out/word-sets", { recursive: true });
  const save = (name, value) => writeFileSync("out/word-sets/" + name, JSON.stringify(value, null, 2) + "\n");
  if (process.argv.includes("--inspect")) save("checks.json", inspect(packs));
  for (const pack of packs) {
    save(pack.file_name, originalWords(pack.rows[0].level));
    console.log(pack.file_name, pack.total_rows);
  }
  save("units.json", units);
}
