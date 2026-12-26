-- Wave 12. A user-owned source and a resumable import share one stable ID.
set lock_timeout='5s';
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('private-library','private-library',false,3145728,array['application/octet-stream']);

create table hanami_private.personal_media(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references hanami_private.accounts(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 140),
 origin text not null check(length(trim(origin)) between 1 and 240),
 rights text not null check(rights in ('own','licensed','personal')),
 scope text not null default 'private' check(scope='private'),
 acknowledged_at timestamptz not null default now(),
 expires_at timestamptz,
 fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$'),
 kind text not null check(kind in ('mp3','mp4','text')),
 bytes int not null check(bytes between 0 and 104857600),
 duration_ms int not null check(duration_ms between 1 and 1800000),
 version int not null default 1,
 cues jsonb not null,
 position_ms int not null default 0 check(position_ms>=0 and position_ms<=duration_ms),
 bookmark text,
 state text not null default 'queued' check(state in ('queued','processing','done','failed','cancelled','deleting')),
 failure text,
 updated_at timestamptz not null default now(),
 unique(owner_id,fingerprint),
 check ((kind='text')=(bytes=0))
);
create index personal_recent on hanami_private.personal_media(owner_id,updated_at desc);
create table hanami_private.media_exports(
 id uuid primary key, media_id uuid not null references hanami_private.personal_media on delete cascade,
 version int not null, valid_until timestamptz not null default now()+interval '1 hour'
);
create index export_media on hanami_private.media_exports(media_id);

-- The CMS can register version-specific evidence without exposing it to clients.
create table hanami_private.resource_rights(
 resource text not null, version int not null check(version>0),
 origin text not null check(length(trim(origin))>0),
 provenance text not null check(provenance in ('own','licensed','personal')),
 reviewer text not null check(length(trim(reviewer))>0),
 evidence text not null check(length(trim(evidence))>0),
 scope text not null check(scope in ('study','private','withdrawn')),
 expires_at timestamptz, credit text not null, allow_text boolean not null default true,
 primary key(resource,version),check(provenance<>'personal' or scope='private')
);
do $rls$ declare t regclass; begin
 foreach t in array array['hanami_private.personal_media'::regclass,'hanami_private.media_exports'::regclass,'hanami_private.resource_rights'::regclass] loop
  execute format('alter table %s enable row level security',t);
  execute format('revoke all on %s from public,anon,authenticated',t);
  execute format('grant select on %s to hanami_backup_role',t);
  execute format('create policy backup_read on %s for select to hanami_backup_role using (true)',t);
 end loop;
end $rls$;

create function hanami_private.private_part(path text,operation text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from hanami_private.personal_media p
  where p.owner_id=(select hanami_private.account_id())
  and p.id::text=split_part(path,'_',1) and path ~ '^[0-9a-f-]{36}_(0|[1-9][0-9]?)[.]bin$'
  and case when path ~ '^[0-9a-f-]{36}_(0|[1-9][0-9]?)[.]bin$' then split_part(split_part(path,'_',2),'.',1)::int*3145728<p.bytes else false end
  and case when operation='delete' then p.state in ('deleting','cancelled')
     when p.state in ('deleting','cancelled') then operation='read'
     when p.expires_at<=now() then false
     when operation='insert' then p.state='processing'
     else p.state in ('done','processing','failed') end)
$$;
revoke all on function hanami_private.private_part(text,text) from public,anon,authenticated;
grant execute on function hanami_private.private_part(text,text) to anon;
create policy private_upload on storage.objects for insert to anon with check
 (bucket_id='private-library' and hanami_private.private_part(name,'insert'));
create policy private_read on storage.objects for select to anon using
 (bucket_id='private-library' and hanami_private.private_part(name,'read'));
create policy private_delete on storage.objects for delete to anon using
 (bucket_id='private-library' and hanami_private.private_part(name,'delete'));
create policy library_backup_bucket on storage.buckets for select to hanami_backup_role using (id='private-library');
create policy library_backup_metadata on storage.objects for select to hanami_backup_role using (bucket_id='private-library');
create policy library_backup_download on storage.objects for select to anon using
 (bucket_id='private-library' and (select hanami_private.backup_storage_allowed()));

alter function hanami_private.backup_coverage() rename to backup_coverage_v2;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v2()||jsonb_build_object(
 'personal_media',(select count(*) from hanami_private.personal_media),
 'media_exports',(select count(*) from hanami_private.media_exports),
 'resource_rights',(select count(*) from hanami_private.resource_rights),
 'objects',(select count(*) from storage.objects where bucket_id in ('lesson-media','lesson-audio','private-library')))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

create function hanami_private.validate_track(items jsonb,duration int) returns void
language plpgsql immutable set search_path='' as $$
begin
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)>1200
 or exists(select from jsonb_array_elements(items) c where
   coalesce(c->>'id','')!~'^[a-zA-Z0-9_-]{1,60}$' or coalesce(length(trim(c->>'ja')),0) not between 1 and 500
   or length(c->>'vi')>700 or coalesce((c->>'start')::int,-1)<0 or coalesce((c->>'end')::int,0)<=(c->>'start')::int
   or (c->>'end')::int>duration)
 or (select count(distinct c->>'id') from jsonb_array_elements(items) c)<>jsonb_array_length(items)
 then raise invalid_parameter_value; end if;
end $$;
revoke all on function hanami_private.validate_track(jsonb,int) from public,anon,authenticated;

create function hanami_private.library_action(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); cmd text:=payload->>'action'; item hanami_private.personal_media;
 input_id uuid:=(payload->>'id')::uuid; size int; span int; track jsonb; cue jsonb;
 note uuid; sid text; exp hanami_private.media_exports;
begin
 if me is null then raise insufficient_privilege; end if;
 if cmd='list' then
  return coalesce((select jsonb_agg((to_jsonb(p)-'owner_id'-'cues'-'fingerprint')||jsonb_build_object(
    'count',jsonb_array_length(cues),'expired',coalesce(expires_at<=now(),false)) order by updated_at desc)
    from hanami_private.personal_media p where owner_id=me),'[]');
 end if;
 if cmd in ('get','file') then
  select * into item from hanami_private.personal_media where owner_id=me and id=input_id
   and state='done' and (expires_at is null or expires_at>now());
  if not found then return null; end if;
  return to_jsonb(item)-'owner_id'-'fingerprint';
 end if;
 if cmd in ('begin','finish','fail','upload','cancel','delete','removed') and not exists(
  select from hanami_private.session_issuer where digest=sha256(convert_to(payload->>'issuer','UTF8')))
 then raise insufficient_privilege; end if;
 if cmd='begin' then
  perform pg_advisory_xact_lock(932417301);
  select * into item from hanami_private.personal_media where owner_id=me and fingerprint=payload->>'fingerprint' for update;
  if payload->>'resume' is not null and item.id is distinct from (payload->>'resume')::uuid
   then return '{"error":"resume"}'; end if;
  if item.state in ('deleting','cancelled') or item.expires_at<=now() then return '{"error":"unavailable"}'; end if;
  if not found then
   size:=(payload->>'bytes')::int; span:=(payload->>'duration')::int; track:=payload->'cues';
   if (select count(*)>=100 or coalesce(sum(bytes),0)+size>209715200 from hanami_private.personal_media where owner_id=me)
     or (select coalesce(sum(bytes),0)+size>524288000 from hanami_private.personal_media)
    then return '{"error":"quota"}'; end if;
   perform hanami_private.validate_track(track,span);
   if (payload->>'expires_at')::timestamptz<=now() or (size=0 and jsonb_array_length(track)=0)
    then raise invalid_parameter_value; end if;
   insert into hanami_private.personal_media(owner_id,title,origin,rights,expires_at,fingerprint,kind,bytes,duration_ms,cues)
    values(me,trim(payload->>'title'),trim(payload->>'origin'),payload->>'rights',(payload->>'expires_at')::timestamptz,
      payload->>'fingerprint',payload->>'kind',size,span,track) returning * into item;
  end if;
  if item.state='failed' then
   perform hanami_private.validate_track(payload->'cues',(payload->>'duration')::int);
   update hanami_private.personal_media set state='queued',failure=null,cues=payload->'cues',
    duration_ms=(payload->>'duration')::int where id=item.id returning * into item;
  end if;
  return jsonb_build_object('id',item.id,'state',item.state);
 end if;
 select * into item from hanami_private.personal_media where id=input_id and owner_id=me for update;
 if not found then return null; end if;
 if cmd in ('delete','cancel') then
  if cmd='cancel' and item.state='done' then raise invalid_parameter_value; end if;
  update hanami_private.personal_media set state=case when cmd='cancel' then 'cancelled' else 'deleting' end where id=input_id;
  return jsonb_build_object('bytes',item.bytes);
 elsif cmd='removed' and item.state in ('deleting','cancelled') then
  if exists(select from storage.objects where bucket_id='private-library' and split_part(name,'_',1)=input_id::text)
    then raise invalid_parameter_value; end if;
  delete from hanami_private.personal_media where id=input_id;
  return '{"ok":true}';
 end if;
 if item.expires_at<=now() then return null; end if;
 if cmd='upload' and item.state in ('queued','processing') then
  update hanami_private.personal_media set state='processing' where id=input_id;
  return jsonb_build_object('bytes',item.bytes,'kind',item.kind,'fingerprint',item.fingerprint);
 elsif cmd='fail' and item.state in ('queued','processing') then
  update hanami_private.personal_media set state='failed',failure=left(payload->>'failure',240) where id=input_id;
  return '{"ok":true}';
 elsif cmd='finish' and item.state='processing' then
  span:=(payload->>'duration')::int;
  perform hanami_private.validate_track(item.cues,span);
  if exists(select from generate_series(0,ceil(item.bytes/3145728.0)::int-1) i where not exists(
   select from storage.objects where bucket_id='private-library' and name=input_id::text||'_'||i||'.bin'
    and (metadata->>'size')::int=least(3145728,item.bytes-i*3145728))) then raise invalid_parameter_value; end if;
  update hanami_private.personal_media set state='done',duration_ms=span,updated_at=now() where id=input_id;
  return '{"ok":true}';
 end if;
 if item.state<>'done' then return null; end if;
 if (payload->>'version')::int is distinct from item.version then return '{"error":"conflict"}'; end if;
 if cmd='edit' then
  track:=payload->'cues';
  perform hanami_private.validate_track(track,item.duration_ms);
  if item.kind='text' and jsonb_array_length(track)=0 then raise invalid_parameter_value; end if;
  update hanami_private.personal_media set cues=track,version=version+1,updated_at=now(),
   bookmark=case when exists(select from jsonb_array_elements(track) c where c->>'id'=item.bookmark) then item.bookmark end
   where id=input_id;
  return jsonb_build_object('version',item.version+1);
 elsif cmd='position' then
  if payload->>'bookmark' is not null and not exists(select from jsonb_array_elements(item.cues) c where c->>'id'=payload->>'bookmark')
    then raise invalid_parameter_value; end if;
  update hanami_private.personal_media set position_ms=(payload->>'position')::int,updated_at=now(),
    bookmark=case when payload?'bookmark' then payload->>'bookmark' else bookmark end where id=input_id;
  return '{"ok":true}';
 elsif cmd='export' then
  insert into hanami_private.media_exports(id,media_id,version) values((payload->>'job')::uuid,input_id,item.version)
   on conflict do nothing;
  select * into exp from hanami_private.media_exports where id=(payload->>'job')::uuid and media_id=input_id
   and version=item.version and valid_until>now();
  if not found then return '{"error":"expired"}'; end if;
  return jsonb_build_object('cues',item.cues,'id',exp.id);
 elsif cmd='card' then
  select c into cue from jsonb_array_elements(item.cues) c where c->>'id'=payload->>'line';
  if not found or length(cue->>'ja')>300 or length(cue->>'vi') not between 1 and 500
   or coalesce(length(trim(cue->>'vi')),0)=0 then raise invalid_parameter_value; end if;
  sid:='private:'||item.id||':'||item.version||':'||(cue->>'id');
  select id into note from hanami_private.notes where owner_id=me and sense_id=sid;
  if not found then
   insert into hanami_private.notes(owner_id,deck_id,sense_id,surface,reading,gloss,clips)
    select me,d.id,sid,cue->>'ja',cue->>'ja',cue->>'vi',
     case when item.kind='text' then '[]'::jsonb else jsonb_build_array(jsonb_build_object(
       'code',item.id,'line',cue->>'id','revision',item.version,'personal',true,
       'at_ms',cue->'start','end_ms',cue->'end')) end
    from hanami_private.decks d where d.owner_id=me and d.is_default and not d.archived returning id into note;
   if note is null then raise invalid_parameter_value; end if;
   insert into public.cards(owner_id,note_id,direction) values(me,note,'ja');
  end if;
  return jsonb_build_object('id',note);
 end if;
 raise invalid_parameter_value;
end $$;
create function public.library_action(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.library_action(payload)
$$;
revoke all on function public.library_action(jsonb),hanami_private.library_action(jsonb) from public,anon,authenticated;
grant execute on function public.library_action(jsonb),hanami_private.library_action(jsonb) to anon;

-- Administrative register. Existing CMS resources retain their published policy
-- until a more restrictive rights record is registered.
create function hanami_private.resource_allowed(key text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select scope='study' and (expires_at is null or expires_at>now())
 from hanami_private.resource_rights where resource=key order by version desc limit 1),true)
$$;
revoke all on function hanami_private.resource_allowed(text) from public,anon,authenticated;
grant execute on function hanami_private.resource_allowed(text) to anon;
create policy licensed_media on storage.objects as restrictive for select to anon using (
 bucket_id not in ('lesson-audio','lesson-media') or (select hanami_private.backup_storage_allowed()) or hanami_private.resource_allowed(name));

create function hanami_private.check_attempt_rights() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='attempt_items' then
  if exists(select from hanami_private.question_revisions q where q.id=new.question_revision_id and
   (not hanami_private.resource_allowed(q.image_asset_id) or not hanami_private.resource_allowed(q.audio_asset_id)
    or not hanami_private.resource_allowed('question:'||q.id))) then raise insufficient_privilege; end if;
 elsif new.revision_id is not null and exists(
   select from public.lesson_revisions l where l.id=new.revision_id and
    (not hanami_private.resource_allowed('lesson:'||l.id) or exists(
     select from jsonb_array_elements(l.body->'dialogue') x where not hanami_private.resource_allowed(x->>'audio_asset_id'))))
 then raise insufficient_privilege; end if;
 return new;
end $$;
revoke all on function hanami_private.check_attempt_rights() from public,anon,authenticated;
create trigger lesson_rights before insert on public.attempts for each row execute function hanami_private.check_attempt_rights();
create trigger quiz_rights before insert on hanami_private.attempt_items for each row execute function hanami_private.check_attempt_rights();

create or replace function hanami_private.has_recording(asset text) returns boolean language sql stable set search_path='' as $$
 select hanami_private.resource_allowed(asset)
 and exists(select from storage.objects where bucket_id='lesson-audio' and name=asset)
 and exists(select from hanami_private.current_lessons l
   where l.body->'dialogue' @> jsonb_build_array(jsonb_build_object('audio_asset_id',asset)))
$$;
create or replace function hanami_private.clip_asset(cue jsonb) returns text language sql stable set search_path='' as $$
 select case when cue->>'personal'='true' then (
    select 'personal' from hanami_private.personal_media p where p.owner_id=hanami_private.account_id()
      and p.id=(cue->>'code')::uuid and p.version=(cue->>'revision')::int and p.state='done'
      and (p.expires_at is null or p.expires_at>now()))
 else (select x->>'audio_asset_id'
  from hanami_private.current_lessons r
  cross join lateral jsonb_array_elements(r.body->'dialogue') x
  join storage.objects o on o.bucket_id='lesson-audio' and o.name=x->>'audio_asset_id'
  where r.lesson_id=cue->>'code' and r.revision=(cue->>'revision')::int
   and x->>'id'=cue->>'line' and x->>'audio_asset_id'=cue->>'asset'
   and hanami_private.resource_allowed(cue->>'asset') limit 1) end
$$;
reset lock_timeout;
