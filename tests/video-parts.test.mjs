import { test } from "node:test";
import assert from "node:assert/strict";
import { partCount, joinParts, windowFor } from "../src/features/private-library/video-parts.ts";
import { issuePart, readPart } from "../src/features/private-library/video-token.ts";
import { generateVideo } from "../src/features/private-library/youtube.ts";
import { parseVideo } from "../src/features/private-library/video-output.ts";
import { collectVideo, videoDraft } from "../src/features/private-library/video-job.ts";
import { rubyParts } from "../src/features/private-library/transcript.ts";
import { readingHints } from "../src/features/private-library/reading-hints.ts";
import { reserveVideo } from "../src/features/private-library/video-limit.ts";
const cue = (start, end, ja = "はい。", vi = "Vâng.") => ({ id: "a", start, end, ja, vi, autoJa: true, autoVi: true });
const candidate = (rows) => ({ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(rows) }] } });
const task = () => ({ signal: new AbortController().signal, status: () => {} });
const id = "longvideo01";

test("YouTube · đoạn 5–30 phút phủ toàn bộ video, hai bên có 4 giây đối chiếu", () => {
  for (const [duration, total] of [
    [300000, 1],
    [301000, 2],
    [600000, 3],
    [815000, 4],
    [1800000, 9],
  ]) {
    assert.equal(partCount(duration), total);
    const windows = Array.from({ length: total }, (_, i) => windowFor(duration, i));
    assert.equal(windows[0].start, 0);
    assert.equal(windows.at(-1).end, duration);
    for (let i = 1; i < total; i++) {
      assert.equal(windows[i].from, windows[i - 1].until);
      assert.equal(windows[i - 1].end - windows[i].start, 8000);
    }
    assert.throws(() => windowFor(duration, total));
    const result = joinParts(
      windows.map((w) => [cue(w.from, w.from + 500)]),
      duration,
    );
    assert.equal(result.length, total);
    assert.equal(new Set(result.map((c) => c.id)).size, total);
  }
});

test("YouTube · ghép câu dang dở với nhiều lời đáp, không lặp vế, giữ tiếng đệm", () => {
  const left = [cue(192000, 194000), cue(196500, 204000, "今ね、家にいるから、電話で、")];
  const right = [
    cue(196000, 196700, "うん。"),
    cue(196700, 197500, "今ね、"),
    cue(197500, 199000, "家にいるから、"),
    cue(199000, 202000, "電話で、話しましょう。"),
  ];
  const before = structuredClone([left, right]);
  assert.deepEqual(
    joinParts([left, right], 400000).map((c) => c.ja),
    [left[0], ...right].map((c) => c.ja),
  );
  assert.deepEqual([left, right], before);
  const partial = cue(196500, 204000, "みんな今から日本語を勉強しますから");
  const complete = [
    cue(196700, 198300, "みんないまから"),
    cue(198300, 202700, "日本語を勉強しますから、静かにしてね。"),
  ];
  assert.deepEqual(
    joinParts([[partial], complete], 400000).map((c) => c.ja),
    complete.map((c) => c.ja),
  );
  const replies = [cue(199000, 199500), cue(199500, 200100)];
  assert.equal(joinParts([replies, [replies[1], cue(200100, 201000)]], 400000).length, 3);
  assert.equal(joinParts([[], right], 400000).length, 4);
  assert.throws(() => joinParts([left], 400000), /Thiếu/);
  assert.throws(() => joinParts([[], []], 400000), /Không nhận/);
});

test("YouTube · tách khi khớp hai ngôn ngữ, giữ đúng khung gốc và chỉ dẫn phát âm", () => {
  const c = {
    ...cue(600, 9100, "今日は？明日です。", "Hôm nay à? Ngày mai cơ."),
    readings: ["今日=きょう", "明日=あした"],
  };
  const [a, b] = joinParts([[c]], 15000);
  assert.equal(a.start, c.start);
  assert.equal(a.end, b.start);
  assert.equal(b.end, c.end);
  assert.ok(a.estimated && b.estimated);
  assert.deepEqual(a.readings, ["今日=きょう"]);
  assert.deepEqual(b.readings, ["明日=あした"]);
  assert.equal(b.vi, "Ngày mai cơ.");
  assert.equal(joinParts([[{ ...c, vi: "Hẹn ngày mai." }]], 15000).length, 1);
});

test("YouTube · mốc tuyệt đối, phân biệt lượt nói làm tròn, từ chối dồn mốc và mốc tương đối", () => {
  const parse = (rows) => parseVideo(candidate(rows), 600000, windowFor(600000, 1));
  const a = cue("03:22", "03:22");
  const b = cue("03:22", "03:23", "何？", "Gì vậy?");
  const c = cue("03:24", "03:24");
  const lines = parse([a, b, c]);
  assert.deepEqual(
    lines.map((x) => [x.start, x.end, x.estimated]),
    [
      [202000, 202500, true],
      [202500, 203000, true],
      [204000, 204800, true],
    ],
  );
  assert.deepEqual(parse([]), []);
  const food = cue("03:25", "03:28", "米麹を入れます。", "Cho moji vào.");
  assert.equal(parse([food])[0].vi, "Cho men kōji vào.");
  assert.equal(parse([{ ...food, ja: "文字です。" }])[0].vi, food.vi);
  const [clipped] = parse([cue("03:14", "03:17")]);
  assert.equal(clipped.start, 196000);
  assert.ok(clipped.estimated);
  assert.throws(() => parse([cue("03:12", "03:19")]));

  const repeated = parse([a, a, { ...b, end: "03:28" }]);
  assert.deepEqual(
    repeated.map((c) => [c.start, c.end]),
    [
      [202000, 202333],
      [202333, 202666],
      [202666, 208000],
    ],
  );
  const long = { ...a, ja: "日本語を勉強しています。" };
  assert.throws(() => parse([long, long]));
  assert.throws(() => parse([cue("00:01", "00:03")]));
  assert.throws(() => parse([cue("05:25", "05:24")]));
  const incomplete = cue("04:37.851", "04:8.711");
  const [recovered] = parse([incomplete, cue("04:39.201", "04:39.621")]);
  assert.equal(recovered.end, 278711);
  assert.ok(recovered.estimated);
  assert.throws(() => parse([incomplete]));
  assert.throws(() => parse([incomplete, cue("04:59.201", "04:59.621")]));
  assert.throws(() => parse(Array.from({ length: 30 }, (_, i) => cue("03:" + (20 + i), "03:" + (21 + i)))), /dồn mốc/);
});

test("YouTube · phân biệt người, số đếm, tên riêng và bỏ gợi ý không hợp lệ", () => {
  const text = "二人で三重県へ";
  const pairs = [
    ["二", "ニ"],
    ["人", "ジン"],
    ["で", "デ"],
    ["三", "サン"],
    ["重", "ジュウ"],
    ["県", "ケン"],
    ["へ", "ヘ"],
  ];
  const hints = readingHints(text, ["三重県=みえけん", "二人=にじん", "三重県=foo", "魚=さかな"]);
  const parts = rubyParts(text, pairs, hints);
  assert.equal(parts.map(([w]) => w).join(""), text);
  assert.deepEqual(
    parts.filter(([, r]) => r),
    [
      ["二人", "ふたり"],
      ["三重県", "みえけん"],
    ],
  );
  assert.deepEqual(readingHints("方へ", ["方=かた", "方=ほう"]), []);
  assert.deepEqual(readingHints("方も方", ["方=かた"]), []);
  const people = rubyParts("お家にいらっしゃる方", [
    ["お", "オ"],
    ["家", "イエ"],
    ["にいらっしゃる", "ニイラッシャル"],
    ["方", "ホウ"],
  ]);
  assert.deepEqual(
    people.filter(([, r]) => r),
    [
      ["家", "うち"],
      ["方", "かた"],
    ],
  );
  assert.deepEqual(
    rubyParts("北の方", [
      ["北", "キタ"],
      ["の", "ノ"],
      ["方", "ホウ"],
    ]).at(-1),
    ["方", "ほう"],
  );
  assert.deepEqual(rubyParts("お家", [["お家", "オイエ"]], ["家=うち"]), [
    ["お", ""],
    ["家", "うち"],
  ]);
  assert.ok(!rubyParts("十二人", [["十", "ジュウ"], ...pairs.slice(0, 2)]).some(([, r]) => r === "ふたり"));
});

test("YouTube · phần tiếp theo giới hạn theo tài khoản, nguồn, chữ ký và thời hạn", (t) => {
  let now = 500;
  t.mock.method(Date, "now", () => now);
  const info = { title: "Thử", duration: 600000, index: 1, context: [["日本", "Nhật Bản"]] };
  const token = issuePart(info, "one", id, "key");
  const read = (value = token, account = "one", video = id) => readPart(value, account, video, "key");
  assert.deepEqual(read(), info);
  for (const invalid of [
    read(token, "two"),
    read(token, "one", "other"),
    read("A" + token),
    read(token + "."),
    read("broken"),
  ])
    assert.equal(invalid, null);
  now += 900000;
  assert.equal(read(), null);
  for (let i = 0; i < 15; i++) reserveVideo("part-limit", 0, i !== 0)();
  assert.equal(reserveVideo("part-limit", 0, true), null);
});

test("YouTube · tiếp tục đúng phần sau lỗi mạng, không gọi lại Google để ghép", async (t) => {
  const draft = videoDraft(id),
    requests = [];
  const replies = [0, null, 1, 2];
  t.mock.method(globalThis, "fetch", async (_, init) => {
    requests.push(JSON.parse(init.body).cursor);
    const index = replies.shift();
    if (index === null) return Response.json({ error: "Chờ một chút" }, { status: 429 });
    return Response.json({
      title: "test",
      duration: 600000,
      index,
      total: 3,
      cues: [cue(index * 200000, index * 200000 + 900)],
      next: index === 2 ? null : "part" + (index + 1),
    });
  });
  await assert.rejects(collectVideo(draft, task()), /Chờ/);
  assert.equal(draft.parts.length, 1);
  const result = await collectVideo(draft, task());
  assert.equal(result.cues.length, 3);
  assert.deepEqual(await collectVideo(draft, task()), result);
  assert.deepEqual(requests, [undefined, "part1", "part1", "part2"]);
});

test("YouTube · không lưu bản dở khi hết hạn, người dùng hủy hay nhận sai thứ tự", async (t) => {
  const draft = { ...videoDraft(id), parts: [[cue(0, 300)]], duration: 600000, next: "resume" };
  let expired = false;
  const send = t.mock.method(globalThis, "fetch", async () =>
    expired
      ? Response.json({}, { status: 410 })
      : Response.json({ index: 2, total: 3, duration: 600000, title: "test", cues: [], next: null }),
  );
  await assert.rejects(collectVideo(draft, { ...task(), signal: AbortSignal.abort() }));
  assert.equal(send.mock.callCount(), 0);
  await assert.rejects(collectVideo(draft, task()), /không khớp/);
  expired = true;
  await assert.rejects(collectVideo(draft, task()), /hết hạn/);
  assert.equal(draft.parts.length, 0);
  assert.equal(draft.next, undefined);
});

test("YouTube · 30 phút qua 9 phần, một lần kiểm tra nguồn và giữ ngữ cảnh công khai", async (t) => {
  const duration = 1800000,
    parts = [];
  let cursor,
    metadata = 0;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.hostname === "www.googleapis.com") {
      metadata++;
      return Response.json({
        items: [
          {
            id,
            status: { privacyStatus: "public", embeddable: true },
            snippet: { title: "Phỏng vấn", liveBroadcastContent: "none" },
            contentDetails: { duration: "PT30M" },
          },
        ],
      });
    }
    const [{ videoMetadata }, { text }] = JSON.parse(init.body).contents[0].parts;
    const clip = windowFor(duration, parts.length);
    assert.equal(videoMetadata.startOffset, clip.start / 1000 + "s");
    assert.equal(videoMetadata.endOffset, clip.end / 1000 + "s");
    assert.ok(text.includes("Phỏng vấn"));
    if (parts.length) assert.ok(text.includes("Bạn số " + parts.length + "."));
    const stamp = (ms) => new Date(ms).toISOString().slice(14, 23);
    const reply = Array.from({ length: 50 }, (_, j) =>
      cue(
        stamp(clip.from + 4000 * j),
        stamp(clip.from + 4000 * j + 2800),
        "お元気ですか。",
        "Bạn số " + (parts.length + 1) + ".",
      ),
    );
    return Response.json({ candidates: [candidate(reply)] });
  });
  for (let i = 0; i < 9; i++) {
    const result = await generateVideo(id, { youtube: "mock", gemini: "mock" }, task().signal, cursor);
    assert.equal(result.index, i);
    parts.push(result.cues);
    const last = result.cues.at(-1);
    cursor = { title: result.title, duration, index: i + 1, context: [[last.ja, last.vi]] };
  }
  const joined = joinParts(parts, duration);
  assert.equal(metadata, 1);
  assert.equal(joined.length, 450);
  assert.equal(joined.at(-1).end, duration - 1200);
});
