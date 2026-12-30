-- Immutable corrections for practice and new exams. Old attempts keep their original paper.
set lock_timeout='5s';
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('n3-errata','n3-errata',false,2097152,array['application/octet-stream']);
create policy n3_errata_backup_objects on storage.objects for select to hanami_backup_role using (bucket_id='n3-errata');
create policy n3_errata_backup_bucket on storage.buckets for select to hanami_backup_role using (id='n3-errata');

create function hanami_private.n3_errata_open() returns boolean language sql stable security definer set search_path='' as $$
 select hanami_private.n3_open() and exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods'
   and version=3 and scope='study' and allow_text and (expires_at is null or expires_at>now()))
$$;
revoke all on function hanami_private.n3_errata_open() from public,anon,authenticated;
create function hanami_private.n3_errata_object(writing boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from hanami_private.session_issuer i
  cross join lateral (select current_setting('request.headers',true)::jsonb->>'x-hanami-n3' proof) h
  where (not writing and h.proof=encode(sha256(convert_to('n3-read-v3','UTF8')||i.digest),'hex')
      and hanami_private.account_id() is not null and hanami_private.n3_errata_open())
    or (h.proof=encode(sha256(convert_to('n3-stage-v3','UTF8')||i.digest),'hex')
      and exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods'
        and version=3 and scope='private' and provenance='licensed' and expires_at>now())))
$$;
revoke all on function hanami_private.n3_errata_object(boolean) from public,anon,authenticated;
grant execute on function hanami_private.n3_errata_object(boolean) to anon;
create policy n3_errata_insert on storage.objects for insert to anon with check
 (bucket_id='n3-errata' and name ~ '^[a-f0-9]{64}[.]bin$' and (select hanami_private.n3_errata_object(true)));
create policy n3_errata_read on storage.objects for select to anon using
 (bucket_id='n3-errata' and (select hanami_private.n3_errata_object(false)));

alter table hanami_private.n3_exams
 drop constraint n3_exams_edition_check,
 add constraint n3_exams_edition_check check(edition in (1,3));

-- Reuse the existing issuer check, per-owner lock, timer and scoring transaction.
-- A pre-deployment server can still start a v1 attempt during rollout.
alter function hanami_private.n3_exam(jsonb) rename to n3_exam_core;
revoke all on function hanami_private.n3_exam_core(jsonb) from public,anon,authenticated;
create function hanami_private.n3_exam(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; ed smallint; me uuid;
begin
 if payload->>'op'='start' and payload ? 'edition' then
  if payload->>'edition' is distinct from '3' then return '{"error":"invalid"}';end if;
  if not hanami_private.n3_errata_open() then return '{"error":"denied"}';end if;
 end if;
 r:=hanami_private.n3_exam_core(payload);
 if not (r ? 'id') then return r;end if;
 me:=hanami_private.account_id();
 if payload->>'op'='start' and payload->>'edition'='3' then
  update hanami_private.n3_exams set edition=3 where owner_id=me and id=(r->>'id')::uuid
   returning edition into ed;
 else
  select edition into ed from hanami_private.n3_exams where owner_id=me and id=(r->>'id')::uuid;
 end if;
 if ed is null or (ed=3 and not hanami_private.n3_errata_open()) then return '{"error":"denied"}';end if;
 return r||jsonb_build_object('edition',ed);
end $$;
revoke all on function hanami_private.n3_exam(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.n3_exam(jsonb) to anon;
create or replace function public.n3_exam(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.n3_exam(payload)
$$;
