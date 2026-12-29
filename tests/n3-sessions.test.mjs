import test from "node:test";
import assert from "node:assert/strict";
import { openAsBlob } from "node:fs";
import { sessions, isSession, reference, openSessions } from "../src/features/jlpt/session/cache.ts";
import { length, catalog } from "../src/features/jlpt/session/catalog.ts";
import { sections } from "../src/features/jlpt/workbook/plan.ts";

test("N3 sessions expose dated coverage, never infer missing sessions or answers", () => {
  assert.equal(sessions.length, 29);
  assert.equal(isSession("2025-07"), false);
  assert.equal(isSession("toString"), false);
  assert.equal(isSession("2025-12"), true);
  assert.equal(reference("2025-12", "L"), "https://learnwithsubs.uk/vi/jlpt/n3/2025-12/listening");
  assert.deepEqual(sections.map(s => sessions.reduce((n, k) => n + catalog[k][s], 0)), [1013, 586, 464, 792]);
  assert.equal(sessions.reduce((n, k) => n + catalog[k].omitted.length, 0), 19);
});

test("N3 sessions reject unrelated files and forged directories", async () => {
  await assert.rejects(openSessions(new Blob(["N3"])), /Unknown/);
  await assert.rejects(openSessions({ size: length, slice: () => new Blob(["{}"]) }), /Invalid/);
});

const file = process.env.HANAMI_N3_SESSIONS;
test("Private N3 data: every question, key, recording and illustration", { skip: !file }, async () => {
  const blob = await openAsBlob(file);
  const reads = [];
  const data = await openSessions({ size: blob.size, slice: (a, b) => {
    reads.push(b - a);
    return blob.slice(a, b);
  } });
  await assert.rejects(data.asset("2025-12/L.key"), /Invalid/);
  const sounds = new Set();
  const images = new Set();
  for (const id of sessions) {
    for (const sec of sections) {
      const start = reads.length;
      const { rows, submit } = await data.section(id, sec);
      assert.equal(reads.length, start + 1);
      assert.ok(reads.at(-1) > rows.length);
      assert.equal(new Set(rows.map(r => r.group + "-" + r.number)).size, rows.length);
      for (const item of rows) {
        assert.equal("answer" in item || "key" in item, false);
        assert.ok(!catalog[id].omitted.includes(item.id));
        if (sec === "R") assert.ok(item.passage);
        if (item.options.some(Boolean)) assert.equal(new Set(item.options).size, item.choices);
        if (item.sound) {
          sounds.add(item.sound);
          const clip = await data.asset(item.sound);
          assert.ok(clip.size > 12000 && clip.type === "audio/mpeg");
        }
        for (const picture of item.images ?? []) {
          images.add(picture);
          const binary = await data.asset(picture);
          assert.match(binary.type, /^image\/(png|jpeg)$/);
        }
      }
      const { key } = await submit();
      assert.equal(reads.at(-1), rows.length);
      assert.ok(key.every((answer, i) => answer >= 1 && answer <= rows[i].choices));
    }
  }
  assert.equal(sounds.size, 792);
  assert.equal(images.size, 135);
  const corrupt = await openSessions({ size: blob.size, slice: (a, b) => b - a === 34 ? new Blob(["x"]) : blob.slice(a, b) });
  const section = await corrupt.section("2025-12", "V");
  await assert.rejects(section.submit(), /Invalid/);
});
