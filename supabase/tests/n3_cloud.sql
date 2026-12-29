begin;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('n3','UTF8')));
insert into hanami_private.accounts(firebase_uid,email) values ('n3a','a@example.invalid'),('n3b','b@example.invalid');
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(t,'UTF8')),a.id from (values('alice','n3a'),('phone','n3a'),('bob','n3b')) x(t,u)
 join hanami_private.accounts a on a.firebase_uid=x.u;
insert into hanami_private.resource_rights(resource,version,origin,provenance,reviewer,evidence,scope,expires_at,credit)
 values('jlpt-n3-periods',1,'test','licensed','test','test','private',now()+interval '1 hour','fixture');
grant usage on schema storage to anon;
grant select, insert on storage.objects to anon;
set local role anon;
select set_config('request.headers',jsonb_build_object('x-hanami-n3',encode(sha256(convert_to('n3-stage-v1','UTF8')||sha256(convert_to('n3','UTF8'))),'hex'))::text,true);
insert into storage.objects(bucket_id,name) values('n3-sessions',repeat('f',64)||'.bin');
reset role;
update hanami_private.resource_rights set scope='study' where resource='jlpt-n3-periods';
set local role anon;
do $$
declare p jsonb:='{"period":"2026-07","subject":"R"}';
 d jsonb:='{"revision":0,"at":2,"marks":[1,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0]}';
begin
 if exists(select from storage.objects where bucket_id='n3-sessions') or public.n3_progress('{}')->>'error' is distinct from 'denied' then raise exception 'stage or guest'; end if;
 perform set_config('request.headers','{"x-hanami-session":"alice"}',true);
 if exists(select from storage.objects where bucket_id='n3-sessions') then raise exception 'direct'; end if;
 if public.n3_progress(p||d)->>'revision' is distinct from '1' then raise exception 'create'; end if;
 perform set_config('request.headers','{"x-hanami-session":"phone"}',true);
 if public.n3_progress(p) is distinct from (d||'{"revision":1}') or public.n3_progress('{}')->>'period' is distinct from '2026-07' then raise exception 'resume'; end if;
 if public.n3_progress(p||d||'{"at":3}')->>'error' is distinct from 'conflict' then raise exception 'stale';end if;
 if public.n3_progress(p||d||'{"at":3,"revision":1}')->>'revision' is distinct from '2' then raise exception 'update';end if;
 if public.n3_progress(p||d||'{"at":16}')->>'error' is distinct from 'invalid'
  or public.n3_progress(p||d||'{"subject":"V"}')->>'error' is distinct from 'invalid'
  or public.n3_progress(p||d||'{"owner_id":null}')->>'error' is distinct from 'invalid' then raise exception 'bounds'; end if;
 perform set_config('request.headers',jsonb_build_object('x-hanami-session','bob','x-hanami-n3',encode(sha256(convert_to('n3-read-v1','UTF8')||sha256(convert_to('n3','UTF8'))),'hex'))::text,true);
 if public.n3_progress(p)->>'revision' is distinct from '0' or not exists(select from storage.objects where bucket_id='n3-sessions') then raise exception 'isolation';end if;
end $$;
reset role;
update hanami_private.resource_rights set scope='withdrawn' where resource='jlpt-n3-periods';
set local role anon;
do $$ begin
 if exists(select from storage.objects where bucket_id='n3-sessions') or public.n3_progress('{}')->>'error' is distinct from 'denied' then raise exception 'withdraw'; end if;
end $$;
rollback;
select 'N3_CLOUD PASS';
