begin;
set local plpgsql.check_asserts=on;
grant usage on schema storage to anon;
grant select,insert,delete on storage.objects to anon;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('media-test','UTF8')));
insert into hanami_private.accounts(id,firebase_uid,email)
 select ('90000000-0000-4000-8000-00000000000'||n)::uuid,'media-'||n,'media-'||n||'@example.invalid' from generate_series(1,2) n;
insert into public.profiles(user_id) select id from hanami_private.accounts where firebase_uid like 'media-%';
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid like 'media-%';
set local role anon;
set local request.headers='{"x-hanami-session":"media-1"}';
do $$
declare
 rows jsonb:='[{"id":"a","start":0,"end":1000,"ja":"はい","vi":"Vâng"},{"id":"b","start":1000,"end":2100,"ja":"犬","vi":"Chó"},{"id":"c","start":2200,"end":3000,"ja":"水","vi":"Nước"}]';
 create_req jsonb:=jsonb_build_object('issuer','media-test','action','begin','fingerprint',repeat('a',64),'kind','mp3',
   'duration',3200,'bytes',200,'title','My lesson','rights','personal','origin','My file','cues',rows);
 key text; req jsonb; data jsonb; filename text; job jsonb;
begin
 assert not has_table_privilege('anon','hanami_private.personal_media','select');
 key:=public.library_action(create_req)->>'id';
 assert public.library_action(create_req)->>'id'=key;
 assert public.library_action(create_req||jsonb_build_object('resume',gen_random_uuid()))->>'error'='resume';
 assert public.library_action(create_req||jsonb_build_object('resume',key))->>'id'=key;
 req:=jsonb_build_object('id',key,'issuer','media-test','version',1);
 assert public.library_action(req||'{"action":"upload"}')->>'bytes'='200';
 filename:=key||'_0.bin';
 assert not hanami_private.private_part(key||'_00.bin','insert');
 assert not hanami_private.private_part(key||'_1.bin','insert');
 insert into storage.objects(bucket_id,name,metadata) values('private-library',filename,'{"size":200}');
 assert public.library_action(req||'{"action":"finish","duration":3200}')->>'ok'='true';
 assert public.library_action(req||'{"action":"position","position":1300,"bookmark":"b"}')->>'ok'='true';
 data:=public.library_action(req||'{"action":"get"}');
 assert data->>'bookmark'='b' and data->>'position_ms'='1300';
 job:=req||jsonb_build_object('action','export','job',gen_random_uuid());
 assert public.library_action(job)->'cues'=rows;
 assert public.library_action(job)->'cues'=rows;
 assert public.library_action(req||'{"action":"card","line":"b"}')?'id';
 assert public.deck_library()#>>'{notes,0,clips,0,available}'='true';
 perform set_config('request.headers','{"x-hanami-session":"media-2"}',true);
 assert public.library_action('{"action":"list"}')='[]'::jsonb;
 assert public.library_action(req||'{"action":"get"}') is null;
 assert public.library_action(req||'{"action":"delete"}') is null;
 assert not exists(select from storage.objects where name=filename);
 perform set_config('request.headers','{"x-hanami-session":"media-1"}',true);
 assert exists(select from storage.objects where name=filename);
 begin
  perform public.library_action(req||jsonb_build_object('action','edit','cues',jsonb_set(rows,'{1,end}','5000')));
  raise exception 'Out of range cue accepted';
 exception when invalid_parameter_value then null; end;
 data:=req||jsonb_build_object('action','edit','cues',jsonb_set(rows,'{1,start}','1200'));
 assert public.library_action(data)->>'version'='2';
 assert public.library_action(data)->>'error'='conflict';
 assert public.library_action(job)->>'error'='conflict';
 assert public.deck_library()#>>'{notes,0,clips,0,available}'='false';
 assert public.library_action(req||'{"action":"delete"}')->>'bytes'='200';
 assert public.library_action(req||'{"action":"file"}') is null;
 delete from storage.objects where name=filename;
 assert public.library_action(req||'{"action":"removed"}')->>'ok'='true';
 assert public.library_action(req||'{"action":"get"}') is null;
 assert public.review_queue('{}')->>'total'='1';
end $$;
reset role;
insert into hanami_private.resource_rights(resource,version,origin,provenance,reviewer,evidence,scope,credit,expires_at)
 values('expired.mp3',1,'self','own','cms','demo','study','Hanami',now()-interval '1 hour');
do $$ begin
 assert not hanami_private.resource_allowed('expired.mp3');
 assert hanami_private.resource_allowed('unaffected.wav');
end $$;
insert into public.lesson_revisions(lesson_id,revision,body,author_id,published_at)
 select 'LESSON-MEDIA-'||n,1,'{"dialogue":[{"audio_asset_id":"expired.mp3"}]}',id,now()
 from hanami_private.accounts cross join generate_series(1,2) n where firebase_uid='media-1';
do $$ declare rec record; blocked int:=0;
begin
 for rec in select * from public.lesson_revisions where lesson_id like 'LESSON-MEDIA-%' loop
  begin
   insert into public.attempts(owner_id,revision_id,lesson_id) values(rec.author_id,rec.id,rec.lesson_id);
   raise exception 'Attempt opened with expired asset';
  exception when insufficient_privilege then blocked:=blocked+1; end;
 end loop;
 assert blocked=2;
end $$;
select 'LIBRARY PASS';
rollback;
