import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { capacity, catalogEntry, inventory, options, retryBank, selection } from "../src/features/jlpt/catalog.ts";
import { forms } from "../src/features/jlpt/forms.ts";
import { bankCountInput, createAttemptInput } from "../src/features/quiz/model.ts";
import reviewed from "../src/features/jlpt/classification-v1.json" with { type: "json" };

const block = { level: "N3", skill: "reading", topic: "Đi lại", form: "notice", size: 2, units: 1 };
const rows = [block, { ...block, size: 3, units: 2, topic: "Du lịch" }];

test("JLT-09 · versioned keys, approved map and SQL agree on all 150 questions", () => {
  const path = "supabase/migrations/";
  const sql = readFileSync(path + readdirSync(path).find((f) => f.endsWith("_jlpt_bank.sql")), "utf8");
  const skills = Object.fromEntries(Object.entries(forms).map(([id, f]) => [id, f.skill]));
  assert.deepEqual(JSON.parse(sql.split("$map$")[1]), reviewed);
  for (const i of [1, 3]) assert.deepEqual(JSON.parse(sql.split("$skills$")[i]), skills);
  assert.equal(Object.values(reviewed).flatMap(Object.values).length, 150);
  assert.equal(catalogEntry("N3", "notice").code, "N3.notice.v1");
  assert.equal(catalogEntry("N5", "kanji").year, 2026);
  assert.equal(catalogEntry("N3", "action").replay, "manual");
  assert.equal(catalogEntry("N3", "notice").passage, true);
  for (const lang of ["en","ja"]) {
    const messages = JSON.parse(readFileSync("src/i18n/" + lang + ".json", "utf8"));
    for (const {vi} of Object.values(forms)) assert.ok(messages[vi], vi);
  }
});

test("JLT-02 · rejects mismatched skill, form, count, unknown version and untrusted overrides", () => {
  const valid = { mode: "jlpt", level: "N3", jlpt_group: "reading", form: "notice", count: 1 };
  assert.equal(createAttemptInput.parse(valid).bank_version, 1);
  assert.equal(bankCountInput.parse(valid).bank_version, 1);
  for (const change of [{ count: 0 }, { count: 21 }, { count: 2.5 }, { bank_version: 2 },
    { jlpt_group: undefined }, { jlpt_group: "listening" }, { form: "other" }, { answers: [] }]) {
    assert.equal(createAttemptInput.safeParse({ ...valid, ...change }).success, false);
  }
  assert.equal(bankCountInput.safeParse({ ...valid, mode: "quick" }).success, false);
  assert.equal(inventory.safeParse({ bank_version: 1, facets: [{ ...block, skill: "grammar" }] }).success, false);
});

test("T28 · pack complete passages only, with no greedy underfill or reuse", () => {
  assert.deepEqual(Array.from({length: 10}, (_, i) => capacity(rows, i+1)), [0,2,3,3,5,6,6,8,8,8]);
  assert.equal(capacity([{...block, size:1, units:100}],20),20);
  assert.equal(capacity([{...block, size:20}],19),0);
  assert.equal(capacity([{...block, size:20}],20),20);
});

test("JLT-02 · retry preserves filters and skips unavailable topics", () => {
  const filter = { level: "N3", jlpt_group: "reading", form: "notice", topic: "Đi lại", actual: 2 };
  const query = Object.fromEntries(new URL(retryBank(filter), "https://example.invalid").searchParams);
  const s = selection(rows, "N5", query);
  assert.equal(s.level, "N3");
  assert.equal(s.count, 2);
  assert.equal(options(rows, s).available, 2);
  assert.equal(selection(rows,"N5",{...query,topic:"unlisted"}).topic,"");
  assert.equal(options(rows,selection(rows,"N5",{})).available,0);
});
