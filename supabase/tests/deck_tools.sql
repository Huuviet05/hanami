begin;
set local plpgsql.check_asserts=on;
insert into hanami_private.accounts(id,firebase_uid,email)
 select ('70000000-0000-4000-8000-00000000000'||n)::uuid,'deck-'||n,'deck-'||n||'@example.invalid' from generate_series(1,2) n;
insert into public.profiles(user_id) select id from hanami_private.accounts where firebase_uid like 'deck-%';
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid like 'deck-%';
insert into public.lesson_revisions(lesson_id,revision,body,author_id,published_at)
 select 'TEST-D',1,'{"dialogue":[{"ja":"水です。","vi":"Nước.","audio_asset_id":"test-d.wav"}]}',id,now()
 from hanami_private.accounts where firebase_uid='deck-1';
insert into storage.objects(bucket_id,name,metadata) values('lesson-audio','test-d.wav','{}');
create function pg_temp.edit(data jsonb) returns jsonb language sql as $$
 select public.manage_notes(data||jsonb_build_object('revision',public.deck_library()->>'collection'))
$$;
set local role anon;
set local request.headers='{"x-hanami-session":"deck-1"}';
do $$
declare base text; dest text; req jsonb; result jsonb; ids jsonb; before_cards jsonb; after_cards jsonb; other text;
begin
 base:=public.deck_library()#>>'{decks,0,id}';
 dest:=public.change_deck('{"action":"create","name":"B"}')->>'id';
 req:=jsonb_build_object('action','import','deck',base,'duplicates','skip','revision',public.deck_library()->>'collection',
   'rows',(select jsonb_agg(jsonb_build_object('surface','学生'||n,'reading','がくせい','gloss','học sinh',
   'tags',jsonb_build_array('N5'),'examples','[]'::jsonb)) from generate_series(1,15) n));
 result:=public.manage_notes(req);
 assert result->>'added'='15';
 assert public.manage_notes(req)?'conflict';
 assert public.review_queue('{}')->>'waiting'='15';
 assert pg_temp.edit(req)->>'skipped'='15';
 req:=jsonb_set(req,'{rows,0,examples}','[{"ja":"学生です。","vi":"Học sinh."}]');
 assert pg_temp.edit(req||'{"duplicates":"update"}')->>'changed'='15';
 select jsonb_agg(n->>'id') into ids from (select n from jsonb_array_elements(public.deck_library()->'notes') n limit 12) t;
 before_cards:=public.review_queue('{}')->'cards';
 assert pg_temp.edit(jsonb_build_object('ids',ids,'action','tag','tag','lớp_1'))->>'changed'='12';
 assert pg_temp.edit(jsonb_build_object('ids',ids,'action','move','deck',dest))->>'changed'='12';
 assert public.review_queue(jsonb_build_object('deck_id',dest))->>'waiting'='12';
 assert public.review_queue(jsonb_build_object('deck_id',base))->>'waiting'='3';
 assert pg_temp.edit(jsonb_build_object('ids',ids,'action','suspend'))->>'changed'='12';
 assert public.review_queue('{}')->>'waiting'='3';
 assert pg_temp.edit(jsonb_build_object('ids',ids,'action','resume'))->>'changed'='12';
 after_cards:=public.review_queue('{}')->'cards';
 assert not exists(select x->'id',x->'due_at' from jsonb_array_elements(before_cards) x
   except select x->'id',x->'due_at' from jsonb_array_elements(after_cards) x);
 begin
  perform pg_temp.edit(req||jsonb_build_object('rows','[{"surface":"空","reading":"そら","gloss":"trời"},{"surface":""}]'::jsonb));
  raise exception 'bad import accepted';
 exception when integrity_constraint_violation then null; end;
 assert public.review_queue('{}')->>'waiting'='15';
 perform set_config('request.headers','{"x-hanami-session":"deck-2"}',true);
 other:=public.deck_library()#>>'{decks,0,id}';
 begin
  perform pg_temp.edit(jsonb_build_object('ids',ids,'action','move','deck',other));
  raise exception 'foreign selection accepted';
 exception when insufficient_privilege then null; end;
 req:=jsonb_build_object('action','template','kind','audio','deck',other,'media','missing.wav');
 begin
  perform pg_temp.edit(req);
  raise exception 'bad audio accepted';
 exception when invalid_parameter_value then null; end;
 assert public.card_resources('{}')#>>'{0,asset}'='test-d.wav';
 assert pg_temp.edit(req||'{"media":"test-d.wav"}')->>'added'='1';
 assert public.review_queue('{}')#>>'{cards,0,audio}'='test-d.wav';
 assert position('水' in public.review_queue('{}')::text)=0;
 assert pg_temp.edit(jsonb_build_object('action','template','kind','cloze','deck',other,
   'surface','水と火','reading','水と火','gloss','nước và lửa','cues',jsonb_build_array('［…］と火','水と［…］')))->>'added'='2';
 assert public.review_queue('{}')->>'waiting'='3';
 assert public.review_queue('{}')->'cards' @> '[{"front":"［…］と火"},{"front":"水と［…］"}]';
 assert position('水と火' in public.review_queue('{}')::text)=0;
 assert public.review_queue('{}')?'server_now';
end $$;
reset role;
delete from storage.objects where name='test-d.wav';
do $$ begin
 assert public.review_queue('{}')->>'waiting'='2';
 assert (select count(*) from hanami_private.notes where tags @> array['lớp_1'])=12;
 assert (select count(*) from hanami_private.notes where examples @> '[{"ja":"学生です。"}]')=1;
end $$;
-- A due short step preempts a much older review, and a future step never appears early.
update public.cards c set
 state=case n.surface when '学生1' then 'review' when '学生2' then 'learning' else 'relearning' end,
 due_at=now()+case n.surface when '学生1' then interval '-1 day' when '学生2' then interval '0' else interval '1 minute' end
 from hanami_private.notes n where n.id=c.note_id and n.surface in ('学生1','学生2','学生3')
 and c.owner_id='70000000-0000-4000-8000-000000000001';
set local role anon;
set local request.headers='{"x-hanami-session":"deck-1"}';
do $$
declare q jsonb:=public.review_queue('{}'); img jsonb; deck text;
 media text:='data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
begin
 assert q#>>'{cards,0,state}'='learning' and q#>>'{cards,1,state}'='review';
 assert q#>>'{cards,2,state}'='new' and q->>'learning'='1';
 assert (q->>'next')::timestamptz-(q->>'server_now')::timestamptz=interval '1 minute';
 deck:=public.change_deck('{"action":"create","name":"Ảnh"}')->>'id';
 assert pg_temp.edit(jsonb_build_object('action','template','kind','image','deck',deck,
   'surface','犬','reading','いぬ','gloss','chó','media',media))->>'added'='1';
 q:=public.review_queue(jsonb_build_object('deck_id',deck));
 assert position('犬' in q::text)=0 and position(media in q::text)=0;
 img:=jsonb_build_object('card_id',q#>>'{cards,0,id}');
 assert public.card_resources(img)=to_jsonb(media);
 perform set_config('request.headers','{"x-hanami-session":"deck-2"}',true);
 assert public.card_resources(img) is null;
end $$;
select 'DECK_TOOLS PASS';
rollback;
