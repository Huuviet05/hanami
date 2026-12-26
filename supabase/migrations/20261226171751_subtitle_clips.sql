-- Subtitle cues belong to a single private note. No new schedules or media copies.
set lock_timeout='5s';
alter table hanami_private.notes add column clips jsonb not null default '[]'
 check (jsonb_typeof(clips)='array' and jsonb_array_length(clips)<=100);

create function hanami_private.clip_asset(cue jsonb) returns text
language sql stable set search_path='' as $$
 select x->>'audio_asset_id'
 from hanami_private.current_lessons r
 cross join lateral jsonb_array_elements(r.body->'dialogue') x
 join storage.objects o on o.bucket_id='lesson-audio' and o.name=x->>'audio_asset_id'
 where r.lesson_id=cue->>'code' and r.revision=(cue->>'revision')::int
 and x->>'id'=cue->>'line' and x->>'audio_asset_id'=cue->>'asset'
 limit 1
$$;

create function hanami_private.subtitle_clip(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 dest uuid:=(payload->>'deck')::uuid;
 lesson text:=payload->>'code'; rev int:=(payload->>'revision')::int;
 sid text:=payload->>'sense'; line jsonb; cue jsonb; note uuid; saved jsonb;
 stamp int:=(payload->>'at_ms')::int; inserted boolean:=false;
begin
 if me is null then raise insufficient_privilege; end if;
 if payload->>'action'='play' then
  select c into cue from hanami_private.notes n cross join lateral jsonb_array_elements(n.clips) c
   where n.owner_id=me and n.id=(payload->>'note')::uuid and c->>'code'=lesson
    and c->>'line'=payload->>'line' and (c->>'revision')::int=rev;
  if not found then return null; end if;
  return to_jsonb(hanami_private.clip_asset(cue));
 end if;
 if payload->>'action' is distinct from 'save' or stamp is null or stamp not between 0 and 3600000
  then raise invalid_parameter_value; end if;
 perform 1 from public.profiles where user_id=me for update;
 if not found or not exists(select from hanami_private.decks where id=dest and owner_id=me and not archived)
  then raise insufficient_privilege; end if;
 select x into line from hanami_private.current_lessons r cross join lateral jsonb_array_elements(r.body->'dialogue') x
  where r.lesson_id=lesson and r.revision=rev and x->>'id'=payload->>'line';
 if not found then raise insufficient_privilege; end if;
 cue:=jsonb_build_object('code',lesson,'revision',rev,'line',line->>'id','asset',line->>'audio_asset_id','at_ms',stamp);
 if hanami_private.clip_asset(cue) is null then raise insufficient_privilege; end if;
 if sid is not null then
  -- Resolve the word, inflected form and example from the live lesson. Never accept client text.
  saved:=hanami_private.save_note(jsonb_build_object('deck',dest,'directions',jsonb_build_array('ja'),
   'code',lesson,'line',line->>'id','sense',sid));
  note:=(saved->>'id')::uuid;
  inserted:=coalesce((saved->>'added')::int,0)>0;
 else
  sid:='subtitle:'||lesson||':'||rev||':'||(line->>'id');
  select id into note from hanami_private.notes where owner_id=me and sense_id=sid;
  if not found then
   insert into hanami_private.notes(owner_id,deck_id,sense_id,source,surface,reading,gloss)
    values(me,dest,sid,lesson,line->>'ja',line->>'ja',line->>'vi') returning id into note;
   insert into public.cards(owner_id,note_id,direction) values(me,note,'ja');
   inserted:=true;
  end if;
 end if;
 if note is null then raise invalid_parameter_value; end if;
 update hanami_private.notes set clips=clips||jsonb_build_array(cue)
  where id=note and owner_id=me and not clips @> jsonb_build_array(cue-'at_ms');
 return jsonb_build_object('id',note,'added',inserted);
end $$;
create function public.subtitle_clip(payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select hanami_private.subtitle_clip(payload) $$;
revoke all on function hanami_private.clip_asset(jsonb),hanami_private.subtitle_clip(jsonb),
 public.subtitle_clip(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.subtitle_clip(jsonb),public.subtitle_clip(jsonb) to anon;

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
   'id',n.id,'deck',n.deck_id,'tags',n.tags,
   'clips',coalesce((select jsonb_agg((c-'asset')||jsonb_build_object('available',hanami_private.clip_asset(c) is not null))
      from jsonb_array_elements(n.clips) c),'[]'),'kind',n.kind,'cues',n.cues,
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
reset lock_timeout;
