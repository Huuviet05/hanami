-- Wave 10. Keep existing IDs, FSRS schedules and events unchanged.
set lock_timeout='5s';
alter table hanami_private.notes
 add column tags text[] not null default '{}' check(cardinality(tags)<=64),
 add column kind text not null default 'basic' check(kind in ('basic','audio','cloze','image')),
 add column cues text[], add column media text,
 add constraint valid_cue check (
  (kind='basic' and cues is null and media is null) or
  (kind='cloze' and cues is not null and cardinality(cues) between 1 and 2 and media is null) or
  (kind='audio' and media is not null and media ~ '^[a-zA-Z0-9_-]{1,96}[.](wav|mp3)$') or
  (kind='image' and media is not null and length(media)<=180000 and media ~ '^data:image/webp;base64,UklGR[A-Za-z0-9+/]+=*$')
 );

-- A low-cost edit token for concurrent imports and bulk changes. It covers the whole selection,
-- including new/deleted notes and any change to a sibling card since preview.
create function hanami_private.collection_version(me uuid) returns text language sql stable set search_path='' as $$
 select encode(sha256(convert_to(jsonb_build_array(hanami_private.preset_revision(me),
  (select jsonb_agg(jsonb_build_array(id,xmin::text) order by id) from hanami_private.notes where owner_id=me),
  (select jsonb_agg(jsonb_build_array(id,version) order by id) from public.cards where owner_id=me and note_id is not null)
 )::text,'UTF8')),'hex')
$$;
create function hanami_private.has_recording(asset text) returns boolean language sql stable set search_path='' as $$
 select exists(select from storage.objects where bucket_id='lesson-audio' and name=asset)
 and exists(select from hanami_private.current_lessons l
   where l.body->'dialogue' @> jsonb_build_array(jsonb_build_object('audio_asset_id',asset)))
$$;
create or replace function hanami_private.card_ready(cid uuid) returns boolean language sql stable set search_path='' as $$
 select not exists(select from hanami_private.review_log
  where buried_card=cid and undone_at is null and buried_until>now())
 and not exists(select from public.cards c join hanami_private.notes n on n.id=c.note_id
  where c.id=cid and n.kind='audio' and not hanami_private.has_recording(n.media))
$$;
create function hanami_private.tag_set(input text[]) returns text[] language plpgsql immutable set search_path='' as $$
declare result text[];
begin
 if exists(select from unnest(input) t where t is null or length(t) not between 1 and 40
    or t ~ '[[:space:],;]' or t ~ '^[=+@-]') then raise invalid_parameter_value; end if;
 select coalesce(array_agg(distinct t order by t),'{}') into result from unnest(input) t;
 if cardinality(result)>64 then raise invalid_parameter_value; end if;
 return result;
end $$;

create function hanami_private.manage_notes(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); dest uuid:=(payload->>'deck')::uuid; cmd text:=payload->>'action';
 targets uuid[]; affected int; tag text:=payload->>'tag'; item jsonb; r hanami_private.notes;
 added int:=0; changed int:=0; skipped int:=0; n uuid; fingerprint text; seen text[]:='{}';
 ja text; kana text; vi text; exs jsonb; labels text[]; template text; asset text; blanks text[]; line jsonb;
begin
 perform 1 from public.profiles where user_id=me for update;
 if not found then raise insufficient_privilege; end if;
 if payload->>'revision' is distinct from hanami_private.collection_version(me) then return '{"conflict":"revision"}'; end if;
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
    where owner_id=me and note_id=any(targets) and (cmd='move' or suspended<>(cmd='suspend'));
   get diagnostics affected=row_count;
  else select count(*) into affected from public.cards where owner_id=me and note_id=any(targets);
  end if;
  return jsonb_build_object('changed',affected);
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
   insert into hanami_private.notes(owner_id,deck_id,surface,reading,gloss,manual_key,tags,examples)
    values(me,dest,ja,kana,vi,fingerprint,labels,exs) returning id into n;
   insert into public.cards(owner_id,note_id,direction) values(me,n,'ja');
   if payload->>'reverse'='true' then insert into public.cards(owner_id,note_id,direction) values(me,n,'vi'); end if;
   added:=added+1;
  end if;
 end loop;
 return jsonb_build_object('added',added,'changed',changed,'skipped',skipped);
end $$;

-- Existing manual editor must not turn a cloze or media note into a basic note.
create function hanami_private.guard_template() returns trigger language plpgsql set search_path='' as $$
begin
 if old.kind<>'basic' and new.manual_key is distinct from old.manual_key then raise invalid_parameter_value; end if;
 return new;
end $$;
revoke all on function hanami_private.guard_template(),hanami_private.collection_version(uuid),
 hanami_private.has_recording(text),hanami_private.tag_set(text[]) from public,anon,authenticated;
create trigger guard_template before update of manual_key on hanami_private.notes
 for each row execute function hanami_private.guard_template();

create function hanami_private.card_resources(payload jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 select case when hanami_private.account_id() is null then null
 when payload ? 'card_id' then (
  select to_jsonb(n.media) from public.cards c join hanami_private.notes n on n.id=c.note_id
  where c.owner_id=hanami_private.account_id() and c.id=(payload->>'card_id')::uuid and n.kind='image')
 else (select coalesce(jsonb_agg(jsonb_build_object('lesson',l.lesson_id,'asset',x->>'audio_asset_id',
  'ja',x->>'ja','vi',x->>'vi') order by l.lesson_id,ord),'[]')
  from hanami_private.current_lessons l cross join lateral jsonb_array_elements(l.body->'dialogue') with ordinality t(x,ord)
   join storage.objects o on o.bucket_id='lesson-audio' and o.name=x->>'audio_asset_id'
  where length(x->>'ja') between 1 and 300 and length(x->>'vi') between 1 and 500)
 end
$$;
create function public.manage_notes(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.manage_notes(payload)
$$;
revoke all on function public.manage_notes(jsonb),hanami_private.manage_notes(jsonb) from public,anon,authenticated;
grant execute on function public.manage_notes(jsonb),hanami_private.manage_notes(jsonb) to anon;
create function public.card_resources(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.card_resources(payload)
$$;
revoke all on function public.card_resources(jsonb),hanami_private.card_resources(jsonb) from public,anon,authenticated;
grant execute on function public.card_resources(jsonb),hanami_private.card_resources(jsonb) to anon;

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
   'id',n.id,'deck',n.deck_id,'tags',n.tags,'kind',n.kind,'cues',n.cues,
   'manual',n.manual_key is not null and n.kind='basic',
   'audio',case when n.kind='audio' and hanami_private.has_recording(n.media) then n.media end,'surface',n.surface,'reading',n.reading,'gloss',n.gloss,
   'examples',case when pl.lesson_id is not null then '[]'::jsonb else n.examples end,
   'source',case when pl.lesson_id is not null then null else n.source end,
   'source_removed',pl.lesson_id is not null,
   'question_sources',case when pl.lesson_id is not null then '[]'::jsonb else n.question_sources end,
   'cards',(select jsonb_agg(jsonb_build_object('direction',direction,'id',c.id,'suspended',c.suspended,
    'buried',not hanami_private.card_ready(c.id),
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
  where not d.archived and not c.suspended and hanami_private.card_ready(c.id) and (payload->>'deck_id' is null or d.id=(payload->>'deck_id')::uuid)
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

create or replace function hanami_private.review_step(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); eid text:=payload->>'event_id'; grade int:=(payload->>'rating')::int;
 expected int:=(payload->>'version')::int; c public.cards; note hanami_private.notes; previous hanami_private.review_log;
 p public.profiles; change jsonb:=payload->'change'; stamp timestamptz; day_key date; response jsonb; current_info jsonb;
 config jsonb; other uuid; deadline timestamptz; leech boolean:=false;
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
   if previous.undone_at is not null then return current_info||'{"conflict":"undone"}'::jsonb; end if;
   return jsonb_build_object('result',previous.result);
  end if;
  return current_info||'{"conflict":"event"}'::jsonb;
 end if;
 if c.version is distinct from expected then return current_info||'{"conflict":"version"}'::jsonb; end if;
 select * into note from hanami_private.notes where id=c.note_id;
 stamp:=case when change is null then clock_timestamp() else (change->>'at')::timestamptz end;
 day_key:=(stamp at time zone p.timezone)::date;
 config:=hanami_private.deck_preset(note.deck_id);
 if c.suspended or not hanami_private.card_ready(c.id)
  or not exists(select from hanami_private.decks where id=note.deck_id and not archived)
  or (c.state<>'new' and c.due_at>stamp)
  or (c.state='new' and hanami_private.new_used(me,day_key)>=p.daily_new_limit) then
  return current_info||'{"conflict":"unavailable"}'::jsonb;
 end if;
 if change is null then
  if eid is null then
   return jsonb_build_object('at',stamp,'preset',config,'schedule',c.schedule,'due_at',c.due_at,
    'answer',jsonb_build_object('surface',note.surface,'reading',note.reading,
    'gloss',note.gloss,'examples',note.examples));
  end if;
  return jsonb_build_object('at',stamp,'preset',config,'schedule',c.schedule,'due_at',c.due_at);
 end if;
 -- Legacy clients can still grade only with the original, unassigned 90% preset.
 if (change ? 'preset' and change->'preset' is distinct from config)
   or (not change ? 'preset' and config->>'id' is not null)
   or (change ? 'preset' and (change#>>'{parameters,request_retention}')::numeric
       is distinct from (config->>'retention')::numeric/100)
   or day_key<>(clock_timestamp() at time zone p.timezone)::date then
  return current_info||'{"conflict":"preset"}'::jsonb;
 end if;
 if (config->>'bury_siblings')::boolean then
  deadline:=(day_key+1)::timestamp at time zone p.timezone;
  select id into other from public.cards where note_id=c.note_id and id<>c.id
   and not(state in ('learning','relearning') and due_at<deadline) limit 1;
 end if;
 if grade=1 then
  select count(*)=3 and bool_and(rating=1) into leech from
   (select rating from hanami_private.review_log where card_id=c.id and undone_at is null
    order by version desc limit 3) recent;
 end if;
 update public.cards set schedule=change->'after',version=version+1,due_at=(change#>>'{after,due}')::timestamptz,
  state=change->>'state' where id=c.id
  returning jsonb_build_object('event_id',eid,'card_id',id,'leech',leech,'version',version,'due_at',due_at,'state',state) into response;
 insert into hanami_private.review_log(owner_id,event_id,card_id,version,rating,reviewed_at,local_day,was_new,
  before_state,after_state,library,parameters,result,prior_card,preset,recorded_at,review_session,buried_card,buried_until)
 values(me,eid,c.id,c.version,grade,stamp,day_key,c.state='new',change->'before',change->'after',
  change->>'library',change->'parameters',response,
  jsonb_build_object('schedule',c.schedule,'state',c.state,'due_at',c.due_at),config,clock_timestamp(),
  hanami_private.review_session_key(),other,case when other is not null then deadline end);
 return jsonb_build_object('result',response);
end $$;
reset lock_timeout;
