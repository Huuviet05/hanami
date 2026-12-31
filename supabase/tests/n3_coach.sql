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
declare p jsonb:='{"op":"overview","issuer":"exam"}'; r jsonb; q jsonb; req jsonb;
begin
 if public.n3_coach(p)->>'error' is distinct from 'denied' then raise exception 'guest';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 if public.n3_coach(p-'issuer')->>'error' is distinct from 'denied' then raise exception 'issuer';end if;
 r:=public.n3_coach(p);
 if jsonb_array_length(r->'papers')<>2 or left(r#>>'{papers,0,states}',3)<>'WBC' then raise exception 'overview %',r;end if;
 q:=p||jsonb_build_object('op','create','source_id',r#>>'{papers,0,id}','period','2021-12','kind','V1',
   'positions',array[0,1],'choices',array[4,4],'solution',array[2,1]);
 if public.n3_coach(q||'{"period":"2022-12"}')->>'error' is distinct from 'conflict' then raise exception 'source repeated';end if;
 if public.n3_coach(q||'{"positions":[0,0]}')->>'error' is distinct from 'invalid' then raise exception 'duplicate item';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-b"}',true);
 if public.n3_coach(q)->>'error' is distinct from 'missing' then raise exception 'foreign create';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 r:=public.n3_coach(q);
 if not r ? 'id' or r ?| array['key','solution'] then raise exception 'create %',r;end if;
 if public.n3_coach(q||'{"period":"2021-07"}')->>'error' is distinct from 'conflict' then raise exception 'two active';end if;
 req:=p||jsonb_build_object('id',r->>'id','op','save','revision',1,'marks',array[2,0]);
 perform set_config('request.headers','{"x-hanami-session":"exam-b"}',true);
 if public.n3_coach(req)->>'error' is distinct from 'missing' or public.n3_coach(p)->'drills'<>'[]' then raise exception 'foreign save';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 r:=public.n3_coach(req);
 if r->>'revision'<>'2' or r ?| array['key','solution'] then raise exception 'premature key';end if;
 if public.n3_coach(req)->>'error' is distinct from 'conflict' then raise exception 'stale';end if;
 req:=req||'{"op":"finish","revision":2}';
 if public.n3_coach(req)->>'error' is distinct from 'invalid' then raise exception 'incomplete';end if;
 r:=public.n3_coach(req||'{"marks":[2,2]}');
 if r->>'score' is distinct from '1' or r->'key'<>'[2,1]' then raise exception 'grade %',r;end if;
 if public.n3_coach(req)->>'error' is distinct from 'conflict' then raise exception 'replay';end if;
 if public.n3_coach(q)->>'error' is distinct from 'conflict' then raise exception 'repeated';end if;
 if public.n3_coach(p)#>'{drills,0}' ?| array['marks','solution','key'] then raise exception 'overview leak';end if;
 r:=public.n3_coach(q||'{"positions":[2,3]}');
 if public.n3_coach(p||jsonb_build_object('op','discard','revision',1,'id',r->>'id'))->>'discarded' is distinct from 'true'
   then raise exception 'discard';end if;
end $$;
reset role;
insert into hanami_private.n3_exams(owner_id,period,created_at,started_at,deadline,updated_at,marks,choices,solution)
 select id,'2022-12',now(),now(),now()+interval '30 minutes',now(),array_fill(0,array[101]),array_fill(4,array[101]),array_fill(1,array[101])
 from hanami_private.accounts where firebase_uid='exam-a';
set local role anon;
do $$ begin
 if public.n3_coach('{"op":"overview","issuer":"exam"}')->>'error' is distinct from 'locked' then raise exception 'exam gate';end if;
end $$;
reset role;
do $$ begin
 if (select sum(score) from hanami_private.n3_exams)<>198 then raise exception 'changed score';end if;
 delete from hanami_private.accounts where firebase_uid='exam-a';
 if exists(select from hanami_private.n3_drills) then raise exception 'orphan';end if;
end $$;
rollback;
select 'N3_COACH PASS';
