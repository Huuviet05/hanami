import assert from "node:assert/strict";
import { openAsBlob } from "node:fs";
import test from "node:test";
import { openWorkbook } from "../src/features/jlpt/workbook/pack.ts";
import { editions, plan, restoreDraft, sections } from "../src/features/jlpt/workbook/plan.ts";
import { selfCheck } from "../src/features/jlpt/answer-sheet.ts";

test("Workbook numbering, choice counts and page transitions match both editions", () => {
  for (const year of editions) {
    const second = year === 2018;
    assert.deepEqual(sections.map(s => plan(year, s).length), [second ? 35 : 33, 23, 16, second ? 28 : 27]);
    const reading = plan(year, "R");
    assert.equal(reading[0].number, 24);
    assert.equal(reading[15].number, 39);
    assert.deepEqual(reading[15].pages, [11, 12]);
    assert.deepEqual(plan(year, "G")[12].pages, [second ? 5 : 4]);
    const listening = plan(year, "L");
    assert.deepEqual(listening.filter(x => x.number === 1).map(x => x.group), [1, 2, 3, 4, 5]);
    assert.equal(listening[14].choices, 4);
    assert.equal(listening[15].choices, 3);
    assert.equal(listening.at(-1).number, second ? 9 : 8);
    assert.ok(listening.every(x => x.track && x.script.length));
    assert.equal(new Set(listening.map(x => x.track)).size, listening.length);
    assert.deepEqual(listening[5].script, [3, 4]);
    assert.deepEqual(listening[11].script, second ? [7, 8] : [6, 7]);
    assert.deepEqual(listening.at(-1).script, [second ? 13 : 12]);
  }
});

test("Reject corrupt drafts and impossible listening choices", () => {
  const items = plan(2018, "L");
  const empty = restoreDraft(null, items);
  const saved = { marks: items.map(x => x.choices), at: 4 };
  assert.deepEqual(restoreDraft(JSON.stringify(saved), items), saved);
  for (const data of ["{", '{"at":1,"marks":[1]}', JSON.stringify({ ...saved, at: 28 }),
    JSON.stringify({ ...saved, marks: items.map(() => 4) })]) {
    assert.deepEqual(restoreDraft(data, items), empty);
  }
});

test("An unrelated, truncated or forged ZIP cannot open", async () => {
  await assert.rejects(openWorkbook(new Blob(["PK"])), /size/);
  await assert.rejects(openWorkbook({ size: 60100625, slice: () => new Blob(["{}"]) }), /data/);
});

test("Original workbook: 201 items, pages, transcripts and 27 MP3s",
  { skip: !process.env.HANAMI_N3_PACK }, () => verify(process.env.HANAMI_N3_PACK, false));
test("Full workbook: 201 items, pages, transcripts and 55 MP3s",
  { skip: !process.env.HANAMI_N3_FULL }, () => verify(process.env.HANAMI_N3_FULL, true));

async function verify(pack, full) {
  const file = await openAsBlob(pack);
  const reads = [];
  let count = 0;
  const book = await openWorkbook({ size: file.size, slice: (a, b) => {
    reads.push(b - a);
    return file.slice(a, b);
  } });
  assert.equal(reads.length, 1);
  assert.equal("script" in book, false);
  for (const year of editions) {
    assert.equal(book.hasAudio(year), year === 2012 || full);
    for (const subject of sections) {
      const items = plan(year, subject);
      const start = reads.length;
      for (const page of new Set(items.flatMap(x => x.instructions ? [x.instructions, ...x.pages] : x.pages))) {
        const image = await book.page(year, subject, page);
        assert.equal(await image.slice(1, 4).text(), "PNG");
      }
      for (const { track } of items) {
        if (!track || !book.hasAudio(year)) continue;
        count++;
        const mp3 = await book.audio(year, track);
        assert.ok(mp3.size > 4096 && mp3.type === "audio/mpeg");
      }
      assert.ok(reads.slice(start).every(n => n > 100), "no answer reads before submission");
      const { key, script } = await book.submit(year, subject);
      assert.equal(reads.at(-1), items.length);
      assert.equal(selfCheck(key, key).correct, items.length);
      for (const p of new Set(items.flatMap(x => x.script))) {
        assert.equal(await (await script(p)).slice(1, 4).text(), "PNG");
      }
    }
  }
  assert.equal(count, full ? 55 : 27);
  const damaged = await openWorkbook({ size: file.size, slice: (a, b) => b - a === 33 ? new Blob(["bad"]) : file.slice(a, b) });
  await assert.rejects(damaged.submit(2012, "V"), /data/);
}
