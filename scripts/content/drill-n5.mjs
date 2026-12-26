import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { daily } from "../backup/job.mjs";
import { run } from "../backup/process.mjs";
import { restoreCheck } from "../backup/restore.mjs";
import { sandbox } from "../backup/sandbox.mjs";
import { analyzeContentDirectory } from "./validate.mjs";

// Run against disposable databases only. The local WAVs stand in for Storage downloads.
const mediaDir = "seed/media";
const report = analyzeContentDirectory("seed", { mediaDir, checkN5: true });
assert.ok(report.ok && report.summary.lessons === 10 && report.summary.audio_refs === 52);
const lessons = await Promise.all(report.lessons.map(async ({ id }) =>
  JSON.parse(await readFile(join("seed", id + ".json"), "utf8"))));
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
    return daily(operator, root, recipient, item => wav.get(item.name));
  });
  const result = await restoreCheck(copy.folder, latest.folder, key, {
    exportRoot: root,
    check: async (db) => {
      assert.equal(await db.sql(`select count(*) from public.lesson_revisions r
        join jsonb_array_elements(${json(lessons)}) l on r.body=l where r.published_at is null;`), "10");
    },
  });
  assert.equal(result.storage.objects, 52);
  for (const [name, bytes] of wav) {
    const restored = await readFile(join(root, result.storage.directory, "lesson-audio", name));
    assert.ok(restored.equals(bytes), name);
  }
  console.log("N5 PASS · 10 bản nháp, nhập lại không trùng, 52 WAV khớp từng byte sau phục hồi.");
} finally {
  await rm(root, { recursive: true, force: true });
}
