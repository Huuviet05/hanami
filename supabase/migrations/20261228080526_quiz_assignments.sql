-- Separate durable, self-paced games from the disposable synchronous PIN namespace.
set lock_timeout = '5s';
create table hanami_private.quiz_assignments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references hanami_private.accounts on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  deadline timestamptz not null,
  closed_at timestamptz,
  revision uuid not null default gen_random_uuid(),
  quiz jsonb not null check (jsonb_typeof(quiz)='object' and octet_length(quiz::text)<=262144
    and jsonb_array_length(quiz->'cards') between 1 and 500),
  players jsonb not null default '[]' check (jsonb_typeof(players)='array'
    and jsonb_array_length(players)<=30 and octet_length(players::text)<=1048576)
);
create index quiz_assignments_owner on hanami_private.quiz_assignments(owner_id, created_at desc);
alter table hanami_private.quiz_assignments enable row level security;
revoke all on hanami_private.quiz_assignments from public, anon, authenticated;
grant select on hanami_private.quiz_assignments to hanami_backup_role;
create policy backup_read on hanami_private.quiz_assignments for select to hanami_backup_role using (true);

alter function hanami_private.backup_coverage() rename to backup_coverage_v5;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v5() || jsonb_build_object(
   'quiz_assignments',(select count(*) from hanami_private.quiz_assignments))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

-- Only the server can read the private snapshot. Clients receive the projection for their seat.
create function hanami_private.quiz_assignment(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me uuid := hanami_private.account_id();
  op text := payload->>'op';
  target uuid;
  hours int;
  at_time timestamptz;
  room hanami_private.quiz_assignments;
begin
  if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(payload->>'issuer','UTF8')))
    then raise insufficient_privilege; end if;
  if op in ('create','list','close') and me is null then return '{"error":"signin"}'; end if;
  if op='list' then
    return jsonb_build_object('items',coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'title',quiz->>'title','count',jsonb_array_length(players),
      'end',coalesce(closed_at,deadline),'closed',closed_at is not null or deadline<=statement_timestamp())
      order by created_at desc) from hanami_private.quiz_assignments where owner_id=me),'[]'));
  elsif op='create' then
    hours := (payload->>'hours')::integer;
    if hours is null or hours not in (1,24,168) or jsonb_typeof(payload#>'{quiz,cards}') is distinct from 'array'
      then return '{"error":"invalid"}'; end if;
    perform pg_advisory_xact_lock(hashtextextended(me::text,133));
    if (select count(*) from hanami_private.quiz_assignments where owner_id=me
      and closed_at is null and deadline>clock_timestamp())>=3 then return '{"error":"limit"}'; end if;
    insert into hanami_private.quiz_assignments(owner_id,deadline,quiz)
    values(me,clock_timestamp()+make_interval(hours=>hours),payload->'quiz') returning * into room;
  else
    target := (payload->>'id')::uuid;
    if op='read' then
      select * into room from hanami_private.quiz_assignments where id=target;
    elsif op in ('write','close') then
      select * into room from hanami_private.quiz_assignments where id=target for update;
      if not found then return '{"error":"missing"}'; end if;
      if (op='close' and room.owner_id<>me) or (op='write' and room.owner_id=me)
        then return '{"error":"denied"}'; end if;
      if room.closed_at is null and room.deadline>clock_timestamp() then
        if op='close' then
          update hanami_private.quiz_assignments set closed_at=clock_timestamp(),revision=gen_random_uuid()
            where id=target returning * into room;
        elsif room.revision is distinct from (payload->>'revision')::uuid then
          return '{"error":"conflict"}';
        else
          update hanami_private.quiz_assignments set players=payload->'players',revision=gen_random_uuid()
            where id=target and deadline>clock_timestamp() returning * into room;
          if not found then return '{"error":"conflict"}'; end if;
        end if;
      end if;
    else return '{"error":"invalid"}';
    end if;
    if room.id is null then return '{"error":"missing"}'; end if;
  end if;
  at_time := clock_timestamp();
  return jsonb_build_object('id',room.id,'revision',room.revision,'quiz',room.quiz,'players',room.players,
    'host',coalesce(room.owner_id=me,false),'now',floor(extract(epoch from at_time)*1000),
    'end',floor(extract(epoch from coalesce(room.closed_at,room.deadline))*1000));
end $$;
revoke all on function hanami_private.quiz_assignment(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.quiz_assignment(jsonb) to anon;
create function public.quiz_assignment(payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select hanami_private.quiz_assignment(payload) $$;
revoke all on function public.quiz_assignment(jsonb) from public,anon,authenticated;
grant execute on function public.quiz_assignment(jsonb) to anon;
reset lock_timeout;
