import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isLocale, translator } from "../src/i18n/messages.ts";

const read = name => JSON.parse(readFileSync(new URL("../src/i18n/" + name + ".json", import.meta.url), "utf8"));
const placeholders = text => (text.match(/\{\d+\}/g) ?? []).sort();

test("English and Japanese cover the same interface labels and retain each placeholder", () => {
  for (const area of ["", "admin-"]) {
    const en = read(area + "en");
    const ja = read(area + "ja");
    assert.deepEqual(Object.keys(en).sort(), Object.keys(ja).sort());
    for (const key of Object.keys(en)) {
      for (const translation of [en[key], ja[key]]) {
        assert.ok(translation.trim(), key);
        assert.deepEqual(placeholders(translation), placeholders(key), key);
      }
    }
  }
});

test("Only supported locales are accepted, unknown labels and study text stay intact", () => {
  for (const locale of ["vi", "en", "ja"]) assert.equal(isLocale(locale), true);
  for (const invalid of ["jp", "constructor", "__proto__", "en-US", null, 1]) assert.equal(isLocale(invalid), false);
  const common = translator("en", read("en"));
  const admin = translator("en", read("admin-en"), common);
  assert.equal(admin("Nhập hàng loạt"), "Bulk import");
  assert.equal(common("Nhập hàng loạt"), "Nhập hàng loạt");
  assert.equal(admin("Bài học"), "Lessons");
  assert.equal(common("constructor"), "constructor");
  assert.equal(common.section("N3 · Unit 01 · Bài 1"), "N3 · Unit 01 · Lesson 1");
  assert.equal(common.section("Bài học · 男性"), "Bài học · 男性");
  assert.equal(common("{0} / {1}", "Bài học {1}", "男性"), "Bài học {1} / 男性");
});
