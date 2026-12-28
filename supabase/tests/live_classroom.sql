begin;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('academy','UTF8')));
insert into hanami_private.accounts(firebase_uid,email) values('academy','academy@example.invalid');
insert into hanami_private.sessions(token_hash,account_id) select sha256(convert_to('academy','UTF8')),id
 from hanami_private.accounts where firebase_uid='academy';
set local role anon;
do $test$
declare
  id uuid:=gen_random_uuid();
  seat uuid:=gen_random_uuid();
  p jsonb:=jsonb_build_object('issuer','academy','key',repeat('a',64),'pin','73737373','match',id);
  g jsonb:=jsonb_build_object('phase','playing','matchId',id,'host',repeat('a',64),'title','Quiz','turn',0,
    'players',jsonb_build_array(jsonb_build_object('id',seat,'name','An','key',repeat('a',64),'status','in','right',1,
    'marks','[{"choice":5,"elapsed":2000,"activeMs":1050}]'::jsonb)),
    'start',floor(extract(epoch from now())*1000)-4000,'end',floor(extract(epoch from now())*1000)+22000,
    'cards','[{"question":{"prompts":["A"],"options":["a","b","c","d"],"kind":"multi"},"correct":5},
      {"question":{"prompts":["B"],"options":["yes","no"],"kind":"boolean"},"correct":0}]'::jsonb);
  answer jsonb:=p||'{"op":"answer","turn":0,"choice":5,"activeMs":2000}';
  r jsonb;
  report jsonb;
begin
  perform set_config('request.headers','{"x-hanami-session":"academy"}',true);
  begin perform public.live_quiz((p-'issuer')||'{"op":"rooms"}');raise exception 'issuer';exception when insufficient_privilege then null;end;
  r:=public.live_quiz(p||jsonb_build_object('op','create','game',g||'{"pausedAt":100}'));
  if public.live_quiz(answer)->>'error' is distinct from 'changed' then raise exception 'paused';end if;
  if public.live_quiz(p||'{"op":"save-result"}') ? 'saved' then raise exception 'early';end if;
  if public.live_quiz(p||'{"op":"rooms"}')#>>'{rooms,0,pin}' is distinct from p->>'pin' then raise exception 'missing room';end if;
  r:=public.live_quiz(p||jsonb_build_object('op','write','revision',r->'revision','game',g||'{"sealed":true}'));
  if public.live_quiz(answer)->>'error' is distinct from 'changed' then raise exception 'sealed';end if;
  r:=public.live_quiz(p||jsonb_build_object('op','write','revision',r->'revision','game',g));
  r:=public.live_quiz(answer);
  if r->'picks'->repeat('a',64)->>2 is distinct from '2000' then raise exception 'timing';end if;
  r:=public.live_quiz(p||jsonb_build_object('op','write','revision',r->'revision','game',g||'{"phase":"finished"}'));
  r:=public.live_quiz(p||jsonb_build_object('op','write','revision',r->'revision','game',g||'{"phase":"finished","review":1}'));
  if public.live_quiz(p||'{"op":"signal"}') is distinct from '{"review":1}'::jsonb then raise exception 'projection';end if;
  if public.live_quiz(p||jsonb_build_object('op','signal','key',repeat('d',64)))->>'error' is distinct from 'denied' then raise exception 'leak';end if;
  if public.live_quiz(p||'{"op":"save-result"}')->>'saved' is distinct from seat::text then raise exception 'save';end if;
  perform public.live_quiz(p||'{"op":"save-result"}');
  report:=public.quiz_journal(jsonb_build_object('op','read','issuer','academy','id',seat));
  if report#>'{items,0,selected}' is distinct from '[0,2]'::jsonb or report#>>'{items,1,outcome}' is distinct from 'blank'
     or report#>>'{items,0,ms}' is distinct from '1050' then raise exception 'private answers';end if;
end $test$;
rollback;
select 'LIVE_CLASSROOM PASS';
