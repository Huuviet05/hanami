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
 select id,'2024-12',now()-i*interval '1 hour',now(),now(),now(),now()-i*interval '1 hour',
 array[1,0]||array_fill(2,array[99]),array_fill(4,array[101]),array_fill(2,array[101]),'done',99
 from hanami_private.accounts cross join generate_series(1,2)i where firebase_uid='exam-a';
set local role anon;
do $$
declare p jsonb:='{"op":"errors","issuer":"exam"}';r jsonb; a jsonb;
begin
 if public.n3_review(p)->>'error' is distinct from 'denied' then raise exception 'guest';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 if public.n3_review(p-'issuer')->>'error' is distinct from 'denied' then raise exception 'proof';end if;
 if has_table_privilege('anon','hanami_private.n3_retries','select') or
   has_function_privilege('anon','hanami_private.n3_errors(uuid,text)','execute') then raise exception 'permissions';end if;
 r:=public.n3_review(p);
 if jsonb_array_length(r->'items') is distinct from 2 or r#>>'{items,1,blank}' is distinct from 'true'
   or r#>>'{items,0,misses}' is distinct from '2' or r::text like '%solution%' then raise exception 'grouping %',r;end if;
 a:=jsonb_build_object('id',r#>>'{items,0,id}','op','retry','index',0,'mark',2,'revision',0,'issuer','exam');
 if public.n3_review(a||'{"index":2}')->>'error' is distinct from 'missing' then raise exception 'correct item';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-b"}',true);
 if public.n3_review(a)->>'error' is distinct from 'missing' or public.n3_review(p)->'items'<>'[]' then raise exception 'owner';end if;
 perform set_config('request.headers','{"x-hanami-session":"exam-a"}',true);
 if public.n3_review(a)->>'streak' is distinct from '1' then raise exception 'first';end if;
 if public.n3_review(a)->>'error' is distinct from 'conflict' then raise exception 'replay';end if;
 if public.n3_review(a||'{"revision":1}')->>'streak' is distinct from '1' then raise exception 'same day';end if;
 perform set_config('test.retry',a::text,true);
end $$;
reset role;
update hanami_private.n3_retries set last_day=last_day-1;
set local role anon;
do $$
declare a jsonb:=current_setting('test.retry')::jsonb;
begin
 if public.n3_review(a||'{"revision":2}')->>'streak' is distinct from '2' then raise exception 'mastery';end if;
 if public.n3_review(a||'{"revision":3,"mark":4}')->>'streak' is distinct from '0' then raise exception 'reset';end if;
end $$;
reset role;
insert into hanami_private.n3_exams(owner_id,period,created_at,started_at,deadline,updated_at,marks,choices,solution)
 select id,'2024-12',now(),now(),now()+interval '30 minutes',now(),array_fill(0,array[101]),array_fill(4,array[101]),array_fill(1,array[101])
 from hanami_private.accounts where firebase_uid='exam-a';
set local role anon;
do $$
declare a jsonb:=current_setting('test.retry')::jsonb;
begin
 if public.n3_review(a||'{"op":"errors"}')->'items' is distinct from '[]'::jsonb
   or public.n3_review(a||'{"revision":4}')->>'error' is distinct from 'missing' then raise exception 'locked';end if;
end $$;
reset role;
do $$ begin
 if (select sum(score) from hanami_private.n3_exams)<>198 then raise exception 'changed score';end if;
 delete from hanami_private.accounts where firebase_uid='exam-a';
 if exists(select from hanami_private.n3_retries) then raise exception 'orphan';end if;
end $$;
rollback;
select 'N3_REVIEW PASS';
