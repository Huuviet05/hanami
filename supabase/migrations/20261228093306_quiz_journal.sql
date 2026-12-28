-- Solo practice. Existing lesson attempts retain their own answer snapshots.
set lock_timeout='5s';
alter table hanami_private.attempt_items add column active_windows int8multirange;
create table hanami_private.quiz_runs (
 owner_id uuid not null references hanami_private.accounts(id) on delete cascade,
 id uuid not null,
 source text not null check(length(source) between 1 and 256),
 title text not null check(length(title) between 1 and 400),
 total integer not null check(total between 1 and 50000),
 answered int not null default 0 check(answered between 0 and total),
 correct int not null default 0 check(correct between 0 and answered),
 finished_at timestamptz,
 updated_at timestamptz not null default now(),
 primary key(owner_id,id),
 check((answered=total)=(finished_at is not null))
);
create index quiz_runs_history on hanami_private.quiz_runs(owner_id,finished_at desc,id);
create table hanami_private.quiz_run_answers (
 owner_id uuid not null, run_id uuid not null, turn int not null check(turn>=0),
 item jsonb not null check(jsonb_typeof(item)='object' and item->>'outcome' in ('correct','wrong','blank')
   and octet_length(item::text)<=131072),
 primary key(owner_id,run_id,turn),
 foreign key(owner_id,run_id) references hanami_private.quiz_runs(owner_id,id) on delete cascade
);
do $$ declare t regclass; begin
 foreach t in array array['hanami_private.quiz_runs'::regclass,'hanami_private.quiz_run_answers'::regclass] loop
  execute format('alter table %s enable row level security',t);
  execute format('revoke all on %s from public,anon,authenticated',t);
  execute format('grant select on %s to hanami_backup_role',t);
  execute format('create policy backup_read on %s for select to hanami_backup_role using (true)',t);
 end loop;
end $$;
alter function hanami_private.backup_coverage() rename to backup_coverage_v6;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v6() || jsonb_build_object(
  'quiz_runs',(select count(*) from hanami_private.quiz_runs),
  'quiz_run_answers',(select count(*) from hanami_private.quiz_run_answers))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

create function hanami_private.quiz_journal(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid := hanami_private.account_id();
 target uuid := (payload->>'id')::uuid;
 op text := payload->>'op';
 idx int := (payload->>'turn')::int;
 run hanami_private.quiz_runs;
 old_item jsonb;
 started bigint;
 spans int8multirange;
 result jsonb;
begin
 if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(payload->>'issuer','UTF8')))
   then raise insufficient_privilege; end if;
 if me is null then return '{"error":"denied"}';end if;
 if op='list' then
  select jsonb_build_object('items',coalesce(jsonb_agg(to_jsonb(t) order by t.ended desc,t.id),'[]')) into result from (
    select id,title,split_part(source,':',1) as mode,correct,total,finished_at as ended
    from hanami_private.quiz_runs where owner_id=me and finished_at is not null
    union all
    select id,null,mode::text,score,(result_data->>'total')::int,submitted_at from
      (select a.id,a.mode,a.score,a.result as result_data,a.submitted_at from public.attempts a
        where a.owner_id=me and a.submitted_at is not null and a.result ? 'total') a
    order by ended desc,id limit 31 offset greatest(0,(payload->>'offset')::int)
  ) t;
  return result;
 end if;
 if target is null then return '{"error":"missing"}';end if;
 if op='focus' then
   -- Lock in the same order as submission. Duplicate ranges and overlapping tabs coalesce.
   select floor(extract(epoch from a.started_at)*1000)::bigint into started from public.attempts a
     where a.owner_id=me and a.id=target and a.submitted_at is null for update;
   if not found then return '{"error":"closed"}';end if;
   select range_agg(int8range(lo,hi,'[)')) into spans from (
     select greatest(started,(x->>0)::bigint) lo,
       least(floor(extract(epoch from statement_timestamp())*1000)::bigint,(x->>1)::bigint) hi
     from jsonb_array_elements(payload->'spans') x
   ) s where hi>lo;
   if spans is not null then
     update hanami_private.attempt_items set active_windows=coalesce(active_windows,'{}'::int8multirange)+spans
     where attempt_id=target and owner_id=me and id=(payload->>'itemId')::uuid;
     if not found then return '{"error":"missing"}';end if;
   end if;
   return '{"ok":true}';
 end if;
 if op='classic' then
   select jsonb_build_object('items',coalesce(jsonb_object_agg(i.id,jsonb_build_object(
      'ms',(select sum(upper(w)-lower(w)) from unnest(i.active_windows) w),
      'mistake',case when i.outcome in ('wrong','blank') then m.id end)),'{}')) into result
   from hanami_private.attempt_items i join public.attempts a on a.id=i.attempt_id and a.owner_id=me
   left join hanami_private.mistakes m on m.owner_id=me and m.question_revision_id=i.question_revision_id
   where a.id=target and i.owner_id=me and a.submitted_at is not null;
   return result;
 end if;
 if op='read' then
   select jsonb_build_object('id',r.id,'title',r.title,'ended',r.finished_at,'mode',split_part(r.source,':',1),
     'items',(select jsonb_agg(a.item order by a.turn) from hanami_private.quiz_run_answers a
       where a.owner_id=me and a.run_id=target)) into result
     from hanami_private.quiz_runs r where r.id=target and r.owner_id=me and r.finished_at is not null;
   return coalesce(result,'{"error":"missing"}');
 end if;
 if op<>'answer' or op is null or idx is null or idx<0 then return '{"error":"invalid"}';end if;
 if idx=0 then
   delete from hanami_private.quiz_runs where owner_id=me and finished_at is null and updated_at<now()-interval '7 days';
   insert into hanami_private.quiz_runs(owner_id,id,source,title,total)
   values(me,target,payload->>'source',payload->>'title',(payload->>'total')::int) on conflict do nothing;
 end if;
 select * into run from hanami_private.quiz_runs where owner_id=me and id=target for update;
 if not found or run.source is distinct from payload->>'source' or run.total is distinct from (payload->>'total')::int
    or idx>run.answered then return '{"error":"changed"}';end if;
 if idx<run.answered then
   select item into old_item from hanami_private.quiz_run_answers where owner_id=me and run_id=target and turn=idx;
   if (old_item-'ms') is distinct from ((payload->'item')-'ms') then return '{"error":"changed"}';end if;
   return '{"ok":true}';
 end if;
 if run.finished_at is not null then return '{"error":"closed"}';end if;
 insert into hanami_private.quiz_run_answers values(me,target,idx,payload->'item');
 update hanami_private.quiz_runs set answered=answered+1,
   correct=correct+case when payload->'item'->>'outcome'='correct' then 1 else 0 end,
   finished_at=case when idx+1=run.total then clock_timestamp() end, updated_at=now()
   where owner_id=me and id=target;
 return '{"ok":true}';
end $$;
revoke all on function hanami_private.quiz_journal(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.quiz_journal(jsonb) to anon;
create function public.quiz_journal(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.quiz_journal(payload)
$$;
revoke all on function public.quiz_journal(jsonb) from public,anon,authenticated;
grant execute on function public.quiz_journal(jsonb) to anon;
reset lock_timeout;
