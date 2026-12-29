-- Archive v1. No content, rights grants, identifiers or issuer keys in migrations.
set lock_timeout='5s';
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('n3-sessions','n3-sessions',false,2097152,array['application/octet-stream']);

create table hanami_private.n3_drafts (
 owner_id uuid references hanami_private.accounts on delete cascade,
 period text not null, subject text not null check(subject in ('V','G','R','L')),
 position int not null check(position>=0 and position<jsonb_array_length(marks)),
 marks jsonb not null check(jsonb_array_length(marks) between 1 and 35),
 revision int not null default 1 check(revision>0),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(owner_id,period,subject)
);
alter table hanami_private.n3_drafts enable row level security;
revoke all on hanami_private.n3_drafts from public,anon,authenticated;
grant select on hanami_private.n3_drafts to hanami_backup_role;
create policy backup_read on hanami_private.n3_drafts for select to hanami_backup_role using (true);
create policy n3_backup_metadata on storage.objects for select to hanami_backup_role using (bucket_id='n3-sessions');
create policy n3_backup_bucket on storage.buckets for select to hanami_backup_role using (id='n3-sessions');
alter function hanami_private.backup_coverage() rename to backup_coverage_v8;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v8() || jsonb_build_object('n3_drafts',(select count(*) from hanami_private.n3_drafts))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

create function hanami_private.clear_n3() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from hanami_private.n3_drafts where owner_id=new.id;
 return new;
end $$;
revoke all on function hanami_private.clear_n3() from public,anon,authenticated;
create trigger clear_n3 after update of deleted_at on hanami_private.accounts
 for each row when (new.deleted_at is not null) execute function hanami_private.clear_n3();

create function hanami_private.n3_open() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods'
   and version=1 and scope='study' and allow_text and (expires_at is null or expires_at>now()))
$$;
revoke all on function hanami_private.n3_open() from public,anon,authenticated;

-- A separate server proof keeps the directory and keys inaccessible even with an app session.
-- The importer can only append/read during a time-limited, unpublished staging window.
create function hanami_private.n3_object(writing boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from hanami_private.session_issuer i
  cross join lateral (select current_setting('request.headers',true)::jsonb->>'x-hanami-n3' proof) h
  where (not writing and h.proof=encode(sha256(convert_to('n3-read-v1','UTF8')||i.digest),'hex')
      and hanami_private.account_id() is not null and hanami_private.n3_open())
    or (h.proof=encode(sha256(convert_to('n3-stage-v1','UTF8')||i.digest),'hex')
      and exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods'
        and version=1 and scope='private' and provenance='licensed' and expires_at>now())))
$$;
revoke all on function hanami_private.n3_object(boolean) from public,anon,authenticated;
grant execute on function hanami_private.n3_object(boolean) to anon;
create policy n3_insert on storage.objects for insert to anon with check
 (bucket_id='n3-sessions' and name ~ '^[a-f0-9]{64}[.]bin$' and (select hanami_private.n3_object(true)));
create policy n3_read on storage.objects for select to anon using
 (bucket_id='n3-sessions' and (select hanami_private.n3_object(false)));

create function public.n3_progress(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 p text:=payload->>'period'; s text:=payload->>'subject';
 d hanami_private.n3_drafts; rev int; n int;
 -- Approved counts for immutable v1 (V,G,R,L).
 sizes constant jsonb:='{"2026-07":[35,22,16,28],
 "2025-12":[34,22,16,28],
 "2024-12":[35,22,16,28],
 "2024-07":[35,22,16,27],
 "2023-12":[35,22,16,24],
 "2023-07":[35,22,16,22],
 "2022-12":[35,22,16,28],
 "2022-07":[34,22,16,28],
 "2021-12":[35,22,16,28],
 "2021-07":[35,22,16,28],
 "2020-12":[35,22,16,24],
 "2019-12":[35,23,16,28],
 "2019-07":[35,23,16,28],
 "2018-12":[35,23,16,28],
 "2018-07":[35,23,16,28],
 "2017-12":[35,23,16,26],
 "2017-07":[35,23,16,28],
 "2016-12":[35,13,16,28],
 "2016-07":[35,23,16,28],
 "2015-12":[35,13,16,28],
 "2014-12":[35,13,16,28],
 "2014-07":[35,13,16,28],
 "2013-12":[35,13,16,28],
 "2013-07":[35,13,16,28],
 "2012-12":[35,13,16,28],
 "2012-07":[35,23,16,28],
 "2011-12":[35,23,16,26],
 "2011-07":[35,23,16,27],
 "2010-07":[35,23,16,28]}';
begin
 if me is null or not hanami_private.n3_open() then return '{"error":"denied"}'; end if;
 if payload='{}' then
  select * into d from hanami_private.n3_drafts where owner_id=me order by updated_at desc limit 1;
  return jsonb_build_object('available',true,'period',d.period,'subject',d.subject);
 end if;
 n:=(sizes->p->>(strpos('VGRL',s)-1))::int;
 if n is null or s !~ '^[VGRL]$' or payload - array['period','subject','marks','at','revision'] <> '{}' then
  return '{"error":"invalid"}';
 end if;
 if payload ?| array['marks','at','revision'] then
  if jsonb_typeof(payload->'marks') is distinct from 'array' then return '{"error":"invalid"}'; end if;
  if jsonb_array_length(payload->'marks')<>n
    or exists(select from jsonb_array_elements(payload->'marks') m where m::text !~ '^[0-4]$')
    or coalesce((payload->'at')::text,'') !~ '^[0-9]{1,2}$'
    or coalesce((payload->'revision')::text,'') !~ '^[0-9]{1,9}$'
    then return '{"error":"invalid"}'; end if;
  if (payload->>'at')::int>=n then return '{"error":"invalid"}'; end if;
  rev:=(payload->>'revision')::int;
  if rev=0 then
   insert into hanami_private.n3_drafts(owner_id,period,subject,position,marks)
    values(me,p,s,(payload->>'at')::int,payload->'marks') on conflict do nothing returning * into d;
  else
   update hanami_private.n3_drafts set revision=revision+1,updated_at=clock_timestamp(),
     position=(payload->>'at')::int,marks=payload->'marks'
    where owner_id=me and period=p and subject=s and revision=rev returning * into d;
  end if;
  if found then return jsonb_build_object('revision',d.revision); end if;
  select * into d from hanami_private.n3_drafts where owner_id=me and period=p and subject=s;
  if d.position=(payload->>'at')::int and d.marks=payload->'marks' then
    return jsonb_build_object('revision',d.revision);
  end if;
  return '{"error":"conflict"}';
 end if;
 select * into d from hanami_private.n3_drafts where owner_id=me and period=p and subject=s;
 return jsonb_build_object('revision',coalesce(d.revision,0),'at',d.position,'marks',d.marks);
end $$;
revoke all on function public.n3_progress(jsonb) from public,anon,authenticated;
grant execute on function public.n3_progress(jsonb) to anon;
