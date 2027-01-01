import { isDeepStrictEqual } from "node:util";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { REQUIRED_TABLES } from "../backup-verify.mjs";

const exposed = new Set(["profiles", "lesson_revisions", "cards", "attempts", "audio_reports"]);
const sharing = ["media_folders", "media_items", "media_shares"];
const personal = ["personal_media", "media_exports", "resource_rights"];
const studio = ["quiz_sets", "quiz_reports"];
export const tables = [
  ...studio,
  "quiz_assignments",
  "n3_pace",
  "n3_plans",
  "n3_drills",
  "n3_retries",
  "n3_exams",
  "n3_drafts",
  "quiz_xp",
  "quiz_runs",
  "quiz_run_answers",
  ...personal,
  ...sharing,
  ...REQUIRED_TABLES,
  "review_presets",
  "word_set_placements",
  "word_set_progress",
  "course_progress",
  "grammar_progress",
  "accounts",
  "staff",
  "audio_reports",
  "ops_incidents",
  "ops_counters",
  "backup_runs",
];
const qualify = (t) => (exposed.has(t) ? "public." : "hanami_private.") + t;

export function inventory(ledger = false, legacy = false, includeNotes = !legacy, includeWordSets = !legacy, includeCourse = !legacy, includeMedia = !legacy, includeSharing = includeMedia, includeTree = !legacy, includeStudio = !legacy, includeAssignments = includeStudio, includeJournal = includeAssignments, includeWardrobe = includeJournal, includeRewards = includeWardrobe, includeN3 = includeRewards, exams = includeN3, retries = exams, drills = retries, plans = drills, pace = plans, includeGrammar = pace) {
  const list = ledger
    ? ["deletion_requests"]
    : tables.filter(
        (t) =>
          (includeGrammar || t !== "grammar_progress") &&
          (pace || t !== "n3_pace") &&
          (plans || t !== "n3_plans") &&
          (drills || t !== "n3_drills") &&
          (retries || t !== "n3_retries") &&
          (exams || t !== "n3_exams") &&
          (includeN3 || t !== "n3_drafts") &&
          (includeRewards || t !== "quiz_xp") &&
          (includeJournal || (t !== "quiz_runs" && t !== "quiz_run_answers")) &&
          (includeAssignments || t !== "quiz_assignments") &&
          (includeStudio || !studio.includes(t)) &&
          (!legacy || t !== "review_presets") &&
          (includeMedia || !personal.includes(t)) &&
          (includeSharing || !sharing.includes(t)) &&
          (includeCourse || t !== "course_progress") &&
          (includeWordSets || (t !== "word_set_placements" && t !== "word_set_progress")),
      );
  const counts = list.map((t) => `'${t}',(select count(*) from ${qualify(t)})`).join(",");
  // Per-row hashes keep the score check sensitive to swaps even when totals match.
  const fingerprint = (table, cols, order, filter = "true") =>
    `(select encode(sha256(convert_to(coalesce(string_agg(encode(sha256(convert_to(jsonb_build_array(${cols})::text,'UTF8')),'hex'),'' order by ${order}),''),'UTF8')),'hex')
        from ${qualify(table)} where ${filter})`;
  const fields = [
    `'row_counts',jsonb_build_object(${counts})`,
    `'deletions',${fingerprint("deletion_requests", "id,account_id,firebase_uid_hash,status,created_at", "id")}`,
  ];
  if (!ledger)
    fields.push(
      "'submitted',(select count(*) from public.attempts where submitted_at is not null)",
      `'scores',${fingerprint("attempts", "id,owner_id,score,completed,result", "id", "submitted_at is not null")}`,
      `'reviews',${fingerprint("review_log", "owner_id,event_id,card_id,rating,version,after_state", "owner_id,event_id")}`,
      `'schedules',${fingerprint("cards", "id,owner_id,version,state,due_at,schedule", "id")}`,
    );
  if (!ledger && !legacy)
    fields.push(
      `'srs',jsonb_build_object(
        'presets',${fingerprint("review_presets", "to_jsonb(review_presets)", "id")},
        'assignments',${fingerprint("decks", "id,owner_id,preset_id", "id")},
        'cards',${fingerprint("cards", "id,note_id,direction,suspended", "id")},
        'events',${fingerprint("review_log", "to_jsonb(review_log)", "owner_id,event_id")}
      )`,
    );
  if (!ledger && includeJournal)
    fields.push(`'journal',jsonb_build_array(
      ${fingerprint("quiz_runs","to_jsonb(quiz_runs)","owner_id,id")},
      ${fingerprint("quiz_run_answers","to_jsonb(quiz_run_answers)","owner_id,run_id,turn")},
      ${fingerprint("attempt_items","id,active_windows","id","active_windows is not null")}
    )`);
  if (!ledger && pace)
    fields.push(`'n3_pace_digest',${fingerprint("n3_pace","to_jsonb(n3_pace)","id")}`);
  if (!ledger && plans)
    fields.push(`'n3_plan_digest',${fingerprint("n3_plans","to_jsonb(n3_plans)","owner_id")}`);
  if (!ledger && drills)
    fields.push(`'n3_drill_digest',${fingerprint("n3_drills","to_jsonb(n3_drills)","id")}`);
  if (!ledger && retries)
    fields.push(`'n3_retry_digest',${fingerprint("n3_retries","to_jsonb(n3_retries)","exam_id,position")}`);
  if (!ledger && exams)
    fields.push(`'exam_digest',${fingerprint("n3_exams","to_jsonb(n3_exams)","id")}`);
  if (!ledger && includeN3)
    fields.push(`'n3_digest',${fingerprint("n3_drafts","case when edition=1 then to_jsonb(n3_drafts)-'edition' else to_jsonb(n3_drafts) end","owner_id,period,subject,edition")}`);
  if (!ledger && includeRewards)
    fields.push(`'rewards_digest',${fingerprint("quiz_xp","to_jsonb(quiz_xp)","owner_id,kind,event_id")}`);
  if (!ledger && includeWardrobe)
    fields.push(`'wardrobe_digest',${fingerprint("accounts","id,quiz_look,quiz_look_revision","id")}`);
  if (!ledger && includeAssignments)
    fields.push(`'assignment_digest',${fingerprint("quiz_assignments","to_jsonb(quiz_assignments)","id")}`);
  if (!ledger && includeStudio)
    fields.push(`'studio',jsonb_build_array(${studio.map(t=>fingerprint(t, "to_jsonb("+t+")", "id")).join(",")})`);
  if (!ledger && includeTree)
    fields.push(`'deck_tree',jsonb_build_array(
      ${fingerprint("decks","to_jsonb(decks)","id")},
      ${fingerprint("cards","id,owner_id,trashed_at","id")},
      ${fingerprint("notes","id,deck_id,import_batch","id")}
    )`);
  if (!ledger && includeNotes) {
    // Earlier dumps have neither empty clip lists nor a null import_batch column.
    const note = includeTree ? "to_jsonb(notes)" : "(to_jsonb(notes)-'import_batch')";
    fields.push(`'notes_digest',${fingerprint("notes", `case when clips='[]' then ${note}-'clips' else ${note} end`, "id")}`);
  }
  if (!ledger && includeCourse)
    fields.push(`'course_digest',${fingerprint("course_progress", "to_jsonb(course_progress)", "owner_id,term_id")}`);
  if (!ledger && includeGrammar)
    fields.push(`'grammar_digest',${fingerprint("grammar_progress", "to_jsonb(grammar_progress)", "owner_id,grammar_id")}`);
  if (!ledger && includeMedia)
    fields.push(`'library',jsonb_build_array(
      ${fingerprint("personal_media","to_jsonb(personal_media)","id")},
      ${fingerprint("media_exports","to_jsonb(media_exports)","id")},
      ${fingerprint("resource_rights","to_jsonb(resource_rights)","resource,version")}
    )`);
  if (!ledger && includeSharing)
    fields.push(`'sharing',jsonb_build_array(
      ${fingerprint("media_folders","to_jsonb(media_folders)","id")},
      ${fingerprint("media_items","to_jsonb(media_items)","media_id")},
      ${fingerprint("media_shares","to_jsonb(media_shares)","id")}
    )`);
  return "jsonb_build_object(" + fields.join(",") + ")";
}

export async function inspect(db, ledger = false, legacy = false, includeNotes = !legacy, includeWordSets = !legacy, includeCourse = !legacy, includeMedia = !legacy, includeSharing = includeMedia, includeTree = !legacy, includeStudio = !legacy, includeAssignments = includeStudio, includeJournal = includeAssignments, includeWardrobe = includeJournal, includeRewards = includeWardrobe, includeN3 = includeRewards, exams = includeN3, retries = exams, drills = retries, plans = drills, pace = plans, includeGrammar = pace) {
  return JSON.parse(await db.sql(`set timezone='UTC';select ${inventory(ledger, legacy, includeNotes, includeWordSets, includeCourse, includeMedia, includeSharing, includeTree, includeStudio, includeAssignments, includeJournal, includeWardrobe, includeRewards, includeN3, exams, retries, drills, plans, pace, includeGrammar)};`));
}

const mediaInventory = `(
  select coalesce(jsonb_agg(jsonb_build_object(
    'bucket',bucket_id,'name',name,'size',(metadata->>'size')::bigint,
    'mime',metadata->>'mimetype','etag',metadata->>'eTag'
  ) order by bucket_id,name),'[]'::jsonb)
  from storage.objects where bucket_id in ('lesson-audio','lesson-media','private-library')
)`;

const mediaComplete = `(
  (select count(*) from storage.buckets where id in ('lesson-audio','lesson-media','private-library'))=3
  and not exists(
    select from hanami_private.personal_media p cross join lateral generate_series(0,ceil(p.bytes/3145728.0)::int-1) i
    where p.state='done' and not exists(select from storage.objects o
      where o.bucket_id='private-library' and o.name=p.id::text||'_'||i||'.bin'
        and (metadata->>'size')::int=least(3145728,p.bytes-i*3145728))
  )
  and not exists (
    select 1 from public.lesson_revisions r
    cross join lateral jsonb_array_elements(
      coalesce(r.body->'dialogue','[]'::jsonb) || coalesce(r.body#>'{quiz,questions}','[]'::jsonb)
    ) item
    cross join lateral (values ('lesson-audio',item->>'audio_asset_id'),('lesson-media',item->>'image_asset_id')) ref(bucket,asset)
    where r.published_at is not null and r.withdrawn_at is null and ref.asset is not null
    and not exists(select 1 from storage.objects o where o.bucket_id=ref.bucket and o.name=ref.asset)
  )
  and not exists (
    select 1 from hanami_private.content_items ci
    cross join lateral (values ('lesson-audio',ci.audio_asset_id),('lesson-media',ci.image_asset_id)) ref(bucket,asset)
    where ci.status = 'published' and ref.asset is not null
    and not exists(select 1 from storage.objects o where o.bucket_id=ref.bucket and o.name=ref.asset)
  )
)`;

// Keep the exporting transaction open until pg_dump has finished reading exactly this snapshot.
export async function withSnapshot(db, ledger, consume) {
  const child = db.session();
  const lines = createInterface({ input: child.stdout });
  try {
    const first = once(lines, "line");
    const ended = child.done.then(() => {
      throw Error("Không lấy được snapshot");
    });
    child.stdin.write(`begin isolation level repeatable read read only;
      set local timezone='UTC';
      set local row_security=${db.restricted ? "on" : "off"};
      select jsonb_build_object('snapshot',pg_export_snapshot(),'created_at',transaction_timestamp(),
        'coverage',${db.restricted ? "hanami_private.backup_coverage()" : "null"},
        'relations',(select jsonb_agg(schemaname||'.'||tablename) from pg_catalog.pg_tables where schemaname in ('public','hanami_private')),
        'inventory',${inventory(ledger)},'objects',${ledger ? "'[]'::jsonb" : mediaInventory},
        'media_complete',${ledger ? "true" : mediaComplete});
      \n`);
    const [line] = await Promise.race([first, ended]);
    const { snapshot, relations, coverage, ...info } = JSON.parse(line);
    if (db.restricted) {
      const ok = ledger
        ? coverage?.deletion_requests === info.inventory.row_counts.deletion_requests
        : isDeepStrictEqual(coverage, { ...info.inventory.row_counts, objects: info.objects.length });
      if (!ok) throw Error("Dữ liệu bị lọc bởi quyền truy cập, hủy sao lưu");
    }
    if (!info.media_complete) throw Error("Thiếu bucket hoặc tệp Storage của bài đã xuất bản");
    // Recreate the empty live-room schema on restore. Never replay temporary PINs or scores.
    const expected = [...tables.map(qualify), "hanami_private.sessions", "hanami_private.session_issuer", "hanami_private.live_rooms", "hanami_private.quiz_seats"];
    if (!ledger && (relations.length !== expected.length || relations.some((t) => !expected.includes(t))))
      throw Error("Cần cập nhật danh sách bảng trước khi sao lưu");
    if (!/^[0-9a-f-]+$/i.test(snapshot)) throw Error("Snapshot không hợp lệ");
    // Explicit tables also avoid requesting locks on session or issuer data.
    const args = (ledger ? ["deletion_requests"] : tables).map(t => "--table=" + qualify(t));
    if (db.restricted) args.push("--enable-row-security");
    await consume(
      db.tool("pg_dump", [
        "-w",
        "--format=custom",
        "--data-only",
        "--no-owner",
        "--no-acl",
        "--snapshot=" + snapshot,
        ...args,
      ]),
    );
    return info;
  } finally {
    child.stdin.end("rollback;\n");
    await child.done;
  }
}

export async function checksum(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}
