-- Folders, placement and revocable read-only capabilities. No existing row changes.
set lock_timeout='5s';
create table hanami_private.media_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references hanami_private.accounts on delete cascade,
  parent_id uuid references hanami_private.media_folders on delete no action,
  title text not null check(length(btrim(title)) between 1 and 100),
  check(id is distinct from parent_id)
);
create unique index folder_siblings on hanami_private.media_folders(owner_id,parent_id,lower(title)) nulls not distinct;
create index folder_parent on hanami_private.media_folders(parent_id);

create table hanami_private.media_items (
  media_id uuid primary key references hanami_private.personal_media on delete cascade,
  folder_id uuid references hanami_private.media_folders on delete no action,
  permission text check(permission in ('own','licensed','personal')),
  evidence text check(length(btrim(evidence)) between 1 and 240),
  confirmed_at timestamptz,
  check(permission is null or (confirmed_at is not null and (permission<>'licensed' or evidence is not null)))
);
create index folder_contents on hanami_private.media_items(folder_id);

create table hanami_private.media_shares (
  id uuid primary key,
  verifier text not null unique check(verifier ~ '^[a-f0-9]{64}$'),
  folder_id uuid unique references hanami_private.media_folders on delete cascade,
  media_id uuid unique references hanami_private.personal_media on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  check(num_nonnulls(folder_id,media_id)=1)
);

do $rls$ declare t regclass; begin
 foreach t in array array['hanami_private.media_folders'::regclass,'hanami_private.media_items'::regclass,'hanami_private.media_shares'::regclass] loop
  execute format('alter table %s enable row level security',t);
  execute format('revoke all on %s from public,anon,authenticated',t);
  execute format('grant select on %s to hanami_backup_role',t);
  execute format('create policy backup_read on %s for select to hanami_backup_role using (true)',t);
 end loop;
end $rls$;
alter function hanami_private.backup_coverage() rename to backup_coverage_v3;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v3() || jsonb_build_object(
 'media_folders',(select count(*) from hanami_private.media_folders),
 'media_items',(select count(*) from hanami_private.media_items),
 'media_shares',(select count(*) from hanami_private.media_shares))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

create function hanami_private.folder_tree(root uuid)
returns table(id uuid, owner_id uuid, parent_id uuid, title text, depth int)
language sql stable set search_path='' as $$
 with recursive tree as (
   select f.id,f.owner_id,null::uuid as parent_id,f.title,1 as depth
   from hanami_private.media_folders f where f.id=root
   union all
   select c.id,c.owner_id,c.parent_id,c.title,p.depth+1
   from hanami_private.media_folders c join tree p on c.parent_id=p.id and c.owner_id=p.owner_id
   where p.depth<12
 ) select * from tree
$$;
revoke all on function hanami_private.folder_tree(uuid) from public,anon,authenticated;

-- Called inside owner/guest definer functions only.
create function hanami_private.visible_media(single_id uuid, folder uuid)
returns setof hanami_private.personal_media language sql stable set search_path='' as $$
 select p.* from hanami_private.personal_media p
 left join hanami_private.media_items i on i.media_id=p.id
 where (p.id=single_id or exists(select from hanami_private.folder_tree(folder) t
   where t.id=i.folder_id and t.owner_id=p.owner_id))
 and p.state='done' and (p.expires_at is null or p.expires_at>now())
 and (i.permission in ('own','licensed') or (i.permission is null and p.rights='own'))
$$;
revoke all on function hanami_private.visible_media(uuid,uuid) from public,anon,authenticated;

create function hanami_private.manage_library(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id(); cmd text:=payload->>'action';
 target uuid:=(payload->>'id')::uuid; dest uuid:=(payload->>'parent')::uuid;
 label text:=btrim(payload->>'title'); folder boolean:=payload->>'kind'='folder';
 fid uuid; mid uuid; level_count int:=0; link uuid; deadline timestamptz:=(payload->>'expires')::timestamptz;
begin
 if me is null or not exists(select from hanami_private.session_issuer
      where digest=sha256(convert_to(payload->>'issuer','UTF8'))) then raise insufficient_privilege; end if;
 if cmd='catalog' then
  return jsonb_build_object(
   'folders',coalesce((select jsonb_agg(to_jsonb(f)-'owner_id' order by f.title)
     from hanami_private.media_folders f where f.owner_id=me),'[]'),
   'items',coalesce((select jsonb_agg(jsonb_build_object('media_id',i.media_id,'folder_id',i.folder_id,'permission',i.permission))
     from hanami_private.media_items i join hanami_private.personal_media p on p.id=i.media_id where p.owner_id=me),'[]'),
   'links',coalesce((select jsonb_agg(to_jsonb(s)-'verifier') from hanami_private.media_shares s
      left join hanami_private.media_folders f on f.id=s.folder_id
      left join hanami_private.personal_media p on p.id=s.media_id where coalesce(f.owner_id,p.owner_id)=me),'[]'));
 end if;
 perform pg_advisory_xact_lock(hashtextextended(me::text,128));
 if cmd in ('create','move') and dest is not null then
   if not exists(select from hanami_private.media_folders f where f.id=dest and f.owner_id=me)
    then return null; end if;
   with recursive parents as (
     select f.id,f.parent_id from hanami_private.media_folders f where f.id=dest
     union select f.id,f.parent_id from hanami_private.media_folders f join parents t on f.id=t.parent_id
   ) select count(*) into level_count from parents;
 end if;
 if cmd='create' then
   if level_count>=12 or (select count(*) from hanami_private.media_folders where owner_id=me)>=200 then return '{"error":"limit"}'; end if;
   insert into hanami_private.media_folders(owner_id,title,parent_id) values(me,label,dest) returning id into fid;
   return jsonb_build_object('id',fid);
 end if;
 if folder then
   select f.id into fid from hanami_private.media_folders f where f.id=target and f.owner_id=me for update;
 else
   select p.id into mid from hanami_private.personal_media p where p.id=target and p.owner_id=me for update;
 end if;
 if not found then return null; end if;
 if cmd='rename' then
   if folder then update hanami_private.media_folders set title=label where id=fid;
   else update hanami_private.personal_media set title=label where id=mid; end if;
 elsif cmd='move' then
   if folder then
     if exists(select from hanami_private.folder_tree(fid) t where t.id=dest or t.depth+level_count>12)
       then return '{"error":"cycle"}'; end if;
     update hanami_private.media_folders set parent_id=dest where id=fid;
   else
     insert into hanami_private.media_items(media_id,folder_id) values(mid,dest)
     on conflict(media_id) do update set folder_id=excluded.folder_id;
   end if;
 elsif cmd='remove' and folder then
   if exists(select from hanami_private.media_items where folder_id=fid)
    or exists(select from hanami_private.media_folders where parent_id=fid) then return '{"error":"not_empty"}'; end if;
   delete from hanami_private.media_folders where id=fid;
 elsif cmd='permission' and mid is not null and payload->>'confirmed'='true' then
   insert into hanami_private.media_items(media_id,permission,evidence,confirmed_at)
    values(mid,payload->>'permission',nullif(btrim(payload->>'evidence'),''),now())
    on conflict(media_id) do update set permission=excluded.permission,evidence=excluded.evidence,confirmed_at=now();
   if payload->>'permission'='personal' then delete from hanami_private.media_shares where media_id=mid; end if;
 elsif cmd='revoke' then
   delete from hanami_private.media_shares where (folder_id=fid or media_id=mid) and id=(payload->>'link')::uuid;
   if not found then return '{"error":"stale"}'; end if;
 elsif cmd='share' and payload->>'confirmed'='true' then
   if deadline<=now() then return '{"error":"expired"}'; end if;
   if mid is not null and not exists(select from hanami_private.visible_media(mid,null)) then return '{"error":"rights"}'; end if;
   delete from hanami_private.media_shares where (folder_id=fid or media_id=mid) and expires_at<=now();
   select s.id into link from hanami_private.media_shares s where s.folder_id=fid or s.media_id=mid;
   if link is null then
     insert into hanami_private.media_shares(id,media_id,folder_id,verifier,expires_at)
      values((payload->>'link')::uuid,mid,fid,payload->>'verifier',deadline) returning id into link;
   end if;
   return jsonb_build_object('id',link);
 else raise invalid_parameter_value; end if;
 return '{"ok":true}';
exception when unique_violation then return '{"error":"duplicate"}';
end $$;
revoke all on function hanami_private.manage_library(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.manage_library(jsonb) to anon;
create function public.manage_library(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.manage_library(payload)
$$;
revoke all on function public.manage_library(jsonb) from public,anon,authenticated;
grant execute on function public.manage_library(jsonb) to anon;

-- Only the server computes the per-link key. API clients never get a DB or Storage credential.
create function hanami_private.read_share(payload jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 s hanami_private.media_shares; requested uuid:=(payload->>'id')::uuid;
 p hanami_private.personal_media;
begin
 select * into s from hanami_private.media_shares where verifier=payload->>'verifier'
   and (expires_at is null or expires_at>now());
 if not found then return null; end if;
 if requested is not null or s.media_id is not null then
   select * into p from hanami_private.visible_media(s.media_id,s.folder_id) m where m.id=coalesce(requested,s.media_id);
   if not found then return null; end if;
   return jsonb_build_object('source',jsonb_build_object(
    'id',p.id,'kind',p.kind,'title',p.title,'version',p.version,'origin',p.origin,'duration_ms',p.duration_ms,
    'bytes',p.bytes,'cues',case when payload->>'stream'='true' then '[]'::jsonb else p.cues end));
 end if;
 return jsonb_build_object('root',s.folder_id,
  'folders',(select jsonb_agg(jsonb_build_object('id',f.id,'parent_id',f.parent_id,'title',f.title) order by f.title)
          from hanami_private.folder_tree(s.folder_id) f),
  'files',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'folder_id',i.folder_id,'title',m.title,
   'duration_ms',m.duration_ms,'kind',m.kind,'count',jsonb_array_length(m.cues)) order by m.title)
   from hanami_private.visible_media(null,s.folder_id) m join hanami_private.media_items i on i.media_id=m.id),'[]'));
end $$;
revoke all on function hanami_private.read_share(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.read_share(jsonb) to anon;
create function public.read_share(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.read_share(payload)
$$;
revoke all on function public.read_share(jsonb) from public,anon,authenticated;
grant execute on function public.read_share(jsonb) to anon;

create function hanami_private.share_part(path text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare h jsonb:=nullif(current_setting('request.headers',true),'')::jsonb;
begin
 if h->>'x-hanami-share' is null or path !~ '^[0-9a-f-]{36}_(0|[1-9][0-9]?)[.]bin$' then return false; end if;
 return exists(
  select from hanami_private.media_shares s
  cross join lateral hanami_private.visible_media(s.media_id,s.folder_id) p
  where s.verifier=h->>'x-hanami-share' and (s.expires_at is null or s.expires_at>now())
   and p.id::text=split_part(path,'_',1) and p.id::text=h->>'x-hanami-item'
   and p.version::text=h->>'x-hanami-version'
   and split_part(split_part(path,'_',2),'.',1)::int*3145728<p.bytes);
end $$;
revoke all on function hanami_private.share_part(text) from public,anon,authenticated;
grant execute on function hanami_private.share_part(text) to anon;
create policy read_shared_part on storage.objects for select to anon using
 (bucket_id='private-library' and hanami_private.share_part(name));
reset lock_timeout;
