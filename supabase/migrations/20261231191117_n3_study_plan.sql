-- One preference record per learner. Lessons, exams, drills and FSRS remain authoritative.
set lock_timeout='5s';
create table hanami_private.n3_plans(
 owner_id uuid primary key references hanami_private.accounts(id) on delete cascade,
 target date not null, weekdays int[] not null, minutes int not null check(minutes between 1 and 240),
 revision int not null default 1 check(revision>0), skipped_on date, enabled boolean not null default true,
 check(cardinality(weekdays) between 1 and 7 and weekdays <@ array[1,2,3,4,5,6,7])
);
alter table hanami_private.n3_plans enable row level security;
revoke all on hanami_private.n3_plans from public,anon,authenticated;
grant select on hanami_private.n3_plans to hanami_backup_role;
create policy backup_read on hanami_private.n3_plans for select to hanami_backup_role using(true);
alter function hanami_private.backup_coverage() rename to backup_coverage_v12;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v12() || jsonb_build_object('n3_plans',(select count(*) from hanami_private.n3_plans))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

create function hanami_private.n3_planner(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id(); op text:=payload->>'op'; p hanami_private.n3_plans;
 tz text; budget int; today date; goal date; days int[]; mins int; skip_today boolean;
begin
 if me is null or not exists(select from hanami_private.session_issuer
   where digest=sha256(convert_to(payload->>'issuer','UTF8'))) then return '{"error":"denied"}';end if;
 perform pg_advisory_xact_lock(hashtextextended('n3-plan:'||me,0));
 select timezone,daily_minutes into tz,budget from public.profiles where user_id=me;
 if not found then return '{"error":"denied"}';end if;
 today:=(clock_timestamp() at time zone tz)::date;
 select * into p from hanami_private.n3_plans where owner_id=me;
 if op in ('save','stop') then
  if payload->>'revision' is distinct from coalesce(p.revision,0)::text or payload->>'today' is distinct from today::text
    then return '{"error":"conflict"}';end if;
  if op='stop' then
   if p.enabled is not true then return '{"error":"invalid"}';end if;
   update hanami_private.n3_plans set enabled=false,revision=revision+1 where owner_id=me returning * into p;
  else
   goal:=(payload->>'target')::date;
   mins:=(payload->>'minutes')::int;
   skip_today:=(payload->>'skip')::boolean;
   if jsonb_typeof(payload->'weekdays') is distinct from 'array' then return '{"error":"invalid"}';end if;
   days:=array(select distinct value::int from jsonb_array_elements_text(payload->'weekdays') order by 1);
   if goal is null or goal<=today or goal>today+730 or mins is null or mins not between 1 and 240
     or skip_today is null or cardinality(days) not between 1 and 7 or not days <@ array[1,2,3,4,5,6,7]
     or cardinality(days)<>jsonb_array_length(payload->'weekdays') then return '{"error":"invalid"}';end if;
   insert into hanami_private.n3_plans(owner_id,target,weekdays,minutes,skipped_on)
    values(me,goal,days,mins,case when skip_today then today end)
    on conflict(owner_id) do update set target=excluded.target,weekdays=excluded.weekdays,minutes=excluded.minutes,
     skipped_on=excluded.skipped_on,enabled=true,revision=hanami_private.n3_plans.revision+1 returning * into p;
  end if;
 elsif op is distinct from 'read' then return '{"error":"invalid"}';end if;
 return jsonb_build_object('today',today,'zone',tz,'budget',budget,'revision',coalesce(p.revision,0),
  'goal',case when p.enabled then jsonb_build_object('target',p.target,'minutes',p.minutes,'weekdays',p.weekdays,
   'skip',coalesce(p.skipped_on=today,false)) end,
  'learned',array(select lesson_id from public.attempts where owner_id=me and completed and lesson_id like 'LES-N3-%'
     group by lesson_id having (min(submitted_at) at time zone tz)::date=today));
exception when data_exception then return '{"error":"invalid"}';
end $$;
revoke all on function hanami_private.n3_planner(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.n3_planner(jsonb) to anon;
create function public.n3_planner(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.n3_planner(payload)
$$;
revoke all on function public.n3_planner(jsonb) from public,anon,authenticated;
grant execute on function public.n3_planner(jsonb) to anon;
