-- Persistent authored quizzes and immutable host reports. Active PINs remain transient.
set lock_timeout='5s';
create table hanami_private.quiz_sets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references hanami_private.accounts on delete cascade,
  revision integer not null default 1 check(revision>0),
  draft jsonb not null check(jsonb_typeof(draft)='object' and octet_length(draft::text)<=65536
    and jsonb_array_length(draft->'questions') between 1 and 10),
  state text not null default 'draft' check(state in ('draft','pending','approved','returned')),
  published jsonb,
  published_version integer,
  reviewed_by uuid references hanami_private.accounts on delete set null,
  reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  check ((published is null) = (published_version is null))
);
create index quiz_sets_owner on hanami_private.quiz_sets(owner_id,updated_at desc);
create index quiz_sets_reviewer on hanami_private.quiz_sets(reviewed_by);
create index quiz_sets_public on hanami_private.quiz_sets(reviewed_at desc) where published is not null;
create table hanami_private.quiz_reports (
  id uuid primary key,
  owner_id uuid not null references hanami_private.accounts on delete cascade,
  finished_at timestamptz not null default now(),
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=131072)
);
create index quiz_reports_owner on hanami_private.quiz_reports(owner_id,finished_at desc);
do $$ declare t regclass; begin
 foreach t in array array['hanami_private.quiz_sets'::regclass,'hanami_private.quiz_reports'::regclass] loop
  execute format('alter table %s enable row level security',t);
  execute format('revoke all on %s from public,anon,authenticated',t);
  execute format('grant select on %s to hanami_backup_role',t);
  execute format('create policy backup_read on %s for select to hanami_backup_role using (true)',t);
 end loop;
end $$;
alter function hanami_private.backup_coverage() rename to backup_coverage_v4;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v4() || jsonb_build_object(
  'quiz_sets',(select count(*) from hanami_private.quiz_sets),
  'quiz_reports',(select count(*) from hanami_private.quiz_reports))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

-- Finish and archive in the same transaction. Do not retain cookies, player keys or rejected nicknames.
create function hanami_private.archive_quiz() returns trigger language plpgsql security definer set search_path='' as $$
declare me uuid := hanami_private.account_id();
begin
  if me is null then raise insufficient_privilege; end if;
  insert into hanami_private.quiz_reports(id,owner_id,snapshot)
  values ((new.game->>'matchId')::uuid,me,jsonb_build_object(
    'cards',new.game->'cards','title',new.game->'title','teams',new.game->'teams',
    'bonus',new.game->'bonus','seconds',new.game->'seconds',
    'players',(select jsonb_agg(p - 'key') from jsonb_array_elements(new.game->'players') p where p->>'status'='in')));
  return new;
end $$;
revoke all on function hanami_private.archive_quiz() from public,anon,authenticated;
create trigger save_quiz_result after update on hanami_private.live_rooms for each row
 when (old.game->>'phase'='playing' and new.game->>'phase'='finished' and new.game ? 'matchId')
 execute function hanami_private.archive_quiz();

-- app issuer authenticates the server. The actual identity always comes from a revocable session.
create function hanami_private.quiz_studio(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me uuid:=hanami_private.account_id();
  admin boolean:=coalesce(hanami_private.member_role()='admin',false);
  cmd text:=payload->>'action';
  target uuid:=(payload->>'id')::uuid;
  item hanami_private.quiz_sets;
  body jsonb:=payload->'body';
  result jsonb;
begin
 if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(payload->>'issuer','UTF8')))
   then raise insufficient_privilege; end if;
 if cmd='catalog' then
   select jsonb_build_object(
     'public',coalesce(jsonb_agg(jsonb_build_object('id',id,'revision',case when admin then revision else published_version end,'title',published->>'title',
       'level',published->>'level','count',jsonb_array_length(published->'questions')) order by reviewed_at desc)
       filter(where published is not null),'[]'),
     'mine',coalesce(jsonb_agg(jsonb_build_object('id',id,'revision',revision,'title',draft->>'title','level',draft->>'level',
       'count',jsonb_array_length(draft->'questions'),'state',state,'published',published is not null) order by updated_at desc)
       filter(where owner_id=me),'[]'),
     'queue',coalesce(jsonb_agg(jsonb_build_object('id',id,'revision',revision,'title',draft->>'title',
       'level',draft->>'level','count',jsonb_array_length(draft->'questions')) order by updated_at)
       filter(where admin and state='pending'),'[]')
   ) into result from hanami_private.quiz_sets;
   return result;
 end if;
 if cmd='published' then
    select jsonb_build_object('body',published,'revision',published_version) into result
      from hanami_private.quiz_sets where id=target and published is not null;
    return coalesce(result,'{"error":"missing"}');
 end if;
 if me is null then return '{"error":"denied"}'; end if;
 if cmd='reports' then
    return jsonb_build_object('reports',coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'title',snapshot->>'title','ended',finished_at,'count',jsonb_array_length(snapshot->'players'),
      'teams',snapshot->'teams') order by finished_at desc) from hanami_private.quiz_reports where owner_id=me),'[]'));
 elsif cmd='report' then
    select jsonb_build_object('snapshot',snapshot,'ended',finished_at) into result
     from hanami_private.quiz_reports where id=target and owner_id=me;
    return coalesce(result,'{"error":"missing"}');
 end if;
 if cmd='save' and target is null then
    perform pg_advisory_xact_lock(hashtextextended(me::text,132));
    if (select count(*) from hanami_private.quiz_sets where owner_id=me)>=100 then return '{"error":"limit"}'; end if;
    insert into hanami_private.quiz_sets(owner_id,draft) values(me,body) returning * into item;
 else
    select * into item from hanami_private.quiz_sets where id=target for update;
    if not found or (item.owner_id<>me and not (admin and
      ((item.state='pending' and cmd in ('edit','approve','return')) or cmd='withdraw')))
      then return '{"error":"denied"}'; end if;
    if cmd='edit' then return jsonb_build_object('body',item.draft,'state',item.state,'revision',item.revision,
      'mine',item.owner_id=me,'published',item.published is not null); end if;
    if item.revision is distinct from (payload->>'revision')::integer then return '{"error":"changed"}'; end if;
    if cmd='save' then
      update hanami_private.quiz_sets set draft=body,state='draft',revision=revision+1,updated_at=now() where id=target;
    elsif cmd='submit' and item.state in ('draft','returned') and item.draft->'rights'='true'::jsonb then
      update hanami_private.quiz_sets set state='pending',revision=revision+1,updated_at=now() where id=target;
    elsif cmd='approve' and admin and item.state='pending' then
      update hanami_private.quiz_sets set state='approved',revision=revision+1,published=draft,
        published_version=revision+1,reviewed_at=now(),reviewed_by=me,updated_at=now() where id=target;
    elsif cmd='return' and admin and item.state='pending' then
      update hanami_private.quiz_sets set state='returned',revision=revision+1,updated_at=now() where id=target;
    elsif cmd='withdraw' and item.published is not null then
      update hanami_private.quiz_sets set published=null,published_version=null,revision=revision+1,
        state='draft',updated_at=now() where id=target;
    else return '{"error":"denied"}';
    end if;
 end if;
 return jsonb_build_object('id',item.id);
end $$;
revoke all on function hanami_private.quiz_studio(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.quiz_studio(jsonb) to anon;
create function public.quiz_studio(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
  select hanami_private.quiz_studio(payload)
$$;
revoke all on function public.quiz_studio(jsonb) from public,anon,authenticated;
grant execute on function public.quiz_studio(jsonb) to anon;
reset lock_timeout;
