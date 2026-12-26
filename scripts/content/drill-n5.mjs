import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { daily } from "../backup/job.mjs";
import { run } from "../backup/process.mjs";
import { restoreCheck } from "../backup/restore.mjs";
import { sandbox } from "../backup/sandbox.mjs";
import { reviewedN5 } from "./review-n5.mjs";
import { matchDrafts } from "./sync-n5.mjs";
import { rehearsePublication } from "./rehearse-n5.mjs";

// Run against disposable databases only. The local WAVs stand in for Storage downloads.
const mediaDir = "seed/media";
const pack = reviewedN5();
const lessons = pack.drafts;
const wav = new Map();
for (const lesson of lessons) {
  for (const { audio_asset_id: name } of lesson.dialogue) {
    wav.set(name, await readFile(join(mediaDir, "lesson-audio", name)));
  }
}
const json = object => "convert_from(decode('" + Buffer.from(JSON.stringify(object)).toString("hex") + "','hex'),'UTF8')::jsonb";
const body = json({ file_name: "n5.json", source_format: "json", idempotency_key: "n5-drill-import", lessons });
const assets = Array.from(wav, ([name, bytes]) => ({
  name, metadata: { size: bytes.length, mimetype: "audio/wav", eTag: '"n5-drill"' },
}));
const root = await mkdtemp(join(tmpdir(), "hanami-n5-check-"));
try {
  const key = join(root, "identity");
  await run("age-keygen", ["-o", key]);
  const recipient = await run("age-keygen", ["-y", key]);
  const { copy, latest } = await sandbox(async (db, operator) => {
    await db.sql(`
      alter role hanami_backup_role login;
      insert into hanami_private.accounts(firebase_uid,email) values('n5-test','n5@example.invalid');
      insert into hanami_private.sessions(token_hash,account_id)
        select sha256(convert_to('n5-test','UTF8')),id from hanami_private.accounts;
      insert into hanami_private.staff(user_id,role) select id,'editor' from hanami_private.accounts;
      insert into storage.objects(bucket_id,name,metadata)
        select 'lesson-audio',o->>'name',o->'metadata' from jsonb_array_elements(${json(assets)}) o;
    `);
    const send = async () => JSON.parse(await db.sql(`
      set role anon;
      set request.headers='{"x-hanami-session":"n5-test"}';
      select public.commit_lesson_import_batch(${body});
    `));
    assert.equal((await send()).created_count, 10);
    assert.equal((await send()).replayed, true);
    assert.equal(await db.sql(`select count(*) from public.lesson_revisions
      where published_at is null and hanami_private.blockers(body)=array['Chưa xác nhận quyền sử dụng.'];`), "10");
    const editor = `set role anon; set request.headers='{"x-hanami-session":"n5-test"}';`;
    const rows = async () => JSON.parse(await db.sql(editor +
      "select jsonb_agg(r) from public.lesson_revisions r;"));
    const changes = matchDrafts(await rows(), pack);
    assert.equal(changes.length, 10);
    const update = x => `select public.update_lesson_draft('${x.draft_id}',1,${json(x.doc)});`;
    const results = await db.sql(editor + changes.map(update).join("\n") + update(changes[0]));
    const saved = results.split("\n").map(line => JSON.parse(line));
    assert.equal(saved.pop().conflict, true);
    assert.equal(saved.filter(x => x.edit_version === 2 && !x.issues.length).length, 10);
    assert.deepEqual(matchDrafts(await rows(), pack), []);
    assert.equal(await db.sql(editor + "select jsonb_array_length(public.list_cms_revisions());"), "10");
    await db.sql(editor + "select public.end_session();");
    await db.sql("delete from hanami_private.accounts where firebase_uid='n5-test';");
    assert.equal(await db.sql(editor + "select count(*) from public.lesson_revisions;"), "0");
    assert.equal(await db.sql("select count(*) from hanami_private.staff;"), "0");
    return daily(operator, root, recipient, item => wav.get(item.name));
  });
  const result = await restoreCheck(copy.folder, latest.folder, key, {
    exportRoot: root,
    check: async (db) => {
      assert.equal(await db.sql(`select count(*) from public.lesson_revisions r
        join jsonb_array_elements(${json(pack.approved)}) l on r.body=l
        where r.published_at is null and r.approved_by is null and r.edit_version=2;`), "10");
      assert.equal(await db.sql("select count(*) from hanami_private.import_batch_items;"), "10");
      await rehearsePublication(db, assets);
    },
  });
  assert.equal(result.storage.objects, 52);
  for (const [name, bytes] of wav) {
    const restored = await readFile(join(root, result.storage.directory, "lesson-audio", name));
    assert.ok(restored.equals(bytes), name);
  }
  console.log("N5 PASS · 52 WAV khớp sau phục hồi. Xuất bản cách ly 10 bài, 50 câu hỏi, 10 nhật ký. Đã thử hoàn tác khi lỗi ở bài cuối.");
} finally {
  await rm(root, { recursive: true, force: true });
}
