import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { applyReview, reviewedN5 } from "../scripts/content/review-n5.mjs";
import { matchDrafts, syncWaves } from "../scripts/content/sync-n5.mjs";
import { checkLearner, noKeys } from "../scripts/content/learner-n5.mjs";

const pack = reviewedN5();
const review = JSON.parse(readFileSync("seed/review/n5-v1.json", "utf8"));
const index = JSON.parse(readFileSync("seed/media/index.json", "utf8"));
const folder = "seed/media/lesson-audio";

test("N5 · chặn tài khoản thật, phân biệt giải thích ngữ pháp với lời giải trước khi nộp", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const temp = { id, email: "n5-run-" + id + "@example.invalid", role: "learner" };
  checkLearner(temp);
  assert.throws(() => checkLearner({ ...temp, role: "admin" }));
  assert.throws(() => checkLearner({ ...temp, email: "student@example.invalid" }));
  assert.throws(() => checkLearner({ ...temp, id: id.slice(0, -1) + "2" }));
  const lesson = pack.approved[0];
  noKeys(lesson.grammar, [lesson]);
  assert.throws(() => noKeys({ note: lesson.quiz.questions[0].explanation_vi }, [lesson]));
  assert.throws(() => noKeys({ correct_option_id: "B" }, [lesson]));
});

test("N5 · phiếu duyệt gắn với đúng đề, bản dịch và danh mục WAV, không tự xuất bản", () => {
  for (const [i, doc] of pack.approved.entries()) {
    assert.equal(doc.status, "draft");
    assert.equal(doc.rights_status, "approved");
    assert.equal(pack.drafts[i].rights_status, "pending_editor_review");
  }
  const altered = structuredClone(pack.drafts);
  altered[2].quiz.questions[0].choices.A += "!";
  assert.throws(() => applyReview(review, altered, index), /bài N5 số 3/);
  const changed = structuredClone(index);
  changed.clips[0].sha256 = changed.clips[1].sha256;
  assert.throws(() => applyReview(review, pack.drafts, changed), /danh mục/);
  assert.throws(() => applyReview({ ...review, rights_status: "pending_editor_review" }, pack.drafts, index));
});

test("N5 · dừng khi có sửa đổi, đã xuất bản, thu hồi hoặc thiếu bài. Chạy lại chỉ duyệt phần còn lại", () => {
  const rows = pack.drafts.map((body, i) => ({
    id: String(i), body, lesson_id: body.id, revision: body.revision,
    published_at: null, approved_by: null, withdrawn_at: null, edit_version: 1,
  }));
  assert.equal(matchDrafts(rows, pack).length, 10);
  assert.throws(() => matchDrafts(rows.slice(1), pack));
  for (const patch of [{ edit_version: 2 }, { published_at: "2026-12-26" }, { withdrawn_at: "2026-12-26" },
    { body: { ...rows[0].body, title_vi: "Đã sửa" } }]) {
    assert.throws(() => matchDrafts([{ ...rows[0], ...patch }, ...rows.slice(1)], pack));
  }
  rows[0].body = pack.approved[0];
  rows[0].edit_version = 2;
  assert.equal(matchDrafts(rows, pack).length, 9);
});

test("N5 · đối chiếu nội dung trước khi ghi, không ghi đè và kiểm tra lại byte sau tải", async () => {
  const clips = pack.clips.slice(0, 2);
  const objects = new Map();
  const storage = {
    download: async name => ({ data: objects.get(name) }),
    upload: async (name, bytes, options) => {
      assert.equal(options.upsert, false);
      assert.equal(objects.has(name), false);
      objects.set(name, new Blob([bytes], { type: options.contentType }));
      return { data: {} };
    },
  };
  const sync = () => syncWaves(storage, clips, new Set(objects.keys()), folder);
  const bad = new Blob(["wrong"], { type: "audio/wav" });
  objects.set(clips[1].file, bad);
  await assert.rejects(sync(), /khác bản duyệt/);
  assert.equal(objects.size, 1);
  objects.clear();
  assert.equal(await sync(), 2);
  assert.equal(await sync(), 0);
  objects.clear();
  storage.download = async () => ({ data: bad });
  await assert.rejects(sync(), /khác bản duyệt/);
  assert.equal(objects.size, 1);
});
