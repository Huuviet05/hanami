begin;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('exam','UTF8')));
insert into hanami_private.accounts(firebase_uid,email) values ('exam-a','a@example.invalid'),('exam-b','b@example.invalid');
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid in ('exam-a','exam-b');
insert into hanami_private.resource_rights(resource,version,origin,provenance,reviewer,evidence,scope,credit)
 values('jlpt-n3-periods',1,'fixture','licensed','test','test','study','test');
insert into storage.objects(bucket_id,name,metadata) select 'n3-sessions',i::text,'{"size":5}' from generate_series(1,28)i;
set local role anon;
do $$
declare
 start jsonb:=jsonb_build_object('issuer','exam','op','start','speaker',true,'period','2024-12',
  'solution',array_fill(2,array[101]),'choices',array_fill(4,array[101]),'assets',
  (select jsonb_object_agg(i::text,5) from generate_series(1,28)i));
 r jsonb; p jsonb; d text;
begin
 if has_function_privilege('anon','hanami_private.n3_exam_core(jsonb)','execute') then raise exception 'core exposed';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 if public.n3_exam(start||'{"edition":3}')->>'error' is distinct from 'denied' then raise exception 'unreleased';end if;
 r:=public.n3_exam(start);
 if r->>'edition' is distinct from '1' or r?'key' then raise exception 'old version';end if;
 perform set_config('test.old',r->>'id',true);
 perform set_config('test.start',start::text,true);
end $$;
reset role;
insert into hanami_private.resource_rights(resource,version,origin,provenance,reviewer,evidence,scope,credit)
 values('jlpt-n3-periods',3,'fixture','licensed','test','test','study','test');
set local role anon;
do $$
declare
 proof text:=encode(sha256(convert_to('n3-read-v3','UTF8')||sha256(convert_to('exam','UTF8'))),'hex');
 start jsonb:=current_setting('test.start')::jsonb;
 r jsonb; p jsonb;
begin
 if hanami_private.n3_errata_object(false) then raise exception 'missing proof';end if;
 perform set_config('request.headers',jsonb_build_object('x-hanami-n3',proof)::text,true);
 if hanami_private.n3_errata_object(false) then raise exception 'guest';end if;
 perform set_config('request.headers',jsonb_build_object('x-hanami-session','exam-b','x-hanami-n3',proof)::text,true);
 if not hanami_private.n3_errata_object(false) or hanami_private.n3_errata_object(true) then raise exception 'proof';end if;
 if public.n3_exam(start||'{"edition":4}')->>'error' is distinct from 'invalid' then raise exception 'unknown';end if;
 r:=public.n3_exam(start||'{"edition":3}');
 if r->>'edition' is distinct from '3' or r?'key' then raise exception 'new %',r;end if;
 p:=jsonb_build_object('issuer','exam','id',r->>'id','op','read');
 if public.n3_exam(p||'{"edition":1}')->>'edition' is distinct from '3' then raise exception 'downgrade';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 if public.n3_exam(p)->>'error' is distinct from 'missing' then raise exception 'other owner';end if;
 if public.n3_exam(p||jsonb_build_object('id',current_setting('test.old'),'edition',3))->>'edition' is distinct from '1'
  then raise exception 'old paper changed';end if;
end $$;
rollback;
select 'N3_ERRATA PASS';
