import test from "node:test";
import assert from "node:assert/strict";
import { availableTime, normalize, rubyParts, segments, search } from "../src/features/study/text.ts";
import { kana } from "../src/features/study/kana-data.ts";
import seed from "../seed/LES-N5-001.json" with { type: "json" };
test("Tìm đúng nghĩa, ưu tiên trùng khớp và chuẩn hóa katakana", () => {
  const words = [{ surface: "水道", reading: "すいどう", gloss_vi: "nước máy" }, ...seed.vocabulary];
  for (const q of ["水", "みず", "nước", " ミズ ", "ﾐｽﾞ"]) assert.equal(search(words, q)[0].surface, "水");
  assert.equal(normalize("シ"), "し");
  assert.equal(kana.find((x) => x?.h === "し").roman, "shi");
  assert.equal(kana.find((x) => x?.h === "し").k, "シ");
});
test("Cụm đã chia động từ giữ mã nghĩa và đặt furigana trên kanji", () => {
  const term = { surface: "飲みます", sense_id: "drink", reading: "のみます" };
  const list = segments("水を飲みます。飲みます。", [term, { surface: "飲", sense_id: "other" }]);
  assert.deepEqual(list.map((x) => x.term?.sense_id).filter(Boolean), ["drink", "drink"]);
  assert.equal(list.map((x) => x.text).join(""), "水を飲みます。飲みます。");
  assert.deepEqual(rubyParts(term.surface, term.reading), { base: "飲", kana: "の", suffix: "みます" });
});
test("Chỉ gửi nhịp khi có tương tác gần đây hoặc đang nghe và luôn dừng khi ẩn", () => {
  assert.equal(availableTime(60000, 0, 45000, true, false), 15);
  assert.equal(availableTime(60001, 0, 45000, true, false), 0);
  assert.equal(availableTime(90000, 0, 75000, true, true), 15);
  assert.equal(availableTime(90000, 89000, 75000, false, true), 0);
  assert.equal(availableTime(90000, 89500, 89500, true, false), 0);
});
