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
 if public.n3_exam(start)->>'error' is distinct from 'denied' then raise exception 'guest';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 if public.n3_exam(start-'speaker')->>'error' is distinct from 'invalid'
   or public.n3_exam(start-'issuer')->>'error' is distinct from 'denied'
   or public.n3_exam(start||'{"period":"2015-07"}')->>'error' is distinct from 'invalid'
   or public.n3_exam(start||'{"assets":{}}')->>'error' is distinct from 'missing' then raise exception 'preflight';end if;
 r:=public.n3_exam(start);
 if r?'key' or r->>'stage' is distinct from '0' or public.n3_exam(start)->>'error' is distinct from 'conflict' then raise exception 'start %',r;end if;
 d:=r->>'deadline';
 p:=jsonb_build_object('issuer','exam','id',r->>'id','op','read');
 if public.n3_exam(p)->>'deadline' is distinct from d then raise exception 'reset';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-b"}',true);
 if public.n3_exam(p)->>'error' is distinct from 'missing' then raise exception 'owner';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 r:=public.n3_exam(p||jsonb_build_object('op','save','revision',1,'marks',array_fill(2,array[35]),'flags',array[1],'pos',4));
 if r->>'revision' is distinct from '2' or r?'key' then raise exception 'save %',r;end if;
 if public.n3_exam(p||'{"op":"finish","revision":1}')->>'error' is distinct from 'conflict' then raise exception 'race';end if;
 perform set_config('test.exam',p::text,true);
end $$;
reset role;
update hanami_private.n3_exams set deadline=now()-interval '1 second',started_at=now()-interval '1801 seconds';
set local role anon;
do $$
declare p jsonb:=current_setting('test.exam')::jsonb; r jsonb;
begin
 r:=public.n3_exam(p||'{"op":"save","revision":2,"marks":[],"pos":1}');
 if r->>'status' is distinct from 'break' or r?'key' or r#>>'{elapsed,0}' is distinct from '1800' then raise exception 'timeout %',r;end if;
 r:=public.n3_exam(p||'{"op":"next","revision":3}');
 if r->>'pos' is distinct from '35' or r?'key' then raise exception 'part 2';end if;
 r:=public.n3_exam(p||'{"op":"finish","revision":4}');
 if r?'key' then raise exception 'key exposed';end if;
 r:=public.n3_exam(p||'{"op":"next","revision":5}');
 if r->>'pos' is distinct from '73' then raise exception 'listen';end if;
 r:=public.n3_exam(p||'{"op":"advance","revision":6}');
 if r->>'played' is distinct from '1' or r?'key' then raise exception 'track';end if;
 r:=public.n3_exam(p||'{"op":"finish","revision":7}');
 if r->>'score' is distinct from '35' or jsonb_array_length(r->'key')<>101 then raise exception 'grade';end if;
 if public.n3_exam(p||'{"op":"save","revision":8}')->>'error' is distinct from 'missing' then raise exception 'immutable';end if;
 if public.n3_exam(p||'{"op":"list"}')#>>'{history,0,score}' is distinct from '35' then raise exception 'history';end if;
end $$;
reset role;
insert into hanami_private.n3_exams(owner_id,period,stage,created_at,started_at,deadline,updated_at,marks,choices,solution,pos)
 select id,'2024-12',2,clock_timestamp(),now(),now()+interval '40 minutes',now(),array_fill(0,array[101]),array_fill(4,array[101]),array_fill(1,array[101]),73
 from hanami_private.accounts where firebase_uid='exam-a';
set local role anon;
do $$
declare p jsonb:=current_setting('test.exam')::jsonb; r jsonb;
begin
 if public.n3_exam(p)->>'error' is distinct from 'locked' then raise exception 'old grade visible';end if;
 p:=p||jsonb_build_object('id',public.n3_exam(p||'{"op":"list"}')#>>'{history,0,id}');
 r:=public.n3_exam(p||'{"op":"fault","revision":1}');
 if r->>'faults' is distinct from '1' then raise exception 'fault';end if;
 r:=public.n3_exam(p||'{"op":"incident","revision":2}');
 if r->>'status' is distinct from 'incident' or r?'key' or r->>'score' is not null then raise exception 'incident';end if;
end $$;
reset role;
update hanami_private.n3_exams set status='break',ended_at=null,created_at=now()-interval '25 hours' where status='incident';
set local role anon;
do $$ begin
 if public.n3_exam('{"op":"gate","issuer":"exam"}')->>'active' is not null then raise exception '24h';end if;
end $$;
rollback;
select 'N3_EXAM PASS';
