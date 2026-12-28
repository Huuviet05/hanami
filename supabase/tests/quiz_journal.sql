begin;
insert into hanami_private.session_issuer(digest) values (sha256(convert_to('journal-test','UTF8')));
insert into hanami_private.accounts(firebase_uid,email) select 'journal-'||n,'journal-'||n||'@example.invalid' from generate_series(1,2) n;
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid like 'journal-%';
insert into public.attempts(owner_id,mode,config,started_at)
 select id,'quick','{}',now()-interval '1 minute' from hanami_private.accounts where firebase_uid='journal-1';
insert into hanami_private.question_revisions(source_kind,question_id,level,skill,jlpt_group,prompt,choices,correct_option_id,explanation_vi)
 values('kana','journal','N5','kana','vocab','あ','{"A":"a","B":"b","C":"c","D":"d"}','A','a');
insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id)
 select a.id,a.owner_id,0,q.id,'journal',q.choices,array['A','B','C','D'],'A' from public.attempts a
 join hanami_private.accounts u on u.id=a.owner_id cross join hanami_private.question_revisions q
 where u.firebase_uid='journal-1' and q.question_id='journal';
select set_config('test.clock',(select jsonb_build_object('id',attempt_id,'itemId',id,'issuer','journal-test')::text
 from hanami_private.attempt_items where question_code='journal'),true);
set local role anon;
do $$
declare
 p jsonb:=jsonb_build_object('id',gen_random_uuid(),'issuer','journal-test','source','studio:q','title','語','total',2,'turn',0,
   'op','answer','item','{"outcome":"wrong","ms":1111}'::jsonb);
 t jsonb:=current_setting('test.clock')::jsonb;
 tick bigint:=floor(extract(epoch from now())*1000)-40000;
begin
 perform set_config('request.headers','{"x-hanami-session":"journal-1"}',true);
 begin perform public.quiz_journal(p-'issuer'); raise exception 'issuer missing';exception when insufficient_privilege then null;end;
 if (public.quiz_journal(p||'{"turn":1}')->>'error') is distinct from 'changed' then raise exception 'order';end if;
 perform public.quiz_journal(p);
 if public.quiz_journal(p||'{"op":"read"}') ? 'items' then raise exception 'premature access';end if;
 perform public.quiz_journal(p||'{"turn":1,"item":{"outcome":"correct"}}');
 if public.quiz_journal(p||'{"item":{"outcome":"correct"}}')->>'error' is distinct from 'changed' then raise exception 'changed';end if;
 perform public.quiz_journal(p||'{"item":{"outcome":"wrong","ms":5555}}');
 if public.quiz_journal(p||'{"op":"read"}')#>>'{items,0,ms}' is distinct from '1111' then raise exception 'replay';end if;
 if public.quiz_journal(p||'{"op":"list"}')#>>'{items,0,correct}' is distinct from '1' then raise exception 'score';end if;
 t:=t||jsonb_build_object('op','focus','spans',jsonb_build_array(array[tick,tick+8000],array[tick+20000,tick+25000]));
 perform public.quiz_journal(t);perform public.quiz_journal(t);
 perform public.quiz_journal(t||jsonb_build_object('spans',jsonb_build_array(array[tick+3000,tick+7800])));
 if public.quiz_journal(t||'{"op":"classic"}')->'items'<>'{}'::jsonb then raise exception 'open attempt';end if;
 perform set_config('request.headers','{"x-hanami-session":"journal-2"}',true);
 if public.quiz_journal(p||'{"op":"read"}') ? 'items' or public.quiz_journal(t) ? 'ok'
    or public.quiz_journal(p||'{"op":"list"}')->'items'<>'[]'::jsonb then raise exception 'foreign user';end if;
end $$;
reset role;
do $$
declare t jsonb:=current_setting('test.clock')::jsonb;
begin
 perform set_config('request.headers','{"x-hanami-session":"journal-1"}',true);
 update public.attempts set submitted_at=now(),score=0,completed=true,result='{"total":1}' where id=(t->>'id')::uuid;
 if public.quiz_journal(t||'{"op":"focus"}')->>'error' is distinct from 'closed' then raise exception 'late timer';end if;
 if public.quiz_journal(t||'{"op":"classic"}')->'items'->(t->>'itemId')->>'ms' is distinct from '13000' then raise exception 'duration';end if;
 if jsonb_array_length(public.quiz_journal(t||'{"op":"list"}')->'items')<>2 then raise exception 'both sources';end if;
 delete from hanami_private.accounts where firebase_uid='journal-1';
 if exists(select from hanami_private.quiz_run_answers a where a.item->>'ms'='1111') then raise exception 'erasure';end if;
end $$;
rollback;
select 'QUIZ_JOURNAL PASS';
