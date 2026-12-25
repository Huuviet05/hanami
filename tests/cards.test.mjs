import assert from "node:assert/strict";
import test from "node:test";
import { fsrs, createEmptyCard, FSRSVersion } from "ts-fsrs";
import { advance } from "../src/features/cards/fsrs.ts";
import { event, command, save, queue } from "../src/features/cards/model.ts";

const at = "2026-12-25T16:59:59.000Z";
const card_id = "00000000-0000-4000-8000-000000000001";

test("FSRS · đủ bốn mức nhớ, dùng lịch đã lưu khi qua nửa đêm", () => {
  const engine = fsrs({ request_retention: 0.9, enable_fuzz: false });
  for (const grade of [1, 2, 3, 4]) {
    const change = advance({ at, schedule: null, due_at: at }, grade);
    assert.deepEqual(change.after, engine.next(createEmptyCard(new Date(at)), new Date(at), grade).card);
    assert.equal(change.parameters.request_retention, 0.9);
    assert.equal(change.library, "ts-fsrs " + FSRSVersion);
    const schedule = JSON.parse(JSON.stringify(change.after));
    const next = advance({ at: schedule.due, schedule, due_at: schedule.due }, 1);
    assert.equal(next.after.reps, 2);
    assert.deepEqual(next.before, schedule);
    assert.deepEqual(next.after, engine.next(change.after, change.after.due, 1).card);
  }
});
test("SRS · loại dữ liệu chấm sai và trường lịch do máy khách tự đặt", () => {
  const valid = { card_id, event_id: "ev-491", rating: 3, version: 0 };
  assert.ok(event.safeParse(valid).success);
  for (const patch of [
    { version: -1 },
    { rating: 0 },
    { rating: 5 },
    { rating: "3" },
    { event_id: "" },
    { change: {} },
    { issuer: "test" },
    { due_at: at },
  ]) {
    assert.equal(event.safeParse({ ...valid, ...patch }).success, false);
  }
  for (const limit of [-1, 0, 50, 51, 5.2])
    assert.equal(command.safeParse({ action: "limit", limit }).success, [0, 50].includes(limit));
});
test("DEK · phân biệt nguồn bài học và ghi chú tự nhập, DTO hàng đợi chỉ có mặt trước", () => {
  const form = { deck: card_id, directions: ["ja"], surface: "水", reading: "みず", gloss: "nước" };
  assert.ok(save.safeParse(form).success);
  for (const patch of [{ sense: "other" }, { directions: [] }, { reading: " " }, { id: "invalid" }])
    assert.equal(save.safeParse({ ...form, ...patch }).success, false);
  assert.ok(
    save.safeParse({ deck: card_id, directions: ["vi"], sense: "water", line: "L1", code: "TEST" }).success,
  );
  const front = queue.shape.cards.element.parse({
    id: card_id,
    deck: "Nhật",
    direction: "ja",
    version: 1,
    due_at: at,
    state: "new",
    front: "水",
    back: "nước",
    reading: "みず",
    examples: [],
  });
  assert.ok(!("back" in front || "reading" in front || "examples" in front));
});
