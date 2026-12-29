-- Exam-only additions. The practice archive, drafts and completed papers remain v1.
set lock_timeout='5s';
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('n3-exam','n3-exam',false,2097152,array['application/octet-stream']);
create policy n3_exam_backup_objects on storage.objects for select to hanami_backup_role using (bucket_id='n3-exam');
create policy n3_exam_backup_bucket on storage.buckets for select to hanami_backup_role using (id='n3-exam');

create function hanami_private.n3_extra_open() returns boolean language sql stable security definer set search_path='' as $$
 select hanami_private.n3_open() and exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods'
   and version=2 and scope='study' and allow_text and (expires_at is null or expires_at>now()))
$$;
revoke all on function hanami_private.n3_extra_open() from public,anon,authenticated;
create function hanami_private.n3_extra_object(writing boolean) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from hanami_private.session_issuer i
  cross join lateral (select current_setting('request.headers',true)::jsonb->>'x-hanami-n3' proof) h
  where (not writing and h.proof=encode(sha256(convert_to('n3-read-v2','UTF8')||i.digest),'hex')
      and hanami_private.account_id() is not null and hanami_private.n3_extra_open())
    or (h.proof=encode(sha256(convert_to('n3-stage-v2','UTF8')||i.digest),'hex')
      and exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods'
        and version=2 and scope='private' and provenance='licensed' and expires_at>now())))
$$;
revoke all on function hanami_private.n3_extra_object(boolean) from public,anon,authenticated;
grant execute on function hanami_private.n3_extra_object(boolean) to anon;
create policy n3_extra_insert on storage.objects for insert to anon with check
 (bucket_id='n3-exam' and name ~ '^[a-f0-9]{64}[.]bin$' and (select hanami_private.n3_extra_object(true)));
create policy n3_extra_read on storage.objects for select to anon using
 (bucket_id='n3-exam' and (select hanami_private.n3_extra_object(false)));

-- Explicit allowlist for this immutable edition. Invalid periods have no shape.
create function hanami_private.n3_shape(p text)
returns table(v int,g int,l int,extra boolean) language sql immutable set search_path='' as $$
 select case when p='2022-07' then 34 else 35 end,
        case when p>='2020-12' then 22 else 23 end,
        case when p in ('2011-07','2011-12') then 27 else 28 end,
        p in ('2025-12','2024-07','2023-12','2023-07','2020-12','2017-12','2016-12','2015-12',
              '2014-12','2014-07','2013-12','2013-07','2012-12','2011-12')
 where p in ('2026-07','2025-12','2024-12','2024-07','2023-12','2023-07','2022-12','2022-07',
             '2021-12','2021-07','2020-12','2019-12','2019-07','2018-12','2018-07','2017-12',
             '2017-07','2016-12','2016-07','2015-12','2014-12','2014-07','2013-12','2013-07',
             '2012-12','2012-07','2011-12','2011-07','2010-07')
$$;
revoke all on function hanami_private.n3_shape(text) from public,anon,authenticated;
alter table hanami_private.n3_exams drop constraint n3_exams_check,
 add constraint n3_exam_counts check(cardinality(marks) in (100,101,102) and cardinality(marks)=cardinality(solution)
       and cardinality(marks)=cardinality(choices) and cardinality(elapsed)=3);

-- Serialize transitions for one learner. The server clock after the lock is authoritative.
create or replace function hanami_private.n3_exam(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id(); op text:=payload->>'op'; p text:=payload->>'period';
 e hanami_private.n3_exams; t timestamptz; lo int; hi int; n int; a int[]; f int[]; ix int;
 shape record; lock_part boolean; changed boolean:=false; available boolean; active_period text;
begin
 if me is null or not exists(select from hanami_private.session_issuer
    where digest=sha256(convert_to(payload->>'issuer','UTF8'))) then return '{"error":"denied"}'; end if;
 perform pg_advisory_xact_lock(hashtextextended('n3-exam:'||me,0));
 t:=clock_timestamp();
 available:=hanami_private.n3_open();
 select * into e from hanami_private.n3_exams where owner_id=me and ended_at is null for update;
 if found then
  select * into strict shape from hanami_private.n3_shape(e.period);
  n:=cardinality(e.marks);
  lo:=case e.stage when 0 then 0 when 1 then shape.v else n-shape.l end;
  hi:=case e.stage when 0 then shape.v when 1 then n-shape.l else n end;
  if t>=e.created_at+interval '24 hours' or not available or (shape.extra and not hanami_private.n3_extra_open()) then
    e.status:='abandoned';e.ended_at:=least(t,e.created_at+interval '24 hours');changed:=true;
  elsif e.status='running' and t>=e.deadline then
    lock_part:=true;
  elsif op in ('save','finish','next','abort','incident','fault','advance') then
    if e.id::text is distinct from payload->>'id' or e.revision::text is distinct from payload->>'revision'
      then return '{"error":"conflict"}'; end if;
    if op='abort' or (op='incident' and e.stage=2 and e.status='running') then
      e.status:=case op when 'abort' then 'abandoned' else 'incident' end;
      e.ended_at:=t;
      if op='incident' then e.faults:=e.faults+1;end if;
    elsif op='next' and e.status='break' then
      e.status:='running';e.started_at:=t;
      e.deadline:=t+case e.stage when 1 then interval '70 minutes' else interval '40 minutes' end;
    elsif e.status<>'running' then return '{"error":"invalid"}';
    elsif op='finish' then lock_part:=true;
    elsif op='fault' and e.stage=2 then e.faults:=e.faults+1;
    elsif op='advance' and e.stage=2 and e.played<shape.l then
      e.played:=e.played+1;e.pos:=least(n-1,lo+e.played);e.checkpoint:=0;
    elsif op='save' then
      if jsonb_typeof(payload->'marks') is distinct from 'array' or jsonb_typeof(payload->'flags') is distinct from 'array'
       or coalesce(payload->>'pos','') !~ '^[0-9]{1,3}$' then return '{"error":"invalid"}';end if;
      ix:=(payload->>'pos')::int;
      a:=array(select value::int from jsonb_array_elements_text(payload->'marks'));
      f:=array(select value::int from jsonb_array_elements_text(payload->'flags'));
      if cardinality(a)<>hi-lo or ix<lo or ix>=hi or cardinality(f)>hi-lo
       or exists(select from unnest(f) v where v is null or v<lo or v>=hi)
       or exists(select from generate_subscripts(a,1) i where a[i] is null or a[i]<0 or a[i]>e.choices[lo+i])
        then return '{"error":"invalid"}';end if;
      if e.stage=2 then
        if ix<>e.pos or e.played=shape.l or exists(select from generate_subscripts(a,1) i
         where lo+i<>ix+1 and a[i]<>e.marks[lo+i]) then return '{"error":"invalid"}';end if;
        e.checkpoint:=greatest(e.checkpoint,least(300,coalesce((payload->>'checkpoint')::int,0)));
      end if;
      e.pos:=ix;e.marks[lo+1:hi]:=a;
      e.flags:=array(select v from unnest(e.flags) v where v<lo) || f;
    else return '{"error":"invalid"}'; end if;
    changed:=true;
  end if;
  if lock_part then
    e.elapsed[e.stage+1]:=greatest(0,floor(extract(epoch from least(t,e.deadline)-e.started_at))::int);
    if e.stage=2 then
      e.status:='done';e.ended_at:=least(t,e.deadline);
      select count(*) into e.score from generate_subscripts(e.marks,1) i where e.marks[i]=e.solution[i];
    else
      e.stage:=e.stage+1;e.pos:=hi;e.status:='break';
    end if;
    changed:=true;
  end if;
  if changed then
    update hanami_private.n3_exams set status=e.status,stage=e.stage,started_at=e.started_at,deadline=e.deadline,
     updated_at=t,ended_at=e.ended_at,revision=e.revision+1,pos=e.pos,marks=e.marks,flags=e.flags,
     elapsed=e.elapsed,played=e.played,checkpoint=e.checkpoint,faults=e.faults,score=e.score
     where id=e.id returning * into e;
  end if;
 end if;
 if e.ended_at is null then active_period:=e.period;end if;
 if op='list' then
   return jsonb_build_object('available',available,'active',active_period,'history',(
     select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]') from (
      select id,period,created_at,status,stage,elapsed,score,cardinality(marks) total from hanami_private.n3_exams
      where owner_id=me order by created_at desc limit 20 offset greatest(0,coalesce((payload->>'offset')::int,0))
     ) x));
 end if;
 if op='gate' then return jsonb_build_object('active',active_period);end if;
 if not available then return '{"error":"denied"}';end if;
 if op='start' then
   if active_period is not null then return '{"error":"conflict"}';end if;
   select * into shape from hanami_private.n3_shape(p);
   if not found or payload->>'speaker' is distinct from 'true' then return '{"error":"invalid"}';end if;
   if shape.extra and not hanami_private.n3_extra_open() then return '{"error":"denied"}';end if;
   n:=shape.v+shape.g+16+shape.l;
   a:=array(select value::int from jsonb_array_elements_text(payload->'solution'));
   f:=array(select value::int from jsonb_array_elements_text(payload->'choices'));
   if cardinality(a)<>n or cardinality(f)<>n or exists(select from generate_subscripts(a,1) i
    where a[i] is null or f[i] is null or f[i] not in (3,4) or a[i]<1 or a[i]>f[i]) then return '{"error":"invalid"}';end if;
   if coalesce((select count(*) from jsonb_object_keys(payload->'assets')),0)<shape.l or exists(select from jsonb_each_text(payload->'assets') z
    where not exists(select from storage.objects o where (o.bucket_id='n3-sessions' or (shape.extra and o.bucket_id='n3-exam')) and o.name=z.key
      and o.metadata->>'size'=z.value)) then return '{"error":"missing"}';end if;
   t:=clock_timestamp();
   insert into hanami_private.n3_exams(owner_id,period,created_at,started_at,updated_at,deadline,marks,choices,solution)
    values(me,p,t,t,t,t+interval '30 minutes',array_fill(0,array[n]),f,a) returning * into e;
 elsif op='read' then
   select * into e from hanami_private.n3_exams where owner_id=me and id::text=payload->>'id';
 elsif op not in ('save','finish','next','abort','incident','fault','advance') then return '{"error":"invalid"}';
 end if;
 if e.id is null or (op<>'start' and e.id::text is distinct from payload->>'id') then return '{"error":"missing"}';end if;
 if (select extra from hanami_private.n3_shape(e.period)) and not hanami_private.n3_extra_open() then return '{"error":"denied"}';end if;
 if e.period=active_period and e.ended_at is not null then return '{"error":"locked"}';end if;
 return jsonb_build_object('id',e.id,'period',e.period,'status',e.status,'stage',e.stage,'revision',e.revision,
  'pos',e.pos,'marks',e.marks,'flags',e.flags,'elapsed',e.elapsed,'played',e.played,'checkpoint',e.checkpoint,
  'faults',e.faults,'now',clock_timestamp(),'deadline',least(e.deadline,e.created_at+interval '24 hours'),
  'saved',e.updated_at,'score',e.score) ||
  case when e.status='done' then jsonb_build_object('key',e.solution) else '{}'::jsonb end;
end $$;
