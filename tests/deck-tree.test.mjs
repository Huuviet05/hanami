import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { branchIds, deckPath, personalTree, trashRows, curriculum, branchLink } from "../src/features/cards/tree.ts";
import { createCourse } from "../src/features/word-sets/course.ts";
import { deckFronts } from "../src/features/cards/plan.ts";
import { operation, purgeRequest } from "../src/features/cards/operations.ts";

test("Private branch counts, practice scope and archived children", () => {
  const decks = [
    ["r", null],
    ["b", "r"],
    ["c", "b"],
    ["d", "r"],
    ["other", null],
  ].map(([id, parent_id]) => ({ id, name: id, parent_id, archived: id === "d", fresh: 3, learning: 2, due: 1 }));
  const { roots, rows } = personalTree(decks);
  assert.deepEqual(roots, ["r", "other"]);
  assert.deepEqual([...branchIds(decks, "b")], ["b", "c"]);
  assert.equal(deckPath(decks, "c"), "r / b / c");
  assert.deepEqual([rows.get("r").fresh, rows.get("r").learning, rows.get("r").due], [9, 6, 3]);
  assert.equal(decks[0].fresh, 3);
  const data = { decks, notes: decks.map((d) => ({ deck: d.id, cards: [{ id: d.id }, { id: "x", trashed: true }] })) };
  assert.deepEqual(
    deckFronts(data, "r").map((c) => c.id),
    ["r", "b", "c"],
  );
  assert.deepEqual(
    deckFronts(data, "b").map((c) => c.id),
    ["b", "c"],
  );
});

test("Course paths cover 5153 terms once across 242 lessons", () => {
  const read = (file) => JSON.parse(readFileSync("seed/bo-tu-vung-full-N5-N1/" + file + ".json", "utf8"));
  const course = createCourse(read("mucluc"), read("Tu-vung-N5-N4-N3"));
  const tree = curriculum(course.contents);
  const lessons = tree.flatMap((level) => level.children.flatMap((u) => (u.children.length ? u.children : [u])));
  assert.equal(lessons.length, 242);
  const seen = lessons.flatMap((b) =>
    Array.from({ length: b.to - b.from + 1 }, (_, i) => b.level + "/" + (b.from + i)),
  );
  assert.equal(seen.length, 5153);
  assert.equal(new Set(seen).size, 5153);
  assert.equal(new Set(lessons.map(branchLink)).size, 242);
  const first = lessons.find((b) => b.level === "N3");
  assert.deepEqual([branchLink(first), first.from, first.to], ["/on-the?cap=N3&bai=1&phan=1", 1, 17]);
});

test("Import and move require a single explicit personal destination", () => {
  const id = "70000000-0000-4000-8000-000000000001";
  const move = { action: "move", revision: "a".repeat(64), ids: [id] };
  assert.ok(operation.safeParse({ ...move, new_name: "Du lịch", parent: id }).success);
  for (const target of [
    {},
    { deck: "N3" },
    { parent: "N1", new_name: "Test" },
    { deck: id, parent: null, new_name: "Test" },
  ])
    assert.equal(operation.safeParse({ ...move, ...target }).success, false);
});
test("Unfiled cards stay accessible outside the deck tree without hiding any personal decks", () => {
  const inbox = { id: "inbox", is_default: true, is_inbox: true, name: "Chưa phân bộ", fresh: 19, learning: 0, due: 1 };
  const child = { id: "mine", parent_id: "inbox", name: "Hội thoại", fresh: 8, learning: 1, due: 3 };
  const { roots, rows } = personalTree([inbox, child]);
  assert.deepEqual(roots, ["mine"]);
  assert.equal(rows.get("inbox").due, 1);
  assert.equal(deckPath([inbox, child], "mine"), "Hội thoại");
  assert.deepEqual(personalTree([{ ...inbox, is_inbox: false }]).roots, ["inbox"]);
});

test("Thùng rác · chỉ lấy chiều đã xóa và không gửi đáp án hoặc lịch sử", () => {
  const decks = [
    { id: "root", name: "Cá nhân" },
    { id: "d", parent_id: "root", name: "Đọc", archived: true },
  ];
  const notes = [
    {
      deck: "d",
      surface: "読む",
      reading: "よむ",
      gloss: "đọc",
      kind: "basic",
      cards: [
        { id: "front", direction: "ja" },
        { id: "back", direction: "vi", trashed: true, suspended: true },
      ],
    },
  ];
  assert.deepEqual(trashRows({ decks, notes }), [
    {
      id: "back",
      direction: "vi",
      surface: "読む",
      kind: "basic",
      suspended: true,
      path: "Cá nhân / Đọc",
      archived: true,
    },
  ]);
  assert.deepEqual(curriculum([]), []);
});

test("Xóa vĩnh viễn · phải xác nhận đúng số lượng và một phạm vi duy nhất", () => {
  const id = "70000000-0000-4000-8000-000000000001";
  const common = { revision: "a".repeat(64), confirmed: true, count: 1 };
  const single = { ...common, scope: "single", card: id };
  const bulk = { ...common, scope: "account", confirmation: "XÓA" };
  for (const valid of [single, bulk, { ...bulk, scope: "deck", deck: id }])
    assert.ok(purgeRequest.safeParse(valid).success);
  for (const invalid of [
    { ...single, count: 2 },
    { ...single, confirmed: false },
    { ...single, revision: "" },
    { ...bulk, confirmation: "" },
    { ...bulk, scope: "deck" },
    { ...bulk, deck: id },
    { ...bulk, count: 0 },
    { ...bulk, issuer: "fake" },
  ])
    assert.equal(purgeRequest.safeParse(invalid).success, false);
});
