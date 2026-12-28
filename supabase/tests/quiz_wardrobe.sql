begin;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('wardrobe','UTF8')));
insert into hanami_private.accounts(firebase_uid,email) values ('cat','cat@example.invalid'),('fox','fox@example.invalid');
insert into hanami_private.sessions(token_hash,account_id)
  select sha256(convert_to(t,'UTF8')),a.id from (values('cat-a','cat'),('cat-b','cat'),('fox-a','fox')) x(t,u)
  join hanami_private.accounts a on a.firebase_uid=x.u;
set local role anon;
do $$
declare r jsonb; p jsonb:='{"issuer":"wardrobe","op":"read"}';
  s jsonb:='{"issuer":"wardrobe","op":"save","avatar":31679,"revision":0}';
begin
  if public.quiz_wardrobe(p)->>'error' is distinct from 'denied' then raise exception 'guest';end if;
  perform set_config('request.headers','{"x-hanami-session":"cat-a"}',true);
  if public.quiz_wardrobe(p)->>'avatar' is distinct from '0' then raise exception 'default';end if;
  if public.quiz_wardrobe(s||'{"issuer":"wrong"}')->>'error' is distinct from 'denied' then raise exception 'issuer';end if;
  if public.quiz_wardrobe(s||'{"user_id":"fox"}')->>'error' is distinct from 'invalid' then raise exception 'foreign';end if;
  if public.quiz_wardrobe(s||'{"avatar":54600}')->>'error' is distinct from 'invalid' then raise exception 'range';end if;
  if public.quiz_wardrobe(s||'{"revision":null}')->>'error' is distinct from 'invalid' then raise exception 'empty';end if;
  r:=public.quiz_wardrobe(s);
  if r-'progress' is distinct from '{"avatar":31679,"revision":1,"conflict":false}'::jsonb then raise exception 'save';end if;
  perform set_config('request.headers','{"x-hanami-session":"cat-b"}',true);
  if public.quiz_wardrobe(p) is distinct from r or public.quiz_wardrobe(s) is distinct from r then raise exception 'sync / duplicate';end if;
  if public.quiz_wardrobe(s||'{"avatar":3}') is distinct from (r||'{"conflict":true}') then raise exception 'stale';end if;
  if public.quiz_wardrobe(s||'{"avatar":3,"revision":1}')->>'revision' is distinct from '2' then raise exception 'newer';end if;
  perform set_config('request.headers','{"x-hanami-session":"fox-a"}',true);
  if public.quiz_wardrobe(p)->>'avatar' is distinct from '0' then raise exception 'leak';end if;
  if has_column_privilege('anon','hanami_private.accounts','quiz_look','UPDATE') then raise exception 'direct write';end if;
end $$;
rollback;
select 'QUIZ_WARDROBE PASS';
