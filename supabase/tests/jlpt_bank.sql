-- Invoked with the N3 and N5 seed by scripts/backup/jlpt-bank-test.mjs.
begin;
set local plpgsql.check_asserts = on;
insert into hanami_private.accounts(id,firebase_uid,email)
 select ('20000000-0000-4000-8000-00000000000'||n)::uuid,'jlpt-fixture-'||n,'jlpt-fixture-'||n||'@example.invalid'
 from generate_series(1,3) n;
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to('jlpt-key-'||n,'UTF8')),('20000000-0000-4000-8000-00000000000'||n)::uuid
 from generate_series(1,3) n;
insert into hanami_private.staff(user_id,role) values ('20000000-0000-4000-8000-000000000003','admin');

insert into public.lesson_revisions(lesson_id,revision,body,approved_by,published_at)
 select b->>'id',1,b,'20000000-0000-4000-8000-000000000003',now()
 from jsonb_array_elements(convert_from(decode('/*fixture*/','hex'),'UTF8')::jsonb) b;
select hanami_private.sync_lesson_questions(id) from public.lesson_revisions;
insert into storage.objects(bucket_id,name,metadata)
 select distinct 'lesson-audio',audio_asset_id,'{"size":8192,"mimetype":"audio/wav"}'::jsonb
 from hanami_private.question_revisions where audio_asset_id is not null;

set local role anon;
do $$
declare
 base jsonb:='{"mode":"jlpt","bank_version":1,"level":"N3"}';
 spec jsonb:=base||'{"jlpt_group":"listening","form":"action","count":20,"request_id":"listen"}';
 inv jsonb; r jsonb; a uuid;
begin
 begin
   perform public.question_bank_count(base);
   assert false;
 exception when insufficient_privilege then null;end;
 perform set_config('request.headers','{"x-hanami-session":"jlpt-key-1"}',true);
 inv:=public.question_bank_count(base);
 assert inv->>'available'='100', 'N3 count '||(inv->>'available');
 assert not inv ?| array['drafts','issues','reported'] and inv::text !~ 'correct|explanation|question_id|wav';
 assert public.question_bank_count(base||'{"level":"N5"}')->>'available'='50';
 assert public.question_bank_count(base||'{"jlpt_group":"listening"}')->>'available'='30';
 assert public.create_quiz_attempt(base||'{"count":2,"level":"N1"}')->>'error'='NO_QUESTIONS';
 assert public.create_quiz_attempt(spec||'{"topic":"missing"}')->>'error'='NO_QUESTIONS';
 begin
   perform public.create_quiz_attempt(spec||'{"jlpt_group":"reading"}');
   assert false;
 exception when invalid_parameter_value then null;end;
 r:=public.create_quiz_attempt(spec);
 assert r->>'error'='INSUFFICIENT_QUESTIONS' and r->>'available'='8',r::text;
 spec:=spec||'{"allow_fewer":true}';
 r:=public.create_quiz_attempt(spec);
 a:=(r->>'attempt_id')::uuid;
 assert a is not null and r->>'total'='8';
 assert public.create_quiz_attempt(spec)->>'attempt_id'=a::text;
 r:=public.read_quiz_attempt(a);
 assert r is not null and r::text !~ 'correct_option_id|explanation_vi';
 assert (select count(distinct q->>'audio_asset_id') from jsonb_array_elements(r->'items') q) = 8;
 assert r#>>'{config,form_code}'='N3.action.v1';
 assert public.grade_attempt(jsonb_build_object('attempt_id',a,'request_id','grade-jlpt','answers','{}'::jsonb))#>>'{result,total}'='8';
 assert public.read_quiz_attempt(a)::text like '%explanation_vi%';
 perform set_config('request.headers','{"x-hanami-session":"jlpt-key-2"}',true);
 assert public.read_quiz_attempt(a) is null;
end $$;

reset role;
update hanami_private.question_revisions set revision=2 where lesson_id='LES-N5-001' and question_id='q-01';
insert into hanami_private.content_reports(report_code,reporter_hash,content_type,content_id,question_revision_id,reason)
 select 'TEST-JLPT',sha256('test'::bytea),'question',question_id,id,'typo'
 from hanami_private.current_questions where lesson_id='LES-N5-001' and question_id='q-02';
delete from storage.objects where name='hanami-n3-001-s-05-v1.wav';
update hanami_private.question_revisions set prompt_ja='お知らせ' where lesson_id='LES-N3-001' and jlpt_group='reading';
set local role anon;
set local request.headers='{"x-hanami-session":"jlpt-key-3"}';
do $$
declare
 base jsonb:='{"mode":"jlpt","bank_version":1,"level":"N3"}';
 spec jsonb:=base||'{"jlpt_group":"reading","topic":"Đi lại","form":"notice","count":1}';
 inv jsonb:=public.question_bank_count(base);
begin
 assert inv->'issues' @> '[{"level":"N5","issue":"unclassified","total":1}]';
 assert inv->'reported' @> '[{"level":"N5","skill":"grammar","total":1}]';
 assert public.question_bank_count(base||'{"level":"N5"}')->>'available'='49';
 assert public.question_bank_count('{"mode":"quick","level":"N5"}')->>'available'='50';
 assert inv->>'available'='99' and inv->'issues' @> '[{"issue":"audio","total":1}]';
 assert public.create_quiz_attempt(spec)->>'error'='NO_QUESTIONS';
 assert public.create_quiz_attempt(spec||'{"count":2}')->>'total'='2';
end $$;
rollback;
select 'JLPT_BANK PASS';
