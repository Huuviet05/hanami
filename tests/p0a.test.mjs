import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { z } from "zod";
import seed from "../seed/LES-N5-001.json" with { type: "json" };
import { parsePackage, lessonSchema } from "../src/features/content/schema.ts";
import { parseJson } from "../src/features/content/parse-json.ts";
import { goalSchema, defaultGoal, editorial } from "../src/features/account/model.ts";
import { seal, unseal } from "../src/features/account/expiry.ts";

test("ACC-02 · chỉ nhận trạng thái đã ký trước giây thứ 900", () => {
  const name = "hanami-login",
    secret = "mock-secret",
    stamp = Date.now();
  const sealed = seal(secret, name, "value.with.dots", stamp);
  assert.equal(unseal(secret, name, sealed, stamp + 899999), "value.with.dots");
  for (const [key, str, now] of [
    [name, sealed, stamp + 900000],
    [name, sealed, stamp - 1],
    [name, sealed.replace("dots", "diff"), stamp],
    ["other", sealed, stamp],
    [name, "bad", stamp],
  ])
    assert.equal(unseal(secret, key, str, now), null);
});
test("ACC-03 · mặc định, N3, múi giờ và giới hạn phút", () => {
  assert.deepEqual(goalSchema.parse(defaultGoal), defaultGoal);
  assert.equal(
    goalSchema.parse({ target_level: "N3", daily_minutes: "30", timezone: "Asia/Tokyo" }).daily_minutes,
    30,
  );
  for (const goal of [
    { target_level: "N6" },
    { timezone: "invalid" },
    { daily_minutes: "" },
    { daily_minutes: -1 },
    { daily_minutes: "1.5" },
    { daily_minutes: 241 },
  ])
    assert.equal(goalSchema.safeParse({ ...defaultGoal, ...goal }).success, false);
});
test("ACC-06 · chỉ hai vai trò được vào khu biên tập", () => {
  assert.deepEqual(["learner", "teacher", "editor", "admin"].map(editorial), [false, false, true, true]);
});
test("CMS-01 · bản nháp đúng mẫu, nhập nguyên gói hoặc chỉ ra vị trí lỗi", () => {
  assert.deepEqual(parsePackage(seed), { lessons: [seed] });
  assert.match(parsePackage([seed, seed]).error, /Bài 2 · id trùng/);
  const next = { ...structuredClone(seed), id: "LESSON-2" };
  delete next.source;
  assert.match(parsePackage([seed, next]).error, /Bài 2 · source/);
  assert.match(
    parsePackage({ ...seed, dialogue: [seed.dialogue[0], seed.dialogue[0]] }).error,
    /dialogue\[1\].*s-01/,
  );
  assert.match(parseJson('{"id":1,"id":2}').error, /trùng trường id/);
  assert.match(parseJson('{"a":}').error, /dòng 1/);
  assert.deepEqual(parseJson(JSON.stringify(seed)).data, seed);
});
test("CMS-02 · T02 chặn nhiều dạng khóa kép và nhận diện câu lỗi", () => {
  for (const patch of [
    { correct_option_id: ["A", "B"] },
    { correct_option_ids: ["A", "B"] },
    { correct_option_id: "AB" },
    { correct_option_id: "Z" },
    { explanation_vi: " " },
  ]) {
    const copy = structuredClone(seed);
    Object.assign(copy.quiz.questions[1], patch);
    assert.match(parsePackage(copy).error, /q-02/);
  }
  const copy = structuredClone(seed);
  copy.dialogue[0].terms[0].sense_id = "other";
  assert.match(parsePackage(copy).error, /s-01/);
  for (const [key, value] of [
    ["reading", "water"],
    ["gloss_vi", " "],
  ]) {
    const file = structuredClone(seed);
    file.vocabulary[0][key] = value;
    assert.ok(parsePackage(file).error.includes(key));
  }
});
test("CMS-02 · lược đồ JSON ở PostgreSQL và Zod giống nhau", () => {
  const sql = readFileSync(
    new URL("../supabase/migrations/20261226003000_quiz_and_mistakes.sql", import.meta.url),
    "utf8",
  );
  assert.deepEqual(
    JSON.parse(sql.split("$schema$")[1]),
    JSON.parse(JSON.stringify(z.toJSONSchema(lessonSchema, { target: "draft-7" }))),
  );
});
