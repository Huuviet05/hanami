import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, appendFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { run } from "./process.mjs";
import { sandbox } from "./sandbox.mjs";
import { archive } from "./archive.mjs";
import { daily } from "./job.mjs";
import { restoreCheck } from "./restore.mjs";

const temp = await mkdtemp(join(tmpdir(), "hanami-drill-"));
try {
  const key = join(temp, "identity");
  await run("age-keygen", ["-o", key]);
  const recipient = await run("age-keygen", ["-y", key]);
  const { copy, latest } = await sandbox(
    async (db) => {
      await db.sql(await readFile(new URL("./fixture.sql", import.meta.url), "utf8"));
      await assert.rejects(daily(db, temp, "invalid"));
      assert.equal(
        await db.sql("select count(*) from hanami_private.backup_runs where status='failed';"),
        "1",
      );
      const { copy } = await daily(db, temp, recipient);
      const health = await db.sql(`
        set request.headers='{"x-hanami-session":"drill-1"}';
        insert into hanami_private.staff(user_id,role)
          select id,'editor' from hanami_private.accounts where firebase_uid='drill-1';
        select public.backup_health()->>'last_success_checksum';
      `);
      assert.equal(health, copy.manifest.checksum_sha256);
      assert.equal(
        await db.sql("select count(*) from hanami_private.backup_runs where status='succeeded';"),
        "1",
      );
      // A request that did not exist in the database dump must still block a restored account.
      await db.sql(`
      set request.headers='{"x-hanami-session":"drill-2"}';
      select public.request_account_deletion('drill issuer');
    `);
      const latest = await archive(db, temp, recipient, true);
      assert.equal(latest.manifest.row_counts.deletion_requests, 1);
      return { copy, latest };
    },
    { fixture: true },
  );
  const result = await restoreCheck(copy.folder, latest.folder, key, async (db, before, after, replay) => {
    assert.equal(before.submitted, 2);
    assert.equal(before.row_counts.review_log, 2);
    assert.equal(before.row_counts.deletion_requests, 0);
    assert.equal(replay.purged_count, 1);
    assert.equal(after.submitted, 1);
    assert.equal(after.row_counts.review_log, 1);
    assert.equal(after.row_counts.cards, 1);
    assert.equal(after.row_counts.lesson_revisions, 1);
    assert.equal(await db.sql("select score from public.attempts;"), "4");
    assert.equal(await db.sql("select firebase_uid from hanami_private.accounts;"), "drill-1");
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
  });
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
