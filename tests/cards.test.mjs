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

test("T21 · FSRS lấy mục tiêu từ snapshot, không thay đổi lịch trước hoặc làm nhiễu bộ khác", () => {
  const preset = { id: card_id, deck_id: card_id, retention: 92, version: 2, bury_siblings: true };
  const stored = JSON.parse(JSON.stringify(advance({ at, due_at: at, schedule: null }, 4).after));
  const snapshot = { at: stored.due, due_at: stored.due, schedule: stored };
  const original = structuredClone(snapshot);
  for (const retention of [70, 92, 97, 90]) {
    const input = { ...snapshot, preset: { ...preset, retention } };
    const change = advance(input, 4);
    const expected = fsrs({ request_retention: retention / 100, enable_fuzz: false });
    assert.deepEqual(change.after, expected.next(stored, new Date(snapshot.at), 4).card);
    assert.deepEqual(change.preset, input.preset);
    assert.deepEqual(snapshot, original);
  }
  assert.equal(advance(snapshot, 4).parameters.request_retention, 0.9);
  for (const retention of [69, 98, 88.9]) assert.throws(() => advance({ ...snapshot, preset: { ...preset, retention } }, 1));
});

test("T22 · không nhận lịch giả, cấu hình ngoài giới hạn hay mã hoàn tác thiếu phiên bản", async () => {
  const { presetCommand, undo } = await import("../src/features/cards/model.ts");
  const input = { action: "create", name: "Học", decks: [card_id], revision: "b".repeat(64), retention: 90, bury_siblings: true };
  assert.ok(presetCommand.safeParse(input).success);
  for (const patch of [{ retention: 98 }, { decks: [] }, { version: 4 }, { name: " " }, { owner_id: card_id }])
    assert.equal(presetCommand.safeParse({ ...input, ...patch }).success, false);
  const u = { request_id: card_id, card_id, event_id: "one", version: 1 };
  assert.ok(undo.safeParse(u).success);
  for (const patch of [{ version: undefined }, { request_id: "1" }, { schedule: {} }, { issuer: "client" }])
    assert.equal(undo.safeParse({ ...u, ...patch }).success, false);
});

test("T23 · ngày hồ sơ, quá hạn, 23:59, 00:01, loại thẻ mới, ngưng và bộ lưu trữ", async () => {
  const { deckFronts, forecast, practiceSet } = await import("../src/features/cards/plan.ts");
  const cards = Array.from({ length: 14 }, (_, i) => ({
    id: String(i), state: i === 3 ? "new" : "review", suspended: i === 4,
    due_at: new Date(Date.parse("2026-12-25T16:57:00Z") + 120000 * i).toISOString(),
    direction: "ja", version: i, forgotten: i === 2,
  }));
  const data = { decks: [{ id: card_id }], notes: [{ deck: card_id, surface: "水", gloss: "nước", cards }] };
  const original = structuredClone(data);
  const list = deckFronts(data, card_id);
  const { days, overdue } = forecast(list, "2026-12-25T16:58:00Z", "Asia/Ho_Chi_Minh", 7);
  assert.equal(days.length, 7);
  assert.equal(overdue.length, 1);
  assert.equal(days[0].date, "2026-12-25");
  assert.equal(days[0].cards.length, 1);
  assert.equal(days[1].cards.length, 10);
  assert.equal(days[1].cards[0].id, "2");
  assert.equal(forecast(list, at, "Asia/Tokyo", 30).days.length, 30);
  const practice = practiceSet(data, card_id, false);
  assert.equal(practice.length, 10);
  assert.equal(JSON.stringify(practice).includes("nước"), false);
  assert.equal(practiceSet(data, card_id, true).length, 1);
  assert.deepEqual(data, original);
  data.decks[0].archived = true;
  assert.deepEqual(deckFronts(data, card_id), []);
});
