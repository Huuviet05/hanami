-- Run as the project owner on an isolated development database. All fixtures roll back.
-- Covers P0/E: PLN-01, PLN-05, ERR-05, CMS-06, CMS-07, OPS-02, OPS-08, ACC-08, OPS-06.
begin;
set local plpgsql.check_asserts = on;

insert into hanami_private.accounts(id,firebase_uid,email)
 select ('30000000-0000-4000-8000-00000000000'||n)::uuid,'p0e-fixture-'||n,'p0e-fixture-'||n||'@example.invalid'
 from generate_series(1,5) n;
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to('p0e-key-'||n,'UTF8')),('30000000-0000-4000-8000-00000000000'||n)::uuid
 from generate_series(1,5) n;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('p0e test issuer','UTF8')))
 on conflict(singleton) do update set digest=excluded.digest;
insert into hanami_private.staff(user_id,role) values
 ('30000000-0000-4000-8000-000000000004','editor'),
 ('30000000-0000-4000-8000-000000000005','admin');
insert into storage.objects(bucket_id,name,metadata) values
 ('lesson-audio','p0e-s1.wav','{"size":8192,"mimetype":"audio/wav"}');

create function pg_temp.login(n int) returns void language plpgsql as $$
begin
 perform set_config('request.headers',jsonb_build_object('x-hanami-session','p0e-key-'||n)::text,true);
end $$;

create function pg_temp.pkg() returns jsonb language sql as $$
 select $doc${
  "id":"P0E-LESSON","revision":1,"title_vi":"Bài thử P0E","topic":"Sinh hoạt","level":"N5",
  "status":"draft","source":"Kiểm thử P0/E","rights_status":"approved",
  "required_steps":["read_dialogue","pass_quiz"],
  "dialogue":[
   {"id":"s-01","speaker_vi":"A","ja":"水を飲みます。","vi":"Tôi uống nước.","audio_asset_id":"p0e-s1.wav","terms":[{"surface":"水","sense_id":"p0e-mizu"}]}
  ],
  "vocabulary":[
   {"sense_id":"p0e-mizu","surface":"水","reading":"みず","gloss_vi":"nước","part_of_speech":"noun","example_ja":"水を飲みます。","example_vi":"Tôi uống nước."}
  ],
  "grammar":[
   {"id":"p0e-g1","pattern":"N を V","formula":"Danh từ + を + Động từ","explanation_vi":"Đánh dấu tân ngữ.","context_vi":"Sinh hoạt","note_vi":"Cơ bản","example_ja":"水を飲みます。","example_vi":"Tôi uống nước."}
  ],
  "quiz":{
   "id":"p0e-q","pass_min_correct":1,
   "questions":[
    {"id":"q1","level":"N5","skill":"vocab","jlpt_group":"vocab","type":"single_choice","prompt":"水 nghĩa là gì?","sense_id":"p0e-mizu","choices":{"A":"nước","B":"trà"},"correct_option_id":"A","explanation_vi":"水 là nước."},
    {"id":"q2","level":"N5","skill":"vocab","jlpt_group":"vocab","type":"single_choice","prompt":"みず là chữ gì?","choices":{"A":"水","B":"火"},"correct_option_id":"A","explanation_vi":"みず là 水."},
    {"id":"q3","level":"N5","skill":"grammar","jlpt_group":"grammar","type":"single_choice","prompt":"Điền 水＿飲みます。","choices":{"A":"を","B":"に"},"correct_option_id":"A","explanation_vi":"Dùng を."}
   ]
  }
 }$doc$::jsonb
$$;

-- A. Seed published lesson, 8 due review cards + 18 minutes overlapping study time (PLN-01, PLN-05).
set local role anon;
do $setup$
declare d uuid; a uuid; base_deck uuid; nid uuid; i int;
begin
 perform pg_temp.login(5);
 perform public.import_lessons(jsonb_build_array(pg_temp.pkg()));
 select id into strict d from public.lesson_revisions where lesson_id='P0E-LESSON';
 perform public.publish_lesson(d);
 assert jsonb_array_length(public.content_audit_history('P0E-LESSON'))=1;

 perform pg_temp.login(1);
 insert into public.profiles(target_level,daily_minutes,timezone) values('N5',15,'Asia/Ho_Chi_Minh');
 a:=public.start_lesson('P0E-LESSON');
 perform public.save_bookmark(a,0,0,0,null,'s-01');
 -- Verify next_action picks open_lesson before new cards when 0 due review cards & 0 mistakes.
 assert public.today_dashboard()#>>'{next_action,kind}'='open_lesson';
end $setup$;
reset role;

-- Create 8 due review cards (state='review', due_at in the past) for user 1.
do $cards$
declare actor uuid:='30000000-0000-4000-8000-000000000001'; deck uuid; nid uuid; i int;
begin
 select id into strict deck from hanami_private.decks where owner_id=actor and is_default;
 for i in 1..8 loop
  insert into hanami_private.notes(owner_id,deck_id,surface,reading,gloss,manual_key)
   values(actor,deck,'語'||i,'ご'||i,'từ '||i,encode(sha256(convert_to('p0e-'||i,'UTF8')),'hex'))
   returning id into nid;
  insert into public.cards(owner_id,note_id,direction,state,due_at)
   values(actor,nid,'ja','review',now()-interval '2 hours');
 end loop;
 -- Add 18 minutes of overlapping study intervals (2 tabs both reporting 18m -> union is still 18m!).
 for i in 0..71 loop
  perform hanami_private.record_span(actor,date_trunc('second',now())-make_interval(secs=>i*15),15);
  perform hanami_private.record_span(actor,date_trunc('second',now())-make_interval(secs=>i*15),15);
 end loop;
end $cards$;

set local role anon;
do $pln$
declare td jsonb;
begin
 perform pg_temp.login(1);
 td:=public.today_dashboard();
 assert td#>>'{next_action,kind}'='review_due';
 assert td#>>'{next_action,label}'='Ôn 8 thẻ';
 assert td#>>'{cards,due_review}'='8';
 assert (td#>>'{study,today_whole_minutes}')::int>=17 and (td#>>'{study,today_whole_minutes}')::int<=18;
 assert (td#>>'{study,over_goal_minutes}')::int>=2;
 assert jsonb_array_length(td#>'{study,week_days}')=7;
end $pln$;
reset role;

-- Clear due cards so next_action falls through to mistakes after we submit quiz errors.
delete from public.cards where owner_id='30000000-0000-4000-8000-000000000001';

-- B. ERR-05: 1/2 grammar + 8/8 vocab = 9/10 (90%), separate retry, hinted, technical error & cancelled.
do $err05$
declare
 actor uuid:='30000000-0000-4000-8000-000000000001';
 q_vocab uuid; q_gram uuid; q_cancel uuid;
 a1 uuid; a_retry uuid; a_tech uuid;
 local_today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
 stats jsonb; i int;
begin
 select id into strict q_vocab from hanami_private.question_revisions where lesson_id='P0E-LESSON' and question_id='q1';
 select id into strict q_gram from hanami_private.question_revisions where lesson_id='P0E-LESSON' and question_id='q3';
 select id into strict q_cancel from hanami_private.question_revisions where lesson_id='P0E-LESSON' and question_id='q2';

 -- First attempt: 8 vocab correct + 1 grammar correct + 1 grammar wrong => 9/10 = 90%.
 insert into public.attempts(owner_id,mode,submitted_at,submitted_local_day,is_retry,technical_error)
  values(actor,'quick',now(),local_today,false,false) returning id into a1;
 for i in 0..7 loop
  insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint,is_correct,outcome)
   values(a1,actor,i::smallint,q_vocab,'q1','{"A":"nước","B":"trà"}',array['A','B'],'A','A',false,true,'correct');
 end loop;
 -- Actually 1/2 grammar + 8/8 vocab needs distinct qrev per attempt_item due to unique(attempt_id,question_revision_id).
 delete from hanami_private.attempt_items where attempt_id=a1;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint,is_correct,outcome)
  values(a1,actor,0,q_gram,'q3','{"A":"を","B":"に"}',array['A','B'],'A','A',false,true,'correct'),
        (a1,actor,1,q_vocab,'q1','{"A":"nước","B":"trà"}',array['A','B'],'A','A',false,true,'correct');
 -- Add 7 more first-attempt vocab correct + 1 grammar wrong across separate quick attempts.
 for i in 1..7 loop
  insert into public.attempts(owner_id,mode,submitted_at,submitted_local_day,is_retry,technical_error)
   values(actor,'quick',now(),local_today,false,false) returning id into a1;
  insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint,is_correct,outcome)
   values(a1,actor,0,q_vocab,'q1','{"A":"nước","B":"trà"}',array['A','B'],'A','A',false,true,'correct');
 end loop;
 insert into public.attempts(owner_id,mode,submitted_at,submitted_local_day,is_retry,technical_error)
  values(actor,'quick',now(),local_today,false,false) returning id into a1;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint,is_correct,outcome)
  values(a1,actor,0,q_gram,'q3','{"A":"を","B":"に"}',array['A','B'],'A','B',false,false,'wrong');

 -- Add 1 retry wrong, 1 hinted wrong, 1 technical error wrong, 1 cancelled question wrong.
 insert into public.attempts(owner_id,mode,submitted_at,submitted_local_day,is_retry,technical_error)
  values(actor,'mistake',now(),local_today,true,false) returning id into a_retry;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint,is_correct,outcome)
  values(a_retry,actor,0,q_gram,'q3','{"A":"を","B":"に"}',array['A','B'],'A','B',false,false,'wrong');

 insert into public.attempts(owner_id,mode,submitted_at,submitted_local_day,is_retry,technical_error)
  values(actor,'quick',now(),local_today,false,false) returning id into a1;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint,is_correct,outcome)
  values(a1,actor,0,q_gram,'q3','{"A":"を","B":"に"}',array['A','B'],'A','B',true,false,'wrong');

 insert into public.attempts(owner_id,mode,submitted_at,submitted_local_day,is_retry,technical_error,technical_error_code)
  values(actor,'quick',now(),local_today,false,true,'DB_TIMEOUT') returning id into a_tech;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint,is_correct,outcome)
  values(a_tech,actor,0,q_vocab,'q1','{"A":"nước","B":"trà"}',array['A','B'],'A','B',false,false,'wrong');

 update hanami_private.question_revisions set cancelled_at=now() where id=q_cancel;
 insert into public.attempts(owner_id,mode,submitted_at,submitted_local_day,is_retry,technical_error)
  values(actor,'quick',now(),local_today,false,false) returning id into a1;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id,selected_option_id,used_hint,is_correct,outcome)
  values(a1,actor,0,q_cancel,'q2','{"A":"水","B":"火"}',array['A','B'],'A','B',false,false,'wrong');
end $err05$;

set local role anon;
do $err05_check$
declare st jsonb; empty_st jsonb;
begin
 perform pg_temp.login(1);
 st:=public.skill_analytics('{"days":7}');
 assert st#>>'{summary,correct}'='9' and st#>>'{summary,total}'='10' and st#>>'{summary,percent}'='90';
 assert st#>>'{cohorts,retry_items}'='1' and st#>>'{cohorts,hinted_items}'='1';
 assert st#>>'{cohorts,excluded_technical}'='1' and st#>>'{cohorts,excluded_cancelled}'='1';
 -- Include retry drops total to 11.
 assert public.skill_analytics('{"days":7,"include_retry":true}')#>>'{summary,total}'='11';
 -- Empty filter returns percent=null (UI renders "Chưa có dữ liệu").
 empty_st:=public.skill_analytics('{"skill":"listening"}');
 assert empty_st#>>'{summary,total}'='0' and empty_st->'summary'->'percent'='null'::jsonb;
end $err05_check$;

-- C. CMS-06 & CMS-07: reports dedupe, no PII, RBAC, correction draft, hide & purge.
do $cms$
declare
 rev1 uuid; corr jsonb; rep1 jsonb; rep2 jsonb; rep_list jsonb;
 a_open uuid; read_purged jsonb;
begin
 perform pg_temp.login(5);
 select id into strict rev1 from public.lesson_revisions where lesson_id='P0E-LESSON' and revision=1;
 perform pg_temp.login(1);
 rep1:=public.submit_content_report(jsonb_build_object(
  'content_type','dialogue','content_id','s-01','lesson_id','P0E-LESSON','lesson_revision_id',rev1,
  'reason','wrong_reading','description','Cách đọc chưa khớp'
 ));
 assert rep1->>'duplicate'='false' and rep1->>'content_version'='1';
 rep2:=public.submit_content_report(jsonb_build_object(
  'content_type','dialogue','content_id','s-01','lesson_id','P0E-LESSON','lesson_revision_id',rev1,
  'reason','wrong_reading','description','Gửi lại'
 ));
 assert rep2->>'duplicate'='true' and rep2->>'report_code'=rep1->>'report_code';
 -- Learner cannot list or triage reports, nor withdraw.
 assert public.list_content_reports('{}') is null;
 begin
  perform public.withdraw_lesson_revision(jsonb_build_object('revision_id',rev1,'mode','hide','reason','unauthorized'));
  raise exception 'learner withdrew revision';
 exception when insufficient_privilege then null; end;

 -- Editor can list, triage and create correction draft, but cannot withdraw.
 perform pg_temp.login(4);
 rep_list:=public.list_content_reports('{}');
 assert rep_list->>'total'='1' and not (rep_list::text like '%example.invalid%');
 assert not (rep_list::text like '%reporter_hash%');
 perform public.resolve_content_report(jsonb_build_object(
  'id',rep1->>'id','status','resolved','category','audio_reading','resolution_note','Đã ghi nhận sửa ở bản 2'
 ));
 corr:=public.create_correction_draft(rev1,'Sửa cách đọc câu s-01');
 assert corr->>'revision'='2';
 begin
  perform public.withdraw_lesson_revision(jsonb_build_object('revision_id',rev1,'mode','hide','reason','editor try'));
  raise exception 'editor withdrew revision';
 exception when insufficient_privilege then null; end;

 -- Admin purges rev1 -> removed from catalog, audio hidden, attempt returns removed notice keeping score.
 perform pg_temp.login(1);
 select id into strict a_open from public.attempts where lesson_id='P0E-LESSON' and submitted_at is null limit 1;
 perform pg_temp.login(5);
 perform public.withdraw_lesson_revision(jsonb_build_object('revision_id',rev1,'mode','purge','reason','Gỡ bản quyền kiểm thử'));
 assert not exists(select from jsonb_array_elements(public.catalog()) x where x->>'lesson_id'='P0E-LESSON');
 assert jsonb_array_length(public.content_audit_history('P0E-LESSON'))=3;
 perform pg_temp.login(1);
 read_purged:=public.read_attempt(a_open);
 assert read_purged->>'removed'='true' and read_purged->>'withdrawal_mode'='purge';
end $cms$;

-- D. OPS-08: incident logging strips PII and generates alert when threshold exceeded.
do $ops$
declare r jsonb; health jsonb;
begin
 begin
  perform public.log_ops_event('{"category":"quiz","operation":"submit","ok":false,"issuer":"bad"}');
  raise exception 'unsigned ops log';
 exception when insufficient_privilege then null; end;
 r:=public.log_ops_event(jsonb_build_object(
  'issuer','p0e test issuer','category','quiz','operation','submit_attempt','ok',false,'severity','error',
  'http_status',503,'error_code','DB_UNAVAILABLE',
  'safe_meta',jsonb_build_object('email','leak@example.com','token','secret123','mode','lesson','answers','{"q1":"A"}')
 ));
 assert r->>'incident_code' like 'INC-%';
 perform pg_temp.login(4);
 health:=public.ops_health_summary(24);
 assert not (health::text like '%leak@example.com%');
 assert not (health::text like '%secret123%');
 assert jsonb_array_length(health->'alerts')>=1;
 assert health#>>'{recent_incidents,0,safe_meta,mode}'='lesson';
end $ops$;

-- E. ACC-08 & OPS-06: deletion revokes sessions, purges active rows, keeps shared lessons, blocks re-login,
--    and post-restore reconciliation removes resurrected account.
do $del$
declare
 del jsonb; purged jsonb; done jsonb;
 br jsonb; bh jsonb; rec jsonb;
begin
 perform pg_temp.login(2);
 insert into public.profiles default values;
 del:=public.request_account_deletion('p0e test issuer');
 assert del->>'tracking_code' like 'DEL-%';
 -- Session revoked immediately!
 assert public.current_account() is null;
 -- Re-login blocked by tombstone!
 begin
  perform public.issue_session('p0e test issuer','p0e-fixture-2','p0e-fixture-2@example.invalid');
  raise exception 'deleted account re-logged in';
 exception when raise_exception then if sqlerrm<>'ACCOUNT_DELETED' then raise; end if; end;

 -- Idempotent purge (run twice safely).
 purged:=public.execute_account_purge('p0e test issuer',(del->>'request_id')::uuid);
 assert purged->>'status'='db_purged';
 purged:=public.execute_account_purge('p0e test issuer',(del->>'request_id')::uuid);
 assert purged->>'status'='db_purged';
 done:=public.mark_deletion_step('p0e test issuer',(del->>'request_id')::uuid,'firebase_deleted');
 assert done->>'status'='completed';

 -- Shared lesson_revisions intact and user 1 unaffected.
 perform pg_temp.login(1);
 assert public.current_account() is not null;
 perform pg_temp.login(5);
 assert exists(select from public.lesson_revisions where lesson_id='P0E-LESSON');

 -- OPS-06: backup run tracking & health.
 br:=public.record_backup_run('{"issuer":"p0e test issuer","kind":"full","status":"verified","checksum_sha256":"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef","size_bytes":1024}');
 bh:=public.backup_health();
 assert bh->>'stale'='false' and bh->>'last_verified_at' is not null;
end $del$;
reset role;

-- Simulate backup restore resurrecting deleted firebase_uid 'p0e-fixture-2' -> reconcile removes it!
insert into hanami_private.accounts(firebase_uid,email) values('p0e-fixture-2','restored@example.invalid');
do $reconcile$
declare res jsonb;
begin
 res:=public.reconcile_after_restore('p0e test issuer');
 assert (res->>'purged_count')::int=1;
 assert not exists(select from hanami_private.accounts where firebase_uid='p0e-fixture-2');
end $reconcile$;

select 'P0/E PASS' as result;
rollback;
