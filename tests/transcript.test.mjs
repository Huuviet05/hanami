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
import { reserveVideo, supportsFreeVideo } from "../src/features/private-library/video-limit.ts";
import { generateVideo, parseVideo } from "../src/features/private-library/youtube.ts";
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

test("YouTube · chỉ gửi ID chuẩn cho YouTube rồi gửi URL chuẩn cho Gemini", async (t) => {
  const id = "abcdefghijk",
    signal = new AbortController().signal;
  const keys = { youtube: "yt-test", gemini: "gem-test" };
  let duration = "PT1M5S",
    privacyStatus = "public",
    code = 429;
  const send = t.mock.method(globalThis, "fetch", async (url, options) => {
    if (url.hostname === "www.googleapis.com") {
      assert.equal(url.searchParams.get("id"), id);
      assert.equal(options.headers["x-goog-api-key"], keys.youtube);
      return Response.json({
        items: [
          {
            id,
            status: { privacyStatus, embeddable: true },
            contentDetails: { duration },
            snippet: { title: "Đoạn nghe", liveBroadcastContent: "none" },
          },
        ],
      });
    }
    assert.equal(url.hostname, "generativelanguage.googleapis.com");
    assert.equal(options.headers["x-goog-api-key"], keys.gemini);
    assert.equal(
      JSON.parse(options.body).contents[0].parts[0].fileData.fileUri,
      "https://www.youtube.com/watch?v=" + id,
    );
    return Response.json({ candidates: [{ finishReason: "MAX_TOKENS" }] }, { status: code });
  });
  await assert.rejects(generateVideo(id, {}, signal), /Tạm ngưng/);
  await assert.rejects(generateVideo(id + "&list=x", keys, signal));
  await assert.rejects(generateVideo(id, keys, AbortSignal.abort()), { name: "AbortError" });
  assert.equal(send.mock.callCount(), 0);
  await assert.rejects(generateVideo(id, keys, signal), /miễn phí/);
  assert.equal(send.mock.callCount(), 2);
  code = 200;
  await assert.rejects(generateVideo(id, keys, signal), /nhận đủ/);
  privacyStatus = "unlisted";
  await assert.rejects(generateVideo(id, keys, signal), /công khai/);
  privacyStatus = "public";
  duration = "PT30M1S";
  await assert.rejects(generateVideo(id, keys, signal), /30 phút/);
  assert.equal(send.mock.callCount(), 6);
});

test("YouTube · bỏ suy luận nội bộ, từ chối dịch thiếu và mốc sai", () => {
  const line = { start: "00:03.45", end: "0:06", ja: "水です。", vi: "Nước đây." };
  const parse = (rows) =>
    parseVideo(
      { finishReason: "STOP", content: { parts: [{ thought: true, text: "hidden" }, { text: JSON.stringify(rows) }] } },
      7000,
    );
  assert.deepEqual(parse([line])[0], {
    id: "a0",
    start: 3450,
    end: 6000,
    ja: line.ja,
    vi: line.vi,
    autoJa: true,
    autoVi: true,
  });
  for (const rows of [
    [],
    [line, line],
    [{ ...line, vi: "" }],
    [{ ...line, end: "00:09.000" }],
    [{ ...line, start: "0:90" }],
  ])
    assert.throws(() => parse(rows));
});

test("YouTube · giữ hạn mức khi gửi trùng và chặn khu vực yêu cầu thanh toán", () => {
  const release = reserveVideo("one", 0);
  assert.equal(reserveVideo("one", 1), null);
  release();
  for (let i = 1; i < 5; i++) reserveVideo("one", i)();
  assert.equal(reserveVideo("one", 10), null);
  reserveVideo("two", 10)();
  reserveVideo("one", 600001)();
  for (const country of ["DE", "CH", "GB", "ZZ", "CN", null]) assert.equal(supportsFreeVideo(country, true), false);
  assert.equal(supportsFreeVideo("VN", true), true);
});

test("Chỉ bổ sung dấu câu vào đầu vào mô hình dịch, giữ nguyên dấu câu đã có", () => {
  assert.equal(translationInput("電車が止まってしまいました"), "電車が止まってしまいました。");
  assert.equal(translationInput("今日は何曜日ですか"), "今日は何曜日ですか？");
  for (const text of ["雨。", "そう？", "『日本』", "はい！", "よく、"]) assert.equal(translationInput(text), text);
});
