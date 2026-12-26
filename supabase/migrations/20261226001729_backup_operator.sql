-- OPS-06. The login is enabled separately with a per-installation credential.
-- No membership of anon, authenticated or service_role. Never grant BYPASSRLS.
create role hanami_backup_role nologin noinherit nocreatedb nocreaterole connection limit 3;
grant usage on schema public, hanami_private, storage to hanami_backup_role;

alter table hanami_private.backup_runs add column storage_read_digest bytea
  check (storage_read_digest is null or octet_length(storage_read_digest) = 32);

-- Use a fixed allowlist. Sessions, issuer secrets and future tables are not exported.
-- Compare the role's snapshot to owner counts in the SAME transaction. A revoked
-- SELECT policy must fail the job, even if pg_dump would have copied zero rows.
do $setup$
declare
  t text;
  counts text := '';
begin
  foreach t in array array[
    'public.profiles','public.lesson_revisions','public.cards','public.attempts','public.audio_reports',
    'hanami_private.accounts','hanami_private.staff','hanami_private.active_days',
    'hanami_private.attempt_items','hanami_private.question_revisions','hanami_private.decks',
    'hanami_private.notes','hanami_private.review_log','hanami_private.mistakes',
    'hanami_private.mistake_events','hanami_private.deletion_requests','hanami_private.content_reports',
    'hanami_private.content_audit_log','hanami_private.content_items','hanami_private.content_item_revisions',
    'hanami_private.import_batches','hanami_private.import_batch_items','hanami_private.import_mapping_presets',
    'hanami_private.lesson_content_links','hanami_private.ops_counters','hanami_private.ops_incidents',
    'hanami_private.backup_runs'
  ] loop
    execute format('grant select on %s to hanami_backup_role',t);
    execute format('create policy backup_read on %s for select to hanami_backup_role using (true)',t);
    counts := counts || format('%L,(select count(*) from %s),',split_part(t,'.',2),t);
  end loop;
  execute format($create$
    create function hanami_private.backup_coverage() returns jsonb
    language sql stable security definer set search_path = '' as $body$
      select jsonb_build_object(%s 'objects', (select count(*) from storage.objects
        where bucket_id in ('lesson-audio','lesson-media')))
    $body$
  $create$,counts);
end $setup$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

grant select (id) on storage.buckets to hanami_backup_role;
grant select (bucket_id,name,metadata) on storage.objects to hanami_backup_role;
create policy backup_buckets on storage.buckets for select to hanami_backup_role
  using (id in ('lesson-audio','lesson-media'));
create policy backup_metadata on storage.objects for select to hanami_backup_role
  using (bucket_id in ('lesson-audio','lesson-media'));

grant insert (id,kind,status,created_by,storage_read_digest),
      update (status,finished_at,checksum_sha256,size_bytes,row_counts,error_summary,restore_verified_at)
  on hanami_private.backup_runs to hanami_backup_role;
create policy backup_start on hanami_private.backup_runs for insert to hanami_backup_role
  with check (kind='full' and status='running' and created_by='hanami-backup');
create policy backup_finish on hanami_private.backup_runs for update to hanami_backup_role
  using (kind='full' and created_by='hanami-backup' and status in ('running','succeeded'))
  with check (kind='full' and created_by='hanami-backup' and status in ('succeeded','failed','verified')
    and finished_at is not null and (status<>'verified' or restore_verified_at is not null));

-- A 256-bit token is created in process memory for each run. Only the hash is
-- stored. An aborted job cannot authorize downloads more than one hour later.
create function hanami_private.backup_storage_allowed() returns boolean
language sql stable security definer set search_path='' as $$
  with header as (
    select nullif(current_setting('request.headers',true),'')::jsonb->>'x-hanami-backup' as token
  )
  select exists(
    select 1 from hanami_private.backup_runs b cross join header h
    where h.token ~ '^[a-f0-9]{64}$' and b.status='running' and b.kind='full'
      and b.created_by='hanami-backup' and b.finished_at is null
      and b.started_at between now()-interval '1 hour' and now()
      and b.storage_read_digest=sha256(convert_to(h.token,'UTF8'))
  )
$$;
revoke all on function hanami_private.backup_storage_allowed() from public,anon,authenticated;
grant execute on function hanami_private.backup_storage_allowed() to anon;
create policy backup_download on storage.objects for select to anon
  using (bucket_id in ('lesson-audio','lesson-media') and (select hanami_private.backup_storage_allowed()));
