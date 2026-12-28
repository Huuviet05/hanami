import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import ts from "typescript";
import { libraryFeedback } from "../src/features/private-library/feedback.ts";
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

test("Static tr calls have a dictionary entry in the right scope and pass every argument", () => {
  const common = read("en");
  const admin = read("admin-en");
  const root = fileURLToPath(new URL("../src/", import.meta.url));
  const errors = [];
  for (const relative of readdirSync(root, { recursive: true })) {
    if (!/\.tsx?$/.test(relative)) continue;
    const path = join(root, relative);
    const source = readFileSync(path, "utf8");
    if (!source.includes("tr(")) continue;
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
    const isAdmin = /^(app\/quan-tri|features\/(content|monitoring|admin))\//.test(relative.replaceAll("\\", "/"));
    function check(node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "tr") {
        const [key, ...values] = node.arguments;
        if (key && ts.isStringLiteralLike(key)) {
          const indexes = placeholders(key.text).map((value) => Number(value.slice(1, -1)));
          const count = 1 + Math.max(-1, ...indexes);
          const known = Object.hasOwn(common, key.text) || (isAdmin && Object.hasOwn(admin, key.text));
          if (!known || count !== values.length) {
            const line = file.getLineAndCharacterOfPosition(key.getStart(file)).line + 1;
            errors.push(relative + ":" + line + " " + key.text + (known ? " (arguments)" : " (missing)"));
          }
        }
      }
      ts.forEachChild(node, check);
    }
    check(file);
  }
  assert.deepEqual(errors, []);
});

test("Card counts and FSRS intervals keep exact amounts and use locale-specific order", () => {
  const en = translator("en", read("en"));
  const ja = translator("ja", read("ja"));
  assert.equal(en.cards(1), "1 card");
  assert.equal(en.cards(0), "0 cards");
  assert.equal(en.duration("1 ngày"), "1 day");
  assert.equal(en.duration("5 phút 30s"), "5 min 30 sec");
  assert.equal(ja.duration("5 phút 30s"), "5分 30秒");
  assert.equal(ja("Xóa vĩnh viễn {0}", ja.cards(3)), "3枚を完全に削除");
  const deck = "Bài học {0}";
  assert.equal(ja("Đưa thẻ về {0} với lịch ôn cũ.", deck), "元の復習予定を保ったまま、カードを「Bài học {0}」に戻します。");
});

test("Library diagnostics preserve line, cue, model, step and progress numbers", () => {
  const vi = translator("vi", {});
  const en = translator("en", read("en"));
  const ja = translator("ja", read("ja"));
  const warning = "Câu 12 chồng lên câu trước.";
  assert.equal(libraryFeedback(vi, warning), warning);
  assert.equal(libraryFeedback(en, warning), "Caption 12 overlaps the previous caption.");
  assert.equal(libraryFeedback(ja, "Dòng 2 cần kết thúc sau khi bắt đầu."), "2行目の終了時刻は開始時刻より後にしてください。");
  assert.equal(libraryFeedback(ja, "Đang tải 71%"), "アップロード中 71%");
  assert.equal(libraryFeedback(en, "Đang dịch bước 2 · 47/120"), "Translating · Step 2 · 47/120");
  assert.equal(libraryFeedback(en, "Đang nạp bộ nhận diện tiếng Nhật · 78 MB"), "Loading the Japanese speech recognition model · 78 MB");
  assert.equal(libraryFeedback(ja, "Đang tạo phụ đề · Phần 3/6 · Giữ trang mở"), "字幕を作成中 · パート3/6 · このページを開いたままにしてください");
  assert.equal(libraryFeedback(en, "Dòng 3 水 · nước"), "Dòng 3 水 · nước");
});
