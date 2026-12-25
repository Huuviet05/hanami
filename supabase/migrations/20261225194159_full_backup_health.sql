-- OPS-06 measures the age of the data, not the time at which a transfer finished.
create or replace function hanami_private.backup_health() returns jsonb
language sql stable security definer set search_path='' as $$
 with complete as (
   select * from hanami_private.backup_runs
   where kind='full' and status in ('succeeded','verified')
     and finished_at between started_at and now()
     and checksum_sha256 is not null and size_bytes>0
 ),
 last_ok as (
   select * from complete order by started_at desc, id desc limit 1
 )
 select jsonb_build_object(
   'last_success_at',(select started_at from last_ok),
   'last_success_checksum',(select checksum_sha256 from last_ok),
   'last_verified_at',(select max(restore_verified_at) from complete where status='verified'),
   'last_failure_at',(select max(finished_at) from hanami_private.backup_runs where status='failed'),
   'stale',not exists(select from last_ok where started_at >= now() - interval '24 hours'),
   'pending_deletions',(select count(*)::int from hanami_private.deletion_requests where status<>'completed'),
   'recent_runs',coalesce((select jsonb_agg(jsonb_build_object(
     'id',b.id,'kind',b.kind,'status',b.status,'started_at',b.started_at,'finished_at',b.finished_at,
     'size_bytes',b.size_bytes,'checksum_sha256',b.checksum_sha256,'restore_verified_at',b.restore_verified_at,
     'error_summary',b.error_summary,'created_by',b.created_by
   ) order by b.started_at desc) from (select * from hanami_private.backup_runs order by started_at desc limit 10) b),'[]'::jsonb)
 )
 where (select hanami_private.member_role()) in ('editor','admin')
$$;
