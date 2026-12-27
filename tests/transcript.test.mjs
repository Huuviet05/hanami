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
import { currentLine, videoWindows } from "../src/features/private-library/playback.ts";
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
  const adjacent = parse([line, { ...line, start: "00:05.940", end: "00:06.900" }]);
  assert.equal(adjacent[0].end, adjacent[1].start);
  for (const rows of [
    [],
    [line, line],
    [line, { ...line, start: "00:05.000", end: "00:06.500" }],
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

test("YouTube · bù đầu âm, không đè câu sát nhau, không sửa mốc đã lưu", () => {
  const rows = [
    { id: "a", start: 110, end: 830, autoJa: true },
    { id: "b", start: 950, end: 1230, autoJa: true },
    { id: "c", start: 2100, end: 2910, autoJa: true },
    { id: "d", start: 2910, end: 3910, autoJa: true, manualTiming: true },
    { id: "e", start: 6000, end: 6800 },
    { id: "f", start: 7000, end: 7460, autoJa: true },
  ];
  const saved = structuredClone(rows);
  const windows = videoWindows(rows, 7500);
  assert.deepEqual(rows, saved);
  assert.deepEqual(
    windows.map((c) => c.start),
    [0, 870, 1780, 2910, 6000, 6800],
  );
  assert.equal(windows[2].end, 2910);
  assert.equal(windows[5].end, 7500);
  assert.equal(windows[3], rows[3]);
  assert.equal(windows[4], rows[4]);
  assert.equal(currentLine(windows, 1500)?.id, "b");
  assert.equal(currentLine(windows, 1780)?.id, "c");
  assert.equal(currentLine(windows, 4300), undefined);
  assert.equal(currentLine(windows, 7500), undefined);
  assert.equal(currentLine([], 0), undefined);
});

test("YouTube · IPADIC giữ âm của cụm từ và tách đuôi động từ sau kanji", async () => {
  const { default: kuromoji } = await import("kuromoji");
  const tokenizer = await new Promise((resolve, reject) =>
    kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((err, tk) => (err ? reject(err) : resolve(tk))),
  );
  const text = "空腹の人が水を飲んでから働く。";
  const tokens = tokenizer.tokenize(text).map((t) => [t.surface_form, t.reading ?? ""]);
  const parts = rubyParts(text, tokens);
  assert.equal(parts.map((t) => t[0]).join(""), text);
  assert.deepEqual(
    parts.filter((t) => t[1]),
    [
      ["空腹", "くうふく"],
      ["人", "ひと"],
      ["水", "みず"],
      ["飲", "の"],
      ["働", "はたら"],
    ],
  );
});
