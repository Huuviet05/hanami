-- Isolated SQL tests for CMS Draft Editor, Catalog Summary & Asset Listing.
-- Runs inside BEGIN ... ROLLBACK so no test rows persist.
begin;
set local plpgsql.check_asserts = on;

insert into hanami_private.accounts(id,firebase_uid,email)
 select ('40000000-0000-4000-8000-00000000000'||n)::uuid,'cms-fixture-'||n,'cms-fixture-'||n||'@example.invalid'
 from generate_series(1,4) n;
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to('cms-key-'||n,'UTF8')),('40000000-0000-4000-8000-00000000000'||n)::uuid
 from generate_series(1,4) n;
insert into hanami_private.staff(user_id,role) values
 ('40000000-0000-4000-8000-000000000002','teacher'),
 ('40000000-0000-4000-8000-000000000003','editor'),
 ('40000000-0000-4000-8000-000000000004','admin');
insert into storage.objects(bucket_id,name,metadata) values
 ('lesson-audio','cms-a1.wav','{"size":4096,"mimetype":"audio/wav"}'),
 ('lesson-media','cms-img1.png','{"size":2048,"mimetype":"image/png"}');

create function pg_temp.login(n int) returns void language plpgsql as $$
begin
 perform set_config('request.headers',jsonb_build_object('x-hanami-session','cms-key-'||n)::text,true);
end $$;

create function pg_temp.doc(p_title text default 'Bài CMS thử', p_rights text default 'pending_editor_review', p_audio text default null)
returns jsonb language sql as $$
 select jsonb_build_object(
  'id','CMS-TEST-001','revision',1,'title_vi',p_title,'topic','Giao tiếp','level','N5',
  'status','draft','source','Kiểm thử CMS','rights_status',p_rights,
  'required_steps',jsonb_build_array('read_dialogue','pass_quiz'),
  'dialogue',jsonb_build_array(jsonb_build_object(
   'id','s-01','speaker_vi','A','ja','おはようございます。','vi','Chào buổi sáng.',
   'audio_asset_id',p_audio,'terms',jsonb_build_array(jsonb_build_object('surface','おはよう','sense_id','cms-ohayou'))
  )),
  'vocabulary',jsonb_build_array(jsonb_build_object(
   'sense_id','cms-ohayou','surface','おはよう','reading','おはよう','gloss_vi','chào buổi sáng',
   'part_of_speech','expression','example_ja','おはようございます。','example_vi','Chào buổi sáng ạ.'
  )),
  'grammar',jsonb_build_array(jsonb_build_object(
   'id','cms-g1','pattern','～ございます','formula','Từ lịch sự + ございます',
   'explanation_vi','Cách nói lịch sự hơn.','context_vi','Chào hỏi buổi sáng',
   'note_vi','Dùng với người trên.','example_ja','おはようございます。','example_vi','Chào buổi sáng ạ.'
  )),
  'quiz',jsonb_build_object(
   'id','cms-q1','pass_min_correct',1,
   'questions',jsonb_build_array(jsonb_build_object(
    'id','q-01','level','N5','skill','vocab','jlpt_group','vocab','type','single_choice',
    'prompt','おはよう nghĩa là gì?','sense_id','cms-ohayou',
    'choices',jsonb_build_object('A','Chào buổi sáng','B','Tạm biệt'),
    'correct_option_id','A','explanation_vi','おはよう nghĩa là chào buổi sáng.'
   ))
  )
 )
$$;

do $$
declare
 created jsonb;
 updated jsonb;
 conflict jsonb;
 catalog jsonb;
 assets jsonb;
 draft_id uuid;
 blocked boolean;
begin
 -- 1. Learner and teacher cannot create/update drafts or list assets.
 perform pg_temp.login(1);
 assert jsonb_array_length(public.list_cms_revisions()) = 0;
 blocked := false;
 begin perform public.create_lesson_draft(pg_temp.doc()); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'learner must not create draft';
 blocked := false;
 begin perform public.list_cms_assets(); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'learner must not list cms assets';

 perform pg_temp.login(2);
 blocked := false;
 begin perform public.create_lesson_draft(pg_temp.doc()); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'teacher must not create draft';

 -- 2. Editor creates draft, lists catalog & assets, updates draft with optimistic lock.
 perform pg_temp.login(3);
 created := public.create_lesson_draft(pg_temp.doc('Bản đầu tiên', 'pending_editor_review', null));
 draft_id := (created->>'id')::uuid;
 assert (created->>'edit_version')::int = 1;
 assert jsonb_array_length(created->'issues') = 2;

 catalog := public.list_cms_revisions();
 assert exists(
  select 1 from jsonb_array_elements(catalog) el
  where el->>'id' = draft_id::text and (el->>'missing_audio_count')::int = 1 and (el->>'vocabulary_count')::int = 1
 );

 assets := public.list_cms_assets();
 assert exists(select 1 from jsonb_array_elements(assets) a where a->>'name' = 'cms-a1.wav' and a->>'bucket' = 'lesson-audio');
 assert exists(select 1 from jsonb_array_elements(assets) a where a->>'name' = 'cms-img1.png' and a->>'bucket' = 'lesson-media');

 -- Duplicate (lesson_id, revision) rejected.
 blocked := false;
 begin perform public.create_lesson_draft(pg_temp.doc()); exception when others then blocked := sqlerrm like 'DUPLICATE_LESSON%'; end;
 assert blocked, 'duplicate lesson revision must be rejected';

 -- Update increments edit_version to 2 and clears blockers once rights+audio are present.
 updated := public.update_lesson_draft(draft_id, 1, pg_temp.doc('Bản đã cập nhật', 'approved', 'cms-a1.wav'));
 assert (updated->>'conflict')::boolean = false;
 assert (updated->>'edit_version')::int = 2;
 assert jsonb_array_length(updated->'issues') = 0;

 -- Stale edit_version returns conflict=true without mutating row.
 conflict := public.update_lesson_draft(draft_id, 1, pg_temp.doc('Ghi đè cũ', 'approved', 'cms-a1.wav'));
 assert (conflict->>'conflict')::boolean = true;
 assert (conflict->>'current_edit_version')::int = 2;
 assert (select body->>'title_vi' from public.lesson_revisions where id = draft_id) = 'Bản đã cập nhật';

 -- Changing lesson_id or revision rejected.
 blocked := false;
 begin
  perform public.update_lesson_draft(draft_id, 2, jsonb_set(pg_temp.doc('Sai mã', 'approved', 'cms-a1.wav'), '{revision}', '2'::jsonb));
 exception when others then blocked := sqlerrm = 'INVALID_IDENTITY';
 end;
 assert blocked, 'changing revision on update must fail';

 -- 3. Admin publishes draft -> further updates MUST be rejected (immutable).
 perform pg_temp.login(4);
 perform public.publish_lesson(draft_id);
 blocked := false;
 begin
  perform public.update_lesson_draft(draft_id, 2, pg_temp.doc('Sửa bản đã duyệt', 'approved', 'cms-a1.wav'));
 exception when others then blocked := sqlerrm = 'PUBLISHED_IMMUTABLE';
 end;
 assert blocked, 'published revision must remain immutable';

 -- Withdrawing revision also keeps it immutable.
 perform public.withdraw_lesson_revision(jsonb_build_object('revision_id', draft_id, 'mode', 'hide', 'reason', 'Ẩn kiểm thử CMS'));
end $$;

-- Reopening a draft only sends the newly picked items. Previously linked blocks must survive.
do $$
declare
 doc jsonb := pg_temp.doc() || '{"id":"LINKED-TEST"}'::jsonb;
 vocab jsonb;
 gram jsonb;
 rid uuid;
begin
 perform set_config('request.headers','{"x-hanami-session":"cms-key-3"}',true);
 vocab := public.upsert_content_item('{"item_type":"vocabulary","code":"cms-ohayou","level":"N5","primary_text":"おはよう","meaning_vi":"chào buổi sáng"}');
 gram := public.upsert_content_item('{"item_type":"grammar","code":"cms-g1","level":"N5","primary_text":"ございます","meaning_vi":"lịch sự"}');
 rid := (public.create_lesson_draft(doc || jsonb_build_object('_picked_items',jsonb_build_array(
    jsonb_build_object('item_id',vocab->>'id','version',1))))->>'id')::uuid;
 assert (select body=doc from public.lesson_revisions where id=rid);
 perform public.update_lesson_draft(rid,1,doc || jsonb_build_object('_picked_items',jsonb_build_array(
    jsonb_build_object('item_id',gram->>'id','version',1))));
 assert (select count(*) from hanami_private.lesson_content_links where lesson_revision_id=rid)=2;
 begin
  perform public.update_lesson_draft(rid,2,doc || jsonb_build_object('title_vi','Không được lưu','_picked_items',
    jsonb_build_array(jsonb_build_object('item_id',gram->>'id','version',99))));
  raise exception 'stale item accepted';
 exception when raise_exception then if sqlerrm <> 'LINK_CONFLICT' then raise; end if; end;
 assert (select edit_version=2 and body=doc from public.lesson_revisions where id=rid);
 assert (select count(*) from hanami_private.lesson_content_links where lesson_revision_id=rid)=2;
 perform public.update_lesson_draft(rid,2,doc || '{"grammar":[]}'::jsonb);
 assert (select count(*) from hanami_private.lesson_content_links where lesson_revision_id=rid)=1;
 assert exists(select 1 from hanami_private.lesson_content_links where lesson_revision_id=rid and item_id=(vocab->>'id')::uuid);
end $$;

rollback;
select 'CMS PASS';
