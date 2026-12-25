-- Disposable rehearsal data. No external users, media or sessions.
insert into hanami_private.accounts(id,firebase_uid,email)
select ('40000000-0000-4000-8000-00000000000'||n)::uuid,'drill-'||n,'drill-'||n||'@example.invalid'
from generate_series(1,2) n;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('drill issuer','UTF8')));
insert into hanami_private.sessions(token_hash,account_id)
select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts;
insert into public.profiles(user_id) select id from hanami_private.accounts;
insert into public.lesson_revisions(lesson_id,revision,body,author_id)
select 'DRILL',1,'{}',id from hanami_private.accounts where firebase_uid='drill-2';
insert into public.attempts(owner_id,mode,score,submitted_at,completed)
select id,'quick',case when firebase_uid='drill-1' then 4 else 3 end,now(),true from hanami_private.accounts;
insert into hanami_private.notes(owner_id,deck_id,surface,reading,gloss,manual_key)
select owner_id,id,'水','みず','nước','drill' from hanami_private.decks;
insert into public.cards(owner_id,note_id,direction,version,state,due_at,schedule)
select owner_id,id,'ja',1,'review',now()+interval '1 day','{"reps":1,"state":2}' from hanami_private.notes;
insert into hanami_private.review_log(owner_id,event_id,card_id,version,rating,reviewed_at,local_day,was_new,
  before_state,after_state,library,parameters,result)
select owner_id,'first',id,0,3,now(),current_date,true,'{}',schedule,'drill','{}','{}' from public.cards;
