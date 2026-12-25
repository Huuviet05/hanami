-- Run as the project owner on an isolated development database. All fixtures roll back.
begin;
set local plpgsql.check_asserts = on;
insert into hanami_private.accounts(id,firebase_uid,email)
 select ('10000000-0000-4000-8000-00000000000'||n)::uuid,'fixture-'||n,'hanami-fixture-'||n||'@example.invalid'
 from generate_series(1,5) n;
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to('p0a-key-'||n,'UTF8')),('10000000-0000-4000-8000-00000000000'||n)::uuid
 from generate_series(1,5) n;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('temporary test issuer','UTF8')))
 on conflict(singleton) do update set digest=excluded.digest;
insert into hanami_private.staff(user_id,role) values
 ('10000000-0000-4000-8000-000000000003','teacher'),
 ('10000000-0000-4000-8000-000000000004','editor'),
 ('10000000-0000-4000-8000-000000000005','admin');
-- Metadata fixture for publication checks, no bucket objects persist.
insert into storage.objects(bucket_id,name,metadata)
 values ('lesson-audio','p0a-test.wav','{"size":12400,"mimetype":"audio/wav"}');

create function pg_temp.login(n int) returns void language plpgsql as $$
begin
 perform set_config('request.headers',jsonb_build_object('x-hanami-session','p0a-key-'||n)::text,true);
end $$;
create function pg_temp.package(v int) returns jsonb language sql as $$
 select jsonb_set('{
 "id":"P0A-TEST","revision":1,"title_vi":"Kiểm thử","status":"draft","source":"Kiểm thử nội bộ",
 "level":"N3","rights_status":"approved","required_steps":["read_dialogue","pass_quiz"],
 "dialogue":[{"id":"L1","speaker_vi":"A","ja":"山です。","vi":"Là núi.","audio_asset_id":"p0a-test.wav",
 "terms":[{"surface":"山","sense_id":"test-1"}]}],
 "vocabulary":[{"sense_id":"test-1","surface":"山","reading":"やま","gloss_vi":"núi","part_of_speech":"noun","example_ja":"山です。","example_vi":"Là núi."}],
 "grammar":[],"quiz":{"id":"quiz","pass_min_correct":1,"questions":[{"id":"q1","type":"single_choice","prompt":"Chọn nghĩa",
 "level":"N3","skill":"reading","choices":{"A":"núi","B":"sông"},"correct_option_id":"A","explanation_vi":"Nghĩa của 山 là núi."}]}
 }'::jsonb,'{revision}',to_jsonb(v))
$$;

set local role anon;
do $test$
declare doc jsonb:=pg_temp.package(1); draft uuid; second uuid; a uuid; b uuid; result jsonb; n int;
begin
 assert public.current_account() is null;
 begin
  perform public.issue_session('wrong','fixture-1','ignored@example.invalid');
  raise exception 'unauthorized issuer';
 exception when insufficient_privilege then null; end;
 perform set_config('request.headers',jsonb_build_object('x-hanami-session',
  public.issue_session('temporary test issuer','fixture-1','hanami-fixture-1@example.invalid'))::text,true);
 assert public.current_account()->>'id'='10000000-0000-4000-8000-000000000001';
 perform public.end_session();
 assert public.current_account() is null;
 perform pg_temp.login(1);
 assert public.member_role()='learner';
 insert into public.profiles(target_level,timezone,daily_minutes) values('N3','Asia/Tokyo',25);
 insert into public.cards(id,front,back) values('30000000-0000-4000-8000-000000000001','秘密','Bí mật');
 begin
  update public.profiles set timezone='bad/zone';
  raise exception 'invalid timezone accepted';
 exception when check_violation then null; end;
 begin
  update public.cards set owner_id='10000000-0000-4000-8000-000000000002';
  raise exception 'card reassigned';
 exception when insufficient_privilege then null; end;
 for n in 2..5 loop
  perform pg_temp.login(n);
  assert not exists(select from public.profiles where target_level='N3');
  assert not exists(select from public.cards where id='30000000-0000-4000-8000-000000000001');
  update public.cards set front='bad' where id='30000000-0000-4000-8000-000000000001';
  assert not found;
  delete from public.cards where id='30000000-0000-4000-8000-000000000001';
  assert not found;
  begin
   insert into hanami_private.staff(user_id,role) values(hanami_private.account_id(),'admin');
   raise exception 'role granted by user';
  exception when insufficient_privilege then null; end;
  if n<=3 then
   begin
    perform public.import_lessons(jsonb_build_array(doc));
    raise exception 'learner or teacher imported content';
   exception when insufficient_privilege then null; end;
  end if;
 end loop;
 perform pg_temp.login(2);
 insert into public.profiles default values;
 assert exists(select from public.profiles where target_level='N5' and daily_minutes=15);
 perform pg_temp.login(4);
 assert public.member_role()='editor';
 begin
  perform public.import_lessons(jsonb_build_array(doc,jsonb_set(doc,'{id}','"BAD"') #- '{source}'));
  raise exception 'partial import';
 exception when raise_exception then if sqlerrm<>'INVALID_PACKAGE' then raise; end if; end;
 assert not exists(select from public.lesson_revisions where lesson_id='P0A-TEST');
 begin
  perform public.import_lessons(jsonb_build_array(jsonb_set(doc,'{quiz,questions,0,correct_option_id}','["A","B"]')));
  raise exception 'two keys allowed';
 exception when raise_exception then if sqlerrm<>'INVALID_PACKAGE' then raise; end if; end;
 assert public.import_lessons(jsonb_build_array(doc))=1;
 select id into strict draft from public.lesson_revisions where lesson_id='P0A-TEST';
 assert cardinality(public.review_issues(draft))=0;
 begin
  perform public.import_lessons(jsonb_build_array(doc));
  raise exception 'duplicate revision';
 exception when raise_exception then if sqlerrm not like 'DUPLICATE_LESSON%' then raise; end if; end;
 begin
  perform public.publish_lesson(draft);
  raise exception 'editor published';
 exception when insufficient_privilege then null; end;
 perform pg_temp.login(1);
 assert not exists(select from public.lesson_revisions);
 assert not exists(select from jsonb_array_elements(public.catalog()) x where x->>'lesson_id'='P0A-TEST');
 begin
  perform public.start_lesson('P0A-TEST');
  raise exception 'draft started';
 exception when no_data_found then null; end;
 perform pg_temp.login(5);
 assert public.member_role()='admin';
 perform public.import_lessons(jsonb_build_array(jsonb_set(jsonb_set(jsonb_set(doc,'{id}','"BLOCKED"'),'{rights_status}','"pending_editor_review"'),'{dialogue,0,audio_asset_id}','null')));
 select id into strict second from public.lesson_revisions where lesson_id='BLOCKED';
 assert cardinality(public.review_issues(second))=2;
 begin
  perform public.publish_lesson(second);
  raise exception 'published without rights and audio';
 exception when raise_exception then if sqlerrm<>'BLOCKED' then raise; end if; end;
 perform public.publish_lesson(draft);
 perform pg_temp.login(1);
 assert exists(select from public.profiles where target_level='N3' and daily_minutes=25);
 a:=public.start_lesson('P0A-TEST');
 result:=public.read_attempt(a);
 assert result->>'revision'='1' and not ((result#>'{questions,0}') ?| array['answer','note','correct_option_id','explanation_vi']);
 begin
  perform public.submit_attempt(a,'{"q1":"A"}');
  raise exception 'missing reading accepted';
 exception when raise_exception then if sqlerrm<>'REQUIRED_STEP' then raise; end if; end;
 assert public.save_bookmark(a,0,0,0,null,'L1')=1;
 assert public.save_bookmark(a,1,2,0,'test-1',null)=2;
 assert public.read_attempt(a)->>'step'='2' and public.read_attempt(a)->>'finished'='false';
 assert public.read_attempt(a)->>'opened'='test-1';
 assert public.read_attempt(a)#>>'{positions,2}'='0';
 assert not (public.references_for_study()::text like '%correct_option_id%');
 assert exists(select from jsonb_array_elements(public.references_for_study()) x where x->>'code'='P0A-TEST');
 perform public.report_audio(a,'L1');
 perform public.report_audio(a,'L1');
 assert public.report_summary()='[]'::jsonb;
 perform pg_temp.login(4);
 assert exists(select from jsonb_array_elements(public.report_summary()) t where t->>'revision'=draft::text and t->>'line'='L1' and t->>'total'='1' and not t?'account_id');
 perform pg_temp.login(1);
 begin
  perform public.save_bookmark(a,0,1,0,null,null);
  raise exception 'stale accepted';
 exception when raise_exception then if sqlerrm<>'STALE_BOOKMARK' then raise; end if; end;
 update public.profiles set furigana=false,romaji=true,font_scale='extra';
 assert exists(select from public.profiles where not furigana and romaji and font_scale='extra');
 for n in 2..5 loop
  perform pg_temp.login(n);
  begin
   perform public.save_bookmark(a,2,0,0,null,null);
   raise exception 'wrong owner';
  exception when no_data_found then null; end;
  assert public.read_attempt(a) is null and not exists(select from public.attempts where id=a);
  begin
   perform public.submit_attempt(a,'{"q1":"A"}');
   raise exception 'other member submitted';
  exception when no_data_found then null; end;
 end loop;
 perform public.import_lessons(jsonb_build_array(pg_temp.package(2)));
 select id into strict second from public.lesson_revisions where lesson_id='P0A-TEST' and revision=2;
 perform public.publish_lesson(second);
 perform pg_temp.login(1);
 assert public.start_lesson('P0A-TEST')=a;
 assert public.read_attempt(a)->>'revision'='1';
 perform public.submit_attempt(a,'{"q1":"A"}');
 assert public.read_attempt(a)->>'score'='1' and public.read_attempt(a)#>>'{questions,0,answer}'='A';
 begin
  perform public.submit_attempt(a,'{"q1":"B"}');
  raise exception 'double submit';
 exception when no_data_found then null; end;
 b:=public.start_lesson('P0A-TEST');
 assert a<>b and public.read_attempt(b)->>'revision'='2';
 perform pg_temp.login(5);
 perform public.import_lessons(jsonb_build_array(jsonb_set(jsonb_set(doc,'{id}','"OPTIONAL"'),'{required_steps}','["open_word"]')));
 select id into strict draft from public.lesson_revisions where lesson_id='OPTIONAL';
 perform public.publish_lesson(draft);
 perform pg_temp.login(1);
 a:=public.start_lesson('OPTIONAL');
 perform public.save_bookmark(a,0,1,0,'test-1',null);
 perform public.finish_reading(a);
 assert public.read_attempt(a)->>'completed'='true';
end $test$;
select public.heartbeat(15);
reset role;
do $$declare actor uuid:='10000000-0000-4000-8000-000000000001'; i int; n int;
begin
 update public.profiles set timezone=case when extract(hour from now() at time zone 'UTC')<2 then 'Asia/Tokyo' else 'UTC' end where user_id=actor;
 delete from hanami_private.active_days where account_id=actor;
 for i in 1..2 loop
  for n in 0..19 loop
   perform hanami_private.record_span(actor,now()-make_interval(secs=>n*15),15);
  end loop;
 end loop;
 assert public.today_seconds()=300;
 update public.lesson_revisions set withdrawn_at=now() where lesson_id='P0A-TEST';
end $$;
set local role anon;
do $$begin
 perform pg_temp.login(1);
 assert not exists(select from jsonb_array_elements(public.catalog()) x where x->>'lesson_id'='P0A-TEST');
 assert public.read_attempt((select id from public.attempts where submitted_at is null))->>'removed'='true';
end$$;
select public.end_session();
reset role;
set local role anon;
do $$begin
 perform pg_temp.login(1);
 assert public.member_role() is null and not exists(select from public.profiles) and not exists(select from public.cards);
 assert not exists(select from public.attempts);
end$$;
reset role;
select 'P0/A+B PASS' as result;
rollback;
