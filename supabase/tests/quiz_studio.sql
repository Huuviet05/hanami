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
 b jsonb:='{"title":"a","level":"N5","rights":true,"questions":[{"correct":1}]}';
 rec jsonb;
begin
 begin perform public.quiz_studio('{"action":"catalog"}');raise exception 'missing issuer';exception when insufficient_privilege then null;end;
 begin perform * from hanami_private.quiz_sets;raise exception 'direct read';exception when insufficient_privilege then null;end;
 perform set_config('request.headers','{"x-hanami-session":"studio-1"}',true);
 rec:=public.quiz_studio(a||jsonb_build_object('action','save','body',b));
 if rec->>'id' is null then raise exception 'save';end if;
 a:=a||rec;
 perform public.quiz_studio(a||'{"action":"submit","revision":1}');
 if public.quiz_studio(a||'{"action":"approve","revision":2}')->>'error' is distinct from 'denied' then raise exception 'self publish';end if;
 if public.quiz_studio(a||'{"action":"save","revision":1}')->>'error' is distinct from 'changed' then raise exception 'stale save';end if;
 perform set_config('request.headers','{"x-hanami-session":"studio-2"}',true);
 if public.quiz_studio(a||'{"action":"edit"}')->>'error' is distinct from 'denied' then raise exception 'other draft';end if;
 if public.quiz_studio(a||'{"action":"published"}')->>'error' is distinct from 'missing' then raise exception 'before approval';end if;
 perform set_config('request.headers','{"x-hanami-session":"studio-3"}',true);
 perform public.quiz_studio(a||'{"action":"approve","revision":2}');
 perform set_config('request.headers','{"x-hanami-session":"studio-1"}',true);
 perform public.quiz_studio(a||jsonb_build_object('action','save','revision',3,'body',b||'{"title":"changed"}'));
 perform set_config('request.headers','{}',true);
 rec:=public.quiz_studio(a||'{"action":"catalog"}');
 if rec#>>'{public,0,title}' is distinct from 'a' or rec::text like '%correct%' or rec->'mine'<>'[]' then raise exception 'public leak';end if;
 perform set_config('request.headers','{"x-hanami-session":"studio-1"}',true);
 perform public.quiz_studio(a||'{"action":"withdraw","revision":4}');
 if public.quiz_studio(a||'{"action":"published"}')->>'error' is distinct from 'missing' then raise exception 'withdraw';end if;
end $$;
reset role;
insert into hanami_private.live_rooms(pin,owner_key,game) values('01234512',repeat('c',64),'{"phase":"playing"}');
select set_config('request.headers','{"x-hanami-session":"studio-1"}',true);
update hanami_private.live_rooms set game='{"phase":"finished","matchId":"90000000-1111-4000-8000-000000000000",
 "players":[{"status":"in","key":"hidden","name":"A"},{"status":"out","name":"removed"}]}' where pin='01234512';
set local role anon;
do $$ declare q jsonb:='{"action":"report","id":"90000000-1111-4000-8000-000000000000","issuer":"studio-test"}';
 r jsonb;
begin
 r:=public.quiz_studio(q);
 if r#>>'{snapshot,players,0,name}' is distinct from 'A' or r::text like '%hidden%' or r::text like '%removed%' then raise exception 'report leak';end if;
 perform set_config('request.headers','{"x-hanami-session":"studio-2"}',true);
 if public.quiz_studio(q)->>'error' is distinct from 'missing' then raise exception 'foreign report';end if;
end $$;
rollback;
select 'QUIZ_STUDIO PASS';
