import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { align, compareAnswer } from "../src/features/quiz/japanese-answer.ts";
import { segments } from "../src/features/study/text.ts";
import { keyFor } from "../src/features/listening/n3-keys.ts";

test("QUI-04 · giữ đúng hệ chữ, chấp nhận kana hoặc biến thể theo khóa của từng câu", () => {
  const key = { mode: "writing", text: "ホテル", reading: "ほてる" };
  assert.equal(compareAnswer(key, "ほてる").feedback, "spelling");
  assert.equal(compareAnswer(key, "ﾎﾃﾙ").feedback, "correct");
  assert.equal(compareAnswer({ ...key, mode: "reading" }, "ほてる").feedback, "correct");
  const variants = { mode: "variants", text: "十時", variants: ["10時"] };
  assert.equal(compareAnswer(variants, "１０時").feedback, "correct");
  assert.equal(compareAnswer(variants, "十字").feedback, "different");
  assert.throws(() => compareAnswer({ ...key, ignorePunctuation: true }, "。"));
});

test("MED-07 · vị trí thiếu っ, âm dài, thừa và thay chữ", () => {
  const key = { text: "切手", reading: "きって", mode: "reading" };
  const diff = compareAnswer(key, "きて");
  assert.equal(diff.feedback, "reading");
  assert.deepEqual(diff.parts[1], { expected: "っ", typed: "" });
  assert.equal(align("カード", "カド").distance, 1);
  assert.deepEqual(align("きて", "きって").parts[1], { expected: "", typed: "っ" });
  assert.equal(align("赤", "青").distance, 1);
  assert.equal(align("𠮷", "吉").distance, 1);
});

test("MED-07/09 · 60 câu có khóa, 20 mẫu gắn đúng bài, không dùng lại khi lời đổi", () => {
  let count = 0, patterns = 0;
  for (let i = 1; i <= 10; i++) {
    const book = JSON.parse(readFileSync("seed/n3/LES-N3-" + String(i).padStart(3,"0") + ".json","utf8"));
    for (const line of book.dialogue) {
      const rule = keyFor(line.ja);
      assert.match(rule.reading, /^[ぁ-ゖー]+$/u);
      assert.equal(compareAnswer(rule, line.ja).feedback, "correct");
      if (rule.grammar) {
        assert.ok(book.grammar.some(g => g.id === rule.grammar));
        patterns++;
      }
      count++;
    }
  }
  assert.equal(count, 60);
  assert.equal(patterns, 20);
  assert.equal(keyFor("別の文").reading, undefined);
});

test("MED-09 · cùng mặt chữ khác nghĩa theo vị trí và giữ nguyên câu gốc", () => {
  const parts = segments("います。います。", ["person","device"].map(sense_id => ({ surface:"います", sense_id })));
  assert.deepEqual(parts.filter(p => p.term).map(p => p.term.sense_id), ["person","device"]);
  assert.equal(parts.map(p => p.text).join(""), "います。います。");
});
