import { randomBytes } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { start, transfer } from "./process.mjs";
import { validateArchive } from "./archive.mjs";
import { inspect } from "./snapshot.mjs";
import { sandbox } from "./sandbox.mjs";

function verifyCounts(actual, expected) {
  if (!Object.entries(actual).every(([key, value]) => isDeepStrictEqual(value, expected[key])))
    throw Error("Dữ liệu khôi phục khác manifest");
}

// Never accept a target connection. Only ever restore to a new, network-isolated test cluster.
export async function restoreCheck(folder, latest, identity, check) {
  const dbCopy = await validateArchive(folder, "database");
  const ledger = await validateArchive(latest, "deletions");
  if (Date.parse(ledger.manifest.created_at) < Date.parse(dbCopy.manifest.created_at))
    throw Error("Danh sách xóa cũ hơn bản sao lưu");
  const started = Date.now();
  const result = await sandbox(async (db) => {
    async function load(file, filters = []) {
      const decrypt = start("age", ["-d", "-i", identity, file]);
      const restore = db.tool("pg_restore", [
        "-w",
        "--data-only",
        "--single-transaction",
        "--exit-on-error",
        "--no-owner",
        "--no-acl",
        ...filters,
      ]);
      await transfer(decrypt, restore);
    }
    // pg_dump includes each default deck. Do not auto-create a second one during COPY.
    await db.sql("alter table public.profiles disable trigger initial_deck;");
    await load(dbCopy.file);
    await db.sql("alter table public.profiles enable trigger initial_deck;");
    const before = await inspect(db);
    verifyCounts(before, dbCopy.manifest);

    await db.sql(`
      create table hanami_private.prior_requests as select firebase_uid_hash from hanami_private.deletion_requests;
      truncate hanami_private.deletion_requests;
    `);
    await load(ledger.file, ["--schema=hanami_private", "--table=deletion_requests"]);
    verifyCounts(await inspect(db, true), ledger.manifest);

    // The dump intentionally omits sessions and issuer. Generate a disposable issuer in the sandbox.
    const issuer = randomBytes(32).toString("hex");
    const replay = JSON.parse(
      await db.sql(`
      begin;
      do $$ begin
        if exists(select from hanami_private.sessions) or exists(select from hanami_private.session_issuer)
          then raise exception 'unexpected authentication data'; end if;
        if exists(select firebase_uid_hash from hanami_private.prior_requests
          except select firebase_uid_hash from hanami_private.deletion_requests)
          then raise exception 'missing deletion request'; end if;
      end $$;
      drop table hanami_private.prior_requests;
      insert into hanami_private.session_issuer(digest) values(sha256(convert_to('${issuer}','UTF8')));
      select public.reconcile_after_restore('${issuer}');
      do $$ begin
        if exists(select from hanami_private.accounts a join hanami_private.deletion_requests d
           on d.firebase_uid_hash=sha256(convert_to(a.firebase_uid,'UTF8')))
          or (public.reconcile_after_restore('${issuer}')->>'purged_count')::integer<>0
          then raise exception 'deletion replay failed'; end if;
      end $$;
      delete from hanami_private.session_issuer;
      commit;
    `),
    );
    const after = await inspect(db);
    if (
      after.row_counts.accounts !== before.row_counts.accounts - replay.purged_count ||
      after.row_counts.lesson_revisions !== before.row_counts.lesson_revisions ||
      after.row_counts.question_revisions !== before.row_counts.question_revisions
    )
      throw Error("Sai số liệu sau khi áp dụng yêu cầu xóa");
    if (check) await check(db, before, after, replay);
    return {
      submitted: before.submitted,
      reviews: before.row_counts.review_log,
      cards: before.row_counts.cards,
      shared_lessons: after.row_counts.lesson_revisions,
      ...replay,
    };
  });
  return { ...result, elapsed_ms: Date.now() - started };
}
