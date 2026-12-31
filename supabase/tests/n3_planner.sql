begin;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('planner','UTF8')));
insert into hanami_private.accounts(firebase_uid,email) values ('plan-a','pa@example.invalid'),('plan-b','pb@example.invalid');
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid in ('plan-a','plan-b');
insert into public.profiles(user_id,timezone) select id,'Asia/Tokyo' from hanami_private.accounts where firebase_uid in ('plan-a','plan-b');
set local role anon;
do $$
declare p jsonb:='{"issuer":"planner","op":"read"}'; q jsonb; r jsonb;
 t date:=(now() at time zone 'Asia/Tokyo')::date;
begin
 if has_table_privilege('anon','hanami_private.n3_plans','SELECT') or public.n3_planner(p)->>'error' is distinct from 'denied'
   then raise exception 'access';end if;
 perform set_config('request.headers','{"x-hanami-session":"plan-a"}',true);
 if public.n3_planner(p-'issuer')->>'error' is distinct from 'denied' then raise exception 'issuer';end if;
 r:=public.n3_planner(p);
 if r->>'today' is distinct from t::text or r->>'revision' is distinct from '0' then raise exception 'read %',r;end if;
 q:=p||jsonb_build_object('op','save','today',t,'revision',0,'target',t+10,'minutes',15,'skip',false,'weekdays',array[5,1,7]);
 if public.n3_planner(q||jsonb_build_object('target',t-1))->>'error' is distinct from 'invalid'
 or public.n3_planner(q||jsonb_build_object('target',t))->>'error' is distinct from 'invalid'
 or public.n3_planner(q||'{"weekdays":[]}')->>'error' is distinct from 'invalid'
 or public.n3_planner(q||'{"minutes":0}')->>'error' is distinct from 'invalid'
 or public.n3_planner(q||'{"weekdays":[1,1]}')->>'error' is distinct from 'invalid'
 or public.n3_planner(q||'{"weekdays":[8]}')->>'error' is distinct from 'invalid'
 or public.n3_planner(q||jsonb_build_object('today',t-1))->>'error' is distinct from 'conflict' then raise exception 'validation';end if;
 r:=public.n3_planner(q);
 if r#>'{goal,weekdays}' is distinct from '[1,5,7]'::jsonb or r->>'revision' is distinct from '1' then raise exception 'create %',r;end if;
 if public.n3_planner(q)->>'error' is distinct from 'conflict' then raise exception 'replay';end if;
 perform set_config('request.headers','{"x-hanami-session":"plan-b"}',true);
 if public.n3_planner(p)->>'goal' is not null then raise exception 'foreign';end if;
 perform set_config('request.headers','{"x-hanami-session":"plan-a"}',true);
 r:=public.n3_planner(q||'{"revision":1,"skip":true}');
 if r#>>'{goal,skip}' is distinct from 'true' then raise exception 'defer %',r;end if;
 r:=public.n3_planner(q||'{"revision":2,"op":"stop"}');
 if r->>'goal' is not null or r->>'revision' is distinct from '3' then raise exception 'stop';end if;
end $$;
reset role;
delete from hanami_private.accounts where firebase_uid='plan-a';
do $$begin if exists(select from hanami_private.n3_plans) then raise exception 'orphan';end if;end $$;
rollback;
select 'N3_PLANNER PASS';
