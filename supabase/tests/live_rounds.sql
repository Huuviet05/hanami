begin;
insert into hanami_private.session_issuer(digest) values (sha256(convert_to('round-test','UTF8')));
insert into hanami_private.live_rooms(pin,owner_key,game)
select '71000000',repeat('a',64),jsonb_build_object('host',repeat('a',64),'phase','playing','turn',187,
  'start',floor(extract(epoch from now())*1000)-1000,'end',floor(extract(epoch from now())*1000)+60000,
  'players',jsonb_build_array(jsonb_build_object('key',repeat('b',64),'status','in','marks','[{}]'::jsonb)),
  'cards',(select jsonb_agg(jsonb_build_object('question',jsonb_build_object('options',array['A','B']),'correct',0))
             from generate_series(1,188)));
update hanami_private.live_rooms set expires_at=clock_timestamp()+interval '5 minutes' where pin='71000000';
set local role anon;
do $round$
declare
  p jsonb :=jsonb_build_object('issuer','round-test','key',repeat('b',64),'pin','71000000');
  answer jsonb :=p||'{"op":"answer","turn":187,"choice":1}';
  r jsonb;
  before jsonb;
begin
  begin perform public.live_quiz(answer-'issuer'); raise exception 'issuer';exception when insufficient_privilege then null; end;
  before:=public.live_quiz(p||'{"op":"load"}');
  if jsonb_array_length(before#>'{game,cards}') is distinct from 188 then raise exception 'load';end if;
  if public.live_quiz(answer||jsonb_build_object('key',repeat('d',64)))->>'error' is distinct from 'needJoin'
    then raise exception 'unknown player';end if;
  if public.live_quiz(answer||'{"turn":186}')->>'error' is distinct from 'changed'
     or public.live_quiz(answer||'{"choice":2}')->>'error' is distinct from 'invalid'
    then raise exception 'wrong turn or option';end if;
  r:=public.live_quiz(answer);
  if jsonb_array_length(r#>'{game,cards}') is distinct from 1 or r->>'count' is distinct from '188'
      or (r#>'{game,players,0}') ? 'marks' or r->>'revision'=before->>'revision'
    then raise exception 'projection';end if;
  if r->'picks' is distinct from public.live_quiz(answer||'{"choice":0}')->'picks'
    or r->'picks'->repeat('b',64)->>0 is distinct from '1' then raise exception 'duplicate';end if;
  if public.live_quiz(p||jsonb_build_object('op','write','game',before->'game','revision',before->'revision'))->>'error'
      is distinct from 'conflict' then raise exception 'stale host overwrite';end if;
  perform public.live_quiz(p||jsonb_build_object('op','write','game',before->'game','revision',r->'revision'));
  if public.live_quiz(p||'{"op":"watch"}')->'picks' is distinct from '{}'::jsonb then raise exception 'stale buffer';end if;
end $round$;
reset role;
do $time$
begin
 if (select expires_at from hanami_private.live_rooms where pin='71000000')<clock_timestamp()+interval '119 minutes'
   then raise exception 'active game not extended'; end if;
 update hanami_private.live_rooms set game=game||'{"end":1}' where pin='71000000';
 if public.live_quiz(jsonb_build_object('issuer','round-test','op','answer','pin','71000000','turn',187,
   'key',repeat('b',64),'choice',1))->'picks' is distinct from '{}'::jsonb then raise exception 'late pick';end if;
end $time$;
rollback;
select 'LIVE_ROUNDS PASS';
