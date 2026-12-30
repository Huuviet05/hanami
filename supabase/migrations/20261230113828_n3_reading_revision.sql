-- Immutable corrections for practice and new exams. Old attempts keep their original paper.
set lock_timeout='5s';
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('n3-reading','n3-reading',false,2097152,array['application/octet-stream']);
create policy n3_reading_backup_objects on storage.objects for select to hanami_backup_role using (bucket_id='n3-reading');
create policy n3_reading_backup_bucket on storage.buckets for select to hanami_backup_role using (id='n3-reading');

create function hanami_private.n3_reading_open() returns boolean language sql stable security definer set search_path='' as $$
 select hanami_private.n3_open() and exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods'
   and version=4 and scope='study' and allow_text and (expires_at is null or expires_at>now()))
$$;
revoke all on function hanami_private.n3_reading_open() from public,anon,authenticated;
create function hanami_private.n3_reading_object(writing boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from hanami_private.session_issuer i
  cross join lateral (select current_setting('request.headers',true)::jsonb->>'x-hanami-n3' proof) h
  where (not writing and h.proof=encode(sha256(convert_to('n3-read-v4','UTF8')||i.digest),'hex')
      and hanami_private.account_id() is not null and hanami_private.n3_reading_open())
    or (h.proof=encode(sha256(convert_to('n3-stage-v4','UTF8')||i.digest),'hex')
      and exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods'
        and version=4 and scope='private' and provenance='licensed' and expires_at>now())))
$$;
revoke all on function hanami_private.n3_reading_object(boolean) from public,anon,authenticated;
grant execute on function hanami_private.n3_reading_object(boolean) to anon;
create policy n3_reading_insert on storage.objects for insert to anon with check
 (bucket_id='n3-reading' and name ~ '^[a-f0-9]{64}[.]bin$' and (select hanami_private.n3_reading_object(true)));
create policy n3_reading_read on storage.objects for select to anon using
 (bucket_id='n3-reading' and (select hanami_private.n3_reading_object(false)));

alter table hanami_private.n3_exams
 drop constraint n3_exams_edition_check,
 add constraint n3_exams_edition_check check(edition in (1,3,4));


-- Pin new reading material only for the affected period. Existing runs use
-- their stored edition even if a client requests another version on resume.
create or replace function hanami_private.n3_exam(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; ed smallint; me uuid;
begin
 if payload->>'op'='start' and payload ? 'edition' then
  if payload->>'edition'='4' and payload->>'period'='2020-12' then
   if not hanami_private.n3_reading_open() then return '{"error":"denied"}';end if;
  elsif payload->>'edition'='3' and payload->>'period' in ('2016-07','2013-07','2024-12') then
   if not hanami_private.n3_errata_open() then return '{"error":"denied"}';end if;
  else return '{"error":"invalid"}';
  end if;
 end if;
 r:=hanami_private.n3_exam_core(payload);
 if not (r ? 'id') then return r;end if;
 me:=hanami_private.account_id();
 if payload->>'op'='start' and payload ? 'edition' then
  update hanami_private.n3_exams set edition=(payload->>'edition')::smallint
   where owner_id=me and id=(r->>'id')::uuid returning edition into ed;
 else
  select edition into ed from hanami_private.n3_exams where owner_id=me and id=(r->>'id')::uuid;
 end if;
 if ed is null or (ed=3 and not hanami_private.n3_errata_open()) or (ed=4 and not hanami_private.n3_reading_open())
  then return '{"error":"denied"}';end if;
 return r||jsonb_build_object('edition',ed);
end $$;

-- Preserve the v1 sheet. Equal positions no longer imply equal questions.
alter table hanami_private.n3_drafts
 add column edition smallint not null default 1 check(edition=1 or (edition=4 and period='2020-12' and subject='R')),
 drop constraint n3_drafts_pkey,
 add primary key(owner_id,period,subject,edition);

create or replace function public.n3_progress(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 p text:=payload->>'period'; s text:=payload->>'subject';
 ed smallint:=1; d hanami_private.n3_drafts; rev int; n int;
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
 if payload ? 'edition' then
  if payload->>'edition' is distinct from '4' or p is distinct from '2020-12' or s is distinct from 'R'
   then return '{"error":"invalid"}';end if;
  if not hanami_private.n3_reading_open() then return '{"error":"denied"}';end if;
  ed:=4;
  payload:=payload-'edition';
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
   insert into hanami_private.n3_drafts(owner_id,period,subject,position,marks,edition)
    values(me,p,s,(payload->>'at')::int,payload->'marks',ed) on conflict do nothing returning * into d;
  else
   update hanami_private.n3_drafts set revision=revision+1,updated_at=clock_timestamp(),
     position=(payload->>'at')::int,marks=payload->'marks'
    where owner_id=me and period=p and subject=s and edition=ed and revision=rev returning * into d;
  end if;
  if found then return jsonb_build_object('revision',d.revision); end if;
  select * into d from hanami_private.n3_drafts where owner_id=me and period=p and subject=s and edition=ed;
  if d.position=(payload->>'at')::int and d.marks=payload->'marks' then
    return jsonb_build_object('revision',d.revision);
  end if;
  return '{"error":"conflict"}';
 end if;
 select * into d from hanami_private.n3_drafts where owner_id=me and period=p and subject=s and edition=ed;
 return jsonb_build_object('revision',coalesce(d.revision,0),'at',d.position,'marks',d.marks);
end $$;
revoke all on function public.n3_progress(jsonb) from public,anon,authenticated;
grant execute on function public.n3_progress(jsonb) to anon;
