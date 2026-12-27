-- Existing decks stay at the root. No learner rows are re-keyed or rescheduled.
-- Applied to Hanami with a transaction-local integrity check on the five learner tables.
set lock_timeout='5s';
alter table hanami_private.decks
 add column parent_id uuid,
 add column archived_by uuid,
 add constraint deck_parent_owner foreign key (owner_id,parent_id) references hanami_private.decks(owner_id,id),
 add constraint deck_parent_check check (parent_id is null or (parent_id<>id and not is_default));
create unique index deck_sibling_name on hanami_private.decks(owner_id,parent_id,lower(name)) nulls not distinct;
drop index hanami_private.deck_name;
alter table public.cards add column trashed_at timestamptz;
alter table hanami_private.notes add column import_batch uuid;

-- Private, cycle-safe traversal. Changes to a learner's tree serialize on the profile lock.
create function hanami_private.deck_branch(me uuid, root uuid) returns setof uuid
language sql stable set search_path='' as $$
 with recursive branch(id) as (
  select id from hanami_private.decks where id=root and owner_id=me
  union
  select d.id from hanami_private.decks d join branch b on d.parent_id=b.id where d.owner_id=me
 ) select id from branch
$$;
revoke all on function hanami_private.deck_branch(uuid,uuid) from public,anon,authenticated;

create or replace function hanami_private.change_deck(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); target uuid:=(payload->>'id')::uuid; dest uuid:=(payload->>'to')::uuid;
 title text:=trim(payload->>'name'); cmd text:=payload->>'action'; parent uuid:=(payload->>'parent')::uuid;
 old_deck hanami_private.decks;
begin
 perform 1 from public.profiles where user_id=me for update;
 if not found then raise insufficient_privilege; end if;
 if payload ? 'revision' and payload->>'revision' is distinct from hanami_private.collection_version(me)
 then raise serialization_failure; end if;
 if parent is not null and not exists(select from hanami_private.decks where owner_id=me and id=parent and not archived)
 then raise insufficient_privilege; end if;
 if cmd='create' then
  insert into hanami_private.decks(owner_id,name,parent_id) values(me,title,parent) returning id into target;
 elsif cmd='limit' then
  update public.profiles set daily_new_limit=(payload->>'limit')::int where user_id=me;
 else
  select * into old_deck from hanami_private.decks where owner_id=me and id=target and not is_default for update;
  if not found or old_deck.archived_by is not null or (old_deck.archived and cmd not in ('restore','delete')) then raise insufficient_privilege; end if;
  case cmd
   when 'rename' then
    if not (payload ? 'parent') then parent:=old_deck.parent_id; end if;
    if parent in (select hanami_private.deck_branch(me,target)) then raise invalid_parameter_value; end if;
    update hanami_private.decks set name=title,parent_id=parent where id=target;
   when 'archive' then
    update hanami_private.decks set archived=true,archived_by=case when id<>target then target end
     where owner_id=me and not archived and id in (select hanami_private.deck_branch(me,target));
   when 'restore' then
    if exists(select from hanami_private.decks where id=old_deck.parent_id and archived) then raise invalid_parameter_value; end if;
    update hanami_private.decks set archived=false,archived_by=null where owner_id=me and (id=target or archived_by=target);
   when 'delete' then
    if dest in (select hanami_private.deck_branch(me,target)) or not exists(
      select from hanami_private.decks where owner_id=me and id=dest and not archived)
      or exists(select from hanami_private.decks where id=old_deck.parent_id and archived)
    then raise insufficient_privilege; end if;
    update hanami_private.decks set archived=false,archived_by=null where owner_id=me and archived_by=target;
    -- A sibling name conflict cancels this entire operation.
    update hanami_private.decks set parent_id=old_deck.parent_id where owner_id=me and parent_id=target;
    update hanami_private.notes set deck_id=dest where owner_id=me and deck_id=target;
    if exists(select from hanami_private.notes where deck_id=target) then raise serialization_failure; end if;
    delete from hanami_private.decks where id=target and owner_id=me;
   else raise invalid_parameter_value;
  end case;
 end if;
 return jsonb_build_object('id',target);
end $$;


create or replace function hanami_private.card_ready(cid uuid) returns boolean language sql stable set search_path='' as $$
 select not exists(select from public.cards where id=cid and trashed_at is not null)
 and not exists(select from hanami_private.review_log
  where buried_card=cid and undone_at is null and buried_until>now())
 and not exists(select from public.cards c join hanami_private.notes n on n.id=c.note_id
  where c.id=cid and n.kind='audio' and not hanami_private.has_recording(n.media))
$$;

create or replace function hanami_private.manage_notes(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); dest uuid:=(payload->>'deck')::uuid; cmd text:=payload->>'action';
 targets uuid[]; affected int; tag text:=payload->>'tag'; item jsonb; r hanami_private.notes;
 added int:=0; changed int:=0; skipped int:=0; n uuid; fingerprint text; seen text[]:='{}';
 ja text; kana text; vi text; exs jsonb; labels text[]; template text; asset text; blanks text[]; line jsonb;
 new_name text:=trim(payload->>'new_name'); batch_id uuid:=gen_random_uuid();
begin
 perform 1 from public.profiles where user_id=me for update;
 if not found then raise insufficient_privilege; end if;
 if payload->>'revision' is distinct from hanami_private.collection_version(me) then return '{"conflict":"revision"}'; end if;
 if cmd in ('trash','recover','trash_note') then
  update public.cards set trashed_at=case when cmd='recover' then null else now() end,version=version+1
  where owner_id=me and note_id is not null and (trashed_at is not null)=(cmd='recover')
   and case when cmd='trash_note' then note_id=(payload->>'id')::uuid else id=(payload->>'id')::uuid end;
  get diagnostics affected=row_count;
  if affected=0 then raise invalid_parameter_value; end if;
  return jsonb_build_object('changed',affected);
 end if;
 if cmd in ('import','move') and new_name is not null then
  dest:=(hanami_private.change_deck(jsonb_build_object('action','create','name',new_name,'parent',payload->>'parent'))->>'id')::uuid;
 end if;
 if cmd in ('move','import','template') and not exists(select from hanami_private.decks where owner_id=me and id=dest and not archived)
 then raise insufficient_privilege; end if;
 if cmd in ('move','tag','untag','suspend','resume') then
  select array_agg(distinct x::uuid) into targets from jsonb_array_elements_text(payload->'ids') x;
  if targets is null or cardinality(targets)>1000 or cardinality(targets)<>(select count(*) from hanami_private.notes
    where owner_id=me and id=any(targets)) then raise insufficient_privilege; end if;
  if cmd='move' then
   update hanami_private.notes set deck_id=dest where owner_id=me and id=any(targets);
  elsif cmd in ('tag','untag') then
   perform hanami_private.tag_set(array[tag]);
   update hanami_private.notes set tags=case when cmd='tag' then hanami_private.tag_set(array_append(tags,tag))
     else array_remove(tags,tag) end where owner_id=me and id=any(targets);
  end if;
  if cmd in ('move','suspend','resume') then
   update public.cards set version=version+1, suspended=case when cmd='move' then suspended else cmd='suspend' end
    where owner_id=me and note_id=any(targets) and (cmd='move' or (trashed_at is null and suspended<>(cmd='suspend')));
   get diagnostics affected=row_count;
  else select count(*) into affected from public.cards where owner_id=me and note_id=any(targets);
  end if;
  return jsonb_build_object('changed',affected,'deck',dest);
 end if;
 if cmd='template' then
  template:=payload->>'kind'; asset:=payload->>'media';
  ja:=trim(payload->>'surface'); kana:=trim(payload->>'reading'); vi:=trim(payload->>'gloss');
  if template='audio' then
   select x into line from hanami_private.current_lessons l cross join lateral jsonb_array_elements(l.body->'dialogue') x
    where x->>'audio_asset_id'=asset limit 1;
   if not found or not hanami_private.has_recording(asset) then raise invalid_parameter_value; end if;
   ja:=line->>'ja'; vi:=line->>'vi'; kana:=ja;
  elsif template='cloze' then
   select array_agg(x order by ord) into blanks from jsonb_array_elements_text(payload->'cues') with ordinality t(x,ord);
   if blanks is null or exists(select from unnest(blanks) x where x is null or length(x)>310 or position('［…］' in x)=0)
    then raise invalid_parameter_value; end if;
  elsif template is distinct from 'image' then raise invalid_parameter_value;
  end if;
  fingerprint:=template||':'||encode(sha256(convert_to(jsonb_build_array(ja,kana,vi,blanks,asset)::text,'UTF8')),'hex');
  insert into hanami_private.notes(owner_id,deck_id,surface,reading,gloss,kind,cues,media,manual_key)
   values(me,dest,ja,kana,vi,template,blanks,asset,fingerprint) returning id into n;
  insert into public.cards(owner_id,note_id,direction) values(me,n,'ja');
  if cardinality(blanks)=2 then insert into public.cards(owner_id,note_id,direction) values(me,n,'vi'); end if;
  return jsonb_build_object('added',coalesce(cardinality(blanks),1));
 end if;
 if cmd is distinct from 'import' or jsonb_typeof(payload->'rows') is distinct from 'array'
  or jsonb_array_length(payload->'rows') not between 1 and 1000 then raise invalid_parameter_value; end if;
 for item in select * from jsonb_array_elements(payload->'rows') loop
  ja:=trim(item->>'surface'); kana:=trim(item->>'reading'); vi:=trim(item->>'gloss');
  fingerprint:=encode(sha256(convert_to(jsonb_build_array(hanami_private.normal_term(ja),
   hanami_private.normal_term(kana),hanami_private.normal_term(vi))::text,'UTF8')),'hex');
  if fingerprint=any(seen) then skipped:=skipped+1; continue; end if;
  seen:=array_append(seen,fingerprint);
  select hanami_private.tag_set(array(select jsonb_array_elements_text(item->'tags'))) into labels;
  exs:=coalesce(item->'examples','[]');
  if jsonb_array_length(exs)>50 or exists(select from jsonb_array_elements(exs) x
    where coalesce(length(trim(x->>'ja')),0) not between 1 and 2000 or length(x->>'vi')>2000)
   then raise invalid_parameter_value; end if;
  select * into r from hanami_private.notes where owner_id=me and manual_key=fingerprint;
  if found then
   if payload->>'duplicates'='update' then
    -- Merge exs and labels; never move, overwrite a meaning, or reset an existing card.
    update hanami_private.notes set tags=hanami_private.tag_set(r.tags||labels),
      examples=r.examples||coalesce((select jsonb_agg(x) from jsonb_array_elements(exs) x
        where not r.examples @> jsonb_build_array(x)),'[]')
      where id=r.id and owner_id=me;
    changed:=changed+1;
   else skipped:=skipped+1; end if;
  else
   insert into hanami_private.notes(owner_id,deck_id,surface,reading,gloss,manual_key,tags,examples,import_batch)
    values(me,dest,ja,kana,vi,fingerprint,labels,exs,batch_id) returning id into n;
   insert into public.cards(owner_id,note_id,direction) values(me,n,'ja');
   if payload->>'reverse'='true' then insert into public.cards(owner_id,note_id,direction) values(me,n,'vi'); end if;
   added:=added+1;
  end if;
 end loop;
 if new_name is not null and added=0 then
  -- Nothing was inserted. Remove only the empty deck allocated in this transaction.
  delete from hanami_private.decks d where id=dest and owner_id=me and not exists(
    select from hanami_private.notes where deck_id=d.id);
  dest:=null;
 end if;
 return jsonb_build_object('deck',dest,'added',added,'changed',changed,'skipped',skipped);
end $$;

create or replace function hanami_private.deck_library() returns jsonb language sql stable security definer set search_path='' as $$
 with purged_lessons as (
  select distinct r.lesson_id
  from public.lesson_revisions r
  where r.withdrawal_mode='purge'
   and not exists(select from hanami_private.current_lessons cl where cl.lesson_id=r.lesson_id)
 )
 select jsonb_build_object(
  'collection',hanami_private.collection_version(p.user_id),
  'revision',hanami_private.preset_revision(p.user_id),
  'presets',coalesce((select jsonb_agg(to_jsonb(pr)-'owner_id' order by name)
    from hanami_private.review_presets pr where pr.owner_id=p.user_id),'[]'),
  'as_of',now(),
  'decks',coalesce((select jsonb_agg(to_jsonb(d)-'owner_id' order by is_default desc,name)
   from hanami_private.decks d where owner_id=p.user_id),'[]'),
  'notes',coalesce((select jsonb_agg(jsonb_build_object(
   'id',n.id,'import_batch',n.import_batch,'deck',n.deck_id,'tags',n.tags,
   'clips',coalesce((select jsonb_agg((c-'asset')||jsonb_build_object('available',hanami_private.clip_asset(c) is not null))
      from jsonb_array_elements(n.clips) c),'[]'),'kind',n.kind,'cues',n.cues,
   'manual',n.manual_key is not null and n.kind='basic',
   'audio',case when n.kind='audio' and hanami_private.has_recording(n.media) then n.media end,'surface',n.surface,'reading',n.reading,'gloss',n.gloss,
   'examples',case when pl.lesson_id is not null then '[]'::jsonb else n.examples end,
   'source',case when pl.lesson_id is not null then null else n.source end,
   'source_removed',pl.lesson_id is not null,
   'question_sources',case when pl.lesson_id is not null then '[]'::jsonb else n.question_sources end,
   'cards',(select jsonb_agg(jsonb_build_object('direction',direction,'id',c.id,'suspended',c.suspended,
    'trashed',c.trashed_at is not null,'buried',not hanami_private.card_ready(c.id),
    'forgotten',coalesce((select r.rating=1 from hanami_private.review_log r where r.card_id=c.id
      and r.undone_at is null order by r.version desc limit 1),false),
    'state',state,'due_at',due_at,'version',version) order by direction) from public.cards c where c.note_id=n.id)
  ) order by n.created_at desc,n.id)
  from hanami_private.notes n
  left join purged_lessons pl on pl.lesson_id=n.source
  where n.owner_id=p.user_id),'[]'),
  'timezone',timezone,'limit',daily_new_limit
 )
 from public.profiles p where user_id=(select hanami_private.account_id())
$$;

create or replace function hanami_private.review_queue(payload jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 with prefs as (
  select user_id,timezone,daily_new_limit,hanami_private.new_used(user_id,(now() at time zone timezone)::date) used
  from public.profiles where user_id=(select hanami_private.account_id())
 ), pool as (
  select c.id,c.version,c.direction,c.state,c.due_at,d.name deck,n.kind,
   case when n.kind='audio' then n.media end audio,
   case when n.kind='cloze' then n.cues[case when direction='ja' then 1 else 2 end]
        when n.kind='audio' then 'Nghe và nhớ lại câu'
        when n.kind='image' then 'Nhớ từ qua ảnh'
        when direction='ja' then surface else gloss end front,
   case state when 'new' then 3 when 'review' then 2 else 1 end priority
  from public.cards c join hanami_private.notes n on c.note_id=n.id
   join hanami_private.decks d on n.deck_id=d.id join prefs p on c.owner_id=p.user_id
  where not d.archived and not c.suspended and hanami_private.card_ready(c.id) and (payload->>'deck_id' is null or d.id in (select hanami_private.deck_branch((select user_id from prefs),(payload->>'deck_id')::uuid)))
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
 'server_now',now(),'tomorrow',(((now() at time zone timezone)::date+1)::timestamp at time zone timezone),
 'next',(select min(due_at) from pool where priority<3 and due_at>now()),
 'learning',(select count(*) from ready where priority=1),
 'cards',coalesce((select jsonb_agg(to_jsonb(b)-'priority' order by priority,due_at,id) from batch b),'[]'))
 from prefs
$$;

-- Summary contains counters only. The review page never needs the learner's answers.
create function hanami_private.deck_overview() returns jsonb language sql stable security definer set search_path='' as $$
 with prefs as (
  select user_id, greatest(0,daily_new_limit-hanami_private.new_used(user_id,(now() at time zone timezone)::date)) remaining
  from public.profiles where user_id=(select hanami_private.account_id())
 ), counts as (
  select n.deck_id,
   count(*) filter(where state='new') fresh,
   count(*) filter(where state in ('learning','relearning') and due_at>now()) learning,
   count(*) filter(where state<>'new' and due_at<=now()) due,
   min(due_at) filter(where state<>'new' and due_at>now()) upcoming
  from public.cards c join hanami_private.notes n on n.id=c.note_id
  where c.owner_id=(select user_id from prefs) and not c.suspended and hanami_private.card_ready(c.id)
  group by n.deck_id
 )
 select jsonb_build_object('collection',hanami_private.collection_version(p.user_id),'remaining',remaining,'as_of',now(),
  'decks',coalesce((select jsonb_agg((to_jsonb(d)-'owner_id')||jsonb_build_object(
   'fresh',coalesce(fresh,0),'learning',coalesce(learning,0),'due',coalesce(due,0),'upcoming',upcoming)
   order by d.is_default desc,d.name,d.id) from hanami_private.decks d left join counts c on c.deck_id=d.id
    where d.owner_id=p.user_id),'[]'))
 from prefs p
$$;
create function public.deck_overview() returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.deck_overview()
$$;
revoke all on function public.deck_overview(),hanami_private.deck_overview() from public,anon,authenticated;
grant execute on function public.deck_overview(),hanami_private.deck_overview() to anon;
reset lock_timeout;
