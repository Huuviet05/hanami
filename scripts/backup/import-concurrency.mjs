import assert from "node:assert/strict";
import { once } from "node:events";

// Only invoked inside sql-tests.mjs' disposable cluster. The second session must
// actually wait for the editor's row lock, not merely run after the edit commits.
export async function testConcurrentUndo(db) {
  const login = `set request.headers='{"x-hanami-session":"undo-race"}';`;
  await db.sql(`
    insert into hanami_private.accounts(id,firebase_uid,email)
    values ('60000000-0000-4000-8000-000000000001','race','race@example.invalid');
    insert into hanami_private.sessions(token_hash,account_id)
    values (sha256(convert_to('undo-race','UTF8')),'60000000-0000-4000-8000-000000000001');
    insert into hanami_private.staff(user_id,role) values ('60000000-0000-4000-8000-000000000001','admin');
    ${login}
    select public.upsert_content_item('{"item_type":"vocabulary","code":"RACE","level":"N5","primary_text":"水","meaning_vi":"Ban đầu"}');
    select public.commit_content_import(jsonb_build_object(
      'idempotency_key','race-test-001','total_rows',2,'entity_type','vocabulary','duplicate_strategy','update_draft',
      'rows', jsonb_build_array(
        jsonb_build_object('code','RACE','expected_item_id',id,'expected_version',version,
                           'primary_text','水','meaning_vi','Đã nhập','row_number',2),
        jsonb_build_object('code','KEEP','primary_text','花火','meaning_vi','pháo hoa','row_number',3)
      ))) from hanami_private.content_items where code='RACE';
  `);
  const writer = db.session();
  const ready = once(writer.stdout, "data", { signal: AbortSignal.timeout(10000) });
  writer.stdin.write(`
    ${login}
    begin;
    select public.upsert_content_item(jsonb_build_object('id',id,'expected_version',version,
      'meaning_vi','Nội dung mới nhất'))->>'version' from hanami_private.content_items where code='RACE';
  `);
  let undo;
  try {
    assert.equal(String((await ready)[0]).trim(), "3");
    undo = db.sql(`
      ${login}
      set application_name = 'test-hanami-undo';
      set statement_timeout = '15s';
      do $$ begin
        perform public.undo_import_batch(id,'Hoàn tác đồng thời')
        from hanami_private.import_batches where idempotency_key='race-test-001';
        raise exception 'Concurrent edit was overwritten';
      exception when raise_exception then
        if sqlerrm not like 'UNDO_BLOCKED%' then raise; end if;
      end $$;
    `);
    undo.catch(() => {});
    const deadline = Date.now() + 10000;
    while (await db.sql("select exists(select from pg_stat_activity where application_name='test-hanami-undo' and wait_event_type='Lock')") !== "t") {
      if (Date.now() > deadline) throw Error("Không xác nhận được phiên hoàn tác chờ khóa");
    }
  } finally {
    writer.stdin.end("commit;\n");
    await writer.done;
    await undo;
  }
  assert.equal(await db.sql("select version,meaning_vi from hanami_private.content_items where code='RACE'"), "3|Nội dung mới nhất");
  assert.equal(await db.sql("select status from hanami_private.content_items where code='KEEP'"), "draft");
  assert.equal(await db.sql("select status from hanami_private.import_batches where idempotency_key='race-test-001'"), "completed");
}
