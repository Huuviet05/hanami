-- Completed exam sheets stay immutable. A drill inherits ownership from its source sheet.
set lock_timeout='5s';
create table hanami_private.n3_drills(
 id uuid primary key default gen_random_uuid(),
 source_id uuid not null references hanami_private.n3_exams(id) on delete cascade,
 period text not null check(period ~ '^20[0-9]{2}-(07|12)$'),
 edition smallint not null check(edition in(1,3,4)),
 kind text not null check(kind ~ '^[VGRL][1-5]$'),
 positions int[] not null check(cardinality(positions) between 1 and 5),
 choices int[] not null, solution int[] not null, marks int[] not null,
 revision int not null default 1 check(revision>0),
 status text not null default 'open' check(status in('open','done','discarded')),
 score smallint, created_at timestamptz not null default now(), ended_at timestamptz,
 check(cardinality(choices)=cardinality(positions) and cardinality(solution)=cardinality(positions)
   and cardinality(marks)=cardinality(positions)),
 check((status='done')=(score is not null) and (status='open')=(ended_at is null)),
 check(score between 0 and cardinality(positions))
);
create index n3_drill_source on hanami_private.n3_drills(source_id);
alter table hanami_private.n3_drills enable row level security;
revoke all on hanami_private.n3_drills from public,anon,authenticated;
grant select on hanami_private.n3_drills to hanami_backup_role;
create policy backup_read on hanami_private.n3_drills for select to hanami_backup_role using(true);
alter function hanami_private.backup_coverage() rename to backup_coverage_v11;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v11() || jsonb_build_object('n3_drills',(select count(*) from hanami_private.n3_drills))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

create function hanami_private.n3_released(p text,ed int) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select from hanami_private.n3_shape(p) s where (not s.extra or hanami_private.n3_extra_open())
    and (ed=1 or ed=3 and hanami_private.n3_errata_open() or ed=4 and hanami_private.n3_reading_open()))
$$;
revoke all on function hanami_private.n3_released(text,int) from public,anon,authenticated;

create function hanami_private.n3_coach(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id(); op text:=payload->>'op'; gate jsonb; active text;
 d hanami_private.n3_drills; src hanami_private.n3_exams; p text:=payload->>'period';
 shape record; ed int; ix int[]; ch int[]; k int[]; a int[]; n int; points int;
begin
 -- Verify server issuer, finalize expired sheets and serialize mutations with the exam lock.
 gate:=hanami_private.n3_exam(jsonb_build_object('issuer',payload->>'issuer','op','gate'));
 if me is null or gate ? 'error' or not hanami_private.n3_open() then return '{"error":"denied"}';end if;
 active:=gate->>'active';
 if active is not null then return jsonb_build_object('error','locked','active',active);end if;
 if op='overview' then
  return jsonb_build_object(
   'papers',(select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'period',e.period,'edition',e.edition,
      'ended',e.ended_at,'elapsed',e.elapsed,'states',(select string_agg(case when e.marks[i]=0 then 'B'
        when e.marks[i]=e.solution[i] then 'C' else 'W' end,'' order by i) from generate_subscripts(e.marks,1)i))
      order by e.ended_at desc,e.created_at desc,e.id),'[]') from hanami_private.n3_exams e
      where e.owner_id=me and e.status='done' and hanami_private.n3_released(e.period,e.edition)),
   'excluded',array(select period from hanami_private.n3_exams where owner_id=me
      union select period from hanami_private.n3_drafts where owner_id=me),
   'drills',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]') from (
      select t.id,t.source_id,t.kind,t.period,t.positions,t.status,t.score,t.created_at,t.ended_at
      from hanami_private.n3_drills t join hanami_private.n3_exams e on e.id=t.source_id
      where e.owner_id=me and e.status='done' and hanami_private.n3_released(e.period,e.edition)
        and hanami_private.n3_released(t.period,t.edition))x));
 end if;
 if not hanami_private.n3_solution_open() then return '{"error":"denied"}';end if;
 if op='create' then
  select * into src from hanami_private.n3_exams where owner_id=me and id::text=payload->>'source_id' and status='done';
  if not found or not hanami_private.n3_released(src.period,src.edition) then return '{"error":"missing"}';end if;
  select * into shape from hanami_private.n3_shape(p);
  ed:=case when p='2020-12' then 4 when p in('2016-07','2013-07','2024-12') then 3 else 1 end;
  if not found or not hanami_private.n3_released(p,ed) then return '{"error":"denied"}';end if;
  if coalesce(payload->>'kind','') !~ '^(V[1-5]|G[1-3]|R[1-4]|L[1-5])$' then return '{"error":"invalid"}';end if;
  ix:=array(select value::int from jsonb_array_elements_text(payload->'positions'));
  ch:=array(select value::int from jsonb_array_elements_text(payload->'choices'));
  k:=array(select value::int from jsonb_array_elements_text(payload->'solution'));
  n:=cardinality(ix);
  if n not between 1 and 5 or cardinality(ch)<>n or cardinality(k)<>n
    or (select count(distinct i) from unnest(ix)i)<>n
    or exists(select from generate_subscripts(ix,1)i where ix[i]<0 or ix[i]>=shape.v+shape.g+16+shape.l
       or ch[i] is null or k[i] is null or ch[i] not in(3,4) or k[i] not between 1 and ch[i])
    then return '{"error":"invalid"}';end if;
  if exists(select from hanami_private.n3_exams e where e.owner_id=me and e.period=p)
     or exists(select from hanami_private.n3_drafts where owner_id=me and period=p)
     or exists(select from hanami_private.n3_drills t join hanami_private.n3_exams e on e.id=t.source_id
        where e.owner_id=me and ((t.status='open' and hanami_private.n3_released(t.period,t.edition)
        and hanami_private.n3_released(e.period,e.edition)) or t.period=p and t.positions && ix))
     then return '{"error":"conflict"}';end if;
  insert into hanami_private.n3_drills(source_id,period,edition,kind,positions,choices,solution,marks)
   values(src.id,p,ed,payload->>'kind',ix,ch,k,array_fill(0,array[n])) returning * into d;
 elsif op in ('read','save','finish','discard') then
  select t.* into d from hanami_private.n3_drills t join hanami_private.n3_exams e on e.id=t.source_id
   where e.owner_id=me and e.status='done' and t.id::text=payload->>'id' and t.status<>'discarded'
    and hanami_private.n3_released(e.period,e.edition) and hanami_private.n3_released(t.period,t.edition);
  if not found then return '{"error":"missing"}';end if;
  if op<>'read' then
   if d.status<>'open' or d.revision::text is distinct from payload->>'revision' then return '{"error":"conflict"}';end if;
   if op='discard' then
    update hanami_private.n3_drills set status='discarded',ended_at=now(),revision=revision+1 where id=d.id;
    return '{"discarded":true}';
   end if;
   a:=array(select value::int from jsonb_array_elements_text(payload->'marks'));
   if cardinality(a)<>cardinality(d.positions) or exists(select from generate_subscripts(a,1)i
     where a[i] is null or a[i]<0 or a[i]>d.choices[i] or (op='finish' and a[i]=0))
     then return '{"error":"invalid"}';end if;
   if op='finish' then
    select count(*) into points from generate_subscripts(a,1)i where a[i]=d.solution[i];
   end if;
   update hanami_private.n3_drills set marks=a,revision=revision+1,score=points,
    status=case when op='finish' then 'done' else 'open' end,ended_at=case when op='finish' then now() end
    where id=d.id returning * into d;
  end if;
 else return '{"error":"invalid"}';end if;
 return (to_jsonb(d)-'solution'-'choices') || case when d.status='done' then jsonb_build_object('key',d.solution) else '{}'::jsonb end;
end $$;
revoke all on function hanami_private.n3_coach(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.n3_coach(jsonb) to anon;
create function public.n3_coach(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.n3_coach(payload)
$$;
revoke all on function public.n3_coach(jsonb) from public,anon,authenticated;
grant execute on function public.n3_coach(jsonb) to anon;
