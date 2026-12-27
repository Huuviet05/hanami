begin;
set local plpgsql.check_asserts=on;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('purge-test','UTF8')));
insert into hanami_private.accounts(id,firebase_uid,email)
 select ('71000000-0000-4000-8000-00000000000'||n)::uuid,'trash-'||n,'trash-'||n||'@example.invalid' from generate_series(1,2) n;
insert into public.profiles(user_id) select id from hanami_private.accounts where firebase_uid like 'trash-%';
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid like 'trash-%';
insert into hanami_private.decks(owner_id,name,parent_id)
 select owner_id,'Child',id from hanami_private.decks where owner_id='71000000-0000-4000-8000-000000000001';
insert into hanami_private.notes(owner_id,deck_id,surface,reading,gloss,manual_key)
 select owner_id,id,'水','みず','nước',id::text from hanami_private.decks where owner_id::text like '71000000-%';
insert into public.cards(owner_id,note_id,direction,version,state,due_at,schedule,trashed_at)
 select n.owner_id,n.id,v.direction,1,'review',now()+interval '1 day','{"reps":1,"state":2}',
 case when d.is_default or v.direction='ja' then now() end
 from hanami_private.notes n join hanami_private.decks d on d.id=n.deck_id
 cross join (values ('ja'),('vi')) v(direction) where n.owner_id::text like '71000000-%';
insert into hanami_private.review_log(owner_id,event_id,card_id,version,rating,reviewed_at,local_day,was_new,
  before_state,after_state,library,parameters,result)
 select owner_id,id::text,id,0,3,now(),current_date,true,'{}',schedule,'drill','{}','{}' from public.cards where owner_id::text like '71000000-%';

set local role anon;
set local request.headers='{"x-hanami-session":"trash-1"}';
do $$
declare
 base jsonb:='{"issuer":"purge-test","confirmed":true,"count":1}';
 root text:=public.deck_library()#>>'{decks,0,id}';
 first_id text; active_id text; other_id text; revision text; cmd jsonb;
begin
 select n#>>'{cards,0,id}' into first_id from jsonb_array_elements(public.deck_library()->'notes') n where n->>'deck'=root;
 select n#>>'{cards,1,id}' into active_id from jsonb_array_elements(public.deck_library()->'notes') n where n->>'deck'<>root;
 perform set_config('request.headers','{"x-hanami-session":"trash-2"}',true);
 other_id:=public.deck_library()#>>'{notes,0,cards,0,id}';
 perform set_config('request.headers','{"x-hanami-session":"trash-1"}',true);
 revision:=public.deck_library()->>'collection';
 cmd:=base||jsonb_build_object('scope','single','card',first_id,'revision',revision);
 begin perform public.purge_trashed_cards(cmd-'issuer');assert false;exception when insufficient_privilege then null;end;
 begin perform public.purge_trashed_cards(cmd-'confirmed');assert false;exception when invalid_parameter_value then null;end;
 assert public.purge_trashed_cards(cmd||jsonb_build_object('card',other_id)) ? 'conflict';
 assert public.purge_trashed_cards(cmd||jsonb_build_object('card',active_id)) ? 'conflict';
 assert public.purge_trashed_cards(cmd)->>'changed'='1';
 assert public.purge_trashed_cards(cmd) ? 'conflict';
 assert jsonb_array_length(public.deck_library()->'notes')=2;
 cmd:=base||jsonb_build_object('scope','deck','deck',root,'revision',public.deck_library()->>'collection');
 begin perform public.purge_trashed_cards(cmd);assert false;exception when invalid_parameter_value then null;end;
 cmd:=cmd||'{"confirmation":"XÓA"}';
 begin perform public.purge_trashed_cards(cmd||'{"count":2}');assert false;exception when serialization_failure then null;end;
 assert public.purge_trashed_cards(cmd)->>'changed'='1';
 assert jsonb_array_length(public.deck_library()->'notes')=1;
 assert jsonb_array_length(public.deck_library()#>'{notes,0,cards}')=2;
 cmd:=(cmd-'deck')||jsonb_build_object('scope','account','revision',public.deck_library()->>'collection');
 assert public.purge_trashed_cards(cmd)->>'changed'='1';
 assert public.deck_library()#>>'{notes,0,cards,0,id}'=active_id;
end $$;
reset role;
do $$ begin
 assert (select count(*)=1 from hanami_private.review_log where owner_id='71000000-0000-4000-8000-000000000001');
 assert (select count(*)=2 from hanami_private.review_log where owner_id='71000000-0000-4000-8000-000000000002');
 assert (select count(*)=2 from public.cards where owner_id='71000000-0000-4000-8000-000000000002' and trashed_at is not null);
 assert (select count(*)=1 from public.cards where owner_id='71000000-0000-4000-8000-000000000001' and trashed_at is null and version=1);
end $$;
rollback;
select 'PURGE_CARDS PASS';
