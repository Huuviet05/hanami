import { grammarGuide } from "../src/features/grammar/guide.ts";
import { makePrompt, makeWritingPrompt } from "../src/features/grammar/annotations.ts";
import { canCompareSentence, compareGaps, parseWriting, submitWriting, writingKey } from "../src/features/grammar/practice-model.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildGrammarCatalog, findRelatedLessons, searchGrammarInCatalog } from "../src/features/grammar/catalog.ts";
import {
  GRAMMAR_NOTATIONS,
  courseProgressStats,
  levelProgress,
  unitProgress,
} from "../src/features/grammar/model.ts";
import {
  emptyGrammarSnapshot,
  mergeGrammarChanges,
  mergeGrammarItem,
} from "../src/features/grammar/sync.ts";

const rawData = JSON.parse(
  readFileSync(new URL("../seed/Bo-ngu-phap-JLPT-N5-N1/jlpt-grammar-n5-n1.json", import.meta.url), "utf8"),
);
const manifest = JSON.parse(
  readFileSync(new URL("../seed/Bo-ngu-phap-JLPT-N5-N1/manifest.json", import.meta.url), "utf8"),
);

const catalog = buildGrammarCatalog(rawData);

test("Writing prompts give a situation and a formula without the model answer or contrasts", () => {
  for (const row of catalog.entries) {
    const prompt = makeWritingPrompt(row);
    assert.deepEqual(Object.keys(prompt).sort(), ["formula", "id", "meaning", "structure", "stt", "translation"]);
    assert.equal(prompt.translation, row.example_vi);
    assert.equal(prompt.structure, row.structure);
    assert.ok(!JSON.stringify(prompt).includes(row.example_ja), row.id);
    assert.ok(canCompareSentence(row.example_ja), row.id);
  }
});

test("Writing drafts separate learner and pattern, preserve the first version, and bound text", () => {
  const id = catalog.entries[0].id;
  assert.equal(new Set([writingKey(undefined, id), writingKey("a", id), writingKey("b", id),
    writingKey("a", catalog.entries[1].id)]).size, 4);
  for (const invalid of ["", "。！", "abc", "  ", "あ".repeat(281)]) assert.equal(canCompareSentence(invalid), false);
  assert.deepEqual(parseWriting('{"draft":42,"first":[],"latest":false}'), parseWriting(null));
  const first = submitWriting({ ...parseWriting(null), draft: " 父はいしゃです。 " });
  const edit = submitWriting({ ...first, draft: "父は医者です。" });
  const latest = submitWriting({ ...edit, draft: "私の父は医者です。" });
  assert.deepEqual(parseWriting(JSON.stringify(latest)), {
    draft: "私の父は医者です。", first: "父はいしゃです。", latest: "私の父は医者です。",
  });
});

test("JLPT N5–N1 grammar dataset has exact 632 unique entries and 53 units matching manifest", () => {
  assert.equal(catalog.totalCount, 632);
  assert.equal(catalog.totalUnits, 53);
  assert.equal(catalog.totalCount, manifest.entry_count);
  assert.equal(catalog.totalUnits, manifest.unit_count);

  const expected = {
    N5: { count: 100, units: 8 },
    N4: { count: 113, units: 9 },
    N3: { count: 140, units: 13 },
    N2: { count: 141, units: 12 },
    N1: { count: 138, units: 11 },
  };
  for (const lv of catalog.levels) {
    assert.equal(lv.count, expected[lv.level].count, `${lv.level} count`);
    assert.equal(lv.unit_count, expected[lv.level].units, `${lv.level} units`);
  }

  // Zero duplicate IDs and every entry retains non-empty Japanese/Vietnamese fields
  const uniqueIds = new Set(catalog.entries.map((e) => e.id));
  assert.equal(uniqueIds.size, 632);
  for (const entry of catalog.entries) {
    assert.ok(entry.structure.trim().length > 0, entry.id);
    assert.ok(entry.meaning_vi.trim().length > 0, entry.id);
    assert.ok(entry.example_ja.trim().length > 0, entry.id);
    assert.ok(entry.example_vi.trim().length > 0, entry.id);
  }
});

test("buildGrammarCatalog rejects duplicate IDs strictly", () => {
  assert.throws(
    () => buildGrammarCatalog([rawData[0], rawData[0]]),
    /Trùng mã ngữ pháp/,
  );
});

test("searchGrammarInCatalog supports Japanese, Vietnamese accented/unaccented, ID, #stt, Unit title, and pagination", () => {
  // Exact ID
  const byId = searchGrammarInCatalog(catalog, { q: "jlpt-n5-u01-001" });
  assert.equal(byId.total, 1);
  assert.equal(byId.items[0]?.id, "jlpt-n5-u01-001");

  // #stt number
  const byStt = searchGrammarInCatalog(catalog, { q: "#25" });
  assert.ok(byStt.total >= 1);
  assert.equal(byStt.items[0]?.stt, 25);

  // Japanese structure
  const byJa = searchGrammarInCatalog(catalog, { q: "によって" });
  assert.ok(byJa.total >= 1);
  assert.ok(byJa.items.some((e) => e.structure.includes("によって")));

  // Vietnamese accented vs unaccented return the same top matches
  const accented = searchGrammarInCatalog(catalog, { q: "điều kiện" });
  const unaccented = searchGrammarInCatalog(catalog, { q: "dieu kien" });
  assert.ok(accented.total >= 5);
  assert.equal(unaccented.total, accented.total);

  // Example sentence search (Japanese)
  const sample = catalog.entries[10];
  const byExample = searchGrammarInCatalog(catalog, { q: sample.example_ja.slice(0, 6) });
  assert.ok(byExample.items.some((e) => e.id === sample.id));

  // Level + Unit scoping
  const scoped = searchGrammarInCatalog(catalog, { level: "N5", unit: 1, limit: 20 });
  assert.ok(scoped.total > 0);
  assert.ok(scoped.items.every((e) => e.level === "N5" && e.unit === 1));

  // Pagination never overlaps and never exceeds limit
  const p1 = searchGrammarInCatalog(catalog, { level: "N3", page: 1, limit: 20 });
  const p2 = searchGrammarInCatalog(catalog, { level: "N3", page: 2, limit: 20 });
  assert.equal(p1.total, 140);
  assert.equal(p1.total_pages, 7);
  assert.equal(p1.items.length, 20);
  assert.equal(p2.items.length, 20);
  const p1Ids = new Set(p1.items.map((e) => e.id));
  assert.ok(p2.items.every((e) => !p1Ids.has(e.id)));
});

test("Progress calculators report real Unit, Level, and Course progress", () => {
  const n5 = catalog.levels[0];
  const u1 = n5.units[0];
  const progress = {};

  assert.equal(unitProgress(u1.ids, progress).state, "not_started");
  assert.equal(unitProgress(u1.ids, progress).percent, 0);

  progress[u1.ids[0]] = { status: "learning", favorite: true, updated_at: "2027-01-01T00:00:00.000Z" };
  progress[u1.ids[1]] = { status: "mastered", favorite: false, updated_at: "2027-01-01T00:00:00.000Z" };

  const uStats = unitProgress(u1.ids, progress);
  assert.equal(uStats.state, "in_progress");
  assert.equal(uStats.learning, 1);
  assert.equal(uStats.mastered, 1);
  assert.equal(uStats.favorites, 1);

  for (const id of u1.ids) {
    progress[id] = { status: "mastered", favorite: id === u1.ids[0], updated_at: "2027-01-01T00:00:00.000Z" };
  }
  const doneUnit = unitProgress(u1.ids, progress);
  assert.equal(doneUnit.state, "completed");
  assert.equal(doneUnit.percent, 100);

  const lvStats = levelProgress(n5.units, progress);
  assert.equal(lvStats.completedUnits, 1);
  assert.equal(lvStats.mastered, u1.count);

  const allStats = courseProgressStats(catalog.levels, progress);
  assert.equal(allStats.total, 632);
  assert.equal(allStats.totalUnits, 53);
  assert.equal(allStats.completedUnits, 1);
  assert.equal(allStats.mastered, u1.count);
});

test("mergeGrammarItem & mergeGrammarChanges merge guest and synced updates non-destructively", () => {
  const merged = mergeGrammarItem(
    { status: "learning", favorite: true, updated_at: "2027-01-01T00:00:00.000Z" },
    { status: "mastered", favorite: false, updated_at: "2027-01-01T00:01:00.000Z" },
  );
  assert.equal(merged.status, "mastered");
  assert.equal(merged.favorite, true);

  const snap = mergeGrammarChanges(emptyGrammarSnapshot(), {
    version: 3,
    last: "jlpt-n5-u01-002",
    status: "ok",
    changes: [
      {
        id: "jlpt-n5-u01-002",
        revision: 1,
        status: "mastered",
        favorite: true,
        updated_at: "2027-01-01T00:02:00.000Z",
      },
    ],
  });
  assert.equal(snap.version, 3);
  assert.equal(snap.last, "jlpt-n5-u01-002");
  assert.equal(snap.progress["jlpt-n5-u01-002"]?.status, "mastered");

  // Unseen + non-favorite item clears out cleanly on sync
  const cleared = mergeGrammarChanges(snap, {
    version: 4,
    last: "jlpt-n5-u01-002",
    status: "ok",
    changes: [
      {
        id: "jlpt-n5-u01-002",
        revision: 2,
        status: "unseen",
        favorite: false,
        updated_at: "2027-01-01T00:03:00.000Z",
      },
    ],
  });
  assert.equal(cleared.progress["jlpt-n5-u01-002"], undefined);
  assert.equal(mergeGrammarChanges(cleared, {
    version: 3,
    last: "jlpt-n5-u01-001",
    status: "ok",
    changes: [],
  }), cleared, "Late responses cannot rewind the sync cursor or last position");
});

test("findRelatedLessons matches verified Japanese patterns only and never fabricates links", () => {
  const temoii = catalog.entries.find((e) => e.structure.includes("てもいい"));
  assert.ok(temoii);
  const books = [
    {
      code: "LES-N5-001",
      title: "Gọi món",
      grammar: [{ id: "grm-order-1", pattern: "～てもいいです" }],
    },
    {
      code: "LES-N5-999",
      title: "Bài không liên quan",
      grammar: [{ id: "grm-other", pattern: "～ながら" }],
    },
  ];
  const links = findRelatedLessons(temoii, books);
  assert.equal(links.length, 1);
  assert.equal(links[0]?.code, "LES-N5-001");
  assert.equal(findRelatedLessons(temoii, null).length, 0);
});

test("Notation guide includes all 10 standard JLPT notation rules", () => {
  assert.equal(GRAMMAR_NOTATIONS.length, 10);
  assert.ok(GRAMMAR_NOTATIONS.some((n) => n.symbol.includes("Aい")));
  assert.ok(GRAMMAR_NOTATIONS.some((n) => n.symbol.includes("Vて")));
});

test("All 632 annotations preserve both source strings, every kanji and the full practice answer", () => {
  assert.deepEqual(Object.keys(grammarGuide).sort(), [...catalog.byId.keys()].sort());
  for (const e of catalog.entries) {
    for (const [source, parts] of [[e.structure, e.formula], [e.example_ja, e.sentence]]) {
      assert.equal(parts.map(([base]) => base).join(""), source, e.id);
      for (const [base, reading] of parts) {
        if (/[\p{Script=Han}々]/u.test(base)) {
          assert.match(base, /^[\p{Script=Han}々]+$/u, e.id);
          assert.match(reading, /^[ぁ-ゖー]+$/u, e.id);
        } else assert.equal(reading, "", e.id);
      }
    }
    const q = makePrompt(e);
    assert.deepEqual(Object.keys(q).sort(), ["id", "parts", "stt", "translation"]);
    const blanks = q.parts.filter(x => !x).length;
    assert.ok(blanks >= 1 && !q.parts.some(x => x?.[2]), e.id);
    const answers = compareGaps(e.sentence, []).map(a => a.expected);
    assert.equal(answers.length, blanks, e.id);
    let index = 0;
    assert.equal(q.parts.map(p => p ? p[0] : answers[index++]).join(""), e.example_ja);
    assert.ok(compareGaps(e.sentence, answers).every(r => r.matches), e.id);
  }
  for (const entry of catalog.entries) for (const other of entry.contrasts ?? []) {
    const opposite = catalog.byId.get(other.id).contrasts.find(x => x.id === entry.id);
    assert.equal(opposite.difference, other.note);
    assert.equal(opposite.note, other.difference);
  }
});

test("Context readings distinguish time, counters, homographs, speech and suffixes", () => {
  for (const [n, kanji, reading] of [
    [22,"間","あいだ"],[28,"七","しち"],[34,"九","く"],[93,"十分","じゅっぷん"],
    [107,"開","あ"],[113,"間","あいだ"],[114,"間","あいだ"],[196,"空","から"],
    [242,"黙","だま"],[249,"間","ま"],[331,"開","あ"],[380,"声","こえ"],
    [404,"得","う"],[436,"一","いっ"],[471,"米","こめ"],[472,"開","あ"],
    [496,"人","ひと"],[521,"入","はい"],[524,"何","なん"],[529,"間","ま"],
    [538,"一","いっ"],[554,"堪","た"],[555,"堪","た"],[578,"一目","ひとめ"],
    [586,"九","く"],[590,"形","かたち"],[598,"十","じゅっ"],[623,"堪","た"],
  ]) {
    const entry = catalog.entries[n - 1];
    assert.ok(entry.sentence.some(([w, y]) => w === kanji && y === reading), entry.id);
  }
  const parts = catalog.entries[112].sentence;
  for (const value of ["のあいだ", "の間", "のアイダ"]) assert.ok(compareGaps(parts, [value])[0].matches);
  assert.equal(compareGaps(parts, ["のま"])[0].matches, false);
});
