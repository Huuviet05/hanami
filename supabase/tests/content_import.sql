-- Isolated SQL integration tests for Content Library & Bulk Import (Migration #11).
-- Always runs inside BEGIN ... ROLLBACK so no test rows persist.
begin;
set local plpgsql.check_asserts = on;

insert into hanami_private.accounts(id, firebase_uid, email)
 select ('50000000-0000-4000-8000-00000000000' || n)::uuid, 'imp-fix-' || n, 'imp-fix-' || n || '@example.invalid'
 from generate_series(1, 4) n;
insert into hanami_private.sessions(token_hash, account_id)
 select sha256(convert_to('imp-key-' || n, 'UTF8')), ('50000000-0000-4000-8000-00000000000' || n)::uuid
 from generate_series(1, 4) n;
insert into hanami_private.staff(user_id, role) values
 ('50000000-0000-4000-8000-000000000002', 'teacher'),
 ('50000000-0000-4000-8000-000000000003', 'editor'),
 ('50000000-0000-4000-8000-000000000004', 'admin');
insert into storage.objects(bucket_id, name, metadata) values
 ('lesson-audio', 'VOC-N5-001.mp3', '{"size": 1024, "mimetype": "audio/mpeg"}'),
 ('lesson-media', 'VOC-N5-001.png', '{"size": 512, "mimetype": "image/png"}');

create function pg_temp.login(n int) returns void language plpgsql as $$
begin
 perform set_config('request.headers', jsonb_build_object('x-hanami-session', 'imp-key-' || n)::text, true);
end $$;

do $$
declare
 blocked boolean;
 res jsonb;
 replay jsonb;
 item_a uuid;
 item_bridge uuid;
 item_chopstick uuid;
 batch_id uuid;
 batch2_id uuid;
 draft_rev_id uuid;
 lesson_request jsonb;
 rows_500 jsonb;
 dup jsonb;
 prev_undo jsonb;
 ov jsonb;
 assets jsonb;
begin
 -- 1. Learner & teacher must be denied on all library/import RPCs.
 perform pg_temp.login(1);
 blocked := false;
 begin perform public.content_library_overview(); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'learner must not read library overview';
 blocked := false;
 begin perform public.commit_content_import(jsonb_build_object('idempotency_key','learner-attempt-1','entity_type','vocabulary','rows','[]'::jsonb)); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'learner must not import content';

 perform pg_temp.login(2);
 blocked := false;
 begin perform public.list_content_items('{}'::jsonb); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'teacher must not list content items';

 -- 2. Editor creates items including homophones 橋/箸 and homograph 生.
 perform pg_temp.login(3);
 res := public.upsert_content_item(jsonb_build_object(
  'item_type','vocabulary','code','VOC-BRIDGE','level','N5','topic','Di chuyển',
  'primary_text','橋','reading_text','はし','meaning_vi','cây cầu',
  'search_text','橋 はし cay cau','rights_status','approved','status','published'
 ));
 item_bridge := (res->>'id')::uuid;
 assert (res->>'version')::int = 1;
 -- Security: rights_status and status forced to pending/draft on create!
 assert (select status from hanami_private.content_items where id = item_bridge) = 'draft';
 assert (select rights_status from hanami_private.content_items where id = item_bridge) = 'pending_editor_review';

 -- Duplicate code rejected.
 blocked := false;
 begin
  perform public.upsert_content_item(jsonb_build_object('item_type','vocabulary','code','VOC-BRIDGE','primary_text','橋','reading_text','はし','meaning_vi','cầu'));
 exception when others then blocked := sqlerrm like 'DUPLICATE_CODE%';
 end;
 assert blocked, 'duplicate code must fail';

 -- Optimistic lock update & conflict detection.
 res := public.upsert_content_item(jsonb_build_object('id',item_bridge,'expected_version',1,'meaning_vi','cây cầu (đã sửa)','search_text','橋 はし cay cau'));
 assert (res->>'conflict')::boolean = false and (res->>'version')::int = 2;
 res := public.upsert_content_item(jsonb_build_object('id',item_bridge,'expected_version',1,'meaning_vi','ghi đè cũ'));
 assert (res->>'conflict')::boolean = true and (res->>'current_version')::int = 2;

 -- Insert chopstick (same reading はし, different meaning) and 生 (multiple readings).
 res := public.upsert_content_item(jsonb_build_object(
  'item_type','vocabulary','code','VOC-CHOPSTICK','level','N5','topic','Ăn uống',
  'primary_text','箸','reading_text','はし','meaning_vi','đôi đũa',
  'search_text','箸 はし doi dua'
 ));
 item_chopstick := (res->>'id')::uuid;

 perform public.upsert_content_item(jsonb_build_object(
  'item_type','vocabulary','code','VOC-SEI-1','level','N5','topic','Đời sống',
  'primary_text','生','reading_text','いきる','meaning_vi','sống',
  'search_text','生 いきる song'
 ));

 -- 3. Duplicate classification distinguishes exact_code, homophone, and homograph.
 dup := public.detect_content_duplicates(jsonb_build_object(
  'item_type','vocabulary',
  'rows',jsonb_build_array(
   jsonb_build_object('row_number',2,'code','VOC-BRIDGE','primary_text','橋','reading_text','はし','meaning_vi','cầu mới'),
   jsonb_build_object('row_number',3,'code','VOC-NEW-HASHI','primary_text','端','reading_text','はし','meaning_vi','đầu mép'),
   jsonb_build_object('row_number',4,'code','VOC-NEW-SEI','primary_text','生','reading_text','なま','meaning_vi','tươi sống')
  )
 ));
 assert exists(select 1 from jsonb_array_elements(dup->'matches') m where (m->>'row_number')::int=2 and m->>'match_kind'='exact_code');
 assert exists(select 1 from jsonb_array_elements(dup->'matches') m where (m->>'row_number')::int=3 and m->>'match_kind'='same_reading_diff_meaning');
 assert exists(select 1 from jsonb_array_elements(dup->'matches') m where (m->>'row_number')::int=4 and m->>'match_kind'='same_surface_diff_reading');

 -- Vietnamese accent-insensitive search: "dua" matches "đôi đũa".
 assert ((public.list_content_items(jsonb_build_object('item_type','vocabulary','query','dua')))->>'total')::int = 1;

 -- 4. Bulk import 500 vocabulary rows (with idempotent replay).
 select jsonb_agg(jsonb_build_object(
  'row_number', n + 1,
  'code', 'VOC-BULK-' || lpad(n::text, 4, '0'),
  'level', 'N5',
  'topic', 'Tổng hợp',
  'primary_text', '語' || n,
  'reading_text', 'ご',
  'meaning_vi', 'từ thử ' || n,
  'search_text', '語' || n || ' ご tu thu ' || n,
  'audio_asset_id', case when n = 1 then 'VOC-N5-001.mp3' else null end
 )) into rows_500 from generate_series(1, 500) n;

 res := public.commit_content_import(jsonb_build_object(
  'idempotency_key','bulk-500-key-01','entity_type','vocabulary','source_format','xlsx',
  'file_name','500_tu.xlsx','sheet_name','DuLieu','duplicate_strategy','skip',
  'total_rows',500,'chunk_index',0,'is_final_chunk',true,'duration_ms',120,'rows',rows_500
 ));
 assert (res->>'replayed')::boolean = false;
 assert (res->>'created_count')::int = 500;
 assert (res->>'status') = 'completed';
 batch_id := (res->>'batch_id')::uuid;

 -- Replaying exact same idempotency_key MUST NOT duplicate rows.
 replay := public.commit_content_import(jsonb_build_object(
  'idempotency_key','bulk-500-key-01','entity_type','vocabulary','source_format','xlsx',
  'file_name','500_tu.xlsx','sheet_name','DuLieu','duplicate_strategy','skip','total_rows',500,'rows',rows_500
 ));
 assert (replay->>'replayed')::boolean = true;
 assert (select count(*) from hanami_private.content_items where code like 'VOC-BULK-%') = 500;

 -- 5. Mapping presets save & list.
 perform public.save_mapping_preset(jsonb_build_object('name','Mẫu chuẩn Hanami','entity_type','vocabulary','mapping',jsonb_build_object('Từ vựng','surface'),'defaults',jsonb_build_object('level','N5')));
 assert jsonb_array_length(public.list_mapping_presets('vocabulary')) = 1;

 -- 6. Asset match & verified link (refuses non-existent Storage file).
 assets := public.match_unlinked_assets(array['VOC-N5-001.mp3']);
 assert jsonb_array_length(assets->'matches') = 1;
 assert jsonb_array_length(assets->'suggestions') = 0;
 res := public.link_assets_to_content(jsonb_build_object('links', jsonb_build_array(
  jsonb_build_object('item_id', item_chopstick, 'bucket', 'lesson-audio', 'asset_name', 'MISSING-999.mp3'),
  jsonb_build_object('item_id', item_chopstick, 'bucket', 'lesson-audio', 'asset_name', 'VOC-N5-001.mp3')
 )));
 assert (res->>'linked')::int = 1 and jsonb_array_length(res->'errors') = 1;

 -- 6b. Lesson batch import + idempotent replay.
 lesson_request := jsonb_build_object(
  'idempotency_key','batch-lesson-test-01','source_format','json','file_name','lesson.json',
  'lessons', jsonb_build_array(jsonb_build_object(
   'id','IMP-LES-001','revision',1,'title_vi','Bài kiểm thử','topic','Giao tiếp','level','N5',
   'status','draft','source','Tự biên soạn','rights_status','pending_editor_review',
   'required_steps',jsonb_build_array('read_dialogue','open_word','pass_quiz'),
   'dialogue',jsonb_build_array(jsonb_build_object('id','s-01','speaker_vi','Bạn','ja','こんにちは。','vi','Xin chào.','audio_asset_id',null,'terms',jsonb_build_array())),
   'vocabulary',jsonb_build_array(jsonb_build_object('sense_id','w-01','surface','こんにちは','reading','こんにちは','gloss_vi','xin chào','part_of_speech','expression','example_ja','こんにちは。','example_vi','Xin chào.')),
   'grammar',jsonb_build_array(),
   'quiz',jsonb_build_object('id','q-01','pass_min_correct',1,'questions',jsonb_build_array(
    jsonb_build_object('id','q1','level','N5','skill','vocab','jlpt_group','vocab','topic','Giao tiếp','type','single_choice','prompt','Chào?','choices',jsonb_build_object('A','Xin chào','B','Tạm biệt'),'correct_option_id','A','explanation_vi','Lời chào.')
   ))
  ))
 );
 res := public.commit_lesson_import_batch(lesson_request);
 assert (res->>'created_count')::int = 1 and (res->>'replayed')::boolean = false;
 assert (select target_lesson_revision_id is not null from hanami_private.import_batch_items bi where bi.batch_id=(res->>'batch_id')::uuid);
 replay := public.commit_lesson_import_batch(lesson_request);
 assert (replay->>'replayed')::boolean = true;
 begin
  perform public.commit_lesson_import_batch(lesson_request || '{"file_name":"different.json"}');
  raise exception 'Changed lesson request was replayed';
 exception when raise_exception then if sqlerrm <> 'IDEMPOTENCY_MISMATCH' then raise; end if; end;

 -- 7. Update batch -> undo restores snapshot & archives created items.
 res := public.commit_content_import(jsonb_build_object(
  'idempotency_key','batch-update-undo-01','entity_type','vocabulary','source_format','csv',
  'file_name','update.csv','duplicate_strategy','update_draft','total_rows',2,
  'rows',jsonb_build_array(
   jsonb_build_object('row_number',2,'code','VOC-BRIDGE','expected_item_id',item_bridge,'expected_version',2,'level','N5','primary_text','橋','reading_text','はし','meaning_vi','cầu cập nhật','search_text','橋 はし cau cap nhat'),
   jsonb_build_object('row_number',3,'code','VOC-UNDO-NEW','level','N5','primary_text','花','reading_text','はな','meaning_vi','hoa','search_text','花 はな hoa')
  )
 ));
 batch2_id := (res->>'batch_id')::uuid;
 assert (res->>'created_count')::int = 1 and (res->>'updated_count')::int = 1;
 item_a := (select id from hanami_private.content_items where code = 'VOC-UNDO-NEW');

 -- Editor cannot undo (admin only).
 blocked := false;
 begin perform public.undo_import_batch(batch2_id, 'Thử hoàn tác bằng editor'); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'editor must not undo import batch';

 -- Link item_a to a draft lesson revision -> undo MUST be blocked while linked!
 insert into public.lesson_revisions(lesson_id, revision, body, author_id)
 values ('IMP-LINK-01', 1, '{"id":"IMP-LINK-01","revision":1,"status":"draft"}'::jsonb, '50000000-0000-4000-8000-000000000003')
 returning id into draft_rev_id;
 perform public.sync_lesson_content_links(draft_rev_id, jsonb_build_array(jsonb_build_object('item_id', item_a, 'sort_order', 0)));

 prev_undo := public.preview_undo_import_batch(batch2_id);
 assert (prev_undo->>'can_undo')::boolean = false;

 -- Archiving a linked item MUST also be blocked.
 res := public.archive_content_items(jsonb_build_object('action','archive','ids',jsonb_build_array(item_a)));
 assert (res->>'changed')::int = 0 and jsonb_array_length(res->'blocked') = 1;

 -- Unlink -> Admin undoes batch2 cleanly!
 perform public.sync_lesson_content_links(draft_rev_id, '[]'::jsonb);
 perform pg_temp.login(4);
 prev_undo := public.preview_undo_import_batch(batch2_id);
 assert (prev_undo->>'can_undo')::boolean = true;
 assert (prev_undo->>'will_archive')::int = 1 and (prev_undo->>'will_restore')::int = 1;

 res := public.undo_import_batch(batch2_id, 'Hoàn tác kiểm thử an toàn');
 assert (res->>'archived_count')::int = 1 and (res->>'restored_count')::int = 1;
 assert (select status from hanami_private.content_items where id = item_a) = 'archived';
 assert (select meaning_vi from hanami_private.content_items where id = item_bridge) = 'cây cầu (đã sửa)';
 assert (select status from hanami_private.import_batches where id = batch2_id) = 'undone';

 -- Verify overview reports real live counts.
 ov := public.content_library_overview();
 assert (ov->'by_type'->>'vocabulary')::int = 503;
 assert (ov->>'archived_count')::int = 1;
 assert jsonb_array_length(ov->'recent_imports') = 3;
end $$;

do $$
declare
 row_a jsonb := '{"row_number":2,"code":"UNIQUE-A","primary_text":"花火","meaning_vi":"pháo hoa","level":"N5"}';
 row_b jsonb := row_a || '{"row_number":3,"code":"UNIQUE-B"}';
 first_part jsonb := jsonb_build_object('idempotency_key','retry-gate-1','entity_type','vocabulary','total_rows',2,
    'is_final_chunk',false,'rows',jsonb_build_array(row_a));
 result jsonb;
 batch uuid;
 more jsonb;
 stale jsonb;
 id_a uuid;
 stamp text;
begin
 perform pg_temp.login(4);
 result := public.commit_content_import(first_part);
 batch := (result->>'batch_id')::uuid;
 assert result->>'status'='processing';
 assert not (public.preview_undo_import_batch(batch)->>'can_undo')::boolean;
 assert (public.commit_content_import(first_part)->>'replayed')::boolean;
 begin
  perform public.commit_content_import(first_part || jsonb_build_object('rows',jsonb_build_array(row_b)));
  raise exception 'changed replay accepted';
 exception when raise_exception then if sqlerrm<>'IDEMPOTENCY_MISMATCH' then raise; end if; end;
 more := first_part || jsonb_build_object('batch_id',batch,'chunk_index',1,'is_final_chunk',true,'rows',jsonb_build_array(row_b));
 begin
  perform public.commit_content_import(more || '{"chunk_index":2}');
  raise exception 'gap accepted';
 exception when raise_exception then if sqlerrm<>'INVALID_CHUNK' then raise; end if; end;
 perform public.stop_content_import(batch);
 perform public.undo_import_batch(batch,'Dừng kiểm thử');
 begin
  perform public.commit_content_import(more);
  raise exception 'undone batch reopened';
 exception when raise_exception then if sqlerrm<>'BATCH_CLOSED' then raise; end if; end;
 assert not exists(select 1 from hanami_private.content_items where code='UNIQUE-B');

 first_part := first_part || jsonb_build_object('idempotency_key','retry-gate-2','rows',
    jsonb_build_array(row_a || '{"code":"UNIQUE-C"}'));
 batch := (public.commit_content_import(first_part)->>'batch_id')::uuid;
 more := more || jsonb_build_object('idempotency_key','retry-gate-2','batch_id',batch);
 result := public.commit_content_import(more);
 assert result->>'status'='completed' and result->>'created_count'='1' and result->>'skipped_count'='1';
 assert (public.commit_content_import(more)->>'replayed')::boolean;
 assert (select count(*) from hanami_private.import_batch_items where batch_id=batch)=2;
 select id into id_a from hanami_private.content_items where code='UNIQUE-C';
 stamp := public.list_content_items('{"export":true}')->>'snapshot';
 assert stamp is not null;
 assert public.list_content_items('{"ids":[]}')->>'total'='0';
 perform public.upsert_content_item(jsonb_build_object('id',id_a,'expected_version',1,'meaning_vi','Đã sửa'));
 assert stamp <> public.list_content_items('{"export":true}')->>'snapshot';
 stale := jsonb_build_object('idempotency_key','stale-001','entity_type','vocabulary','duplicate_strategy',
   'update_draft','total_rows',1,'rows',jsonb_build_array(row_a || jsonb_build_object(
     'code','UNIQUE-C','expected_item_id',id_a,'expected_version',1)));
 begin
  perform public.commit_content_import(stale);
  raise exception 'stale update accepted';
 exception when raise_exception then if sqlerrm not like 'IMPORT_CONFLICT%' then raise; end if; end;
 assert (select meaning_vi from hanami_private.content_items where id=id_a)='Đã sửa';
 begin
  perform public.commit_content_import(stale || jsonb_build_object('idempotency_key','same-code-1',
     'total_rows',2,'rows',jsonb_build_array(row_b,row_b || '{"meaning_vi":"Khác nghĩa"}')));
  raise exception 'same code updated twice';
 exception when raise_exception then if sqlerrm not like 'IMPORT_CONFLICT%' then raise; end if; end;
 assert not exists(select 1 from hanami_private.import_batches where idempotency_key in ('same-code-1','stale-001'));
end $$;

rollback;
select 'CONTENT_IMPORT PASS';
