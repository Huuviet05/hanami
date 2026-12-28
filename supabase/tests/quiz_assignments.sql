begin;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('studio-test','UTF8')));
insert into hanami_private.accounts(id,firebase_uid,email)
select ('63000000-0000-4000-8000-00000000000'||n)::uuid,'studio-'||n,'studio-'||n||'@example.invalid' from generate_series(1,3) n;
insert into hanami_private.sessions(token_hash,account_id)
select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid like 'studio-%';
insert into hanami_private.staff(user_id,role) select id,'admin' from hanami_private.accounts where firebase_uid='studio-3';
set local role anon;
do $$
declare
  a jsonb:='{"issuer":"studio-test"}';
  start jsonb:='{"op":"create","hours":24,"quiz":{"title":"test","cards":[{"correct":2}]}}';
  rec jsonb;
  item jsonb;
begin
  begin perform public.quiz_assignment('{"op":"list"}');raise exception 'missing issuer';exception when insufficient_privilege then null;end;
  begin perform * from hanami_private.quiz_assignments;raise exception 'direct read';exception when insufficient_privilege then null;end;
  if public.quiz_assignment(a||start)->>'error' is distinct from 'signin' then raise exception 'guest create'; end if;
  perform set_config('request.headers','{"x-hanami-session":"studio-1"}',true);
  if public.quiz_assignment(a||start||'{"hours":200}')->>'error' is distinct from 'invalid' then raise exception 'hours'; end if;
  rec:=public.quiz_assignment(a||start);
  if rec->>'host' is distinct from 'true' or (rec->>'end')::bigint-(rec->>'now')::bigint not between 86398000 and 86400000 then raise exception 'create';end if;
  item:=a||jsonb_build_object('op','write','id',rec->>'id','revision',rec->>'revision','players','[{"name":"test"}]'::jsonb);
  if public.quiz_assignment(item)->>'error' is distinct from 'denied' then raise exception 'host submit';end if;
  perform set_config('request.headers','{"x-hanami-session":"studio-2"}',true);
  if public.quiz_assignment(a||'{"op":"list"}')->'items' is distinct from '[]'::jsonb then raise exception 'wrong list';end if;
  if public.quiz_assignment(item||'{"op":"close"}')->>'error' is distinct from 'denied' then raise exception 'wrong close'; end if;
  rec:=public.quiz_assignment(item);
  if rec->>'host' is distinct from 'false' or rec->'players' is distinct from item->'players' then raise exception 'write';end if;
  if public.quiz_assignment(item)->>'error' is distinct from 'conflict' then raise exception 'stale';end if;
  perform set_config('request.headers','{"x-hanami-session":"studio-1"}',true);
  perform public.quiz_assignment(item||'{"op":"close"}');
  perform set_config('request.headers','{}',true);
  rec:=public.quiz_assignment(item||'{"players":[]}');
  if rec->'players' is distinct from item->'players' or (rec->>'end')::bigint>(rec->>'now')::bigint then raise exception 'late';end if;
end $$;
rollback;
select 'QUIZ_ASSIGNMENTS PASS';
