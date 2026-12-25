-- Run as the project owner on an isolated development database. All fixtures roll back.
-- Covers P0/D: QUI-01, QUI-02, KAN-02, GRM-02, QUI-03, LES-04 (T07), JLT-01, ERR-01, ERR-02, ERR-03 (T08), T09.
begin;
set local plpgsql.check_asserts = on;

insert into hanami_private.accounts(id,firebase_uid,email)
 select ('20000000-0000-4000-8000-00000000000'||n)::uuid,'p0d-fixture-'||n,'p0d-fixture-'||n||'@example.invalid'
 from generate_series(1,5) n;
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to('p0d-key-'||n,'UTF8')),('20000000-0000-4000-8000-00000000000'||n)::uuid
 from generate_series(1,5) n;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('p0d test issuer','UTF8')))
 on conflict(singleton) do update set digest=excluded.digest;
insert into hanami_private.staff(user_id,role) values
 ('20000000-0000-4000-8000-000000000005','admin');
insert into storage.objects(bucket_id,name,metadata) values
 ('lesson-audio','p0d-s1.wav','{"size":8192,"mimetype":"audio/wav"}'),
 ('lesson-audio','p0d-s2.wav','{"size":8192,"mimetype":"audio/wav"}'),
 ('lesson-media','p0d-img.png','{"size":4096,"mimetype":"image/png"}');

create function pg_temp.login(n int) returns void language plpgsql as $$
begin
 perform set_config('request.headers',jsonb_build_object('x-hanami-session','p0d-key-'||n)::text,true);
end $$;

create function pg_temp.goi_mon() returns jsonb language sql as $$
 select $doc${
  "id":"P0D-GOI-MON","revision":1,"title_vi":"Gọi món","topic":"Ăn uống","level":"N5",
  "status":"draft","source":"Kiểm thử P0/D","rights_status":"approved",
  "required_steps":["read_dialogue","open_word","pass_quiz"],
  "dialogue":[
   {"id":"s-01","speaker_vi":"Khách","ja":"すみません。水をください。","vi":"Xin lỗi, cho tôi nước với ạ.","audio_asset_id":"p0d-s1.wav","terms":[{"surface":"水","sense_id":"mizu-01"}]},
   {"id":"s-02","speaker_vi":"Nhân viên","ja":"はい、どうぞ。","vi":"Vâng, mời bạn.","audio_asset_id":"p0d-s2.wav","terms":[]}
  ],
  "vocabulary":[
   {"sense_id":"mizu-01","surface":"水","reading":"みず","gloss_vi":"nước","part_of_speech":"noun","example_ja":"水をください。","example_vi":"Cho tôi nước với ạ."}
  ],
  "grammar":[
   {"id":"request-01","pattern":"N + をください","formula":"Danh từ + をください","explanation_vi":"Dùng để yêu cầu một vật.","context_vi":"Gọi món","note_vi":"Lịch sự.","example_ja":"水をください。","example_vi":"Cho tôi nước."}
  ],
  "quiz":{
   "id":"quiz-05","pass_min_correct":4,
   "questions":[
    {"id":"q-01","level":"N5","skill":"reading_kana","jlpt_group":"vocab","type":"single_choice","prompt":"水 đọc thế nào?","sense_id":"mizu-01","choices":{"A":"みず","B":"ひ","C":"き"},"correct_option_id":"A","explanation_vi":"水 đọc là みず."},
    {"id":"q-02","level":"N5","skill":"grammar","jlpt_group":"grammar","type":"single_choice","prompt":"Điền 水＿ください。","grammar_id":"request-01","sense_id":"mizu-01","particle":{"sentence_ja":"水をください。","sentence_vi":"Cho tôi nước.","role_vi":"を đánh dấu tân ngữ.","distractor_notes_vi":{"A":"に không đánh dấu vật được yêu cầu.","B":"で chỉ nơi chốn hoặc phương tiện."}},"choices":{"A":"に","B":"で","C":"を"},"correct_option_id":"C","explanation_vi":"を đánh dấu thứ được yêu cầu."},
    {"id":"q-03","level":"N5","skill":"comprehension","jlpt_group":"reading","type":"single_choice","prompt":"Khách muốn gì?","image_asset_id":"p0d-img.png","choices":{"A":"Trà","B":"Nước","C":"Cà phê"},"correct_option_id":"B","explanation_vi":"Khách gọi nước."},
    {"id":"q-04","level":"N5","skill":"expression","jlpt_group":"vocab","type":"single_choice","prompt":"Cụm gọi nhân viên lịch sự?","audio_asset_id":"p0d-s1.wav","choices":{"A":"すみません","B":"またね","C":"おやすみ"},"correct_option_id":"A","explanation_vi":"すみません dùng để gọi lịch sự."},
    {"id":"q-05","level":"N5","skill":"application","jlpt_group":"grammar","type":"single_choice","prompt":"Muốn xin trà, chọn câu nào?","choices":{"A":"水をください。","B":"お茶をください。","C":"水です。"},"correct_option_id":"B","explanation_vi":"Thay 水 bằng お茶."}
   ]
  }
 }$doc$::jsonb
$$;

create function pg_temp.extra_lesson() returns jsonb language sql as $$
 select $doc${
  "id":"P0D-EXTRA","revision":1,"title_vi":"Ăn uống thêm","topic":"Ăn uống","level":"N5",
  "status":"draft","source":"Kiểm thử P0/D","rights_status":"approved",
  "required_steps":["read_dialogue"],
  "dialogue":[
   {"id":"s-01","speaker_vi":"A","ja":"水を飲みます。","vi":"Tôi uống nước.","audio_asset_id":"p0d-s1.wav","terms":[{"surface":"水","sense_id":"mizu-01"}]}
  ],
  "vocabulary":[
   {"sense_id":"mizu-01","surface":"水","reading":"みず","gloss_vi":"nước","part_of_speech":"noun","example_ja":"水を飲みます。","example_vi":"Tôi uống nước."}
  ],
  "grammar":[],
  "quiz":{
   "id":"quiz-extra","pass_min_correct":1,
   "questions":[
    {"id":"ex-01","level":"N5","skill":"grammar","jlpt_group":"grammar","type":"single_choice","prompt":"Điền trợ từ","prompt_ja":"水＿飲みます。","sense_id":"mizu-01","particle":{"sentence_ja":"水を飲みます。","sentence_vi":"Tôi uống nước.","role_vi":"を đánh dấu tân ngữ trực tiếp của 飲みます.","distractor_notes_vi":{"A":"に chỉ hướng hoặc thời điểm, không làm tân ngữ trực tiếp.","B":"で chỉ địa điểm diễn ra hành động."}},"choices":{"A":"に","B":"で","C":"を"},"correct_option_id":"C","explanation_vi":"を đánh dấu tân ngữ nước."},
    {"id":"ex-02","level":"N5","skill":"vocab","jlpt_group":"vocab","type":"single_choice","prompt":"水 nghĩa là gì?","choices":{"A":"nước","B":"lửa"},"correct_option_id":"A","explanation_vi":"水 nghĩa là nước."}
   ]
  }
 }$doc$::jsonb
$$;

set local role anon;
do $test$
declare
 d1 uuid; d2 uuid; a1 uuid; a2 uuid; q_id uuid; q2_id uuid;
 res jsonb; res2 jsonb; mis jsonb; mid uuid; base_deck uuid; note1 jsonb; note2 jsonb;
 bank jsonb; raw_open jsonb; kana_res jsonb;
begin
 perform pg_temp.login(5);
 perform public.import_lessons(jsonb_build_array(pg_temp.goi_mon(),pg_temp.extra_lesson()));
 select id into strict d1 from public.lesson_revisions where lesson_id='P0D-GOI-MON';
 select id into strict d2 from public.lesson_revisions where lesson_id='P0D-EXTRA';
 perform public.publish_lesson(d1);
 perform public.publish_lesson(d2);

 -- Verify bank has 7 N5 questions total (5 + 2) and 2 particle questions.
 perform pg_temp.login(1);
 insert into public.profiles(target_level,timezone,daily_minutes) values('N5','Asia/Ho_Chi_Minh',15);
 bank:=public.question_bank_count('{"mode":"quick","level":"N5"}');
 assert bank->>'available'='7';
 assert public.question_bank_count('{"mode":"particle"}')->>'available'='2';
 assert public.question_bank_count('{"mode":"jlpt","level":"N5","jlpt_group":"vocab"}')->>'available'='3';

 -- QUI-01: asking 10 when only 7 exist returns INSUFFICIENT_QUESTIONS without duplicating.
 res:=public.create_quiz_attempt('{"mode":"quick","level":"N5","count":10,"allow_fewer":false}');
 assert res->>'error'='INSUFFICIENT_QUESTIONS' and res->>'available'='7' and res->>'requested'='10';
 res:=public.create_quiz_attempt('{"mode":"quick","level":"N5","count":10,"allow_fewer":true,"request_id":"quick-1"}');
 assert res->>'total'='7';
 assert public.create_quiz_attempt('{"mode":"quick","level":"N5","count":10,"allow_fewer":true,"request_id":"quick-1"}')->>'replayed'='true';
 a1:=(res->>'attempt_id')::uuid;

 -- QUI-02: zero answer/explanation/particle leak before submission.
 raw_open:=public.read_quiz_attempt(a1);
 assert not (raw_open::text like '%correct_option_id%');
 assert not (raw_open::text like '%explanation_vi%');
 assert not (raw_open::text like '%distractor_notes_vi%');

 -- T07 (LES-04): complete required steps and submit A,B,B,A,B => 4/5 (80%), completed=true, mistake=[q-02].
 a1:=public.start_lesson('P0D-GOI-MON');
 assert public.save_bookmark(a1,0,0,0,null,'s-01')=1;
 assert public.save_bookmark(a1,1,0,1,null,'s-02')=2;
 assert public.save_bookmark(a1,2,1,0,'mizu-01',null)=3;
 raw_open:=public.read_attempt(a1);
 assert not ((raw_open->'questions')::text like '%explanation_vi%');
 assert not ((raw_open->'questions')::text like '%correct_option_id%');
 assert not ((raw_open->'questions')::text like '%distractor_notes_vi%');
 assert not (raw_open#>'{questions,1}' ? 'particle');
 assert not (raw_open#>'{questions,0}' ? 'answer');

 -- Save latest answer with sequence check (change A -> C -> A on q-01).
 select (x->>'item_id')::uuid into strict q_id from jsonb_array_elements(raw_open->'questions') x where x->>'id'='q-01';
 assert public.save_attempt_answer(jsonb_build_object('attempt_id',a1,'item_id',q_id,'option_id','C','sequence',1))->>'saved'='true';
 assert public.save_attempt_answer(jsonb_build_object('attempt_id',a1,'item_id',q_id,'option_id','B','sequence',1))->>'conflict'='stale_sequence';
 assert public.save_attempt_answer(jsonb_build_object('attempt_id',a1,'item_id',q_id,'option_id','A','sequence',2))->>'saved'='true';

 res:=public.grade_attempt(jsonb_build_object('attempt_id',a1,'request_id','submit-t07','answers','{"q-01":"A","q-02":"B","q-03":"B","q-04":"A","q-05":"B"}'::jsonb));
 assert res#>>'{result,correct}'='4' and res#>>'{result,wrong}'='1' and res#>>'{result,blank}'='0' and res#>>'{result,percent}'='80';
 assert res#>>'{result,lesson_completed}'='true';
 assert res#>'{result,mistake_item_ids}'='["q-02"]'::jsonb;

 -- Replay exact submit returns saved result without incrementing wrong_count.
 res2:=public.grade_attempt(jsonb_build_object('attempt_id',a1,'request_id','submit-t07','answers','{"q-01":"A","q-02":"B","q-03":"B","q-04":"A","q-05":"B"}'::jsonb));
 assert res2->>'replayed'='true' and res2->'result'=res->'result';
 assert public.list_mistakes('{}')#>>'{items,0,wrong_count}'='1';

 -- Different submit request_id or altered answer after lock returns conflict.
 assert public.grade_attempt(jsonb_build_object('attempt_id',a1,'request_id','other-id'))->>'conflict'='already_submitted';
 assert public.save_attempt_answer(jsonb_build_object('attempt_id',a1,'item_id',q_id,'option_id','B','sequence',3))->>'conflict'='locked';

 -- LES-04: retry fails 3/5 => lesson stays ever_completed=true, wrong_count for q-02 becomes 2 (merged).
 a2:=public.retry_lesson('P0D-GOI-MON');
 assert a2<>a1;
 res:=public.grade_attempt(jsonb_build_object('attempt_id',a2,'request_id','submit-fail','answers','{"q-01":"A","q-02":"B","q-03":"B","q-04":"A"}'::jsonb));
 assert res#>>'{result,correct}'='3' and res#>>'{result,wrong}'='1' and res#>>'{result,blank}'='1' and res#>>'{result,percent}'='60';
 assert res#>>'{result,lesson_completed}'='false';
 assert public.read_attempt(a2)->>'ever_completed'='true';
 assert jsonb_array_length(public.read_attempt(a2)->'history')=2;
 mis:=public.list_mistakes('{}');
 assert (select (x->>'wrong_count')::int from jsonb_array_elements(mis->'items') x where x->>'question_code'='q-02')=2;
 assert (select x->>'last_outcome' from jsonb_array_elements(mis->'items') x where x->>'question_code'='q-05')='blank';

 -- ERR-02: save linked vocab from mistake into flashcard; duplicate keeps FSRS schedule & question_sources.
 base_deck:=(public.deck_library()#>>'{decks,0,id}')::uuid;
 select (x->>'id')::uuid into strict mid from jsonb_array_elements(mis->'items') x where x->>'question_code'='q-02';
 note1:=public.save_note(jsonb_build_object('deck',base_deck,'mistake',mid,'directions',array['ja']));
 assert note1->>'added'='1' and note1->>'duplicate'='false';
 note2:=public.save_note(jsonb_build_object('deck',base_deck,'mistake',mid,'directions',array['ja']));
 assert note2->>'id'=note1->>'id' and note2->>'duplicate'='true';
 assert jsonb_array_length(public.deck_library()#>'{notes,0,question_sources}')=1;

 -- KAN-02: requires server issuer.
 begin
  perform public.create_quiz_attempt('{"mode":"kana","issuer":"bad","items":[]}');
  raise exception 'unsigned kana attempt';
 exception when insufficient_privilege then null; end;
 kana_res:=public.create_quiz_attempt(jsonb_build_object(
  'mode','kana','issuer','p0d test issuer','script','hiragana','direction','char_to_sound','rows',array['ka'],'count',4,
  'items',jsonb_build_array(jsonb_build_object(
   'question_id','kana:hiragana:か:char_to_sound','prompt','Chữ này đọc là gì?','prompt_ja','か',
   'choices',jsonb_build_object('A','ka','B','ki','C','ku','D','ke'),
   'option_order',jsonb_build_array('B','A','D','C'),'correct_option_id','A','explanation_vi','か đọc là ka.'
  ))
 ));
 assert kana_res->>'total'='1';

 -- T09: User B cannot read User A's attempts, answers, submit or mistakes.
 perform pg_temp.login(2);
 insert into public.profiles default values;
 assert public.read_quiz_attempt(a1) is null;
 assert public.list_mistakes('{}')->>'total'='0';
 begin
  perform public.save_attempt_answer(jsonb_build_object('attempt_id',a1,'item_id',q_id,'option_id','A','sequence',99));
  raise exception 'user B edited A answer';
 exception when no_data_found then null; end;
 begin
  perform public.grade_attempt(jsonb_build_object('attempt_id',a1,'request_id','hijack'));
  raise exception 'user B submitted A attempt';
 exception when no_data_found then null; end;
end $test$;
reset role;

-- T08 (ERR-03): same-day x2 => consolidating, hint => no advance, next day => resolved, wrong => reopen & streak=0.
-- Also verifies historical local_day stays immutable when profile timezone changes.
do $t08$
declare
 actor uuid:='20000000-0000-4000-8000-000000000001';
 mid uuid; qrev uuid; a_row public.attempts; res jsonb; saved_day date;
begin
 select m.id,m.question_revision_id into strict mid,qrev
  from hanami_private.mistakes m
  join hanami_private.question_revisions q on q.id=m.question_revision_id
  where m.owner_id=actor and q.question_id='q-02';

 -- Correct #1 today (no hint) => consolidating, streak 1.
 insert into public.attempts(owner_id,mode,config) values(actor,'mistake','{}') returning * into a_row;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint)
  values(a_row.id,actor,0,qrev,'q-02','{"A":"に","B":"で","C":"を"}',array['A','B','C'],'C','C',false);
 res:=hanami_private.finalize_attempt(a_row,null,'t08-1',sha256('t08-1'::bytea));
 assert (select status='consolidating' and correct_day_streak=1 from hanami_private.mistakes where id=mid);
 saved_day:=(res->>'submitted_local_day')::date;

 -- Correct #2 same day (no hint) => STILL consolidating, streak 1.
 insert into public.attempts(owner_id,mode,config) values(actor,'mistake','{}') returning * into a_row;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint)
  values(a_row.id,actor,0,qrev,'q-02','{"A":"に","B":"で","C":"を"}',array['A','B','C'],'C','C',false);
 perform hanami_private.finalize_attempt(a_row,null,'t08-2',sha256('t08-2'::bytea));
 assert (select status='consolidating' and correct_day_streak=1 from hanami_private.mistakes where id=mid);

 -- Simulate previous day and test used_hint=true does NOT increment streak.
 update hanami_private.mistakes set last_correct_local_day=saved_day-1 where id=mid;
 insert into public.attempts(owner_id,mode,config) values(actor,'mistake','{}') returning * into a_row;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint)
  values(a_row.id,actor,0,qrev,'q-02','{"A":"に","B":"で","C":"を"}',array['A','B','C'],'C','C',true);
 perform hanami_private.finalize_attempt(a_row,null,'t08-hint',sha256('t08-hint'::bytea));
 assert (select status='consolidating' and correct_day_streak=1 from hanami_private.mistakes where id=mid);

 -- Correct on next day (no hint) => resolved, streak 2.
 insert into public.attempts(owner_id,mode,config) values(actor,'mistake','{}') returning * into a_row;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint)
  values(a_row.id,actor,0,qrev,'q-02','{"A":"に","B":"で","C":"を"}',array['A','B','C'],'C','C',false);
 perform hanami_private.finalize_attempt(a_row,null,'t08-3',sha256('t08-3'::bytea));
 assert (select status='resolved' and correct_day_streak=2 from hanami_private.mistakes where id=mid);

 -- Already resolved + correct on another day keeps streak capped at 2 and status='resolved'.
 update hanami_private.mistakes set last_correct_local_day=saved_day-2 where id=mid;
 insert into public.attempts(owner_id,mode,config) values(actor,'mistake','{}') returning * into a_row;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint)
  values(a_row.id,actor,0,qrev,'q-02','{"A":"に","B":"で","C":"を"}',array['A','B','C'],'C','C',false);
 perform hanami_private.finalize_attempt(a_row,null,'t08-resolved-cap',sha256('t08-resolved-cap'::bytea));
 assert (select status='resolved' and correct_day_streak=2 from hanami_private.mistakes where id=mid);

 -- Wrong again in mistake mode => reopen needs_review, streak=0, wrong_count=3, original source_label preserved ('Gọi món').
 insert into public.attempts(owner_id,mode,config) values(actor,'mistake','{}') returning * into a_row;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint)
  values(a_row.id,actor,0,qrev,'q-02','{"A":"に","B":"で","C":"を"}',array['A','B','C'],'C','A',false);
 perform hanami_private.finalize_attempt(a_row,null,'t08-4',sha256('t08-4'::bytea));
 assert (select status='needs_review' and correct_day_streak=0 and wrong_count=3 and source_label='Gọi món' from hanami_private.mistakes where id=mid);

 -- Changing timezone keeps historical local_day untouched in mistake_events.
 update public.profiles set timezone='America/New_York' where user_id=actor;
 assert exists(select from hanami_private.mistake_events where mistake_id=mid and local_day=saved_day);

 -- Savepoint rollback verifies partial failure leaves zero mutation.
 begin
  update hanami_private.mistakes set wrong_count=99 where id=mid;
  raise exception 'simulated failure';
 exception when raise_exception then null; end;
 assert (select wrong_count=3 from hanami_private.mistakes where id=mid);
end $t08$;

select 'P0/D PASS' as result;
rollback;
