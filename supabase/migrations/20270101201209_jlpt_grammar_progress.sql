-- JLPT N5-N1 grammar progress per learner account.
-- Sentinel row grammar_id = '@' stores the monotonic sync cursor and last studied pattern ID.
set local lock_timeout = '5s';

create table hanami_private.grammar_progress (
  owner_id uuid not null references hanami_private.accounts(id) on delete cascade,
  grammar_id text not null check (grammar_id = '@' or grammar_id ~ '^jlpt-n[1-5]-u[0-9]{2}-[0-9]{3}$'),
  status text not null default 'unseen' check (status in ('unseen', 'learning', 'mastered')),
  favorite boolean not null default false,
  revision bigint not null check (revision > 0),
  last_position text check (last_position is null or last_position ~ '^jlpt-n[1-5]-u[0-9]{2}-[0-9]{3}$'),
  updated_at timestamptz not null default now(),
  primary key (owner_id, grammar_id),
  check (
    (grammar_id = '@' and status = 'unseen' and favorite = false)
    or (grammar_id <> '@' and last_position is null)
  )
);

create index grammar_progress_owner_revision_idx
  on hanami_private.grammar_progress (owner_id, revision)
  where grammar_id <> '@';

alter table hanami_private.grammar_progress enable row level security;
revoke all on hanami_private.grammar_progress from public, anon, authenticated;
grant select on hanami_private.grammar_progress to hanami_backup_role;
create policy backup_read on hanami_private.grammar_progress
  for select to hanami_backup_role using (true);

alter function hanami_private.backup_coverage() rename to backup_coverage_v14;
create function hanami_private.backup_coverage() returns jsonb
language sql stable security definer set search_path = '' as $$
  select hanami_private.backup_coverage_v14() || jsonb_build_object(
    'grammar_progress', (select count(*) from hanami_private.grammar_progress)
  )
$$;
revoke all on function hanami_private.backup_coverage() from public, anon, authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

create function hanami_private.sync_grammar_progress(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := hanami_private.account_id();
  action text := payload->>'action';
  since bigint := coalesce((payload->>'since')::bigint, 0);
  cursor_id bigint;
  position_value text;
  target text := payload->>'id';
  edit_field text := payload->>'field';
  next_status text := payload->>'status';
  next_favorite boolean := coalesce((payload->>'favorite')::boolean, false);
  incoming_last text := payload->>'last';
  changed boolean := false;
  touched int := 0;
begin
  if me is null or me is distinct from (payload->>'owner')::uuid then
    raise insufficient_privilege;
  end if;
  if action is null or action not in ('read', 'import', 'position', 'update') or since < 0 then
    raise invalid_parameter_value;
  end if;

  -- Serialize writes per account so delta cursors stay strictly monotonic.
  if action = 'read' then
    perform 1 from hanami_private.accounts where id = me for share;
  else
    perform 1 from hanami_private.accounts where id = me for update;
  end if;

  select revision, last_position into cursor_id, position_value
    from hanami_private.grammar_progress
    where owner_id = me and grammar_id = '@';
  cursor_id := coalesce(cursor_id, 0);

  if action = 'import' then
    -- Non-destructive merge: keep higher mastery status and preserve favorites on either side.
    insert into hanami_private.grammar_progress as g
      (owner_id, grammar_id, status, favorite, revision, updated_at)
    select
      me,
      k,
      coalesce(v->>'status', 'unseen'),
      coalesce((v->>'favorite')::boolean, false),
      cursor_id + 1,
      now()
    from jsonb_each(coalesce(payload->'items', '{}'::jsonb)) as src(k, v)
    where k ~ '^jlpt-n[1-5]-u[0-9]{2}-[0-9]{3}$'
      and coalesce(v->>'status', 'unseen') in ('unseen', 'learning', 'mastered')
      and (coalesce(v->>'status', 'unseen') <> 'unseen' or coalesce((v->>'favorite')::boolean, false))
    on conflict (owner_id, grammar_id) do update set
      status = case
        when g.status = 'mastered' or excluded.status = 'mastered' then 'mastered'
        when g.status = 'learning' or excluded.status = 'learning' then 'learning'
        else 'unseen'
      end,
      favorite = g.favorite or excluded.favorite,
      revision = cursor_id + 1,
      updated_at = now()
    where
      (case
        when g.status = 'mastered' or excluded.status = 'mastered' then 'mastered'
        when g.status = 'learning' or excluded.status = 'learning' then 'learning'
        else 'unseen'
      end) is distinct from g.status
      or (g.favorite or excluded.favorite) is distinct from g.favorite;
    get diagnostics touched = row_count;
    if position_value is null and incoming_last is not null and incoming_last ~ '^jlpt-n[1-5]-u[0-9]{2}-[0-9]{3}$' then
      position_value := incoming_last;
      changed := true;
    end if;
    if touched > 0 then changed := true; end if;

  elsif action = 'position' then
    if incoming_last is not null and incoming_last !~ '^jlpt-n[1-5]-u[0-9]{2}-[0-9]{3}$' then
      raise invalid_parameter_value;
    end if;
    if position_value is distinct from incoming_last then
      position_value := incoming_last;
      changed := true;
    end if;

  elsif action = 'update' then
    if target is null or target !~ '^jlpt-n[1-5]-u[0-9]{2}-[0-9]{3}$'
       or edit_field not in ('favorite', 'status')
       or next_status is null or next_status not in ('unseen', 'learning', 'mastered') then
      raise invalid_parameter_value;
    end if;
    insert into hanami_private.grammar_progress as g
      (owner_id, grammar_id, status, favorite, revision, updated_at)
    values (me, target, next_status, next_favorite, cursor_id + 1, now())
    on conflict (owner_id, grammar_id) do update set
      status = case when edit_field = 'favorite' then g.status else excluded.status end,
      favorite = case when edit_field = 'status' then g.favorite else excluded.favorite end,
      revision = excluded.revision,
      updated_at = now();
    if payload ? 'last' then
      if incoming_last is not null and incoming_last !~ '^jlpt-n[1-5]-u[0-9]{2}-[0-9]{3}$' then
        raise invalid_parameter_value;
      end if;
      position_value := incoming_last;
    end if;
    changed := true;
  end if;

  if changed then
    cursor_id := cursor_id + 1;
    insert into hanami_private.grammar_progress (owner_id, grammar_id, status, favorite, revision, last_position, updated_at)
    values (me, '@', 'unseen', false, cursor_id, position_value, now())
    on conflict (owner_id, grammar_id) do update set
      revision = excluded.revision,
      last_position = excluded.last_position,
      updated_at = now();
  end if;

  return jsonb_build_object(
    'version', cursor_id,
    'last', position_value,
    'status', 'ok',
    'changes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', grammar_id,
        'revision', revision,
        'status', status,
        'favorite', favorite,
        'updated_at', updated_at
      ))
      from hanami_private.grammar_progress
      where owner_id = me
        and grammar_id <> '@'
        and revision > case when since > cursor_id then 0 else since end
        and revision <= cursor_id
    ), '[]'::jsonb)
  );
end
$$;

create function public.sync_grammar_progress(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  select hanami_private.sync_grammar_progress(payload)
$$;

revoke all on function hanami_private.sync_grammar_progress(jsonb), public.sync_grammar_progress(jsonb)
  from public, anon, authenticated;
grant execute on function hanami_private.sync_grammar_progress(jsonb), public.sync_grammar_progress(jsonb) to anon;
