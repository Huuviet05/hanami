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
