import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseTrack,
  checkTrack,
  exportTrack,
  milliseconds,
  byteRange,
  maxBytes,
} from "../src/features/private-library/captions.ts";
import { inspectMedia } from "../src/features/private-library/inspect.ts";
import { command } from "../src/features/private-library/model.ts";

const body =
  "\uFEFF1\r\n00:00:00,100 --> 00:00:01,200\r\n<i>水</i> &amp; 雨\r\nNước & mưa\r\n\r\n2\r\n00:00:01,200 --> 00:00:02,300\r\n犬";
test("Thư viện · giữ mốc mili giây và tiếng Nhật, Việt khi đổi SRT ↔ WebVTT", () => {
  const { rows } = parseTrack(body, "test.SRT");
  assert.deepEqual(rows[0], { id: "c2", start: 100, end: 1200, ja: "水 & 雨", vi: "Nước & mưa" });
  const plain = (cues) => cues.map(({ start, end, ja, vi }) => [start, end, ja, vi]);
  for (const srt of [false, true]) {
    const parsed = parseTrack(exportTrack(rows, srt), srt ? "1.srt" : "2.vtt");
    assert.deepEqual(plain(parsed.rows), plain(rows));
    assert.deepEqual(parsed.warnings, []);
  }
  const web = parseTrack(
    "WEBVTT\n\nNOTE test\n\nspeaker\n00:00.100 --> 00:00.200 align:start\nこんにちは",
    "test.vtt",
  );
  assert.equal(web.rows[0].end, 200);
});

test("Thư viện · báo đúng dòng lỗi, cảnh báo chồng câu, từ chối mốc sai và mã trùng", () => {
  assert.throws(() => parseTrack(body, "a.srt", 2200), /Dòng 7/);
  assert.throws(() => parseTrack(body, "a.vtt"), /Dòng 1/);
  assert.throws(() => parseTrack(body.replace("00,100", "03,000"), "a.srt"), /Dòng 2/);
  const result = parseTrack(body.replace("01,200 -->", "00,900 -->"), "a.srt");
  assert.match(result.warnings[0], /Dòng 7/);
  assert.equal(milliseconds("00:60.123"), -1);
  assert.throws(() => checkTrack([result.rows[0], result.rows[0]], 3000), /mã riêng/);
});

test("Thư viện · kiểm soát tải từng đoạn, tua cuối tệp, từ chối Range không hợp lệ", () => {
  assert.deepEqual(byteRange("bytes=4-20", 10), { start: 4, end: 9 });
  assert.deepEqual(byteRange("bytes=-2", 10), { start: 8, end: 9 });
  assert.deepEqual(byteRange("bytes=5-", 10), { start: 5, end: 9 });
  assert.deepEqual(byteRange(null, 10), { start: 0, end: 9 });
  for (const range of ["bytes=10-", "bytes=6-5", "bytes=-0", "bytes=0-3,8-9", "bytes=-"])
    assert.equal(byteRange(range, 10), null);
});

test("Thư viện · giới hạn tệp và nguồn, bắt buộc xác nhận, không cho gửi quyền máy chủ", async () => {
  const valid = {
    action: "begin",
    title: "水",
    origin: "Tự thu",
    rights: "own",
    expires_at: null,
    confirmed: true,
    kind: "mp3",
    bytes: maxBytes,
    duration: 1800000,
    fingerprint: "a".repeat(64),
    cues: [],
  };
  command.parse(valid);
  for (const change of [
    { bytes: maxBytes + 1 },
    { duration: 1800001 },
    { confirmed: false },
    { origin: " " },
    { issuer: "fake" },
    { resume: "other" },
  ])
    assert.equal(command.safeParse({ ...valid, ...change }).success, false);
  await assert.rejects(inspectMedia(Buffer.from("not a media file"), "mp4"));
  await assert.rejects(inspectMedia(Buffer.from("0000ftyp0000000000"), "mp3"));
});
