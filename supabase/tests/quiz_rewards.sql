begin;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('xp','UTF8')));
insert into hanami_private.accounts(firebase_uid,email) values('xp-a','a@xp.invalid'),('xp-b','b@xp.invalid');
insert into hanami_private.sessions(token_hash,account_id)
  select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid in ('xp-a','xp-b');
set local role anon;
select set_config('request.headers','{"x-hanami-session":"xp-a"}',true);
do $$
begin
  if has_table_privilege('anon','hanami_private.quiz_xp','select') or
    has_function_privilege('anon','hanami_private.award_quiz(uuid,text,uuid,int,timestamptz)','execute')
    then raise exception 'privilege';end if;
  if public.quiz_wardrobe('{"issuer":"xp","op":"save","avatar":31680,"revision":0}')->>'error' is distinct from 'locked'
    then raise exception 'not earned';end if;
end $$;
reset role;
do $$
declare
  who uuid:=(select id from hanami_private.accounts where firebase_uid='xp-a');
  other_id uuid:=(select id from hanami_private.accounts where firebase_uid='xp-b');
  e uuid:=gen_random_uuid(); d timestamptz:='2026-12-28 16:59:00+00'; q jsonb;
begin
  if exists(select from generate_series(0,54599) i where (hanami_private.quiz_look_cost(i)=0)<>(i<31680)) then raise exception 'legacy';end if;
  perform hanami_private.award_quiz(who,'live',e,2,d);
  perform hanami_private.award_quiz(who,'live',e,100,d);
  q:=hanami_private.quiz_progress(who,'live',e);
  if q->>'xp'<>'19' or q#>>'{event,gain}'<>'19' then raise exception 'duplicate';end if;
  perform hanami_private.award_quiz(who,'solo',gen_random_uuid(),3,d);
  perform hanami_private.award_quiz(who,'solo',gen_random_uuid(),10,d) from generate_series(1,7);
  if (select sum(xp) from hanami_private.quiz_xp where owner_id=who)<>125 then raise exception 'cap';end if;
  perform hanami_private.award_quiz(who,'classic',gen_random_uuid(),1,d+interval '2 minutes');
  perform hanami_private.award_quiz(who,'live',gen_random_uuid(),1,d+interval '2 days');
  perform hanami_private.award_quiz(who,'live',gen_random_uuid(),1,d+interval '3 days');
  if (select count(*) from hanami_private.quiz_xp where owner_id=who and three_days)<>1 or
     (select count(*) from hanami_private.quiz_xp where owner_id=who and first_play)<>4 then raise exception 'mission dates';end if;
  perform hanami_private.award_quiz(who,'solo',gen_random_uuid(),10,d+interval '7 days') from generate_series(1,5);
  if (select count(*) from hanami_private.quiz_xp where owner_id=who and three_days)<>1 then raise exception 'week boundary';end if;
  perform hanami_private.award_quiz(who,'solo',gen_random_uuid(),10,d+interval '8 days');
  if hanami_private.quiz_progress(other_id,'live',e)->>'event' is not null then raise exception 'privacy';end if;
  insert into hanami_private.quiz_runs(owner_id,id,source,title,total) values(other_id,e,'deck:test','Test',1);
  insert into hanami_private.quiz_run_answers values(other_id,e,0,'{"outcome":"blank"}');
  update hanami_private.quiz_runs set finished_at=now(),answered=1 where owner_id=other_id and id=e;
  if exists(select from hanami_private.quiz_xp where owner_id=other_id) then raise exception 'blank';end if;
  if hanami_private.quiz_look_cost(54599)<>380 then raise exception 'mixed';end if;
end $$;
set local role anon;
do $$
begin
  if public.quiz_wardrobe('{"issuer":"xp","op":"save","avatar":54599,"revision":0}')->>'avatar' is distinct from '54599'
    then raise exception 'earned';end if;
  perform set_config('request.headers','{"x-hanami-session":"xp-b"}',true);
  if public.quiz_wardrobe('{"issuer":"xp","op":"read"}')#>>'{progress,xp}' is distinct from '0'
    then raise exception 'foreign xp';end if;
end $$;
do $solo$
declare
  p jsonb:=jsonb_build_object('id',gen_random_uuid(),'issuer','xp','source','deck:quiz','title','色','total',1,
    'turn',0,'op','answer','item','{"outcome":"correct"}'::jsonb);
  r jsonb;
begin
  perform public.quiz_journal(p);
  perform public.quiz_journal(p);
  perform public.quiz_journal(p||jsonb_build_object('id',gen_random_uuid(),'source','studio:quiz:1:true'));
  r:=public.quiz_wardrobe(jsonb_build_object('issuer','xp','op','progress','event',p->>'id','kind','solo'));
  if r->>'xp' is distinct from '17' or r#>>'{event,gain}' is distinct from '17' then raise exception 'solo or draft';end if;
  perform set_config('request.headers','{"x-hanami-session":"xp-a"}',true);
  if public.quiz_wardrobe(jsonb_build_object('issuer','xp','op','progress','event',p->>'id','kind','solo'))->>'event' is not null
    then raise exception 'not owner';end if;
end $solo$;
reset role;
delete from hanami_private.accounts where firebase_uid in ('xp-a','xp-b');
rollback;
select 'QUIZ_REWARDS PASS';
