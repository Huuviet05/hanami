begin;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('exam','UTF8')));
insert into hanami_private.accounts(firebase_uid,email) values ('exam-a','a@example.invalid'),('exam-b','b@example.invalid');
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid in ('exam-a','exam-b');
insert into hanami_private.resource_rights(resource,version,origin,provenance,reviewer,evidence,scope,credit)
 values('jlpt-n3-periods',1,'fixture','licensed','test','test','study','test');
insert into storage.objects(bucket_id,name,metadata) select 'n3-sessions',i::text,'{"size":5}' from generate_series(1,28)i;
insert into hanami_private.resource_rights(resource,version,origin,provenance,reviewer,evidence,scope,credit)
 values('jlpt-n3-periods',2,'fixture','licensed','test','test','study','test');
set local role anon;
do $$
declare
 p jsonb:='{"period":"2020-12","subject":"R"}';
 a jsonb:='{"at":4,"marks":[0,0,1,2,0,0,0,0,0,0,0,0,0,0,0,0],"revision":0}';
 v jsonb:='{"edition":4}';
begin
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 if public.n3_progress(p||a)->>'revision' is distinct from '1' or
    public.n3_progress(p||v)->>'error' is distinct from 'denied' then raise exception 'legacy';end if;
end $$;
reset role;
insert into hanami_private.resource_rights(resource,version,origin,provenance,reviewer,evidence,scope,credit)
 values('jlpt-n3-periods',4,'fixture','licensed','test','test','study','test');
set local role anon;
do $$
declare
 p jsonb:='{"period":"2020-12","subject":"R"}';
 a jsonb:='{"at":8,"marks":[0,0,3,2,0,0,0,0,0,0,0,0,0,0,0,0],"revision":0}';
 v jsonb:='{"edition":4}';
 proof text:=encode(sha256(convert_to('n3-read-v4','UTF8')||sha256(convert_to('exam','UTF8'))),'hex');
 start jsonb:=jsonb_build_object('issuer','exam','op','start','speaker',true,'period','2020-12',
  'solution',array_fill(2,array[101]),'choices',array_fill(4,array[101]),'assets',
  (select jsonb_object_agg(i::text,5) from generate_series(1,28)i));
 r jsonb;
begin

 perform set_config('request.headers',jsonb_build_object('x-hanami-n3',proof)::text,true);
 if hanami_private.n3_reading_object(false) then raise exception 'guest';end if;
 perform set_config('request.headers',jsonb_build_object('x-hanami-session','exam-a','x-hanami-n3',proof)::text,true);
 if not hanami_private.n3_reading_object(false) or hanami_private.n3_reading_object(true) then raise exception 'proof';end if;
 if public.n3_progress(p||v)->>'revision' is distinct from '0' or
    public.n3_progress(p||v||a)->>'revision' is distinct from '1' or
    public.n3_progress(p||v||a||'{"at":9}')->>'error' is distinct from 'conflict' or
    public.n3_progress(p||v||'{"subject":"G"}')->>'error' is distinct from 'invalid' or
    public.n3_progress(p)->>'at' is distinct from '4' or
    public.n3_progress(p||v)->>'at' is distinct from '8' then raise exception 'draft';end if;
 r:=public.n3_exam(start||v);
 if r->>'edition' is distinct from '4' or r?'key' then raise exception 'edition %',r;end if;
 if public.n3_exam(jsonb_build_object('op','read','id',r->>'id','issuer','exam','edition',1))->>'edition'
    is distinct from '4' then raise exception 'downgrade';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-b"}',true);
 if public.n3_progress(p||v)->>'revision' is distinct from '0' then raise exception 'owner';end if;
 r:=public.n3_exam(start);
 if r->>'edition' is distinct from '1' then raise exception 'old exam';end if;
end $$;
rollback;
select 'N3_READING PASS';
