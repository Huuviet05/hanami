-- Disposable live games only. No links to private decks, review logs or official attempts.
set lock_timeout = '5s';
create unlogged table hanami_private.live_rooms (
  pin text primary key check (pin ~ '^[0-9]{8}$'),
  owner_key text not null,
  revision uuid not null default gen_random_uuid(),
  game jsonb not null check (jsonb_typeof(game) = 'object' and octet_length(game::text) <= 131072),
  expires_at timestamptz not null default (clock_timestamp() + interval '2 hours')
);
create index live_rooms_expiry on hanami_private.live_rooms(expires_at);
create index live_rooms_owner on hanami_private.live_rooms(owner_key);
alter table hanami_private.live_rooms enable row level security;
revoke all on hanami_private.live_rooms from public, anon, authenticated, hanami_backup_role;

-- Only the application server has the issuer. The browser never receives the stored document.
-- A stale concurrent write must reload and reapply its command against the new revision.
create function hanami_private.live_quiz(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  target text := payload->>'pin';
  operation text := payload->>'op';
  body jsonb := payload->'game';
  host_key text := body->>'host';
  room hanami_private.live_rooms;
begin
  if not exists (select from hanami_private.session_issuer
    where digest = sha256(convert_to(payload->>'issuer','UTF8'))) then raise insufficient_privilege; end if;
  if target is null or target !~ '^[0-9]{8}$' then raise invalid_parameter_value; end if;
  if operation = 'create' then
    if host_key is null or host_key !~ '^[a-f0-9]{64}$' then raise invalid_parameter_value; end if;
    perform pg_advisory_xact_lock(hashtextextended(host_key, 13));
    delete from hanami_private.live_rooms where expires_at <= clock_timestamp();
    if (select count(*) from hanami_private.live_rooms where owner_key = host_key
        and (game->>'phase' = 'playing' or (game->>'phase' = 'lobby'
          and (game->>'joinUntil')::bigint > extract(epoch from clock_timestamp())*1000))) >= 3 then
      return '{"error":"limit"}'::jsonb;
    end if;
    insert into hanami_private.live_rooms(pin,owner_key,game) values(target,host_key,body)
      on conflict do nothing returning * into room;
  elsif operation = 'read' then
    select * into room from hanami_private.live_rooms
      where pin = target and expires_at > clock_timestamp();
    if not found then return '{"error":"expired"}'::jsonb; end if;
  elsif operation = 'write' then
    update hanami_private.live_rooms set game = body, revision = gen_random_uuid()
      where pin = target and owner_key = host_key and revision = (payload->>'revision')::uuid
        and expires_at > clock_timestamp() returning * into room;
  else raise invalid_parameter_value;
  end if;
  if room.pin is null then return '{"error":"conflict"}'::jsonb; end if;
  return jsonb_build_object('revision',room.revision,'game',room.game,
    'now', floor(extract(epoch from clock_timestamp())*1000));
end $$;
revoke all on function hanami_private.live_quiz(jsonb) from public, anon, authenticated;
grant execute on function hanami_private.live_quiz(jsonb) to anon;
create function public.live_quiz(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  select hanami_private.live_quiz(payload)
$$;
revoke all on function public.live_quiz(jsonb) from public, anon, authenticated;
grant execute on function public.live_quiz(jsonb) to anon;
reset lock_timeout;
