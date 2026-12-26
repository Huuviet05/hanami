-- Isolated SQL integration tests for Shared Vocabulary Sets (Migration #20).
-- Always runs inside BEGIN ... ROLLBACK so no test rows persist.
begin;
set local plpgsql.check_asserts = on;

insert into hanami_private.accounts(id, firebase_uid, email) values
 ('60000000-0000-4000-8000-000000000001', 'ws-learner-a', 'ws-a@example.invalid'),
 ('60000000-0000-4000-8000-000000000002', 'ws-learner-b', 'ws-b@example.invalid'),
 ('60000000-0000-4000-8000-000000000003', 'ws-editor', 'ws-ed@example.invalid'),
 ('60000000-0000-4000-8000-000000000004', 'ws-admin', 'ws-ad@example.invalid');
insert into hanami_private.sessions(token_hash, account_id)
 select sha256(convert_to('ws-key-' || n, 'UTF8')), ('60000000-0000-4000-8000-00000000000' || n)::uuid
 from generate_series(1, 4) n;
insert into public.profiles(user_id, target_level, daily_minutes, timezone) values
 ('60000000-0000-4000-8000-000000000001', 'N3', 15, 'Asia/Ho_Chi_Minh'),
 ('60000000-0000-4000-8000-000000000002', 'N3', 15, 'Asia/Ho_Chi_Minh');
insert into hanami_private.staff(user_id, role) values
 ('60000000-0000-4000-8000-000000000003', 'editor'),
 ('60000000-0000-4000-8000-000000000004', 'admin');
insert into storage.objects(bucket_id, name, metadata) values
 ('lesson-audio', 'ws-test-ok.wav', '{"size": 1024, "mimetype": "audio/wav"}');

-- Seed one published lesson to verify cross-check against lesson vocabulary.
insert into public.lesson_revisions(lesson_id, revision, body, published_at, approved_by)
values (
 'LES-WS-PUB', 1,
 jsonb_build_object(
  'id','LES-WS-PUB','revision',1,'title_vi','Bài mẫu','level','N5','status','draft',
  'source','Hanami','rights_status','approved',
  'dialogue','[]'::jsonb,
  'vocabulary',jsonb_build_array(jsonb_build_object(
   'sense_id','WS-LES-MIZU','surface','水','reading','みず','gloss_vi','nước uống',
   'part_of_speech','noun','example_ja','水をください。','example_vi','Cho tôi nước.'
  ))
 ),
 now(), '60000000-0000-4000-8000-000000000004'
);

create function pg_temp.ws_login(n int) returns void language plpgsql as $$
begin
 perform set_config('request.headers', jsonb_build_object('x-hanami-session', 'ws-key-' || n)::text, true);
end $$;

do $$
declare
 blocked boolean;
 res jsonb;
 dup jsonb;
 imp1 jsonb;
 imp2 jsonb;
 imp3 jsonb;
 id_hashi_bridge uuid;
 id_hashi_chopstick uuid;
 id_aku uuid;
 id_hiraku uuid;
 id_n1 uuid;
 id_missing_audio uuid;
 all_ids jsonb;
 sets_a jsonb;
 sets_b jsonb;
 cards_a jsonb;
 cards_b jsonb;
 deck_a uuid;
 s1 jsonb;
 s2 jsonb;
 s3 jsonb;
 p_id uuid;
 due_before timestamptz;
 due_after timestamptz;
begin
 -- 1. RBAC: learner cannot review/publish; editor cannot publish.
 perform pg_temp.ws_login(1);
 blocked := false;
 begin perform public.review_content_items('{"action":"mark_reviewed","ids":[]}'::jsonb); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'learner must not review items';
 blocked := false;
 begin perform public.publish_content_items('{"ids":[]}'::jsonb); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'learner must not publish items';

 perform pg_temp.ws_login(3);
 blocked := false;
 begin perform public.publish_content_items('{"ids":[]}'::jsonb); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'editor must not publish items';

 -- 2. Import structured vocabulary: homophones 橋/箸, homographs 開く あく/ひらく, N1 lesson=null, and missing audio item.
 perform pg_temp.ws_login(3);
 res := jsonb_build_object(
  'entity_type','vocabulary','idempotency_key','ws-import-key-0001','source_format','json',
  'file_name','ws-test.json','duplicate_strategy','skip','total_rows',5,
  'rows',jsonb_build_array(
   jsonb_build_object(
    'row_number',1,'code','WS-BRIDGE','level','N3','topic','Giao thông','subtype','noun',
    'primary_text','橋','reading_text','はし','meaning_vi','cây cầu','search_text','橋 はし cay cau',
    'source','Tự biên soạn kiểm thử','audio_asset_id','ws-test-ok.wav',
    'data',jsonb_build_object('part_of_speech','noun','example_ja','橋を渡る。','example_vi','Qua cầu.',
     'placements',jsonb_build_array(jsonb_build_object('series','Hanami Test','edition','1','unit',1,'title','Danh từ A','lesson',1,'position',1)))
   ),
   jsonb_build_object(
    'row_number',2,'code','WS-CHOPSTICK','level','N3','topic','Ăn uống','subtype','noun',
    'primary_text','箸','reading_text','はし','meaning_vi','đôi đũa','search_text','箸 はし doi dua',
    'source','Tự biên soạn kiểm thử',
    'data',jsonb_build_object('part_of_speech','noun','example_ja','箸を使う。','example_vi','Dùng đũa.',
     'placements',jsonb_build_array(jsonb_build_object('series','Hanami Test','edition','1','unit',1,'title','Danh từ A','lesson',1,'position',2)))
   ),
   jsonb_build_object(
    'row_number',3,'code','WS-AKU','level','N3','topic','Hành động','subtype','verb',
    'primary_text','開く','reading_text','あく','meaning_vi','mở (tự động từ)','search_text','開く あく mo tu dong tu',
    'source','Tự biên soạn kiểm thử',
    'data',jsonb_build_object('part_of_speech','verb','example_ja','ドアが開く。','example_vi','Cửa mở ra.',
     'placements',jsonb_build_array(jsonb_build_object('series','Hanami Test','edition','1','unit',1,'title','Danh từ A','lesson',1,'position',3)))
   ),
   jsonb_build_object(
    'row_number',4,'code','WS-HIRAKU','level','N3','topic','Hành động','subtype','verb',
    'primary_text','開く','reading_text','ひらく','meaning_vi','mở ra (tha động từ)','search_text','開く ひらく mo ra tha dong tu',
    'source','Tự biên soạn kiểm thử',
    'data',jsonb_build_object('part_of_speech','verb','example_ja','本を開く。','example_vi','Mở sách ra.',
     'placements',jsonb_build_array(jsonb_build_object('series','Hanami Test','edition','1','unit',1,'title','Danh từ A','lesson',1,'position',4)))
   ),
   jsonb_build_object(
    'row_number',5,'code','WS-N1-NULL','level','N1','topic','Học thuật','subtype','noun',
    'primary_text','概念','reading_text','がいねん','meaning_vi','khái niệm','search_text','概念 がいねん khai niem',
    'source','Tự biên soạn kiểm thử',
    'data',jsonb_build_object('part_of_speech','noun','example_ja','概念を理解する。','example_vi','Hiểu khái niệm.',
     'placements',jsonb_build_array(jsonb_build_object('series','Hanami Test','edition','1','unit',1,'title','名詞A','lesson',null,'position',1,'source_range','1~100')))
   )
  )
 );
 imp1 := public.commit_content_import(res);
 assert (imp1->>'created_count')::int = 5;
 assert (imp1->>'placements_added')::int = 5;

 -- Idempotent replay with same key & with new key must add 0 senses & 0 placements.
 imp2 := public.commit_content_import(res);
 assert (imp2->>'replayed')::boolean = true;
 imp3 := public.commit_content_import(jsonb_set(res, '{idempotency_key}', '"ws-import-key-0002"'));
 assert (imp3->>'created_count')::int = 0 and (imp3->>'placements_added')::int = 0;
 assert (select count(*) from hanami_private.word_set_placements where status = 'draft' and collection_name = 'Hanami Test') = 5;

 -- Adding the SAME sense to a second placement reuses the single content_item without duplicating the word.
 imp3 := public.commit_content_import(jsonb_build_object(
  'entity_type','vocabulary','idempotency_key','ws-import-key-0003','source_format','json',
  'file_name','ws-extra-slot.json','duplicate_strategy','skip','total_rows',1,
  'rows',jsonb_build_array(jsonb_build_object(
   'row_number',1,'code','WS-BRIDGE','level','N3','topic','Giao thông','subtype','noun',
   'primary_text','橋','reading_text','はし','meaning_vi','cây cầu','search_text','橋 はし cay cau',
   'source','Tự biên soạn kiểm thử','audio_asset_id','ws-test-ok.wav',
   'data',jsonb_build_object('part_of_speech','noun','example_ja','橋を渡る。','example_vi','Qua cầu.',
    'placements',jsonb_build_array(jsonb_build_object('series','Hanami Test','edition','1','unit',2,'title','Ôn tập','lesson',1,'position',1)))
  ))
 ));
 assert (imp3->>'created_count')::int = 0 and (imp3->>'placements_added')::int = 1;
 assert (select count(*) from hanami_private.word_set_placements where collection_name = 'Hanami Test') = 6;

 -- Slot conflict (different sense trying to claim N1 Unit 1 lesson=null #1) must record error and NOT overwrite.
 imp3 := public.commit_content_import(jsonb_build_object(
  'entity_type','vocabulary','idempotency_key','ws-import-key-0004','source_format','json',
  'file_name','ws-conflict.json','duplicate_strategy','skip','total_rows',1,
  'rows',jsonb_build_array(jsonb_build_object(
   'row_number',1,'code','WS-CONFLICT','level','N1','topic','Học thuật','subtype','noun',
   'primary_text','仮説','reading_text','かせつ','meaning_vi','giả thuyết','search_text','仮説 かせつ gia thuyet',
   'source','Tự biên soạn kiểm thử',
   'data',jsonb_build_object('part_of_speech','noun','example_ja','仮説を立てる。','example_vi','Đưa ra giả thuyết.',
    'placements',jsonb_build_array(jsonb_build_object('series','Hanami Test','edition','1','unit',1,'title','名詞A','lesson',null,'position',1)))
  ))
 ));
 assert (imp3->>'error_count')::int = 1 and (imp3->>'created_count')::int = 0;

 -- Duplicate detection must also check published lesson vocabulary AND flag ambiguous same_surface_reading_diff_meaning.
 dup := public.detect_content_duplicates(jsonb_build_object(
  'item_type','vocabulary',
  'rows',jsonb_build_array(
   jsonb_build_object('row_number',1,'code','NEW-MIZU','primary_text','水','reading_text','みず','meaning_vi','nước uống'),
   jsonb_build_object('row_number',2,'code','NEW-BRIDGE-AMBIG','primary_text','橋','reading_text','はし','meaning_vi','cầu vồng')
  )
 ));
 assert exists(select 1 from jsonb_array_elements(dup->'matches') m where (m->>'row_number')::int=1 and m->>'match_source'='lesson' and m->>'match_kind'='exact_content');
 assert exists(select 1 from jsonb_array_elements(dup->'matches') m where (m->>'row_number')::int=2 and m->>'match_kind'='same_surface_reading_diff_meaning');

 -- Drafts must be hidden from learners & audio_visible must be false before publish.
 perform pg_temp.ws_login(1);
 sets_a := public.list_word_sets('{}'::jsonb);
 assert (sets_a->'counts'->>'published_standalone_vocab')::int = 0;
 assert (sets_a->'counts'->>'published_lesson_vocab')::int = 1;
 assert not hanami_private.audio_visible('ws-test-ok.wav');

 -- Missing audio asset must block publishing.
 perform pg_temp.ws_login(3);
 id_missing_audio := (public.upsert_content_item(jsonb_build_object(
  'item_type','vocabulary','code','WS-BAD-AUDIO','level','N3','topic','Test',
  'primary_text','空','reading_text','そら','meaning_vi','bầu trời','audio_asset_id','nope.wav',
  'search_text','空 そら bau troi','source','Hanami Test'
 ))->>'id')::uuid;
 perform public.review_content_items(jsonb_build_object('action','mark_reviewed','ids',jsonb_build_array(id_missing_audio)));
 perform public.review_content_items(jsonb_build_object('action','approve_rights','ids',jsonb_build_array(id_missing_audio),'reason','Đã kiểm tra thử nghiệm'));
 perform pg_temp.ws_login(4);
 res := public.publish_content_items(jsonb_build_object('ids',jsonb_build_array(id_missing_audio)));
 assert (res->>'published_count')::int = 0 and jsonb_array_length(res->'blocked') = 1;

 -- Review, approve rights (requires reason >= 5), and publish the 5 valid items.
 select id into id_hashi_bridge from hanami_private.content_items where code='WS-BRIDGE';
 select id into id_hashi_chopstick from hanami_private.content_items where code='WS-CHOPSTICK';
 select id into id_aku from hanami_private.content_items where code='WS-AKU';
 select id into id_hiraku from hanami_private.content_items where code='WS-HIRAKU';
 select id into id_n1 from hanami_private.content_items where code='WS-N1-NULL';
 all_ids := jsonb_build_array(id_hashi_bridge, id_hashi_chopstick, id_aku, id_hiraku, id_n1);

 -- Cannot publish before review & rights.
 res := public.publish_content_items(jsonb_build_object('ids', all_ids));
 assert (res->>'published_count')::int = 0 and jsonb_array_length(res->'blocked') = 5;

 -- Short rights reason blocked.
 res := public.review_content_items(jsonb_build_object('action','approve_rights','ids',all_ids,'reason','ok'));
 assert (res->>'changed')::int = 0;

 perform public.review_content_items(jsonb_build_object('action','mark_reviewed','ids',all_ids));
 perform public.review_content_items(jsonb_build_object('action','approve_rights','ids',all_ids,'reason','Dữ liệu tự biên soạn trong kiểm thử SQL'));
 res := public.publish_content_items(jsonb_build_object('ids', all_ids));
 assert (res->>'published_count')::int = 5 and (res->>'published_placements')::int = 6;
 assert hanami_private.audio_visible('ws-test-ok.wav');

 -- 3. Learner A & B see the same published set; level order strictly N5->N4->N3->N2->N1.
 perform pg_temp.ws_login(1);
 sets_a := public.list_word_sets('{}'::jsonb);
 assert (sets_a->'counts'->>'published_standalone_vocab')::int = 5;
 assert (sets_a->'counts'->>'published_placements')::int = 6;
 assert (select array_agg(x->>'level') from jsonb_array_elements(sets_a->'levels') x) = array['N5','N4','N3','N2','N1'];

 -- Search by Kanji, Hiragana, Katakana, and unaccented Vietnamese.
 assert ((public.get_word_set_cards('{"query":"箸"}'::jsonb))->>'total')::int = 1;
 assert ((public.get_word_set_cards('{"query":"はし"}'::jsonb))->>'total')::int = 3; -- 2x 橋 placements + 1x 箸
 assert ((public.get_word_set_cards('{"query":"ハシ"}'::jsonb))->>'total')::int = 3;
 assert ((public.get_word_set_cards('{"query":"doi dua"}'::jsonb))->>'total')::int = 1;

 -- Browse N1 with lesson_number=null returns exact item.
 assert ((public.get_word_set_cards('{"level":"N1","collection_name":"Hanami Test","edition":"1","unit_number":1,"group_name":"名詞A","lesson_number":null}'::jsonb))->>'total')::int = 1;

 -- Opening shared set must NOT auto-enqueue into FSRS cards/notes.
 assert (select count(*) from hanami_private.notes where owner_id='60000000-0000-4000-8000-000000000001') = 0;

 -- Learner A flips card -> marks word_set_progress only (still 0 FSRS notes).
 cards_a := public.get_word_set_cards('{"level":"N3","collection_name":"Hanami Test","edition":"1","unit_number":1,"group_name":"Danh từ A","lesson_number":1}'::jsonb);
 assert (cards_a->>'total')::int = 4;
 p_id := (cards_a->'cards'->0->>'placement_id')::uuid;
 assert (cards_a->'cards'->0->>'has_audio')::boolean = true;
 assert (cards_a->'cards'->1->>'has_audio')::boolean = false;
 perform public.mark_word_set_progress(jsonb_build_object('placement_id', p_id));
 assert (select count(*) from hanami_private.notes where owner_id='60000000-0000-4000-8000-000000000001') = 0;

 -- Learner A saves card twice in same direction -> duplicate, preserves FSRS schedule.
 deck_a := (public.deck_library()#>>'{decks,0,id}')::uuid;
 s1 := public.save_note(jsonb_build_object('deck', deck_a, 'directions', jsonb_build_array('ja'), 'content_item', id_hashi_bridge, 'placement', p_id));
 assert (s1->>'duplicate')::boolean = false and (s1->>'added')::int = 1;
 update public.cards set due_at = now() + interval '5 days', version = 3 where owner_id='60000000-0000-4000-8000-000000000001';
 select due_at into due_before from public.cards where owner_id='60000000-0000-4000-8000-000000000001';
 s2 := public.save_note(jsonb_build_object('deck', deck_a, 'directions', jsonb_build_array('ja'), 'content_item', id_hashi_bridge, 'placement', p_id));
 assert (s2->>'duplicate')::boolean = true and s2->>'id' = s1->>'id';
 select due_at into due_after from public.cards where owner_id='60000000-0000-4000-8000-000000000001';
 assert due_after = due_before, 're-saving must preserve existing FSRS due_at';

 -- Adding reverse direction keeps same note and creates only 1 new card.
 s3 := public.save_note(jsonb_build_object('deck', deck_a, 'directions', jsonb_build_array('vi'), 'content_item', id_hashi_bridge, 'placement', p_id));
 assert (s3->>'duplicate')::boolean = false and (s3->>'added')::int = 1 and s3->>'id' = s1->>'id';

 -- Learner A cannot save an unpublished item.
 blocked := false;
 begin perform public.save_note(jsonb_build_object('deck', deck_a, 'directions', jsonb_build_array('ja'), 'content_item', id_missing_audio)); exception when insufficient_privilege then blocked := true; end;
 assert blocked, 'must not save unpublished content_item';

 -- Learner B sees same published set with 0 seen and 0 saved (full isolation).
 perform pg_temp.ws_login(2);
 sets_b := public.list_word_sets('{}'::jsonb);
 assert (sets_b->'counts'->>'published_placements')::int = 6;
 cards_b := public.get_word_set_cards('{"level":"N3","collection_name":"Hanami Test","edition":"1","unit_number":1,"group_name":"Danh từ A","lesson_number":1}'::jsonb);
 assert (cards_b->'cards'->0->>'seen')::boolean = false;
 assert cards_b->'cards'->0->>'saved_note_id' is null;

 -- 4. Verify backup_coverage includes both new tables.
 perform set_config('role', 'hanami_backup_role', true);
 res := hanami_private.backup_coverage();
 assert (res->>'word_set_placements')::int >= 6;
 assert (res->>'word_set_progress')::int >= 1;
 reset role;
end $$;

rollback;
select 'WORD_SETS PASS';
