-- P0/C. Only session-bound functions can write managed cards or review history.
alter table public.profiles add column daily_new_limit smallint not null default 10 check(daily_new_limit between 0 and 50);

create table hanami_private.decks(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles on delete cascade,
 name text not null check(length(trim(name)) between 1 and 80), archived boolean not null default false,
 is_default boolean not null default false, unique(owner_id,id), check(not (is_default and archived))
);
create unique index default_deck on hanami_private.decks(owner_id) where is_default;
create unique index deck_name on hanami_private.decks(owner_id,lower(name));
create function hanami_private.initial_deck() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into hanami_private.decks(owner_id,name,is_default) values(new.user_id,'Từ đã lưu',true);
 return new;
end $$;
revoke all on function hanami_private.initial_deck() from public,anon,authenticated;
create trigger initial_deck after insert on public.profiles for each row execute function hanami_private.initial_deck();
insert into hanami_private.decks(owner_id,name,is_default) select user_id,'Từ đã lưu',true from public.profiles;

create table hanami_private.notes(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null,deck_id uuid not null,
 foreign key(owner_id,deck_id) references hanami_private.decks(owner_id,id) on delete cascade,
 unique(owner_id,id), sense_id text, source text, manual_key text,
 check((sense_id is null) <> (manual_key is null)),
 unique(owner_id,sense_id), unique(owner_id,manual_key),
 surface text not null check(length(surface) between 1 and 300),
 reading text not null check(length(reading) between 1 and 300),
 gloss text not null check(length(gloss) between 1 and 500),
 examples jsonb not null default '[]', created_at timestamptz not null default now()
);
create index notes_by_deck on hanami_private.notes(owner_id,deck_id);

-- Keep compatibility with the original P0/A personal cards. Managed fronts/backs derive from notes.
alter table public.cards
 alter column front drop not null,alter column back drop not null,
 add column note_id uuid,add column direction text check(direction in ('ja','vi')),
 add foreign key(owner_id,note_id) references hanami_private.notes(owner_id,id) on delete cascade,
 add unique(note_id,direction),
 add check((note_id is null and direction is null and front is not null and back is not null)
  or (note_id is not null and direction is not null and front is null and back is null)),
 add column version integer not null default 0, add column schedule jsonb,
 add column state text not null default 'new' check(state in ('new','learning','review','relearning')),
 add column due_at timestamptz not null default now();
alter policy own_card on public.cards
 using(note_id is null and owner_id=(select hanami_private.account_id()))
 with check(note_id is null and owner_id=(select hanami_private.account_id()));
create index cards_due on public.cards(owner_id,state,due_at,id) where note_id is not null;
create table hanami_private.review_log(
 owner_id uuid not null, event_id text not null check(length(event_id) between 1 and 100),
 primary key(owner_id,event_id), card_id uuid not null references public.cards on delete cascade,
 version integer not null, unique(card_id,version), rating smallint not null check(rating between 1 and 4),
 reviewed_at timestamptz not null, local_day date not null, was_new boolean not null,
 before_state jsonb not null, after_state jsonb not null, library text not null, parameters jsonb not null,
 result jsonb not null
);
create index daily_introductions on hanami_private.review_log(owner_id,local_day) where was_new;
alter table hanami_private.decks enable row level security;
alter table hanami_private.notes enable row level security;
alter table hanami_private.review_log enable row level security;
revoke all on hanami_private.decks,hanami_private.notes,hanami_private.review_log from public,anon,authenticated;

create function hanami_private.deck_library() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('decks',coalesce((select jsonb_agg(to_jsonb(d)-'owner_id' order by is_default desc,name)
 from hanami_private.decks d where owner_id=p.user_id),'[]'),
 'notes',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'deck',deck_id,'surface',surface,'reading',reading,
 'gloss',gloss,'examples',examples,'source',source,'cards',(select jsonb_agg(jsonb_build_object('direction',direction,
 'state',state,'due_at',due_at,'version',version) order by direction) from public.cards c where c.note_id=n.id))
 order by created_at desc,id) from hanami_private.notes n where n.owner_id=p.user_id),'[]'),
 'timezone',timezone,'limit',daily_new_limit)
 from public.profiles p where user_id=(select hanami_private.account_id())
$$;

create function hanami_private.change_deck(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); target uuid:=(payload->>'id')::uuid; dest uuid:=(payload->>'to')::uuid;
 title text:=trim(payload->>'name'); cmd text:=payload->>'action';
begin
 perform 1 from public.profiles where user_id=me for update;
 if not found then raise insufficient_privilege; end if;
 if cmd='create' then
  insert into hanami_private.decks(owner_id,name) values(me,title) returning id into target;
 elsif cmd='limit' then
  update public.profiles set daily_new_limit=(payload->>'limit')::int where user_id=me;
 else
  if not exists(select from hanami_private.decks where owner_id=me and id=target and not is_default) then raise insufficient_privilege; end if;
  case cmd
   when 'rename' then update hanami_private.decks set name=title where id=target;
   when 'archive','restore' then update hanami_private.decks set archived=cmd='archive' where id=target;
   when 'delete' then
    if dest=target or not exists(select from hanami_private.decks where owner_id=me and id=dest and not archived) then raise insufficient_privilege; end if;
    update hanami_private.notes set deck_id=dest where deck_id=target;
    delete from hanami_private.decks where id=target;
   else raise invalid_parameter_value;
  end case;
 end if;
 return jsonb_build_object('id',target);
end $$;

create function hanami_private.normal_term(t text) returns text language sql immutable set search_path='' as $$
 select lower(trim(regexp_replace(pg_catalog.normalize(t,'NFKC'),'[[:space:]]+',' ','g')))
$$;
revoke all on function hanami_private.normal_term(text) from public,anon,authenticated;

create function hanami_private.save_note(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); dest uuid:=(payload->>'deck')::uuid; nid uuid:=(payload->>'id')::uuid;
 sid text:=payload->>'sense'; code text:=payload->>'code'; term jsonb; doc jsonb; src_line jsonb;
 ja text:=trim(payload->>'surface'); kana text:=trim(payload->>'reading'); vi text:=trim(payload->>'gloss');
 ex jsonb:=payload->'example'; fingerprint text; dirs jsonb:=payload->'directions';
 matched uuid; editing boolean:=nid is not null; added integer;
begin
 perform 1 from public.profiles where user_id=me for update;
 if not found or not exists(select from hanami_private.decks where id=dest and owner_id=me and not archived) then raise insufficient_privilege; end if;
 if jsonb_typeof(dirs) is distinct from 'array' or jsonb_array_length(dirs) not between 1 and 2
  or not dirs <@ '["ja","vi"]'::jsonb then raise invalid_parameter_value; end if;
 if editing then
  select sense_id,source into sid,code from hanami_private.notes where id=nid and owner_id=me;
  if not found then raise insufficient_privilege; end if;
 elsif sid is not null then
  if payload->>'attempt' is not null then
   select r.body,r.lesson_id into doc,code from public.attempts a join public.lesson_revisions r on a.revision_id=r.id
    where a.owner_id=me and a.id=(payload->>'attempt')::uuid and r.withdrawn_at is null;
  else
   select body into doc from hanami_private.current_lessons where lesson_id=code;
  end if;
  select v into term from jsonb_array_elements(doc->'vocabulary') v where v->>'sense_id'=sid;
  if not found then raise insufficient_privilege; end if;
  ja:=term->>'surface'; kana:=term->>'reading'; vi:=term->>'gloss_vi';
  if payload->>'line' is not null then
   select l into src_line from jsonb_array_elements(doc->'dialogue') l where l->>'id'=payload->>'line'
    and l->'terms' @> jsonb_build_array(jsonb_build_object('sense_id',sid));
   if not found then raise invalid_parameter_value; end if;
   ex:=jsonb_build_object('ja',src_line->>'ja','vi',src_line->>'vi');
  else
   ex:=jsonb_build_object('ja',term->>'example_ja','vi',term->>'example_vi');
  end if;
 end if;
 if ex is not null and (jsonb_typeof(ex)<>'object' or coalesce(length(trim(ex->>'ja')),0) not between 1 and 2000
  or length(ex->>'vi')>2000) then raise invalid_parameter_value; end if;
 if sid is null then
  code:=null;
  fingerprint:=encode(sha256(convert_to(jsonb_build_array(hanami_private.normal_term(ja),
   hanami_private.normal_term(kana),hanami_private.normal_term(vi))::text,'UTF8')),'hex');
 end if;
 select id into matched from hanami_private.notes where owner_id=me and (sense_id=sid or manual_key=fingerprint);
 if matched is not null and matched is distinct from nid then
  if editing or exists(select from public.cards c where c.note_id=matched and dirs ? c.direction) then
   return jsonb_build_object('id',matched,'duplicate',true);
  end if;
  nid:=matched;
 elsif editing then
  update hanami_private.notes set surface=ja,reading=kana,gloss=vi,manual_key=fingerprint,deck_id=dest where id=nid;
  -- Reject submissions from an open review of the previous text.
  update public.cards set version=version+1 where note_id=nid;
 else
  insert into hanami_private.notes(owner_id,deck_id,sense_id,source,surface,reading,gloss,manual_key)
   values(me,dest,sid,code,ja,kana,vi,fingerprint) returning id into nid;
 end if;
 if ex is not null then
  update hanami_private.notes set examples=examples||jsonb_build_array(ex) where id=nid and not examples @> jsonb_build_array(ex);
 end if;
 insert into public.cards(owner_id,note_id,direction)
  select me,nid,d from jsonb_array_elements_text(dirs) d on conflict(note_id,direction) do nothing;
 get diagnostics added=row_count;
 return jsonb_build_object('id',nid,'added',added,'duplicate',false);
end $$;

create function hanami_private.new_used(me uuid,day_key date) returns integer language sql stable set search_path='' as $$
 select count(*)::int from hanami_private.review_log where owner_id=me and local_day=day_key and was_new
$$;
revoke all on function hanami_private.new_used(uuid,date) from public,anon,authenticated;

create function hanami_private.review_queue(payload jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 with prefs as (
  select user_id,timezone,daily_new_limit,hanami_private.new_used(user_id,(now() at time zone timezone)::date) used
  from public.profiles where user_id=(select hanami_private.account_id())
 ), pool as (
  select c.id,c.version,c.direction,c.state,c.due_at,d.name deck,
   case when direction='ja' then surface else gloss end front,
   case state when 'new' then 3 when 'review' then 2 else 1 end priority
  from public.cards c join hanami_private.notes n on c.note_id=n.id
   join hanami_private.decks d on n.deck_id=d.id join prefs p on c.owner_id=p.user_id
  where not d.archived and (payload->>'deck_id' is null or d.id=(payload->>'deck_id')::uuid)
 ), ready as (
  select * from pool where priority<3 and due_at<=now()
  union all
  (select * from pool where priority=3 order by due_at,id limit (select greatest(0,daily_new_limit-used) from prefs))
 ), batch as (
  select * from ready order by priority,due_at,id limit greatest(1,least(100,(payload->>'limit')::int))
 )
 select jsonb_build_object('limit',daily_new_limit,'used',used,'timezone',timezone,
 'total',(select count(*) from ready),'new',(select count(*) from ready where priority=3),
 'waiting',(select count(*) from pool where priority=3),
 'next',(select min(due_at) from pool where priority<3 and due_at>now()),
 'cards',coalesce((select jsonb_agg(to_jsonb(b)-'priority' order by priority,due_at,id) from batch b),'[]'))
 from prefs
$$;

-- A read checks replay/version before running FSRS. On commit, serialize on the profile and check again.
create function hanami_private.review_step(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); eid text:=payload->>'event_id'; grade int:=(payload->>'rating')::int;
 expected int:=(payload->>'version')::int; c public.cards; note hanami_private.notes; previous hanami_private.review_log;
 p public.profiles; change jsonb:=payload->'change'; stamp timestamptz; day_key date; response jsonb; current_info jsonb;
begin
 if change is not null then
  if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(payload->>'issuer','UTF8'))) then raise insufficient_privilege; end if;
  select * into p from public.profiles where user_id=me for update;
 else
  select * into p from public.profiles where user_id=me;
 end if;
 if not found then raise insufficient_privilege; end if;
 select * into c from public.cards where id=(payload->>'card_id')::uuid and owner_id=me and note_id is not null;
 if not found then raise insufficient_privilege; end if;
 current_info:=jsonb_build_object('card_id',c.id,'version',c.version,'state',c.state,'due_at',c.due_at);
 select * into previous from hanami_private.review_log where owner_id=me and event_id=eid;
 if found then
  if previous.card_id=c.id and previous.version=expected and previous.rating=grade then
   return jsonb_build_object('result',previous.result);
  end if;
  return current_info||'{"conflict":"event"}'::jsonb;
 end if;
 if c.version is distinct from expected then return current_info||'{"conflict":"version"}'::jsonb; end if;
 select * into note from hanami_private.notes where id=c.note_id;
 stamp:=case when change is null then clock_timestamp() else (change->>'at')::timestamptz end;
 day_key:=(stamp at time zone p.timezone)::date;
 if not exists(select from hanami_private.decks where id=note.deck_id and not archived)
  or (c.state<>'new' and c.due_at>stamp)
  or (c.state='new' and hanami_private.new_used(me,day_key)>=p.daily_new_limit) then
  return current_info||'{"conflict":"unavailable"}'::jsonb;
 end if;
 if change is null then
  if eid is null then
   return jsonb_build_object('answer',jsonb_build_object('surface',note.surface,'reading',note.reading,
    'gloss',note.gloss,'examples',note.examples));
  end if;
  return jsonb_build_object('at',stamp,'schedule',c.schedule,'due_at',c.due_at);
 end if;
 update public.cards set schedule=change->'after',version=version+1,due_at=(change#>>'{after,due}')::timestamptz,
  state=change->>'state' where id=c.id
  returning jsonb_build_object('event_id',eid,'card_id',id,'version',version,'due_at',due_at,'state',state) into response;
 insert into hanami_private.review_log(owner_id,event_id,card_id,version,rating,reviewed_at,local_day,was_new,
  before_state,after_state,library,parameters,result)
 values(me,eid,c.id,c.version,grade,stamp,day_key,c.state='new',change->'before',change->'after',
  change->>'library',change->'parameters',response);
 return jsonb_build_object('result',response);
end $$;

create function public.deck_library() returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.deck_library()
$$;
revoke all on function public.deck_library(),hanami_private.deck_library() from public,anon,authenticated;
grant execute on function public.deck_library(),hanami_private.deck_library() to anon;

create function public.change_deck(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.change_deck(payload)
$$;
revoke all on function public.change_deck(jsonb),hanami_private.change_deck(jsonb) from public,anon,authenticated;
grant execute on function public.change_deck(jsonb),hanami_private.change_deck(jsonb) to anon;

create function public.save_note(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.save_note(payload)
$$;
revoke all on function public.save_note(jsonb),hanami_private.save_note(jsonb) from public,anon,authenticated;
grant execute on function public.save_note(jsonb),hanami_private.save_note(jsonb) to anon;

create function public.review_queue(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.review_queue(payload)
$$;
revoke all on function public.review_queue(jsonb),hanami_private.review_queue(jsonb) from public,anon,authenticated;
grant execute on function public.review_queue(jsonb),hanami_private.review_queue(jsonb) to anon;

create function public.review_step(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.review_step(payload)
$$;
revoke all on function public.review_step(jsonb),hanami_private.review_step(jsonb) from public,anon,authenticated;
grant execute on function public.review_step(jsonb),hanami_private.review_step(jsonb) to anon;
