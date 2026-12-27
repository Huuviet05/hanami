begin;
set local plpgsql.check_asserts=on;
insert into hanami_private.accounts(id,firebase_uid,email)
 select ('70000000-0000-4000-8000-00000000000'||n)::uuid,'deck-'||n,'deck-'||n||'@example.invalid' from generate_series(1,2) n;
insert into public.profiles(user_id) select id from hanami_private.accounts where firebase_uid like 'deck-%';
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid like 'deck-%';
create function pg_temp.edit(data jsonb) returns jsonb language sql as $$
 select public.manage_notes(data||jsonb_build_object('revision',public.deck_library()->>'collection'))
$$;
set local role anon;
set local request.headers='{"x-hanami-session":"deck-1"}';
do $$
declare base text; root text; child text; req jsonb; result jsonb; old jsonb; cid text; nid text;
begin
 base:=public.deck_library()#>>'{decks,0,id}';
 root:=public.change_deck('{"action":"create","name":"A"}')->>'id';
 req:=jsonb_build_object('action','import','new_name','B','parent',root,'reverse',true,
   'rows','[{"surface":"学校","reading":"がっこう","gloss":"trường học","tags":[],"examples":[]}]'::jsonb);
 result:=pg_temp.edit(req);
 child:=result->>'deck';
 assert child is not null and result->>'added'='1';
 assert (public.deck_overview()->'decks') @> jsonb_build_array(jsonb_build_object('id',child,'parent_id',root,'fresh',2));
 assert jsonb_array_length(public.review_queue(jsonb_build_object('deck_id',root))->'cards')>0;
 old:=public.deck_library()#>'{notes,0}';
 assert old->>'import_batch' is not null;
 nid:=old->>'id'; cid:=old#>>'{cards,0,id}';
 begin
   perform pg_temp.edit(req);
   assert false;
 exception when unique_violation then null; end;
 perform pg_temp.edit(req||'{"new_name":"C"}'::jsonb);
 assert jsonb_array_length(public.deck_overview()->'decks')=3;
 begin
   perform public.change_deck(jsonb_build_object('action','rename','id',root,'name','A','parent',child));
   assert false;
 exception when invalid_parameter_value then null; end;
 perform public.change_deck(jsonb_build_object('action','rename','id',root,'name','D','parent',base));
 perform public.change_deck(jsonb_build_object('action','archive','id',root));
 assert jsonb_array_length(public.review_queue('{}')->'cards')=0;
 perform public.change_deck(jsonb_build_object('action','restore','id',root));
 perform public.change_deck(jsonb_build_object('action','delete','id',root,'to',base));
 assert (public.deck_overview()->'decks') @> jsonb_build_array(jsonb_build_object('id',child,'parent_id',base,'fresh',2));
 assert public.deck_library()#>'{notes,0,cards}'=old->'cards';
 perform pg_temp.edit(jsonb_build_object('action','trash','id',cid));
 assert (public.deck_overview()->'decks') @> jsonb_build_array(jsonb_build_object('id',child,'fresh',1));
 perform pg_temp.edit(jsonb_build_object('action','recover','id',cid));
 assert public.deck_library()#>>'{notes,0,cards,0,due_at}'=old#>>'{cards,0,due_at}';
 perform pg_temp.edit(jsonb_build_object('action','trash_note','id',nid));
 assert jsonb_array_length(public.review_queue('{}')->'cards')=0;
 perform pg_temp.edit(jsonb_build_object('action','move','ids',jsonb_build_array(nid),'new_name','E'));
 assert public.deck_library()#>>'{notes,0,deck}'<>child;
 perform set_config('request.headers','{"x-hanami-session":"deck-2"}',true);
 begin
   perform public.change_deck(jsonb_build_object('action','create','name','F','parent',child));
   assert false;
 exception when insufficient_privilege then null; end;
end $$;
rollback;
select 'DECK_TREE PASS';
