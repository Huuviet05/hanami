-- Wave 9. Additive upgrade. No rewrite of existing schedules or review records.
set lock_timeout = '5s';
create table hanami_private.review_presets(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles on delete cascade,
 name text not null check(length(trim(name)) between 1 and 60),
 retention smallint not null check(retention between 70 and 97),
 bury_siblings boolean not null, version int not null default 1 check(version>0),
 unique(owner_id,id)
);
create unique index review_preset_names on hanami_private.review_presets(owner_id,lower(name));
alter table hanami_private.review_presets enable row level security;
revoke all on hanami_private.review_presets from public,anon,authenticated;
grant select on hanami_private.review_presets to hanami_backup_role;
create policy backup_read on hanami_private.review_presets for select to hanami_backup_role using (true);
alter function hanami_private.backup_coverage() rename to backup_coverage_p0;
revoke all on function hanami_private.backup_coverage_p0() from hanami_backup_role;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_p0() || jsonb_build_object('review_presets',
   (select count(*) from hanami_private.review_presets))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

alter table hanami_private.decks add column preset_id uuid,
 add foreign key(owner_id,preset_id) references hanami_private.review_presets(owner_id,id);
create index decks_by_preset on hanami_private.decks(owner_id,preset_id);
alter table public.cards add column suspended boolean not null default false;
alter table hanami_private.review_log
 add column prior_card jsonb, add column preset jsonb,
 add column recorded_at timestamptz, add column review_session bytea,
 add column buried_card uuid, add column buried_until timestamptz,
 add column undone_at timestamptz, add column undo_request uuid, add column undo_receipt jsonb,
 add check ((undone_at is null)=(undo_request is null) and (undo_request is null)=(undo_receipt is null));
create unique index review_undo_once on hanami_private.review_log(owner_id,undo_request) where undo_request is not null;
create index last_session_review on hanami_private.review_log(owner_id,review_session,recorded_at desc,event_id desc);
create index sibling_holds on hanami_private.review_log(buried_card,buried_until) where undone_at is null and buried_card is not null;

-- Signed-in session binding only. No browser token or login verifier in the archive.
create function hanami_private.review_session_key() returns bytea language sql stable set search_path='' as $$
 select sha256(hanami_private.session_hash() || convert_to('hanami.review.v1','UTF8'))
$$;
create function hanami_private.last_grade(me uuid) returns text language sql stable set search_path='' as $$
 select event_id from hanami_private.review_log where owner_id=me and review_session=hanami_private.review_session_key()
 order by recorded_at desc,event_id desc limit 1
$$;
create function hanami_private.card_ready(cid uuid) returns boolean language sql stable set search_path='' as $$
 select not exists(select from hanami_private.review_log
   where buried_card=cid and undone_at is null and buried_until>now())
$$;
create or replace function hanami_private.new_used(me uuid,day_key date) returns integer language sql stable set search_path='' as $$
 select count(*)::int from hanami_private.review_log where owner_id=me and local_day=day_key and was_new and undone_at is null
$$;

-- The revision also protects the list of affected decks displayed before saving.
create function hanami_private.preset_revision(me uuid) returns text language sql stable set search_path='' as $$
 select encode(sha256(convert_to(jsonb_build_array(
   (select jsonb_agg(to_jsonb(d) order by id) from hanami_private.decks d where owner_id=me),
   (select jsonb_agg(to_jsonb(p) order by id) from hanami_private.review_presets p where owner_id=me)
 )::text,'UTF8')),'hex')
$$;
create function hanami_private.deck_preset(did uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('deck_id',d.id,'id',p.id,'version',coalesce(p.version,0),
   'retention',coalesce(p.retention,90),'bury_siblings',coalesce(p.bury_siblings,false))
 from hanami_private.decks d left join hanami_private.review_presets p on p.id=d.preset_id where d.id=did
$$;
revoke all on function hanami_private.review_session_key(),hanami_private.last_grade(uuid),
 hanami_private.card_ready(uuid),hanami_private.preset_revision(uuid),hanami_private.deck_preset(uuid)
 from public,anon,authenticated;

create function hanami_private.save_review_preset(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id(); pid uuid:=(payload->>'id')::uuid; cmd text:=payload->>'action';
 targets uuid[]; v int:=(payload->>'version')::int;
begin
 perform 1 from public.profiles where user_id=me for update;
 if not found then raise insufficient_privilege; end if;
 if payload->>'revision' is distinct from hanami_private.preset_revision(me) then return '{"conflict":"revision"}'; end if;
 select array_agg(distinct t::uuid) into targets from jsonb_array_elements_text(payload->'decks') t;
 if targets is null or cardinality(targets)<>(select count(*) from hanami_private.decks where owner_id=me and id=any(targets))
 then raise insufficient_privilege; end if;
 if cmd='create' and pid is null then
  insert into hanami_private.review_presets(owner_id,name,retention,bury_siblings)
  values(me,trim(payload->>'name'),(payload->>'retention')::int,(payload->>'bury_siblings')::boolean)
  returning id into pid;
 elsif cmd='edit' and pid is not null then
  update hanami_private.review_presets set name=trim(payload->>'name'),retention=(payload->>'retention')::int,
   bury_siblings=(payload->>'bury_siblings')::boolean, version=version+1
  where owner_id=me and id=pid and version=v;
  if not found then return '{"conflict":"version"}'; end if;
  -- A removed assignment reverts to the built-in default.
  update hanami_private.decks set preset_id=null where owner_id=me and preset_id=pid and not(id=any(targets));
 elsif cmd='assign' then
  if pid is not null and not exists(select from hanami_private.review_presets where id=pid and owner_id=me and version=v)
  then return '{"conflict":"version"}'; end if;
 else raise invalid_parameter_value;
 end if;
 update hanami_private.decks set preset_id=pid where owner_id=me and id=any(targets);
 return jsonb_build_object('id',pid);
end $$;

-- Undo is a compensating write. Replaying a request returns the original receipt.
create function hanami_private.undo_review(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id(); req uuid:=(payload->>'request_id')::uuid;
 p public.profiles; r hanami_private.review_log; c public.cards; receipt jsonb;
begin
 select * into p from public.profiles where user_id=me for update;
 if not found or req is null then raise insufficient_privilege; end if;
 select * into r from hanami_private.review_log where owner_id=me and event_id=payload->>'event_id';
 if not found or r.review_session is distinct from hanami_private.review_session_key() or r.prior_card is null
  or r.card_id is distinct from (payload->>'card_id')::uuid or r.version+1 is distinct from (payload->>'version')::int
 then return '{"conflict":"session"}'; end if;
 if r.undo_request=req then return jsonb_build_object('result',r.undo_receipt); end if;
 if r.undone_at is not null or r.event_id is distinct from hanami_private.last_grade(me)
  or exists(select from hanami_private.review_log where owner_id=me and undo_request=req)
 then return '{"conflict":"event"}'; end if;
 select * into c from public.cards where id=r.card_id and owner_id=me for update;
 if not found or c.version<>r.version+1 then return '{"conflict":"version"}'; end if;
 update public.cards set version=version+1,state=r.prior_card->>'state',due_at=(r.prior_card->>'due_at')::timestamptz,
  schedule=nullif(r.prior_card->'schedule','null'::jsonb) where id=c.id
 returning jsonb_build_object('event_id',r.event_id,'card_id',id,'version',version,'state',state,'due_at',due_at) into receipt;
 receipt:=receipt||jsonb_build_object('remaining',greatest(0,p.daily_new_limit-hanami_private.new_used(me,
   (now() at time zone p.timezone)::date)+case when r.was_new and r.local_day=(now() at time zone p.timezone)::date then 1 else 0 end));
 update hanami_private.review_log set undone_at=clock_timestamp(),undo_request=req,undo_receipt=receipt
 where owner_id=me and event_id=r.event_id;
 return jsonb_build_object('result',receipt);
end $$;

create or replace function hanami_private.deck_library() returns jsonb language sql stable security definer set search_path='' as $$
 with purged_lessons as (
  select distinct r.lesson_id
  from public.lesson_revisions r
  where r.withdrawal_mode='purge'
   and not exists(select from hanami_private.current_lessons cl where cl.lesson_id=r.lesson_id)
 )
 select jsonb_build_object(
  'revision',hanami_private.preset_revision(p.user_id),
  'presets',coalesce((select jsonb_agg(to_jsonb(pr)-'owner_id' order by name)
    from hanami_private.review_presets pr where pr.owner_id=p.user_id),'[]'),
  'as_of',now(),
  'decks',coalesce((select jsonb_agg(to_jsonb(d)-'owner_id' order by is_default desc,name)
   from hanami_private.decks d where owner_id=p.user_id),'[]'),
  'notes',coalesce((select jsonb_agg(jsonb_build_object(
   'id',n.id,'deck',n.deck_id,'surface',n.surface,'reading',n.reading,'gloss',n.gloss,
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
  select c.id,c.version,c.direction,c.state,c.due_at,d.name deck,
   case when direction='ja' then surface else gloss end front,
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
 'next',(select min(due_at) from pool where priority<3 and due_at>now()),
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
   return jsonb_build_object('answer',jsonb_build_object('surface',note.surface,'reading',note.reading,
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

create function hanami_private.card_history(payload jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 with mine as (select hanami_private.account_id() me)
 select coalesce(jsonb_agg(jsonb_build_object(
   'event_id',r.event_id,'version',r.version+1,'rating',r.rating,'at',r.reviewed_at,
   'before_due',coalesce(r.prior_card->>'due_at',r.before_state->>'due'),
   'due',coalesce(r.result->>'due_at',r.after_state->>'due'),
   'preset_version',r.preset->'version','retention',coalesce((r.preset->>'retention')::int,90),
   'undone',r.undone_at is not null,
   'can_undo',coalesce(r.undone_at is null and r.prior_card is not null and c.version=r.version+1
     and r.event_id=hanami_private.last_grade(m.me),false)
  ) order by r.version desc),'[]')
 from mine m join hanami_private.review_log r on r.owner_id=m.me
 join public.cards c on c.id=r.card_id and c.owner_id=m.me
 where r.card_id=(payload->>'card_id')::uuid
$$;

create function hanami_private.suspend_card(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); wanted boolean:=(payload->>'suspended')::boolean;
begin
 perform 1 from public.profiles where user_id=me for update;
 if not found then raise insufficient_privilege; end if;
 update public.cards set suspended=wanted,version=version+1
 where id=(payload->>'card_id')::uuid and owner_id=me and note_id is not null
   and version=(payload->>'version')::int and suspended<>wanted;
 if not found then return '{"conflict":"version"}'; end if;
 return '{"ok":true}';
end $$;

-- Scope the changes to existing reporting queries. Abort on any unexpected source drift.
do $report$
declare
 dashboard text:=pg_get_functiondef('hanami_private.today_dashboard()'::regprocedure);
 stats text:=pg_get_functiondef('hanami_private.skill_analytics(jsonb)'::regprocedure);
begin
 if regexp_count(dashboard,'not d[.]archived and c[.]state')<>2
    or regexp_count(dashboard,'not d2[.]archived and c2[.]state')<>1
    or regexp_count(dashboard,'where rl[.]owner_id=me[.]user_id')<>1
    or regexp_count(stats,'where rl[.]owner_id=me[.]user_id')<>1 then
   raise exception 'Unexpected dashboard/analytics definitions';
 end if;
 dashboard:=replace(dashboard,'not d.archived and c.state',
   'not d.archived and not c.suspended and hanami_private.card_ready(c.id) and c.state');
 dashboard:=replace(dashboard,'not d2.archived and c2.state',
   'not d2.archived and not c2.suspended and hanami_private.card_ready(c2.id) and c2.state');
 execute replace(dashboard,'where rl.owner_id=me.user_id','where rl.owner_id=me.user_id and rl.undone_at is null');
 execute replace(stats,'where rl.owner_id=me.user_id','where rl.owner_id=me.user_id and rl.undone_at is null');
end $report$;

reset lock_timeout;

-- Public invokers follow the existing Firebase session RPC boundary.
create function public.save_review_preset(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.save_review_preset(payload)
$$;
revoke all on function public.save_review_preset(jsonb),hanami_private.save_review_preset(jsonb) from public,anon,authenticated;
grant execute on function public.save_review_preset(jsonb),hanami_private.save_review_preset(jsonb) to anon;
create function public.undo_review(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.undo_review(payload)
$$;
revoke all on function public.undo_review(jsonb),hanami_private.undo_review(jsonb) from public,anon,authenticated;
grant execute on function public.undo_review(jsonb),hanami_private.undo_review(jsonb) to anon;
create function public.card_history(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.card_history(payload)
$$;
revoke all on function public.card_history(jsonb),hanami_private.card_history(jsonb) from public,anon,authenticated;
grant execute on function public.card_history(jsonb),hanami_private.card_history(jsonb) to anon;
create function public.suspend_card(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.suspend_card(payload)
$$;
revoke all on function public.suspend_card(jsonb),hanami_private.suspend_card(jsonb) from public,anon,authenticated;
grant execute on function public.suspend_card(jsonb),hanami_private.suspend_card(jsonb) to anon;
