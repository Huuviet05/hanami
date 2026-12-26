import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { sandbox } from "../backup/sandbox.mjs";
import { matchDrafts } from "./sync-n5.mjs";
import { exerciseLessons } from "./learner-n5.mjs";
import { reviewedN3, reviewedN5 } from "./review.mjs";

// This harness runs only inside the disposable cluster. No credentials or endpoints.
const n3 = reviewedN3();
const n5 = reviewedN5();
const json = value => "convert_from(decode('" + Buffer.from(JSON.stringify(value)).toString("hex") + "','hex'),'UTF8')::jsonb";
const admin = `set role anon; set request.headers='{"x-hanami-session":"admin"}';`;
const learner = `set role anon; set request.headers='{"x-hanami-session":"learner"}';`;

await sandbox(async db => {
  await db.sql(`
    insert into hanami_private.accounts(firebase_uid,email) values ('admin','admin@example.invalid');
    with person as (select gen_random_uuid() as id)
    insert into hanami_private.accounts(id,firebase_uid,email)
      select id,'learner','n5-run-'||id||'@example.invalid' from person;
    insert into hanami_private.sessions(token_hash,account_id)
      select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts;
    insert into hanami_private.staff(user_id,role)
      select id,'admin' from hanami_private.accounts where firebase_uid='admin';
  `);
  for (const [pack, folder] of [[n5, "seed/media"], [n3, "seed/n3/media"]]) {
    const level = pack.approved[0].level;
    const files = pack.clips.map(({ file }) => ({
      name: file, metadata: { size: statSync(join(folder, "lesson-audio", file)).size, mimetype: "audio/wav" },
    }));
    await db.sql(`insert into storage.objects(bucket_id,name,metadata)
      select 'lesson-audio',f->>'name',f->'metadata' from jsonb_array_elements(${json(files)}) f;`);
    const batch = json({ file_name: level + ".json", source_format: "json",
      idempotency_key: level + "-drill-import", lessons: pack.drafts });
    const send = async () => JSON.parse(await db.sql(admin + "select public.commit_lesson_import_batch(" + batch + ");"));
    assert.equal((await send()).created_count, 10);
    assert.equal((await send()).replayed, true);
    const drafts = async () => JSON.parse(await db.sql(admin +
      "select jsonb_agg(r) from public.lesson_revisions r where published_at is null;"));
    const changes = matchDrafts(await drafts(), pack);
    assert.equal(changes.length, 10);
    await db.sql(admin + changes.map(x =>
      `select public.update_lesson_draft('${x.draft_id}',1,${json(x.doc)});`).join("\n"));
    assert.deepEqual(matchDrafts(await drafts(), pack), []);
    const publish = "select public.publish_lesson(id) from public.lesson_revisions where published_at is null;";
    const first = await db.sql("select id from public.lesson_revisions where published_at is null limit 1;");
    await assert.rejects(db.sql(learner + "select public.publish_lesson('" + first + "');"));
    await db.sql(admin + publish);
  }
  assert.equal(await db.sql(`select count(*),(select count(*) from hanami_private.current_questions),
    (select count(*) from storage.objects) from hanami_private.current_lessons;`), "20|100|112");

  const pack = JSON.parse(readFileSync("seed/n3/practice/n3-v1.json", "utf8"));
  const supplement = "select public.publish_n3_practice(convert_from(decode('" +
    Buffer.from(JSON.stringify(pack)).toString("hex") + "','hex'),'UTF8'));";
  const count = () => db.sql("select count(*) from hanami_private.current_questions;");
  await assert.rejects(db.sql(learner + supplement));
  await assert.rejects(db.sql(admin + "select public.publish_n3_practice('[]');"));
  await assert.rejects(db.sql("begin; delete from storage.objects where name='hanami-n3-010-s-05-v1.wav';" + admin + supplement + "commit;"));
  assert.equal(await count(), "100");
  assert.equal(await db.sql(admin + supplement), "50");
  assert.equal(await db.sql(admin + supplement), "0");
  assert.equal(await count(), "150");
  assert.equal(await db.sql("select count(*) from hanami_private.content_audit_log where target_type='question_revision' and action='publish';"), "50");
  const filter = { mode: "quick", level: "N3", jlpt_group: "listening" };
  const total = await db.sql(learner + `select public.question_bank_count(${json(filter)})->>'available';`);
  assert.equal(total, "30");
  const result = JSON.parse(await db.sql(learner +
    `select public.create_quiz_attempt(${json({ ...filter, count: 20, request_id: "listen-wave-7" })});`));
  assert.equal(result.total, 20);
  const opened = JSON.parse(await db.sql(learner + `select public.read_quiz_attempt('${result.attempt_id}');`));
  assert.ok(opened.items.every(q => q.audio_asset_id && !q.prompt_ja && !q.explanation_vi && !q.correct_option_id));
  assert.equal(new Set(opened.items.map(q => q.audio_asset_id)).size, 20);
  // Bind the same named parameters as PostgREST, keeping quiz keys on the server.
  await exerciseLessons({
    async rpc(name, params) {
      const args = Object.entries(params).map(([key, value]) => {
        assert.match(key, /^[a-z_]+$/);
        const literal = value === null ? "null" : typeof value === "object" ? json(value)
          : typeof value === "number" ? String(value) : "'" + value.replaceAll("'", "''") + "'";
        return key + " => " + literal;
      });
      assert.match(name, /^[a-z_]+$/);
      const data = await db.sql(learner + "select to_jsonb(public." + name + "(" + args.join(",") + "));");
      return { data: JSON.parse(data) };
    },
  }, n3);
  console.log("PASS N5 + N3 · 20 lessons, 150 questions, 112 assets, learner cannot publish");
});
