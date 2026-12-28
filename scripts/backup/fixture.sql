-- Disposable rehearsal data. No external users, media or sessions.
insert into hanami_private.accounts(id,firebase_uid,email)
select ('40000000-0000-4000-8000-00000000000'||n)::uuid,'drill-'||n,'drill-'||n||'@example.invalid'
from generate_series(1,2) n;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('drill issuer','UTF8')));
insert into hanami_private.sessions(token_hash,account_id)
select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts;
insert into public.profiles(user_id) select id from hanami_private.accounts;
insert into hanami_private.quiz_sets(owner_id,draft) select id,'{"title":"Quiz","questions":[{}]}' from hanami_private.accounts;
insert into hanami_private.quiz_assignments(owner_id,deadline,quiz,players)
select id, now()+interval '24 hours','{"title":"Bài giao","cards":[{"correct":1}]}','[{"name":"A","marks":[{"choice":1}]}]' from hanami_private.accounts;
insert into hanami_private.quiz_runs(owner_id,id,source,title,total,answered,correct,finished_at)
select id,gen_random_uuid(),'studio:test','題',1,1,0,now() from hanami_private.accounts;
insert into hanami_private.quiz_run_answers select owner_id,id,0,'{"outcome":"wrong","ms":13000}' from hanami_private.quiz_runs;
insert into hanami_private.quiz_reports(id,owner_id,snapshot) select gen_random_uuid(),id,'{"players":[]}' from hanami_private.accounts;
insert into hanami_private.course_progress(owner_id,term_id,revision,entry)
select id,'mimi-n3-u01-001',2,'{"level":"N3","unit":1,"stt":1,"schedule":{"due":"2027-01-01T00:00:00Z"}}'
from hanami_private.accounts;
insert into public.lesson_revisions(lesson_id,revision,body,author_id)
select 'DRILL',1,'{}',id from hanami_private.accounts where firebase_uid='drill-2';
insert into public.attempts(owner_id,mode,score,submitted_at,completed)
select id,'quick',case when firebase_uid='drill-1' then 4 else 3 end,now(),true from hanami_private.accounts;
insert into hanami_private.review_presets(owner_id,name,retention,bury_siblings)
select user_id,'Drill',92,true from public.profiles;
update hanami_private.decks d set preset_id=p.id from hanami_private.review_presets p where d.owner_id=p.owner_id;
insert into hanami_private.notes(owner_id,deck_id,surface,reading,gloss,manual_key)
select owner_id,id,'水','みず','nước','drill' from hanami_private.decks;
insert into public.cards(owner_id,note_id,direction,version,state,due_at,schedule)
select owner_id,id,'ja',1,'review',now()+interval '1 day','{"reps":1,"state":2}' from hanami_private.notes;
insert into hanami_private.review_log(owner_id,event_id,card_id,version,rating,reviewed_at,local_day,was_new,
  before_state,after_state,library,parameters,result)
select owner_id,'first',id,0,3,now(),current_date,true,'{}',schedule,'drill','{}','{}' from public.cards;
insert into hanami_private.review_log(owner_id,event_id,card_id,version,rating,reviewed_at,local_day,was_new,
  before_state,after_state,library,parameters,result,prior_card,preset,undone_at,undo_request,undo_receipt)
select owner_id,'undone',id,1,1,now(),current_date,false,schedule,'{}','drill','{}','{}',
  jsonb_build_object('state',state,'due_at',due_at,'schedule',schedule),'{"version":1,"retention":92}',
  now(),gen_random_uuid(),'{"version":3}' from public.cards;
update public.cards set version=3,suspended=true;
update hanami_private.notes set tags=array['N5','đồ_uống'],kind='cloze',cues=array['［…］です。'],surface='水です。';
