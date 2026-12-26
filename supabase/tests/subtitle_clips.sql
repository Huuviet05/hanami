begin;
set local plpgsql.check_asserts=on;
insert into hanami_private.accounts(id,firebase_uid,email)
 select ('80000000-0000-4000-8000-00000000000'||n)::uuid,'listen-'||n,'listen-'||n||'@example.invalid' from generate_series(1,2) n;
insert into public.profiles(user_id) select id from hanami_private.accounts where firebase_uid like 'listen-%';
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid like 'listen-%';
insert into public.lesson_revisions(lesson_id,revision,body,author_id,published_at)
 select 'LESSON-CLIP',1,'{"dialogue":[{"id":"s-02","ja":"行きます。","vi":"Sẽ đi.","audio_asset_id":"clip.wav",
 "terms":[{"sense_id":"go","surface":"行きます"}]}],"vocabulary":[{"sense_id":"go","surface":"行く","reading":"いく","gloss_vi":"đi"}]}',
 id,now() from hanami_private.accounts where firebase_uid='listen-1';
insert into storage.objects(bucket_id,name,metadata) values('lesson-audio','clip.wav','{}');
set local role anon;
set local request.headers='{"x-hanami-session":"listen-1"}';
do $$
declare req jsonb:='{"code":"LESSON-CLIP","revision":1,"line":"s-02","action":"save","at_ms":2400}';
 res jsonb; play jsonb; prior jsonb;
begin
 req:=req||jsonb_build_object('deck',public.deck_library()#>>'{decks,0,id}');
 assert public.subtitle_clip(req)->>'added'='true';
 res:=public.subtitle_clip(req||'{"sense":"go"}');
 assert res->>'added'='true';
 prior:=public.review_queue('{}')->'cards';
 assert public.subtitle_clip(req||'{"sense":"go","at_ms":2401}')->>'added'='false';
 assert public.subtitle_clip(req)->>'added'='false';
 assert public.review_queue('{}')->'cards'=prior;
 assert jsonb_array_length(prior)=2;
 assert jsonb_array_length(public.deck_library()#>'{notes,0,clips}')=1;
 assert public.deck_library()#>>'{notes,0,clips,0,at_ms}'='2400';
 assert public.deck_library()#>>'{notes,0,clips,0,available}'='true';
 play:=req||jsonb_build_object('action','play','note',res->>'id');
 assert public.subtitle_clip(play)='"clip.wav"'::jsonb;
 assert public.subtitle_clip(play||'{"line":"s-01"}') is null;
 perform set_config('request.headers','{"x-hanami-session":"listen-2"}',true);
 assert public.subtitle_clip(play) is null;
 begin
  perform public.subtitle_clip(req);
  raise exception 'foreign deck accepted';
 exception when insufficient_privilege then null; end;
 perform set_config('request.headers','{"x-hanami-session":"listen-1"}',true);
 perform set_config('test.play',play::text,true);
end $$;
reset role;
update public.lesson_revisions set withdrawn_at=now() where lesson_id='LESSON-CLIP';
set local role anon;
do $$ begin
 assert public.subtitle_clip(current_setting('test.play')::jsonb) is null;
 assert public.deck_library()#>>'{notes,0,clips,0,available}'='false';
 assert public.review_queue('{}')->>'total'='2';
end $$;
select 'SUBTITLE_CLIPS PASS';
rollback;
