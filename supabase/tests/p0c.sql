-- Run as the project owner on an isolated development database. All fixtures roll back.
begin;
set local plpgsql.check_asserts = on;
insert into hanami_private.accounts(id,firebase_uid,email)
 select ('10000000-0000-4000-8000-00000000000'||n)::uuid,'fixture-'||n,'hanami-fixture-'||n||'@example.invalid'
 from generate_series(1,5) n;
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to('p0a-key-'||n,'UTF8')),('10000000-0000-4000-8000-00000000000'||n)::uuid
 from generate_series(1,5) n;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('temporary test issuer','UTF8')))
 on conflict(singleton) do update set digest=excluded.digest;
insert into hanami_private.staff(user_id,role) values
 ('10000000-0000-4000-8000-000000000003','teacher'),
 ('10000000-0000-4000-8000-000000000004','editor'),
 ('10000000-0000-4000-8000-000000000005','admin');
-- Metadata fixture for publication checks, no bucket objects persist.
insert into storage.objects(bucket_id,name,metadata)
 values ('lesson-audio','p0a-test.wav','{"size":12400,"mimetype":"audio/wav"}');

create function pg_temp.login(n int) returns void language plpgsql as $$
begin
 perform set_config('request.headers',jsonb_build_object('x-hanami-session','p0a-key-'||n)::text,true);
end $$;
create function pg_temp.package(v int) returns jsonb language sql as $$
 select jsonb_set('{
 "id":"P0C-TEST","revision":1,"title_vi":"Kiểm thử","status":"draft","source":"Kiểm thử nội bộ",
 "level":"N3","rights_status":"approved","required_steps":["read_dialogue","pass_quiz"],
 "dialogue":[{"id":"L1","speaker_vi":"A","ja":"水です。","vi":"Là nước.","audio_asset_id":"p0a-test.wav",
 "terms":[{"surface":"水","sense_id":"test-1"}]}],
 "vocabulary":[{"sense_id":"test-1","surface":"水","reading":"みず","gloss_vi":"nước","part_of_speech":"noun","example_ja":"水です。","example_vi":"Là nước."}],
 "grammar":[],"quiz":{"id":"quiz","pass_min_correct":1,"questions":[{"id":"q1","type":"single_choice","prompt":"Chọn nghĩa",
 "level":"N3","skill":"reading","choices":{"A":"nước","B":"sông"},"correct_option_id":"A","explanation_vi":"Nghĩa của 水 là nước."}]}
 }'::jsonb,'{revision}',to_jsonb(v))
$$;

set local role anon;
do $test$
declare base uuid; dest uuid; water jsonb; old_note uuid; aid uuid; form jsonb; first_id uuid; q jsonb;
begin
 perform pg_temp.login(5);
 perform public.import_lessons(jsonb_build_array(pg_temp.package(1)));
 perform public.publish_lesson((select id from public.lesson_revisions where lesson_id='P0C-TEST'));
 perform pg_temp.login(1);
 insert into public.profiles default values;
 assert public.deck_library()#>>'{decks,0,name}'='Từ đã lưu';
 assert public.review_queue('{}')->>'limit'='10';
 base:=(public.deck_library()#>>'{decks,0,id}')::uuid;
 dest:=(public.change_deck('{"action":"create","name":"Quán ăn"}')->>'id')::uuid;
 perform public.change_deck(jsonb_build_object('action','rename','id',dest,'name','Món ăn'));
 aid:=public.start_lesson('P0C-TEST');
 water:=jsonb_build_object('deck',dest,'attempt',aid,'line','L1','sense','test-1','directions',array['ja']);
 old_note:=(public.save_note(water)->>'id')::uuid;
 water:=(water-'attempt')||'{"code":"P0C-TEST"}'::jsonb;
 assert public.save_note(water)=jsonb_build_object('id',old_note,'duplicate',true);
 assert public.save_note(water||'{"directions":["vi"]}'::jsonb)->>'added'='1';
 assert jsonb_array_length(public.deck_library()->'notes')=1;
 assert public.deck_library()#>>'{notes,0,examples,0,ja}'='水です。';
 assert public.deck_library()#>>'{notes,0,source}'='P0C-TEST';
 assert public.review_queue('{}')->>'total'='2';
 assert not (public.review_queue('{}')#>'{cards,0}') ?| array['gloss','reading','examples','back'];
 perform public.save_note(jsonb_build_object('id',old_note,'deck',dest,'surface','水','reading','みず',
  'gloss','nước uống','directions',array['ja','vi'],'example',jsonb_build_object('ja','水をください。')));
 assert public.review_queue('{}')->'cards' @> '[{"direction":"vi","front":"nước uống"}]';
 assert jsonb_array_length(public.deck_library()#>'{notes,0,examples}')=2;
 perform public.change_deck(jsonb_build_object('action','archive','id',dest));
 assert public.review_queue('{}')->>'total'='0';
 perform public.change_deck(jsonb_build_object('action','restore','id',dest));
 first_id:=(public.review_queue('{}')#>>'{cards,0,id}')::uuid;
 form:=jsonb_build_object('deck',base,'surface','生','reading','なま','gloss','Tươi  sống','directions',array['ja']);
 perform public.save_note(form);
 assert public.save_note(form||'{"gloss":" tươi sống "}'::jsonb)->>'duplicate'='true';
 assert public.save_note(form||'{"reading":"せい","directions":["ja","vi"]}'::jsonb)->>'added'='2';
 perform public.save_note(form||'{"surface":"山","reading":"やま","gloss":"núi"}'::jsonb);
 assert public.review_queue('{}')->>'total'='6';
 perform pg_temp.login(2);
 insert into public.profiles default values;
 assert public.review_queue('{}')->>'total'='0';
 assert not exists(select from public.cards where id=first_id);
 begin
  perform public.review_step(jsonb_build_object('card_id',first_id,'version',1));
  raise exception 'foreign reveal';
 exception when insufficient_privilege then null; end;
 begin
  perform public.save_note(form);
  raise exception 'foreign deck';
 exception when insufficient_privilege then null; end;
end $test$;
reset role;

-- Force two due, one future and three fresh cards.
with ordered as (
 select id,row_number() over(order by version desc,id) k from public.cards
 where owner_id='10000000-0000-4000-8000-000000000001'
)
update public.cards c set state=case k when 1 then 'relearning' else 'review' end,
 due_at=now()+case k when 1 then interval '-1 hour' when 2 then interval '-2 hours' else interval '1 day' end
 from ordered o where c.id=o.id and k<=3;
set local role anon;
do $test$
declare q jsonb; req jsonb; result jsonb; fresh jsonb; saved jsonb; dest text; base text;
 change_set jsonb:=jsonb_build_object('at',clock_timestamp(),'state','learning','before','{}'::jsonb,
  'after',jsonb_build_object('due',now()+interval '1 minute'),'parameters','{}'::jsonb,'library','fixture');
begin
 perform pg_temp.login(1);
 perform public.change_deck('{"action":"limit","limit":0}');
 assert public.review_queue('{}')->>'total'='2' and public.review_queue('{}')->>'waiting'='3';
 perform public.change_deck('{"action":"limit","limit":1}');
 q:=public.review_queue('{}');
 assert q->>'total'='3' and q#>>'{cards,0,state}'='relearning' and q#>>'{cards,1,state}'='review' and q#>>'{cards,2,state}'='new';
 assert jsonb_array_length(public.review_queue('{"limit":1}')->'cards')=1;
 fresh:=q#>'{cards,2}';
 req:=jsonb_build_object('card_id',fresh->>'id','version',0,'rating',1,'event_id','first');
 assert public.review_step(req-'event_id')?'answer' and public.review_queue('{}')->>'used'='0';
 begin
  perform public.review_step(req||jsonb_build_object('change',change_set));
  raise exception 'unsigned update';
 exception when insufficient_privilege then null; end;
 req:=req||jsonb_build_object('change',change_set,'issuer','temporary test issuer');
 begin
  perform public.review_step(req||'{"rating":5}'::jsonb);
  raise exception 'bad event';
 exception when check_violation then null; end;
 assert public.review_step(req-'change')?'schedule' and public.review_queue('{}')->>'used'='0';
 result:=public.review_step(req);
 assert result#>>'{result,version}'='1' and public.review_step(req)=result;
 assert public.review_step(req||'{"rating":2}'::jsonb)->>'conflict'='event';
 assert public.review_step(req||'{"event_id":"stale"}'::jsonb)->>'conflict'='version';
 assert public.review_queue('{}')->>'used'='1';
 perform public.change_deck('{"action":"limit","limit":0}');
 assert public.review_queue('{}')->>'total'='2';
 base:=public.deck_library()#>>'{decks,0,id}';
 dest:=public.deck_library()#>>'{decks,1,id}';
 saved:=public.review_queue('{}')->'cards';
 perform public.change_deck(jsonb_build_object('action','archive','id',dest));
 assert public.review_queue('{}')->>'total'='0';
 perform public.change_deck(jsonb_build_object('action','restore','id',dest));
 assert public.review_queue('{}')->'cards'=saved;
 perform public.change_deck(jsonb_build_object('action','delete','id',dest,'to',base));
 assert public.review_queue('{}')->>'total'='2' and jsonb_array_length(public.deck_library()->'decks')=1;
end $test$;
reset role;
update public.cards set due_at=now()-interval '1 minute' where id=(select card_id from hanami_private.review_log
 where owner_id='10000000-0000-4000-8000-000000000001' and event_id='first');
set local role anon;
do $test$
declare c jsonb:=public.review_queue('{}')#>'{cards,0}';
begin
 assert c->>'state'='learning' or c->>'state'='relearning';
 select x into strict c from jsonb_array_elements(public.review_queue('{}')->'cards') x where x->>'state'='learning';
 perform public.review_step(jsonb_build_object('card_id',c->>'id','version',1,'rating',3,'event_id','again',
  'issuer','temporary test issuer','change',jsonb_build_object('at',clock_timestamp(),'state','review','before','{}'::jsonb,
  'after',jsonb_build_object('due',now()+interval '1 day'),'parameters','{}'::jsonb,'library','fixture')));
 assert public.review_queue('{}')->>'used'='1';
end $test$;
reset role;
do $$ begin
 assert (select count(*)=2 and count(*) filter(where was_new)=1 and bool_and(local_day=(reviewed_at at time zone 'Asia/Ho_Chi_Minh')::date)
 from hanami_private.review_log where owner_id='10000000-0000-4000-8000-000000000001');
end $$;
select 'P0/C PASS' as result;
rollback;
