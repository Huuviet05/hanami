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
insert into hanami_private.resource_rights(resource,version,origin,provenance,reviewer,evidence,scope,credit)
 values('jlpt-n3-periods',5,'fixture','licensed','test','test','study','test');
insert into hanami_private.n3_exams(owner_id,period,created_at,started_at,deadline,updated_at,ended_at,
 marks,choices,solution,status,score)
 select id,'2022-12',now()-i*interval '1 hour',now(),now(),now(),now()-i*interval '1 hour',
 array[1,0]||array_fill(2,array[99]),array_fill(4,array[101]),array_fill(2,array[101]),'done',99
 from hanami_private.accounts cross join generate_series(1,2)i where firebase_uid='exam-a';
set local role anon;
do $$
declare p jsonb:='{"op":"overview","issuer":"exam"}'; r jsonb; q jsonb; req jsonb; k text;
begin
 if public.n3_timed(p)->>'error' is distinct from 'denied' then raise exception 'guest';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 if public.n3_timed(p-'issuer')->>'error' is distinct from 'denied' then raise exception 'issuer';end if;
 r:=public.n3_timed(p);
 q:=p||jsonb_build_object('op','create','source_id',r#>>'{papers,0,id}','period','2021-12','kind','V1',
   'positions',array[0,1],'choices',array[4,4],'solution',array[2,1]);
 k:=public.n3_coach(q)->>'id';
 req:=p||jsonb_build_object('op','save','mode','drill','id',k,'revision',1,'activity',array[150],'marks',array[1,0]);
 r:=public.n3_timed(req);
 if r ?| array['key','solution'] or r->>'revision' is distinct from '2' then raise exception 'write %',r;end if;
 if public.n3_timed(req)->>'error' is distinct from 'conflict' then raise exception 'replay';end if;
 if public.n3_timed(p)->'activity'<>'{}'::jsonb then raise exception 'open';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-b"}',true);
 if public.n3_timed(req||'{"revision":2}')->>'error' is distinct from 'missing' then raise exception 'foreign save';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 r:=public.n3_timed(req||'{"revision":2,"marks":[1,2],"activity":[990000]}');
 if r->>'revision' is distinct from '3' then raise exception 'must still save';end if;
 r:=public.n3_timed(req||'{"revision":3,"op":"finish","marks":[1,1],"activity":[250]}');
 if r->>'score' is distinct from '1' or public.n3_timed(p)->'activity'->k is distinct from '[400]'::jsonb then raise exception 'aggregate %',r;end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-b"}',true);
 if public.n3_timed(p)->'activity' is distinct from '{}'::jsonb then raise exception 'foreign read';end if;
end $$;
reset role;
do $$
declare eid uuid; q jsonb; r jsonb;
begin
 insert into hanami_private.n3_exams(owner_id,period,created_at,started_at,deadline,updated_at,marks,choices,solution)
 select id,'2022-12',now()-interval '2 minutes',now()-interval '2 minutes',now()+interval '28 minutes',now(),
 array_fill(0,array[101]),array_fill(4,array[101]),array_fill(1,array[101])
 from hanami_private.accounts where firebase_uid='exam-a' returning id into eid;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 q:=jsonb_build_object('op','save','issuer','exam','mode','exam','id',eid,'revision',1,'pos',0,
   'activity',array[12000]||array_fill(0,array[34]),'marks',array[2]||array_fill(0,array[34]),'flags','[]'::jsonb,'checkpoint',0);
 r:=public.n3_timed(q);
 if r->>'revision' is distinct from '2' or (select millis[1] from hanami_private.n3_pace where id=eid) is distinct from 12000 then raise exception 'exam %',r;end if;
 if public.n3_timed('{"issuer":"exam","op":"overview"}')->>'error' is distinct from 'locked' then raise exception 'active';end if;
 r:=public.n3_timed(q||'{"op":"finish","revision":2}');
 if r->>'status' is distinct from 'break' or (select millis[1] from hanami_private.n3_pace where id=eid)<>24000 then raise exception 'transition';end if;
 delete from hanami_private.accounts where firebase_uid='exam-a';
 if exists(select from hanami_private.n3_pace) then raise exception 'orphan';end if;
end $$;
rollback;
select 'N3_TIMED PASS';
