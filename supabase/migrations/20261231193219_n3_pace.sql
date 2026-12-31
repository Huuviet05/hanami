-- Timings are advisory only. Neither the exam clock nor the grading key uses them.
set lock_timeout='5s';
create table hanami_private.n3_pace(
 id uuid primary key,
 exam_id uuid not null references hanami_private.n3_exams(id) on delete cascade,
 drill_id uuid references hanami_private.n3_drills(id) on delete cascade,
 millis int[] not null check(cardinality(millis) between 1 and 102),
 check(id=coalesce(drill_id,exam_id))
);
create index n3_pace_exam on hanami_private.n3_pace(exam_id);
create index n3_pace_drill on hanami_private.n3_pace(drill_id) where drill_id is not null;
alter table hanami_private.n3_pace enable row level security;
revoke all on hanami_private.n3_pace from public,anon,authenticated;
grant select on hanami_private.n3_pace to hanami_backup_role;
create policy backup_read on hanami_private.n3_pace for select to hanami_backup_role using(true);
alter function hanami_private.backup_coverage() rename to backup_coverage_v13;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v13() || jsonb_build_object('n3_pace',(select count(*) from hanami_private.n3_pace))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

-- Attach measurements only to accepted revisions, under the same account lock.
create function hanami_private.n3_timed(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id(); op text:=payload->>'op'; drill boolean:=payload->>'mode'='drill';
 q jsonb:=payload-array['mode','activity']; r jsonb; sid uuid; eid uuid; begin_time timestamptz;
 lo int:=1; hi int; width int; shape record; part int; per text; delta int[]; vals int[]; i int;
begin
 if me is null or not exists(select from hanami_private.session_issuer
    where digest=sha256(convert_to(payload->>'issuer','UTF8'))) then return '{"error":"denied"}';end if;
 if op='overview' then
  r:=hanami_private.n3_coach(q);
  if r ? 'error' then return r;end if;
  return r || jsonb_build_object('activity',coalesce((
   select jsonb_object_agg(t.id,t.millis) from hanami_private.n3_pace t
   join hanami_private.n3_exams e on t.exam_id=e.id
   left join hanami_private.n3_drills d on t.drill_id=d.id
   where e.owner_id=me and e.status='done' and hanami_private.n3_released(e.period,e.edition)
   and (t.drill_id is null or (d.status='done' and d.source_id=e.id and hanami_private.n3_released(d.period,d.edition)))
  ),'{}'::jsonb));
 end if;
 if op is null or op not in ('save','finish','advance') or drill is null or payload->>'mode' not in ('exam','drill')
   or (drill and op='advance') then return '{"error":"invalid"}';end if;
 perform pg_advisory_xact_lock(hashtextextended('n3-exam:'||me,0));
 if drill then
   -- All drill questions share a type. Store a single total to keep shared passages intact.
   select d.id,e.id,d.created_at into sid,eid,begin_time from hanami_private.n3_drills d
    join hanami_private.n3_exams e on e.id=d.source_id where e.owner_id=me and d.id::text=q->>'id'
    and d.status='open' and d.revision::text=q->>'revision';
   hi:=1;width:=1;
   r:=hanami_private.n3_coach(q);
 else
   select id,period,stage,started_at,cardinality(marks) into sid,per,part,begin_time,width
     from hanami_private.n3_exams where owner_id=me and status='running' and id::text=q->>'id'
     and revision::text=q->>'revision' and deadline>clock_timestamp();
   eid:=sid;
   if sid is not null then
    select * into shape from hanami_private.n3_shape(per);
    lo:=case part when 0 then 1 when 1 then shape.v+1 else width-shape.l+1 end;
    hi:=case part when 0 then shape.v when 1 then width-shape.l else width end;
   end if;
   r:=hanami_private.n3_exam(q);
 end if;
 if sid is null or r ? 'error' or r->>'id' is distinct from sid::text
   or r->>'revision' is distinct from ((q->>'revision')::int+1)::text
   or r->>'status' not in ('running','break','open','done') then return r;end if;
 -- Ignore bad telemetry rather than discard a valid answer.
 if jsonb_typeof(payload->'activity') is distinct from 'array' then return r;end if;
 if jsonb_array_length(payload->'activity')<>hi-lo+1
   or exists(select from jsonb_array_elements_text(payload->'activity') x where x is null or x !~ '^[0-9]{1,7}$')
   then return r;end if;
 delta:=array(select value::int from jsonb_array_elements_text(payload->'activity'));
 if (select sum(x) from unnest(delta)x)=0 then return r;end if;
 select millis into vals from hanami_private.n3_pace where id=sid;
 vals:=coalesce(vals,array_fill(0,array[width]));
 for i in lo..hi loop
   vals[i]:=least(vals[i]+delta[i-lo+1],7200000);
 end loop;
 if (select sum(x) from unnest(vals[lo:hi])x)>1000*extract(epoch from clock_timestamp()-begin_time)+1000 then return r;end if;
 insert into hanami_private.n3_pace(id,exam_id,drill_id,millis) values(sid,eid,case when drill then sid end,vals)
 on conflict(id) do update set millis=excluded.millis;
 return r;
end $$;
revoke all on function hanami_private.n3_timed(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.n3_timed(jsonb) to anon;
create function public.n3_timed(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.n3_timed(payload)
$$;
revoke all on function public.n3_timed(jsonb) from public,anon,authenticated;
grant execute on function public.n3_timed(jsonb) to anon;
