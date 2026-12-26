import assert from "node:assert/strict";
import { sandbox } from "../backup/sandbox.mjs";
import { checkPacks, levels, prepare } from "./word-sets.mjs";
import { buildHanamiTestWordRows, reconcileWordRows } from "./reconcile-word-sets.mjs";
import { seedSql } from "./seed-words.mjs";

const selected = process.argv.slice(2);
const packs = (selected.length ? selected : levels).map((level) => prepare(level));
checkPacks(packs);
const login = (name) => `set role anon; set request.headers='{"x-hanami-session":"${name}"}';`;
const admin = login("admin");
const learnerA = login("learner-a");
const learnerB = login("learner-b");
const json = (obj) =>
  "convert_from(decode('" + Buffer.from(JSON.stringify(obj)).toString("hex") + "','hex'),'UTF8')::jsonb";

await sandbox(async (db) => {
  await db.sql(`
    insert into hanami_private.accounts(firebase_uid,email)
      select x,x||'@example.invalid' from unnest(array['admin','learner-a','learner-b']) x;
    insert into hanami_private.sessions(token_hash,account_id)
      select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts;
    insert into hanami_private.staff(user_id,role)
      select id,'admin' from hanami_private.accounts where firebase_uid='admin';
    insert into public.profiles(user_id) select id from hanami_private.accounts;
  `);

  for (const pack of packs) {
    const send = admin + "select public.commit_content_import(" + json(pack) + ");";
    const cms = JSON.parse(await db.sql(send));
    assert.equal(cms.created_count, pack.total_rows);
    assert.equal(cms.placements_added, pack.total_rows);
    assert.equal(JSON.parse(await db.sql(send)).replayed, true);

    // Re-importing the same content under a new idempotency key with skip must add 0 senses & 0 placements
    const replayNewKey = JSON.parse(
      await db.sql(
        admin +
          "select public.commit_content_import(" +
          json({ ...pack, idempotency_key: pack.idempotency_key + "-second" }) +
          ");",
      ),
    );
    assert.equal(replayNewKey.created_count, 0);
    assert.equal(replayNewKey.placements_added, 0);
    assert.equal(replayNewKey.skipped_count, pack.total_rows);

    const batch = await db
      .sql("begin; " + seedSql({ ...pack, idempotency_key: pack.idempotency_key + "-conflict" }) + "rollback;")
      .catch(() => null);
    assert.equal(batch, null);

    // Learners must NOT see drafts
    const emptySets = JSON.parse(await db.sql(learnerA + "select public.list_word_sets('{}'::jsonb);"));
    assert.equal(emptySets.counts.published_standalone_vocab, 0);
    assert.equal(emptySets.counts.published_placements, 0);

    // Undo clears both items & draft placements cleanly
    await db.sql(admin + `select public.undo_import_batch('${cms.batch_id}','Kiểm tra hoàn tác');`);
    const leftPlacements = await db.sql(
      "select count(*) from hanami_private.word_set_placements where status='draft';",
    );
    assert.equal(leftPlacements, "0");
  }

  // Full end-to-end drill with Hanami published lesson words (labeled strictly as test set, never Mimi Kara)
  const testRows = buildHanamiTestWordRows().slice(0, 12);
  const reconciled = reconcileWordRows(testRows, { sourceLabel: "drill-hanami-test" });
  assert.equal(reconciled.errors.length, 0);
  const testPack = {
    entity_type: "vocabulary",
    source_format: "json",
    file_name: "hanami-test-drill.json",
    sheet_name: "TuVung",
    idempotency_key: "drill-hanami-test-key-0001",
    duplicate_strategy: "skip",
    total_rows: reconciled.chunks[0].length,
    rows: reconciled.chunks[0],
    mapping_snapshot: {},
  };
  const imp = JSON.parse(await db.sql(admin + "select public.commit_content_import(" + json(testPack) + ");"));
  assert.equal(imp.created_count, 12);
  assert.equal(imp.placements_added, 12);

  const ids = JSON.parse(
    await db.sql(
      `select jsonb_agg(id order by code) from hanami_private.content_items where code like 'HNTEST-%';`,
    ),
  );
  // Publishing before review & rights approval must be blocked
  const blocked = JSON.parse(await db.sql(admin + "select public.publish_content_items(" + json({ ids }) + ");"));
  assert.equal(blocked.published_count, 0);
  assert.equal(blocked.blocked.length, 12);

  await db.sql(admin + "select public.review_content_items(" + json({ action: "mark_reviewed", ids }) + ");");
  await db.sql(
    admin +
      "select public.review_content_items(" +
      json({ action: "approve_rights", ids, reason: "Dữ liệu tự biên soạn trong diễn tập cục bộ" }) +
      ");",
  );
  const pub = JSON.parse(await db.sql(admin + "select public.publish_content_items(" + json({ ids }) + ");"));
  assert.equal(pub.published_count, 12);
  assert.equal(pub.published_placements, 12);

  // Two-account check: both see the same published set; A saving/progressing does not affect B
  const setsA = JSON.parse(await db.sql(learnerA + "select public.list_word_sets('{}'::jsonb);"));
  const setsB = JSON.parse(await db.sql(learnerB + "select public.list_word_sets('{}'::jsonb);"));
  assert.equal(setsA.counts.published_placements, 12);
  assert.equal(setsB.counts.published_placements, 12);
  assert.deepEqual(
    setsA.levels.map((l) => l.level),
    ["N5", "N4", "N3", "N2", "N1"],
  );

  const cardsA = JSON.parse(await db.sql(learnerA + "select public.get_word_set_cards('{\"level\":\"N5\"}'::jsonb);"));
  const firstCard = cardsA.cards[0];
  assert.ok(firstCard.placement_id);
  await db.sql(learnerA + "select public.mark_word_set_progress(" + json({ placement_id: firstCard.placement_id }) + ");");
  const deckA = JSON.parse(await db.sql(learnerA + "select public.deck_library();")).decks[0].id;
  const savePayload = { deck: deckA, directions: ["ja"], content_item: firstCard.item_id, placement: firstCard.placement_id };
  const s1 = JSON.parse(await db.sql(learnerA + "select public.save_note(" + json(savePayload) + ");"));
  const s2 = JSON.parse(await db.sql(learnerA + "select public.save_note(" + json(savePayload) + ");"));
  assert.equal(s1.duplicate, false);
  assert.equal(s2.duplicate, true);
  assert.equal(s1.id, s2.id);

  const cardsB = JSON.parse(await db.sql(learnerB + "select public.get_word_set_cards('{\"level\":\"N5\"}'::jsonb);"));
  assert.equal(cardsB.cards[0].seen, false);
  assert.equal(cardsB.cards[0].saved_note_id, null);
  console.log("PostgreSQL · Đầy đủ luồng nhập, idempotency, duyệt, xuất bản, 2 tài khoản & FSRS PASS");
});

await sandbox(async (db) => {
  for (const pack of packs) {
    const first = await db.sql(seedSql(pack));
    assert.equal(await db.sql(seedSql(pack)), first);
    assert.equal(first.split("|")[3], String(pack.total_rows));
    const actual = JSON.parse(
      await db.sql(`select jsonb_agg(jsonb_build_object(
        'code',code,'data',data,'level',level,'reading_text',reading_text,'meaning_vi',meaning_vi,
        'primary_text',primary_text,'subtype',subtype) order by code) from hanami_private.content_items
        where level='${pack.rows[0].level}' and status='draft' and rights_status='pending_editor_review';`),
    );
    assert.deepEqual(
      actual,
      pack.rows
        .map(({ code, data, level, reading_text, meaning_vi, primary_text, subtype }) => ({
          code,
          data,
          level,
          reading_text,
          meaning_vi,
          primary_text,
          subtype,
        }))
        .sort((a, b) => (a.code < b.code ? -1 : 1)),
    );
    console.log("PostgreSQL · CMS, hoàn tác, nhập lại và đối soát", pack.file_name, actual.length);
  }
});
