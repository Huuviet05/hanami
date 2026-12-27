import { test } from "node:test";
import assert from "node:assert/strict";
import {
  automaticRows,
  fillTranslations,
  translationInput,
  pastedTranscript,
  rubyParts,
  youtubeId,
  linkedVideo,
  videoOrigin,
} from "../src/features/private-library/transcript.ts";
import { generateVideo } from "../src/features/private-library/youtube.ts";
import { command } from "../src/features/private-library/model.ts";

test("Furigana · giữ nguyên chữ, tách okurigana và không gán nhầm âm khi chuỗi thay đổi", () => {
  const source = "今日は学校に行きます。";
  const words = [
    ["今日", "キョウ"],
    ["は", "ハ"],
    ["学校", "ガッコウ"],
    ["に", "ニ"],
    ["行き", "イキ"],
    ["ます", "マス"],
    ["。", "。"],
  ];
  const result = rubyParts(source, words);
  assert.deepEqual(
    result.filter((p) => p[1]),
    [
      ["今日", "きょう"],
      ["学校", "がっこう"],
      ["行", "い"],
    ],
  );
  assert.equal(result.map((p) => p[0]).join(""), source);
  assert.deepEqual(rubyParts("明日", words), [["明日", ""]]);
  assert.deepEqual(rubyParts("お茶", [["お茶", "オチャ"]]), [
    ["お", ""],
    ["茶", "ちゃ"],
  ]);
});
test("Nhận diện · từ chối lời rỗng, sai thời lượng, đảo mốc hoặc vượt giới hạn", () => {
  const segment = { start: 10, end: 2100, ja: "雨です。" };
  const valid = automaticRows([segment], 2000);
  assert.deepEqual(valid[0], { start: 10, end: 2000, id: "a0", ja: "雨です。", vi: "", autoJa: true, autoVi: false });
  for (const patch of [
    { ja: "" },
    { ja: "[Music]" },
    { start: -1 },
    { start: 2101 },
    { end: 4001 },
    { ja: "山".repeat(501) },
  ])
    assert.throws(() => automaticRows([{ ...segment, ...patch }], 2000));
  assert.throws(() =>
    automaticRows(
      [
        { ...segment, start: 200 },
        { ...segment, start: 50 },
      ],
      5000,
    ),
  );
});
test("Dịch · chỉ điền chỗ trống, giữ nguyên ID, mốc, nội dung sửa và nhãn máy tạo khi gửi", () => {
  const rows = automaticRows(
    [
      { start: 0, end: 400, ja: "雨" },
      { start: 410, end: 900, ja: "風" },
    ],
    1000,
  );
  rows[0].vi = "Mưa (đã sửa)";
  const translated = fillTranslations(rows, ["Gió"]);
  assert.deepEqual(translated[0], rows[0]);
  assert.deepEqual(translated[1], { ...rows[1], vi: "Gió", autoVi: true });
  assert.equal(rows[1].vi, "");
  assert.throws(() => fillTranslations(rows, []));
  assert.throws(() => fillTranslations(rows, ["a", "b"]));
  const cmd = command.parse({
    action: "edit",
    id: "f440836f-60a9-4da6-92f8-5764395219e2",
    version: 2,
    cues: translated,
  });
  assert.deepEqual(cmd.cues, translated);
});

test("YouTube · tách ID cho URL được phép, từ chối tên miền giả và học liệu thường", () => {
  const id = "abcdefghijk";
  for (const url of [
    "https://www.youtube.com/watch?v=" + id + "&list=PL",
    "https://youtube.com/shorts/" + id,
    "https://youtu.be/" + id + "?si=abc",
  ])
    assert.equal(youtubeId(url), id);
  for (const url of [
    "javascript:void(0)",
    "https://youtube.com.invalid/watch?v=" + id,
    "https://youtube.com@evil.test/watch?v=" + id,
    "https://youtu.be/" + id + "/a",
    "https://youtube.com/watch?v=x",
    "http://youtu.be/" + id,
  ])
    assert.equal(youtubeId(url), null);
  assert.equal(linkedVideo({ kind: "text", origin: videoOrigin(id) }), id);
  assert.equal(linkedVideo({ kind: "mp3", origin: videoOrigin(id) }), null);
  assert.equal(linkedVideo({ kind: "text", origin: "https://youtu.be/" + id }), null);
});

test("Bản chép lời · dòng mốc riêng, lời nhiều dòng và mốc cuối theo thời lượng", () => {
  const rows = pastedTranscript("0:00\n今日は\n雨です。\n0:03 風が強い。", 5800);
  assert.equal(rows[0].ja, "今日は 雨です。");
  assert.equal(rows[0].end, 3000);
  assert.equal(rows[1].end, 5800);
  for (const text of ["", "a", "0:01 犬\n0:01 猫", "0:04 犬\n0:02 猫", "0:11 犬"])
    assert.throws(() => pastedTranscript(text, 10000));
});

test("Gemini · không gửi thiếu khóa, hủy đúng lúc, hết hạn mức không tự thử lại hoặc lưu dở", async (t) => {
  const id = "abcdefghijk";
  const controller = new AbortController();
  let code = 429;
  const send = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(JSON.stringify({ candidates: [{ finishReason: "MAX_TOKENS" }] }), { status: code }),
  );
  await assert.rejects(generateVideo(id, "", controller.signal));
  assert.equal(send.mock.callCount(), 0);
  await assert.rejects(generateVideo(id, "key", controller.signal), /hạn mức/);
  assert.equal(send.mock.callCount(), 1);
  code = 200;
  await assert.rejects(generateVideo(id, "key", controller.signal), /nhận đủ/);
  controller.abort();
  await assert.rejects(generateVideo(id, "key", controller.signal), { name: "AbortError" });
});

test("Chỉ bổ sung dấu câu vào đầu vào mô hình dịch, giữ nguyên dấu câu đã có", () => {
  assert.equal(translationInput("電車が止まってしまいました"), "電車が止まってしまいました。");
  assert.equal(translationInput("今日は何曜日ですか"), "今日は何曜日ですか？");
  for (const text of ["雨。", "そう？", "『日本』", "はい！", "よく、"]) assert.equal(translationInput(text), text);
});
