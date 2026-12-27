import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { groupFiles } from "../src/features/private-library/batch.ts";
import { canShare, sharedParent, trail, operation, guestSource } from "../src/features/private-library/catalog.ts";
import { mediaResponse } from "../src/features/private-library/media-response.ts";
import { partBytes } from "../src/features/private-library/captions.ts";

test("Nhập nhiều · ghép theo Unicode, không ghi đè khi trùng, không bỏ tệp lỗi", () => {
  const names = ["Gió.MP3", "GIÓ.srt".normalize("NFD"), "bai.02.mp4", "bai.02.wav", "ghi chú.vtt", "ảnh.png"];
  const rows = groupFiles(names.map((n) => new File(["x"], n)));
  assert.equal(rows.length, 4);
  assert.equal(rows[0].subtitles.name, names[1]);
  assert.equal(rows[0].media.name, names[0]);
  assert.match(rows[1].error, /Trùng/);
  assert.equal(rows[2].subtitles.name, names[4]);
  assert.ok(rows[3].error);
});
test("Quyền xem · không suy diễn từ giấy phép học, không thừa kế link hết hạn", () => {
  const root = randomUUID(),
    child = randomUUID(),
    id = randomUUID();
  const data = {
    folders: [
      { id: root, parent_id: null },
      { id: child, parent_id: root },
    ],
    items: [],
    links: [{ folder_id: root, expires_at: null }],
  };
  assert.equal(trail(data.folders, child).length, 2);
  assert.equal(sharedParent(data, child).id, root);
  data.links[0].expires_at = "2020-01-01T00:00:00Z";
  assert.equal(sharedParent(data, child), undefined);
  const f = { id, rights: "licensed", state: "done" };
  assert.equal(canShare(data, f), false);
  data.items.push({ media_id: id, permission: "licensed" });
  assert.equal(canShare(data, f), true);
  assert.equal(canShare(data, { ...f, expired: true }), false);
  assert.equal(canShare(data, { ...f, state: "processing" }), false);
  data.items[0].permission = "personal";
  assert.equal(canShare(data, { ...f, rights: "own" }), false);
});
test("API · yêu cầu xác nhận, cấm tự chọn mã link và lọc metadata khách", () => {
  const id = randomUUID(),
    cmd = { action: "share", id, kind: "file", expires: null };
  assert.equal(operation.safeParse(cmd).success, false);
  assert.equal(operation.safeParse({ ...cmd, confirmed: true, link: id }).success, false);
  const result = guestSource.parse({
    id,
    version: 1,
    kind: "mp3",
    bytes: 100,
    title: "雨",
    duration_ms: 2000,
    cues: [],
    origin: "Tự tạo",
    owner_id: id,
    position_ms: 100,
    bookmark: "A",
    fingerprint: "x",
  });
  for (const field of ["owner_id", "position_ms", "bookmark", "fingerprint"]) assert.equal(field in result, false);
});
test("Đọc Range · cắt qua ranh giới 3 MiB, không lấy phần thừa, không lưu cache", async () => {
  const req = (range) => new Request("https://example.invalid", { headers: { range } });
  const entry = { kind: "mp3", bytes: partBytes + 5 };
  const read = async (i) => (i ? Buffer.alloc(5, 2) : Buffer.alloc(partBytes, 1));
  const res = mediaResponse(req("bytes=" + (partBytes - 1) + "-" + (partBytes + 1)), entry, read);
  assert.equal(res.status, 206);
  assert.match(res.headers.get("cache-control"), /no-store/);
  assert.deepEqual([...new Uint8Array(await res.arrayBuffer())], [1, 2, 2]);
  assert.equal(mediaResponse(req("bytes=" + entry.bytes + "-"), entry, read).status, 416);
});
