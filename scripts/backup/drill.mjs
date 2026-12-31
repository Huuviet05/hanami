import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, appendFile, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run } from "./process.mjs";
import { sandbox } from "./sandbox.mjs";
import { archive } from "./archive.mjs";
import { daily } from "./job.mjs";
import { restoreCheck } from "./restore.mjs";
import { storageSource } from "./storage.mjs";
import { unpackMedia } from "./media-archive.mjs";

const temp = await mkdtemp(join(tmpdir(), "hanami-drill-"));
try {
  const key = join(temp, "identity");
  await run("age-keygen", ["-o", key]);
  const recipient = await run("age-keygen", ["-y", key]);
  const audio = Buffer.from([0, 1, 255, 128]);
  const image = Buffer.from([8, 0, 99]);
  const keyFile = join(temp, "storage-test");
  await writeFile(keyFile, "sb_secret_fixture");
  const source = storageSource(
    { SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co", HANAMI_STORAGE_KEY_FILE: keyFile },
    async (url) => {
      if (url.endsWith("_0.bin")) return new Response(audio, {
        headers: { "content-type": "application/octet-stream", etag: '"part"' },
      });
      const wav = url.endsWith("/lesson-audio/voice.wav");
      return new Response(wav ? audio : image, {
        headers: { "content-type": wav ? "audio/wav" : "image/png", etag: wav ? '"voice"' : '"picture"' },
      });
    },
  );
  const { copy, latest } = await sandbox(
    async (db, operator) => {
      await db.sql("alter role hanami_backup_role login;");
      await db.sql(await readFile(new URL("./fixture.sql", import.meta.url), "utf8"));
      await db.sql("drop policy backup_read on hanami_private.course_progress;");
      await assert.rejects(archive(operator, temp, recipient), /Dữ liệu bị lọc/);
      await db.sql("create policy backup_read on hanami_private.course_progress for select to hanami_backup_role using (true);");
      await db.sql("drop policy backup_read on public.profiles;");
      await assert.rejects(archive(operator, temp, recipient), /Dữ liệu bị lọc/);
      await db.sql("create policy backup_read on public.profiles for select to hanami_backup_role using (true);");
      await db.sql("drop policy backup_read on hanami_private.review_presets;");
      await assert.rejects(archive(operator, temp, recipient), /Dữ liệu bị lọc/);
      await db.sql("create policy backup_read on hanami_private.review_presets for select to hanami_backup_role using (true);");
      await db.sql("insert into hanami_private.live_rooms(pin,owner_key,game) values ('00000001',repeat('f',64),'{}');");
      const empty = await archive(db, temp, recipient);
      assert.deepEqual(await unpackMedia(empty.folder, empty.manifest, key), {
        verified: true,
        objects: 0,
        bytes: 0,
      });
      const originalFiles = (await readdir(temp)).sort();
      await db.sql(`update public.lesson_revisions set published_at=now(),
        body='{"dialogue":[{"audio_asset_id":"voice.wav"}],"quiz":{"questions":[{"image_asset_id":"picture.png"}]}}';`);
      await assert.rejects(archive(db, temp, recipient), /Thiếu bucket/);
      await db.sql(`
        insert into storage.objects(bucket_id,name,metadata) values
        ('lesson-audio','voice.wav',jsonb_build_object('size',4,'mimetype','audio/wav','eTag','"voice"')),
        ('lesson-media','picture.png',jsonb_build_object('size',3,'mimetype','image/png','eTag','"picture"'));
      `);
      await db.sql(`
        select hanami_private.award_quiz(id,'live',gen_random_uuid(),2,now()) from hanami_private.accounts where firebase_uid='drill-1';
        insert into hanami_private.n3_exams(owner_id,period,created_at,started_at,updated_at,deadline,marks,choices,solution)
          select id,'2024-12',now(),now(),now(),now()+interval '30 minutes',array_fill(0,array[101]),
             array_fill(4,array[101]),array_fill(2,array[101]) from hanami_private.accounts where firebase_uid='drill-1';
        insert into hanami_private.n3_plans(owner_id,target,weekdays,minutes)
          select id,current_date+90,array[1,4,7],25 from hanami_private.accounts where firebase_uid='drill-1';
        insert into hanami_private.n3_drills(source_id,period,edition,kind,positions,choices,solution,marks)
          select id,'2021-12',1,'V1',array[0,1],array[4,4],array[3,4],array[1,0] from hanami_private.n3_exams;
        insert into hanami_private.n3_pace(id,exam_id,drill_id,millis)
          select id,source_id,id,array[32000] from hanami_private.n3_drills;
        insert into hanami_private.n3_retries(exam_id,position,revision,streak,last_day,last_mark)
          select id,0,1,1,current_date,2 from hanami_private.n3_exams;
        insert into hanami_private.n3_drafts(owner_id,period,subject,position,marks)
          select id,'2026-07','R',2,'[1,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0]' from hanami_private.accounts where firebase_uid='drill-1';
        insert into hanami_private.n3_drafts(owner_id,period,subject,position,marks,edition)
          select id,'2020-12','R',4,'[0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0]',4 from hanami_private.accounts where firebase_uid='drill-1';
        update hanami_private.accounts set quiz_look=31680,quiz_look_revision=3 where firebase_uid='drill-1';
        update hanami_private.decks set is_inbox=true where is_default;
        insert into hanami_private.decks(owner_id,name) select id,'Parent' from hanami_private.accounts;
        insert into hanami_private.decks(owner_id,name,parent_id,archived,archived_by)
          select owner_id,'Child',id,true,id from hanami_private.decks where name='Parent';
        update hanami_private.decks set archived=true where name='Parent';
        update hanami_private.notes n set deck_id=d.id,import_batch=gen_random_uuid()
          from hanami_private.decks d where n.owner_id=d.owner_id and d.name='Child';
        update public.cards set trashed_at=now();
        insert into hanami_private.personal_media(id,owner_id,title,origin,rights,kind,bytes,duration_ms,cues,fingerprint,state)
        select '77000000-0000-4000-8000-000000000001',id,'private title','recording','own','mp4',4,3000,
          '[{"id":"a","start":0,"end":2700,"ja":"水","vi":"nước"}]',repeat('a',64),'done'
        from hanami_private.accounts where firebase_uid='drill-1';
        insert into hanami_private.personal_media(id,owner_id,title,origin,rights,kind,bytes,duration_ms,cues,fingerprint,state)
        select '77000000-0000-4000-8000-000000000002',id,'deleted title','recording','own','mp3',4,3000,
          '[]',repeat('b',64),'done' from hanami_private.accounts where firebase_uid='drill-2';
        insert into hanami_private.media_folders(id,owner_id,title) select id,owner_id,title from hanami_private.personal_media;
        insert into hanami_private.media_folders(owner_id,parent_id,title)
          select owner_id,id,'Child' from hanami_private.media_folders;
        insert into hanami_private.media_items(media_id,folder_id) select parent_id,id from hanami_private.media_folders where parent_id is not null;
        insert into hanami_private.media_shares(id,folder_id,verifier) select id,id,fingerprint from hanami_private.personal_media;
        insert into storage.objects(bucket_id,name,metadata)
          values ('private-library','77000000-0000-4000-8000-000000000002_0.bin',
          jsonb_build_object('size',4,'mimetype','application/octet-stream','eTag','"part"'));
      `);
      await assert.rejects(archive(operator, temp, recipient), /Thiếu bucket/);
      await db.sql(`insert into storage.objects(bucket_id,name,metadata)
        values ('private-library','77000000-0000-4000-8000-000000000001_0.bin',
         jsonb_build_object('size',4,'mimetype','application/octet-stream','eTag','"part"'));`);
      await assert.rejects(daily(db, temp, "invalid"));
      assert.equal(
        await db.sql("select count(*) from hanami_private.backup_runs where status='failed';"),
        "1",
      );
      await assert.rejects(
        daily(db, temp, recipient, async () => {
          throw Error("missing");
        }),
        /missing/,
      );
      assert.deepEqual((await readdir(temp)).sort(), originalFiles);
      assert.equal(
        await db.sql("select count(*) from hanami_private.backup_runs where status='failed';"),
        "2",
      );
      const { copy } = await daily(operator, temp, recipient, source);
      assert.equal(copy.manifest.storage_manifest.object_count, 4);
      assert.equal(JSON.stringify(copy.manifest).includes("private title"), false);
      assert.equal(JSON.stringify(copy.manifest).includes("voice.wav"), false);
      const health = await db.sql(`
        set request.headers='{"x-hanami-session":"drill-1"}';
        insert into hanami_private.staff(user_id,role)
          select id,'editor' from hanami_private.accounts where firebase_uid='drill-1';
        select public.backup_health()->>'last_success_checksum';
      `);
      assert.equal(health, copy.manifest.checksum_sha256);
      assert.equal(
        await db.sql(`
        set request.headers='{"x-hanami-session":"drill-1"}';
        begin;
        update hanami_private.backup_runs set started_at=now()-interval '24 hours 1 second' where status='succeeded';
        insert into hanami_private.backup_runs(kind,status,finished_at,checksum_sha256,size_bytes)
          values ('storage','succeeded',now(),repeat('1',64),123),('database','succeeded',now(),repeat('2',64),456);
        select public.backup_health()->>'stale';
        rollback;
      `),
        "true",
      );
      assert.equal(
        await db.sql("select count(*) from hanami_private.backup_runs where status='succeeded';"),
        "1",
      );
      // A request that did not exist in the database dump must still block a restored account.
      await db.sql(`
      set request.headers='{"x-hanami-session":"drill-2"}';
      select public.request_account_deletion('drill issuer');
    `);
      const latest = await archive(operator, temp, recipient, true);
      assert.equal(latest.manifest.row_counts.deletion_requests, 1);
      return { copy, latest };
    },
    { fixture: true },
  );
  const result = await restoreCheck(copy.folder, latest.folder, key, {
    exportRoot: temp,
    async check(db, before, after, replay) {
      assert.equal(before.submitted, 2);
      assert.equal(before.row_counts.review_log, 4);
      assert.equal(before.row_counts.deletion_requests, 0);
      assert.equal(replay.purged_count, 1);
      assert.equal(after.submitted, 1);
      assert.equal(after.row_counts.review_log, 2);
      assert.equal(after.row_counts.review_presets, 1);
      assert.equal(before.row_counts.course_progress, 2);
      for (const table of ["media_folders","media_items","media_shares"]) {
        assert.equal(before.row_counts[table],table==="media_folders"?4:2);
        assert.equal(after.row_counts[table],table==="media_folders"?2:1);
      }
      assert.equal(before.row_counts.personal_media, 2);
      assert.equal(after.row_counts.personal_media, 1);
      assert.equal(await db.sql("select cues#>>'{0,ja}' from hanami_private.personal_media"), "水");
      assert.match(before.course_digest, /^[a-f0-9]{64}$/);
      assert.equal(after.row_counts.course_progress, 1);
      assert.equal(await db.sql("select count(*) from hanami_private.quiz_assignments"), "1");
      assert.equal(await db.sql("select count(*) from hanami_private.quiz_sets"), "1");
      assert.equal(await db.sql("select count(*) from hanami_private.quiz_reports"), "1");
      assert.equal(await db.sql("select entry#>>'{schedule,due}' from hanami_private.course_progress"), "2027-01-01T00:00:00Z");
      assert.equal(before.deck_tree.length, 3);
      assert.equal(after.row_counts.decks, 3);
      assert.equal(await db.sql(`select count(*) from hanami_private.notes n
        join hanami_private.decks d on n.deck_id=d.id join hanami_private.decks p on d.parent_id=p.id
        join public.cards c on c.note_id=n.id where d.archived and d.archived_by=p.id and p.archived
        and n.import_batch is not null and c.trashed_at is not null`), "1");
      assert.equal(await db.sql("select count(*) from hanami_private.decks where is_inbox"), "1");
      assert.match(before.notes_digest, /^[a-f0-9]{64}$/);
      assert.equal(await db.sql("select count(*) from hanami_private.notes where kind='cloze' and tags @> array['đồ_uống'] and cues[1]='［…］です。'"), "1");
      assert.equal(await db.sql("select retention from hanami_private.review_presets p join hanami_private.decks d on p.id=d.preset_id"), "92");
      assert.equal(await db.sql("select count(*) from hanami_private.review_log where undone_at is not null and prior_card is not null"), "1");
      assert.equal(await db.sql("select count(*) from public.cards where suspended and version=3"), "1");
      assert.equal(after.row_counts.cards, 1);
      assert.equal(after.row_counts.lesson_revisions, 1);
      assert.equal(await db.sql("select score from public.attempts;"), "4");
      assert.equal(await db.sql("select firebase_uid from hanami_private.accounts;"), "drill-1");
      assert.equal(await db.sql("select quiz_look||':'||quiz_look_revision from hanami_private.accounts;"), "31680:3");
      assert.equal(await db.sql("select millis[1] from hanami_private.n3_pace;"), "32000");
      assert.equal(await db.sql("select minutes from hanami_private.n3_plans;"), "25");
      assert.equal(await db.sql("select marks[1] from hanami_private.n3_drills;"), "1");
      assert.equal(await db.sql("select streak from hanami_private.n3_retries;"), "1");
      assert.equal(await db.sql("select cardinality(marks) from hanami_private.n3_exams;"), "101");
      assert.equal(await db.sql("select marks->>1 from hanami_private.n3_drafts where edition=4;"), "1");
      assert.equal(await db.sql("select marks->>2 from hanami_private.n3_drafts where edition=1;"), "2");
      assert.equal(await db.sql("select sum(xp) from hanami_private.quiz_xp;"), "19");
      assert.equal(await db.sql("select count(*) from hanami_private.sessions;"), "0");
      await db.sql(`
      insert into hanami_private.session_issuer(digest) values(sha256(convert_to('fresh issuer','UTF8')));
      do $$ begin
        perform public.issue_session('fresh issuer','drill-2','drill-2@example.invalid');
        raise exception 'deleted account re-created';
      exception when raise_exception then
        if sqlerrm<>'ACCOUNT_DELETED' then raise; end if;
      end $$;
    `);
    },
  });
  assert.equal(result.storage.verified, true);
  assert.equal(result.storage.objects, 4);
  assert.equal(result.storage.bytes, 15);
  const restored = join(temp, result.storage.directory);
  assert.deepEqual(await readFile(join(restored, "lesson-audio", "voice.wav")), audio);
  assert.deepEqual(await readFile(join(restored, "lesson-media", "picture.png")), image);
  await assert.rejects(readFile(join(restored, "private-library", "77000000-0000-4000-8000-000000000002_0.bin")),
    { code: "ENOENT" });
  assert.deepEqual(await readFile(join(restored, "private-library", "77000000-0000-4000-8000-000000000001_0.bin")), audio);
  await assert.rejects(
    unpackMedia(copy.folder, { ...copy.manifest, checksum_sha256: "0".repeat(64) }, key),
    /liên kết/,
  );
  const storageFile = join(copy.folder, "storage.age");
  const original = await readFile(storageFile);
  await appendFile(storageFile, "corrupt");
  await assert.rejects(restoreCheck(copy.folder, latest.folder, key), /checksum bản sao Storage/);
  await writeFile(storageFile, original);
  await appendFile(join(copy.folder, "backup.age"), "corrupt");
  await assert.rejects(restoreCheck(copy.folder, latest.folder, key), /checksum/);
  console.log(
    JSON.stringify({
      ok: true,
      fixture: true,
      created_at: copy.manifest.created_at,
      checksum: copy.manifest.checksum_sha256,
      ...result,
    }),
  );
} finally {
  await rm(temp, { recursive: true, force: true });
}
