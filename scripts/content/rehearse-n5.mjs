import assert from "node:assert/strict";
import { publicationBlock } from "./publication-n5.mjs";

// Called only from the disposable PostgreSQL restore drill. Storage itself is external.
export async function rehearsePublication(db, assets) {
  const block = await publicationBlock(db);
  const files = Buffer.from(JSON.stringify(assets)).toString("hex");
  const header = `set request.headers='{"x-hanami-session":"n5-release-test"}';`;
  await db.sql(`
    insert into storage.objects(bucket_id,name,metadata)
      select 'lesson-audio',o->>'name',o->'metadata'
      from jsonb_array_elements(convert_from(decode('${files}','hex'),'UTF8')::jsonb) o;
    insert into hanami_private.accounts(firebase_uid,email) values('n5-release-test','release@example.invalid');
    insert into hanami_private.sessions(token_hash,account_id)
      select sha256(convert_to('n5-release-test','UTF8')),id from hanami_private.accounts
      where firebase_uid='n5-release-test';
  `);
  const publish = header + "do $release$ " + block + " $release$;";
  const counts = () => db.sql(`select count(*),
    (select count(*) from hanami_private.current_questions),
    (select count(*) from hanami_private.content_audit_log where action='publish')
    from hanami_private.current_lessons;`);
  await assert.rejects(db.sql(publish));
  await db.sql(header + "insert into hanami_private.staff(user_id,role) values(hanami_private.account_id(),'admin');");
  for (const change of [
    "delete from storage.objects where name='hanami-n5-010-s-06-v1.wav';",
    "update public.lesson_revisions set body=body||'{\"title_vi\":\"Edited\"}' where lesson_id='LES-N5-010';",
  ]) {
    await assert.rejects(db.sql("begin;" + change + publish + "commit;"));
    assert.equal(await counts(), "0|0|0");
  }
  await db.sql(publish);
  assert.equal(await counts(), "10|50|10");
  await assert.rejects(db.sql(publish));
  assert.equal(await counts(), "10|50|10");
  return block;
}
