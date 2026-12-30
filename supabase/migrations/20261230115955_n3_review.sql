-- Immutable explanations. Server authorizes completed papers before reading.
set lock_timeout='5s';
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('n3-solutions','n3-solutions',false,2097152,array['application/octet-stream']);
create policy n3_solution_backup_objects on storage.objects for select to hanami_backup_role using (bucket_id='n3-solutions');
create policy n3_solution_backup_bucket on storage.buckets for select to hanami_backup_role using (id='n3-solutions');

create function hanami_private.n3_solution_open() returns boolean language sql stable security definer set search_path='' as $$
 select hanami_private.n3_open() and exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods'
   and version=5 and scope='study' and allow_text and (expires_at is null or expires_at>now()))
$$;
revoke all on function hanami_private.n3_solution_open() from public,anon,authenticated;
create function hanami_private.n3_solution_object(writing boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from hanami_private.session_issuer i
  cross join lateral (select current_setting('request.headers',true)::jsonb->>'x-hanami-n3' proof) h
  where (not writing and h.proof=encode(sha256(convert_to('n3-read-v5','UTF8')||i.digest),'hex')
      and hanami_private.account_id() is not null and hanami_private.n3_solution_open())
    or (h.proof=encode(sha256(convert_to('n3-stage-v5','UTF8')||i.digest),'hex')
      and exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods'
        and version=5 and scope='private' and provenance='licensed' and expires_at>now())))
$$;
revoke all on function hanami_private.n3_solution_object(boolean) from public,anon,authenticated;
grant execute on function hanami_private.n3_solution_object(boolean) to anon;
create policy n3_solution_insert on storage.objects for insert to anon with check
 (bucket_id='n3-solutions' and name ~ '^[a-f0-9]{64}[.]bin$' and (select hanami_private.n3_solution_object(true)));
create policy n3_solution_read on storage.objects for select to anon using
 (bucket_id='n3-solutions' and (select hanami_private.n3_solution_object(false)));

-- The source of a mistake is an immutable, completed answer sheet. Only
-- the retry state needs separate storage. Deleting the source cascades.
create table hanami_private.n3_retries (
 exam_id uuid not null references hanami_private.n3_exams(id) on delete cascade,
 position smallint not null check(position between 0 and 101),
 revision integer not null check(revision>0),
 streak smallint not null check(streak between 0 and 2),
 last_day date,
 last_mark smallint not null check(last_mark between 1 and 4),
 updated_at timestamptz not null default now(),
 primary key(exam_id,position),
 check((streak=0)=(last_day is null))
);
alter table hanami_private.n3_retries enable row level security;
revoke all on hanami_private.n3_retries from public,anon,authenticated;
grant select on hanami_private.n3_retries to hanami_backup_role;
create policy backup_read on hanami_private.n3_retries for select to hanami_backup_role using(true);
alter function hanami_private.backup_coverage() rename to backup_coverage_v10;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v10() || jsonb_build_object('n3_retries',(select count(*) from hanami_private.n3_retries))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

-- Read all prior exams without a backfill. Same learner, edition and index
-- share one entry. A later wrong/blank answer starts a fresh retry streak.
create function hanami_private.n3_errors(me uuid, blocked text)
returns table(id uuid,period text,edition smallint,idx int,subject text,num int,
 blank boolean,misses bigint,last_seen timestamptz,revision int,streak smallint)
language sql stable security invoker set search_path='' as $$
 with mistakes as (
  select e.id,e.period,e.edition,i-1 idx,e.marks[i]=0 blank,e.ended_at,
   count(*) over w misses,
   row_number() over (w order by e.ended_at desc,e.created_at desc,e.id) rn
  from hanami_private.n3_exams e
  cross join lateral generate_subscripts(e.marks,1) i
  where e.owner_id=me and e.status='done' and e.period is distinct from blocked
    and e.marks[i]<>e.solution[i]
  window w as (partition by e.period,e.edition,i)
 )
 select m.id,m.period,m.edition,m.idx,
  case when m.idx<s.v then 'V' when m.idx<s.v+s.g then 'G'
       when m.idx<s.v+s.g+16 then 'R' else 'L' end,
  m.idx+1-case when m.idx<s.v then 0 when m.idx<s.v+s.g then s.v
       when m.idx<s.v+s.g+16 then s.v+s.g else s.v+s.g+16 end,
  m.blank,m.misses,m.ended_at,coalesce(r.revision,0),coalesce(r.streak,0)::smallint
 from mistakes m cross join lateral hanami_private.n3_shape(m.period) s
 left join hanami_private.n3_retries r on r.exam_id=m.id and r.position=m.idx
 where m.rn=1 and (not s.extra or hanami_private.n3_extra_open())
  and (m.edition<>3 or hanami_private.n3_errata_open()) and (m.edition<>4 or hanami_private.n3_reading_open())
$$;
revoke all on function hanami_private.n3_errors(uuid,text) from public,anon,authenticated;

create function hanami_private.n3_review(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id(); gate jsonb; rec record; response jsonb;
 ix int; choice int; paper hanami_private.n3_exams; today date;
begin
 -- Gate also finalizes expired papers and holds the per-owner exam lock.
 gate:=hanami_private.n3_exam(jsonb_build_object('issuer',payload->>'issuer','op','gate'));
 if me is null or gate ? 'error' or not hanami_private.n3_open() then return '{"error":"denied"}';end if;
 if payload->>'op'='errors' then
  select coalesce(jsonb_agg(to_jsonb(x) order by x.last_seen desc,x.id,x.idx),'[]'::jsonb) into response
   from hanami_private.n3_errors(me,gate->>'active') x;
  return jsonb_build_object('items',response,'active',gate->>'active');
 end if;
 if payload->>'op' is distinct from 'retry' or coalesce(payload->>'index','') !~ '^[0-9]{1,3}$'
  or coalesce(payload->>'mark','') !~ '^[1-4]$' then return '{"error":"invalid"}';end if;
 ix:=(payload->>'index')::int;choice:=(payload->>'mark')::int;
 select * into rec from hanami_private.n3_errors(me,gate->>'active') x
  where x.id::text=payload->>'id' and x.idx=ix;
 if not found then return '{"error":"missing"}';end if;
 if payload->>'revision' is distinct from rec.revision::text then return '{"error":"conflict"}';end if;
 select * into strict paper from hanami_private.n3_exams where id=rec.id and owner_id=me and status='done';
 if choice>paper.choices[ix+1] then return '{"error":"invalid"}';end if;
 today:=(now() at time zone coalesce((select p.timezone from public.profiles p
   where p.user_id=me and exists(select from pg_catalog.pg_timezone_names t where t.name=p.timezone)),'Asia/Ho_Chi_Minh'))::date;
 insert into hanami_private.n3_retries as r(exam_id,position,revision,streak,last_day,last_mark)
 values(rec.id,ix,1,(choice=paper.solution[ix+1])::int,case when choice=paper.solution[ix+1] then today end,choice)
 on conflict (exam_id,position) do update set
  revision=r.revision+1,updated_at=now(),last_mark=excluded.last_mark,
  streak=case when excluded.streak=0 then 0 when r.last_day>=today then r.streak else least(2,r.streak+1) end,
  last_day=case when excluded.streak=0 then null else greatest(today,r.last_day) end
 returning jsonb_build_object('revision',revision,'streak',streak,'correct',paper.solution[ix+1]) into response;
 return response;
end $$;
revoke all on function hanami_private.n3_review(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.n3_review(jsonb) to anon;
create function public.n3_review(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.n3_review(payload)
$$;
revoke all on function public.n3_review(jsonb) from public,anon,authenticated;
grant execute on function public.n3_review(jsonb) to anon;
