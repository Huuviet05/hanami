begin;
-- Grant only in the isolated test to reproduce Storage's API role.
grant usage on schema storage to anon;
grant select on storage.objects to anon;
insert into storage.objects(bucket_id,name,metadata) values
 ('lesson-audio','ops06.wav','{}'),('lesson-media','ops06.png','{}'),('other','unrelated.png','{}');

set local role hanami_backup_role;
do $$
begin
 if (select rolbypassrls or rolcreaterole or rolcreatedb from pg_roles where rolname=current_user)
    or has_table_privilege(current_user,'hanami_private.sessions','select')
    or has_table_privilege(current_user,'hanami_private.session_issuer','select')
    or has_table_privilege(current_user,'public.profiles','update')
    or has_table_privilege(current_user,'storage.objects','insert')
    or has_table_privilege(current_user,'hanami_private.backup_runs','delete')
    or has_function_privilege('anon','hanami_private.backup_coverage()','execute')
    or (select count(name) from storage.objects where name like 'ops06.%' or bucket_id='other')<>2
 then raise exception 'unexpected operator privileges'; end if;
end $$;
insert into hanami_private.backup_runs(id,kind,status,created_by,storage_read_digest)
 values ('00000000-0000-4000-8000-000000000006','full','running','hanami-backup',sha256(convert_to(repeat('a',64),'UTF8')));
reset role;

create function pg_temp.assert_visible(n int) returns void language plpgsql security invoker as $$
begin
 if (select count(*) from storage.objects where name in ('ops06.wav','ops06.png','unrelated.png'))<>n
 then raise exception 'unexpected storage visibility'; end if;
end $$;
set local role anon;
set local request.headers='{}';
select pg_temp.assert_visible(0);
select set_config('request.headers',jsonb_build_object('x-hanami-backup',repeat('b',64))::text,true);
select pg_temp.assert_visible(0);
select set_config('request.headers',jsonb_build_object('x-hanami-backup',repeat('a',64))::text,true);
select pg_temp.assert_visible(2);
reset role;
update hanami_private.backup_runs set started_at=now()-interval '61 minutes'
 where id='00000000-0000-4000-8000-000000000006';
set local role anon;
select pg_temp.assert_visible(0);
reset role;
update hanami_private.backup_runs set started_at=now()
 where id='00000000-0000-4000-8000-000000000006';
set local role hanami_backup_role;
update hanami_private.backup_runs set status='succeeded',finished_at=now()
 where id='00000000-0000-4000-8000-000000000006';
set local role anon;
select pg_temp.assert_visible(0);
rollback;
select 'BACKUP_OPERATOR PASS';
