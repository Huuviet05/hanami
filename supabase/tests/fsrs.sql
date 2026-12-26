begin;
set local plpgsql.check_asserts=on;
insert into hanami_private.accounts(id,firebase_uid,email)
 select ('60000000-0000-4000-8000-00000000000'||n)::uuid,'srs-'||n,'srs-'||n||'@example.invalid' from generate_series(1,2) n;
insert into public.profiles(user_id) select id from hanami_private.accounts where firebase_uid like 'srs-%';
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to('srs-device-'||n,'UTF8')),('60000000-0000-4000-8000-00000000000'||least(n,2))::uuid
 from generate_series(1,3) n;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('fixture','UTF8')))
 on conflict(singleton) do update set digest=excluded.digest;
create function pg_temp.device(n int) returns void language plpgsql as $$
begin perform set_config('request.headers',jsonb_build_object('x-hanami-session','srs-device-'||n)::text,true); end $$;
create function pg_temp.grade(req jsonb,snap jsonb) returns jsonb language sql as $$
 select public.review_step(req||jsonb_build_object('issuer','fixture','change',jsonb_build_object(
 'at',snap->'at','preset',snap->'preset','before','{}'::jsonb,'after',jsonb_build_object('due',now()-interval '1 second'),
 'state','review','library','test','parameters',jsonb_build_object('request_retention',(snap#>>'{preset,retention}')::numeric/100))))
$$;
set local role anon;
do $$
declare a text; b text; c text; foreign_id text; pid text; cfg jsonb; req jsonb; snap jsonb; orig jsonb;
 u jsonb; r jsonb; sibling jsonb; prior jsonb; new_grade jsonb; other jsonb;
begin
 assert not has_table_privilege('anon','hanami_private.review_presets','select');
 perform pg_temp.device(1);
 foreign_id:=public.deck_library()#>>'{decks,0,id}';
 perform pg_temp.device(2);
 a:=public.deck_library()#>>'{decks,0,id}';
 b:=public.change_deck('{"action":"create","name":"B"}')->>'id';
 c:=public.change_deck('{"action":"create","name":"C"}')->>'id';
 perform public.save_note(jsonb_build_object('deck',b,'surface','水','reading','みず','gloss','nước','directions',jsonb_build_array('ja','vi')));
 perform public.save_note(jsonb_build_object('deck',c,'surface','火','reading','ひ','gloss','lửa','directions',jsonb_build_array('ja')));
 orig:=public.review_queue(jsonb_build_object('deck_id',b))#>'{cards,0}';
 sibling:=public.review_queue(jsonb_build_object('deck_id',b))#>'{cards,1}';
 other:=public.review_queue(jsonb_build_object('deck_id',c))#>'{cards,0}';
 req:=jsonb_build_object('card_id',orig->>'id','version',0,'rating',1,'event_id','one');
 snap:=public.review_step(req);
 assert snap#>>'{preset,retention}'='90';
 cfg:=jsonb_build_object('action','create','name','AB','retention',90,'bury_siblings',true,
   'decks',jsonb_build_array(a,b),'revision',public.deck_library()->>'revision');
 begin
  perform public.save_review_preset(cfg||jsonb_build_object('decks',jsonb_build_array(foreign_id)));
  raise exception 'foreign deck';
 exception when insufficient_privilege then null; end;
 begin
  perform public.save_review_preset(cfg||'{"retention":98}');
  raise exception 'invalid retention';
 exception when check_violation then null; end;
 pid:=public.save_review_preset(cfg)->>'id';
 assert pid is not null;
 assert public.save_review_preset(cfg)?'conflict';
 perform public.save_review_preset(cfg||jsonb_build_object('revision',public.deck_library()->>'revision','name','C','decks',jsonb_build_array(c)));
 cfg:=cfg||jsonb_build_object('revision',public.deck_library()->>'revision','action','edit','id',pid,'version',1,'retention',92);
 assert public.save_review_preset(cfg)->>'id'=pid;
 assert public.save_review_preset(cfg)?'conflict';
 assert public.review_queue(jsonb_build_object('deck_id',b))#>'{cards,0}'=orig;
 assert pg_temp.grade(req,snap)->>'conflict'='preset';
 snap:=public.review_step(req);
 assert snap#>>'{preset,retention}'='92' and snap#>>'{preset,version}'='2';
 assert public.review_step(req||jsonb_build_object('card_id',other->>'id'))#>>'{preset,retention}'='90';
 r:=pg_temp.grade(req,snap);
 assert r#>>'{result,version}'='1' and public.review_step(req)=r;
 assert public.review_queue('{}')->>'used'='1';
 assert public.review_queue('{}')->>'waiting'='1';
 assert public.today_dashboard()#>>'{cards,total_queue}'='2';
 assert public.review_step(jsonb_build_object('card_id',sibling->>'id','version',0))?'conflict';
 assert public.card_history(req)#>>'{0,can_undo}'='true';
 u:=jsonb_build_object('card_id',orig->>'id','event_id','one','version',1,'request_id',gen_random_uuid());
 perform pg_temp.device(1);
 assert public.card_history(req)='[]' and public.undo_review(u)?'conflict';
 perform pg_temp.device(3);
 assert public.undo_review(u)?'conflict';
 perform pg_temp.device(2);
 r:=public.undo_review(u);
 assert r#>>'{result,version}'='2' and r#>>'{result,remaining}'='10' and r#>'{result,due_at}'=orig->'due_at';
 assert public.undo_review(u)=r and public.undo_review(u||jsonb_build_object('request_id',gen_random_uuid()))?'conflict';
 assert public.review_step(req)->>'conflict'='undone';
 assert public.review_queue('{}')->>'used'='0' and public.review_queue('{}')->>'waiting'='3';
 assert public.today_dashboard()#>>'{cards,new_used_today}'='0';
 assert public.skill_analytics('{"days":7}')#>>'{flashcards,reviews_in_range}'='0';
 assert public.card_history(req)#>>'{0,undone}'='true';
 assert public.card_history(jsonb_build_object('card_id',sibling->>'id'))='[]';
 assert public.review_step(req||'{"event_id":"stale"}')->>'conflict'='version';
 for i in 2..5 loop
   new_grade:=req||jsonb_build_object('version',i,'event_id','regrade-'||i);
   prior:=public.review_step(new_grade);
   if i=2 then assert prior->'schedule'='null'; end if;
   r:=pg_temp.grade(new_grade,prior);
   assert (r#>>'{result,leech}')::boolean=(i=5);
 end loop;
 assert public.review_queue('{}')->>'used'='1';
 assert public.skill_analytics('{"days":7}')#>>'{flashcards,reviews_in_range}'='4';
 u:=u||jsonb_build_object('version',6,'event_id','regrade-5','request_id',gen_random_uuid());
 perform pg_temp.device(3);
 new_grade:=req||'{"version":6,"event_id":"second-device","rating":3}';
 r:=pg_temp.grade(new_grade,public.review_step(new_grade));
 assert r#>>'{result,version}'='7';
 perform pg_temp.device(2);
 assert public.undo_review(u)->>'conflict'='version';
 assert public.suspend_card(req||'{"version":7,"suspended":true}')?'ok';
 assert public.today_dashboard()#>>'{cards,due_review}'='0';
 assert public.suspend_card(req||'{"version":8,"suspended":false}')?'ok';
 assert public.today_dashboard()#>>'{cards,due_review}'='1';
 assert public.review_step(req||'{"version":9,"event_id":"check"}')->'schedule'=prior->'schedule';
end $$;
reset role;
do $$ begin
 assert (select count(*)=1 from hanami_private.review_log where was_new and undone_at is null);
 assert (select bool_and(preset->>'retention'='92' and parameters->>'request_retention' like '0.92%')
   from hanami_private.review_log where event_id like 'regrade-%');
 update hanami_private.review_log set buried_until=now()-interval '1 second' where buried_card is not null;
 assert public.review_queue('{}')->>'waiting'='2';
end $$;
select 'FSRS PASS';
rollback;
