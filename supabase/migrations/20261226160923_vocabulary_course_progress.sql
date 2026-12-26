-- Public lessons have no CMS placements. A row per term retains the most
-- recent grade for undo. The @ row holds the account cursor and reading position.
create table hanami_private.course_progress (
  owner_id uuid not null references hanami_private.accounts(id) on delete cascade,
  term_id text not null check (term_id = '@' or term_id ~ '^(mimi-n3|minna-n[45])-u[0-9]{2}-[0-9]{3}$'),
  revision bigint not null check (revision > 0),
  entry jsonb,
  prior jsonb,
  event_id uuid,
  rating smallint check (rating between 1 and 4),
  updated_at timestamptz not null default now(),
  primary key(owner_id, term_id),
  check (entry is null or (pg_column_size(entry) <= 2048 and
    case when term_id = '@' then jsonb_typeof(entry) = 'string'
    else jsonb_typeof(entry) = 'object' and entry ?& array['level','unit','stt','schedule'] end))
);
alter table hanami_private.course_progress enable row level security;
revoke all on hanami_private.course_progress from public, anon, authenticated;
grant select on hanami_private.course_progress to hanami_backup_role;
create policy backup_read on hanami_private.course_progress for select to hanami_backup_role using (true);

create or replace function hanami_private.backup_coverage() returns jsonb
language sql stable security definer set search_path = '' as $$
 select hanami_private.backup_coverage_v1() || jsonb_build_object(
  'word_set_placements', (select count(*) from hanami_private.word_set_placements),
  'word_set_progress', (select count(*) from hanami_private.word_set_progress),
  'course_progress', (select count(*) from hanami_private.course_progress)
 )
$$;

create function hanami_private.sync_course_progress(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := hanami_private.account_id();
  action text := payload->>'action';
  since bigint := coalesce((payload->>'since')::bigint, 0);
  cursor_id bigint;
  position_value text;
  target text := payload->>'id';
  current_card hanami_private.course_progress%rowtype;
  operation uuid := (payload->>'event')::uuid;
  outcome text := 'ok';
  changed boolean := false;
  added int;
begin
  if me is null or me is distinct from (payload->>'owner')::uuid then raise insufficient_privilege; end if;
  if action is null or action not in ('read','import','position','grade','undo') or since < 0 then
    raise invalid_parameter_value;
  end if;

  -- Order commits per learner so a later delta can never miss a delayed commit.
  if action = 'read' then
    perform 1 from hanami_private.accounts where id = me for share;
  else
    perform 1 from hanami_private.accounts where id = me for update;
  end if;
  select revision, entry #>> '{}' into cursor_id, position_value
    from hanami_private.course_progress where owner_id = me and term_id = '@';
  cursor_id := coalesce(cursor_id, 0);

  if action = 'import' then
    -- Preserve cloud copies, including tombstones for undone first reviews.
    insert into hanami_private.course_progress(owner_id, term_id, revision, entry)
      select me, k, cursor_id + 1, v from jsonb_each(payload->'cards') as old(k,v)
      where k <> '@' on conflict (owner_id,term_id) do nothing;
    get diagnostics added = row_count;
    if cursor_id = 0 then position_value := payload->>'last'; end if;
    changed := added > 0 or (cursor_id = 0 and position_value is not null);
  elsif action = 'position' then
    if since = cursor_id and position_value is distinct from payload->>'last' then
      position_value := payload->>'last';
      changed := true;
    end if;
  elsif action in ('grade','undo') then
    if operation is null or target is null or target = '@' then raise invalid_parameter_value; end if;
    select * into current_card from hanami_private.course_progress
      where owner_id = me and term_id = target;
    if operation = current_card.event_id then
      outcome := 'duplicate';
    elsif coalesce(current_card.revision,0) is distinct from (payload->>'expected')::bigint
       or (action = 'grade' and current_card.entry is distinct from nullif(payload->'before','null'::jsonb))
       or (action = 'undo' and (current_card.rating is null or
           current_card.event_id is distinct from (payload->>'undoEvent')::uuid)) then
      outcome := 'conflict';
    else
      if action = 'grade' then
        if payload->>'rating' is null or payload->>'after' is null then raise invalid_parameter_value; end if;
        insert into hanami_private.course_progress as p
          (owner_id, term_id, revision, entry, prior, event_id, rating)
          values (me, target, cursor_id + 1, payload->'after', current_card.entry, operation, (payload->>'rating')::smallint)
          on conflict (owner_id,term_id) do update set revision = excluded.revision,
          prior = p.entry, entry = excluded.entry, event_id = excluded.event_id, rating = excluded.rating, updated_at = now();
      else
        update hanami_private.course_progress set revision = cursor_id + 1,
          entry = prior, prior = null, event_id = operation, rating = null, updated_at = now()
          where owner_id = me and term_id = target;
      end if;
      position_value := payload->>'last';
      changed := true;
    end if;
  end if;

  if changed then
    cursor_id := cursor_id + 1;
    insert into hanami_private.course_progress(owner_id,term_id,revision,entry)
      values (me,'@',cursor_id,to_jsonb(position_value))
      on conflict (owner_id,term_id) do update set revision = excluded.revision,
        entry = excluded.entry, updated_at = now();
  end if;

  return jsonb_build_object('version',cursor_id,'last',position_value,'status',outcome,
    'changes',coalesce((select jsonb_agg(jsonb_build_object('id',term_id,'revision',revision,'value',entry))
      from hanami_private.course_progress where owner_id = me and term_id <> '@'
       and revision > case when since > cursor_id then 0 else since end and revision <= cursor_id),'[]'::jsonb));
end
$$;

create function public.sync_course_progress(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.sync_course_progress(payload) $$;
revoke all on function hanami_private.sync_course_progress(jsonb), public.sync_course_progress(jsonb)
 from public, anon, authenticated;
grant execute on function hanami_private.sync_course_progress(jsonb), public.sync_course_progress(jsonb) to anon;
