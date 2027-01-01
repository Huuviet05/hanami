import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { start, transfer } from "./process.mjs";
import { destination, validateArchive } from "./archive.mjs";
import { unpackMedia } from "./media-archive.mjs";
import { inspect } from "./snapshot.mjs";
import { sandbox } from "./sandbox.mjs";

function verifyCounts(actual, expected) {
  if (!Object.entries(actual).every(([key, value]) => isDeepStrictEqual(value, expected[key])))
    throw Error("Dữ liệu khôi phục khác manifest");
}

// Never accept a target connection. Only ever restore to a new, network-isolated test cluster.
export async function restoreCheck(folder, latest, identity, { check, exportRoot } = {}) {
  const started = Date.now();
  const dbCopy = await validateArchive(folder, "database");
  const ledger = await validateArchive(latest, "deletions");
  if (Date.parse(ledger.manifest.created_at) < Date.parse(dbCopy.manifest.created_at))
    throw Error("Danh sách xóa cũ hơn bản sao lưu");
  // Only restore files for owners still present after applying the latest deletion ledger.
  const retained = new Set();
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
    if ((await db.sql("select count(*) from hanami_private.live_rooms")) !== "0")
      throw Error("Bản sao chứa phòng quiz tạm");
    await db.sql("alter table public.profiles enable trigger initial_deck;");
    // P0 archives predate presets & shared word sets. COPY applies safe defaults to new tables/columns.
    const legacy = !Object.hasOwn(dbCopy.manifest.row_counts, "review_presets");
    const includesNotes = Object.hasOwn(dbCopy.manifest, "notes_digest");
    const includesWordSets =
      Object.hasOwn(dbCopy.manifest.row_counts, "word_set_placements") &&
      Object.hasOwn(dbCopy.manifest.row_counts, "word_set_progress");
    if (!includesNotes && (await db.sql("select count(*) from hanami_private.notes where kind<>'basic' or cardinality(tags)>0 or clips<>'[]'")) !== "0")
      throw Error("Thiếu đối soát nhãn hoặc mẫu thẻ");
    const includesCourse = Object.hasOwn(dbCopy.manifest.row_counts, "course_progress");
    if (!includesCourse && (await db.sql("select count(*) from hanami_private.course_progress")) !== "0")
      throw Error("Thiếu đối soát tiến độ từ vựng theo tài khoản");
    const includesMedia = Object.hasOwn(dbCopy.manifest.row_counts, "personal_media");
    if (!includesMedia && await db.sql("select (select count(*) from hanami_private.personal_media)+(select count(*) from hanami_private.resource_rights)") !== "0")
      throw Error("Thiếu đối soát thư viện cá nhân");
    const includesSharing = Object.hasOwn(dbCopy.manifest.row_counts, "media_shares");
    if (!includesSharing && await db.sql("select (select count(*) from hanami_private.media_folders)+(select count(*) from hanami_private.media_items)+(select count(*) from hanami_private.media_shares)") !== "0")
      throw Error("Thiếu đối soát thư mục và liên kết");
    const includesTree = Object.hasOwn(dbCopy.manifest, "deck_tree");
    if (!includesTree && await db.sql(`select
      (select count(*) from hanami_private.decks where parent_id is not null or archived_by is not null or is_inbox)
      +(select count(*) from public.cards where trashed_at is not null)
      +(select count(*) from hanami_private.notes where import_batch is not null)`) !== "0")
      throw Error("Thiếu đối soát cây bộ thẻ");
    const pace = Object.hasOwn(dbCopy.manifest, "n3_pace_digest");
    if (!pace && await db.sql("select count(*) from hanami_private.n3_pace") !== "0")
      throw Error("Thiếu đối soát thời gian N3");
    const includeGrammar = Object.hasOwn(dbCopy.manifest, "grammar_digest");
    if (!includeGrammar && await db.sql("select count(*) from hanami_private.grammar_progress") !== "0")
      throw Error("Thiếu đối soát tiến độ ngữ pháp theo tài khoản");
    const plans = Object.hasOwn(dbCopy.manifest, "n3_plan_digest");
    if (!plans && await db.sql("select count(*) from hanami_private.n3_plans") !== "0")
      throw Error("Thiếu đối soát lịch ôn N3");
    const drills = Object.hasOwn(dbCopy.manifest, "n3_drill_digest");
    if (!drills && await db.sql("select count(*) from hanami_private.n3_drills") !== "0")
      throw Error("Thiếu đối soát buổi luyện N3");
    const retries = Object.hasOwn(dbCopy.manifest, "n3_retry_digest");
    if (!retries && await db.sql("select count(*) from hanami_private.n3_retries") !== "0")
      throw Error("Thiếu đối soát sổ lỗi N3");
    const exams = Object.hasOwn(dbCopy.manifest, "exam_digest");
    if (!exams && await db.sql("select count(*) from hanami_private.n3_exams") !== "0")
      throw Error("Thiếu đối soát thi thử N3");
    const includesN3 = Object.hasOwn(dbCopy.manifest, "n3_digest");
    if (!includesN3 && await db.sql("select count(*) from hanami_private.n3_drafts") !== "0")
      throw Error("Thiếu đối soát bài N3 theo kỳ");
    const includesRewards = Object.hasOwn(dbCopy.manifest, "rewards_digest");
    if (!includesRewards && await db.sql("select (select count(*) from hanami_private.quiz_xp)+(select count(*) from hanami_private.accounts where quiz_look>=31680)") !== "0")
      throw Error("Thiếu đối soát XP phòng quiz");
    const includesWardrobe = Object.hasOwn(dbCopy.manifest, "wardrobe_digest");
    if (!includesWardrobe && await db.sql("select count(*) from hanami_private.accounts where quiz_look<>0 or quiz_look_revision<>0") !== "0")
      throw Error("Thiếu đối soát trang phục tài khoản");
    const includesJournal = Object.hasOwn(dbCopy.manifest, "journal");
    if (!includesJournal && await db.sql("select (select count(*) from hanami_private.quiz_runs)+(select count(*) from hanami_private.attempt_items where active_windows is not null)") !== "0")
      throw Error("Thiếu đối soát lượt luyện quiz");
    const includesAssignments = Object.hasOwn(dbCopy.manifest, "assignment_digest");
    if (!includesAssignments && await db.sql("select count(*) from hanami_private.quiz_assignments") !== "0")
      throw Error("Thiếu đối soát bài giao");
    const includesStudio = Object.hasOwn(dbCopy.manifest, "studio");
    if (!includesStudio && await db.sql("select (select count(*) from hanami_private.quiz_sets)+(select count(*) from hanami_private.quiz_reports)") !== "0")
      throw Error("Thiếu đối soát quiz và kết quả trận");
    const before = await inspect(db, false, legacy, includesNotes, includesWordSets, includesCourse, includesMedia, includesSharing, includesTree, includesStudio, includesAssignments, includesJournal, includesWardrobe, includesRewards, includesN3, exams, retries, drills, plans, pace, includeGrammar);
    if (legacy && (await db.sql("select count(*) from hanami_private.review_presets")) !== "0")
      throw Error("Thiếu đối soát cấu hình FSRS");
    if (!includesWordSets && (await db.sql("select (select count(*) from hanami_private.word_set_placements)+(select count(*) from hanami_private.word_set_progress)")) !== "0")
      throw Error("Thiếu đối soát vị trí hoặc tiến độ bộ từ vựng");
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
    if (exportRoot && includesMedia) {
      const ids = await db.sql(`select coalesce(json_agg(id),'[]') from hanami_private.personal_media
        where state not in ('deleting','cancelled')`);
      for (const id of JSON.parse(ids)) retained.add(id);
    }
    if (check) await check(db, before, after, replay);
    return {
      submitted: before.submitted,
      reviews: before.row_counts.review_log,
      cards: before.row_counts.cards,
      shared_lessons: after.row_counts.lesson_revisions,
      ...replay,
    };
  });
  const storage = await restoreMedia(folder, dbCopy.manifest, identity, exportRoot, retained);
  return { ...result, storage, elapsed_ms: Date.now() - started };
}

async function restoreMedia(folder, manifest, identity, exportRoot, retained) {
  if (!exportRoot) return unpackMedia(folder, manifest, identity);
  const name = "hanami-media-" + randomUUID();
  const root = await destination(exportRoot);
  const target = join(root, name);
  const temp = target + ".partial";
  await mkdir(temp, { mode: 0o700 });
  try {
    const summary = await unpackMedia(folder, manifest, identity, temp, retained);
    await rename(temp, target);
    return { ...summary, directory: name };
  } catch (error) {
    await rm(temp, { recursive: true, force: true });
    throw error;
  }
}
