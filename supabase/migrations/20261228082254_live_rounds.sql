-- An active game stores each player's latest pick separately until the host advances.
-- Keep existing games, PINs, reports and the original versioned host operations intact.
set lock_timeout = '5s';
alter table hanami_private.live_rooms
  drop constraint live_rooms_game_check,
  add constraint live_rooms_game_check check (jsonb_typeof(game)='object' and octet_length(game::text)<=2097152),
  add column round_view jsonb,
  add column picks jsonb not null default '{}';
alter table hanami_private.quiz_reports
  drop constraint quiz_reports_snapshot_check,
  add constraint quiz_reports_snapshot_check check (jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=2097152);

-- Only a versioned game transition writes the full snapshot. A poll or rejected
-- answer never renews a room, and the lobby deadline stays at twenty minutes.
create function hanami_private.live_projection() returns trigger
language plpgsql set search_path='' as $$
declare g jsonb := new.game;
begin
  new.picks := '{}';
  new.round_view := null;
  if g->>'phase'='playing' then
    new.expires_at := clock_timestamp()+interval '2 hours';
    new.round_view := (g - 'cards' - 'players') || jsonb_build_object(
      'totalCards',jsonb_array_length(g->'cards'),
      'cards',jsonb_build_array(g->'cards'->((g->>'turn')::int)),
      'players',(select jsonb_agg(p - 'marks' order by n)
        from jsonb_array_elements(g->'players') with ordinality as s(p,n)));
  elsif g->>'phase'='finished' then
    new.expires_at := clock_timestamp()+interval '2 hours';
  end if;
  return new;
end $$;
revoke all on function hanami_private.live_projection() from public,anon,authenticated;
create trigger live_projection before insert or update of game on hanami_private.live_rooms
  for each row execute function hanami_private.live_projection();

create function hanami_private.live_round(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  op text := payload->>'op';
  pin_code text := payload->>'pin';
  player_key text := payload->>'key';
  received bigint := floor(extract(epoch from statement_timestamp())*1000);
  room hanami_private.live_rooms;
  body jsonb;
  participant jsonb;
  pick int;
  q jsonb;
  candidate text;
  card_count int;
begin
  if op in ('read','write','create') then
    return hanami_private.live_quiz(payload);
  end if;
  if not exists (select from hanami_private.session_issuer where
    digest=sha256(convert_to(payload->>'issuer','UTF8'))) then raise insufficient_privilege; end if;
  if pin_code is null or pin_code !~ '^[0-9]{8}$' or player_key is null or player_key !~ '^[a-f0-9]{64}$'
    then raise invalid_parameter_value; end if;
  if op in ('join','answer') then
    select * into room from hanami_private.live_rooms where pin=pin_code for update;
  elsif op in ('watch','load') then
    select * into room from hanami_private.live_rooms where pin=pin_code;
  else raise invalid_parameter_value;
  end if;
  if room.pin is null or room.expires_at<=clock_timestamp() then return '{"error":"expired"}'; end if;
  body:=coalesce(room.round_view,room.game);
  if body->>'phase'='closed' then return '{"error":"closed"}'; end if;
  if body->>'phase'='lobby' and received>=(body->>'joinUntil')::bigint and op<>'load'
    then return '{"error":"expired"}'; end if;
  select p into participant from jsonb_array_elements(body->'players') p where p->>'key'=player_key;
  if participant->>'status'='out' then return '{"error":"removed"}'; end if;

  if op='join' and participant is null then
    if body->>'phase'<>'lobby' or (body->>'locked')::boolean then return '{"error":"locked"}'; end if;
    if jsonb_array_length(body->'players')>=90 or
       (select count(*) from jsonb_array_elements(body->'players') p where p->>'status'<>'out')>=30
      then return '{"error":"full"}'; end if;
    candidate:=payload->>'name';
    if candidate is null or length(candidate) not between 1 and 20 then return '{"error":"invalid"}'; end if;
    if exists(select from jsonb_array_elements(body->'players') p where p->>'status'<>'out'
       and lower(normalize(p->>'name',NFKC))=lower(normalize(candidate,NFKC)))
      then return '{"error":"duplicate"}'; end if;
    participant:=jsonb_build_object('id',gen_random_uuid(),'key',player_key,'name',candidate,
      'avatar',coalesce((payload->>'avatar')::int,0),'status','waiting','right',0,'points',0);
    update hanami_private.live_rooms set revision=gen_random_uuid(),
      game=jsonb_set(game,'{players}',(game->'players')||jsonb_build_array(participant))
      where pin=pin_code returning * into room;
    body:=room.game;
  elsif participant is null then
    return '{"error":"needJoin"}';
  elsif op='answer' then
    if participant->>'status'<>'in' then return '{"error":"denied"}'; end if;
    if body->>'phase'<>'playing' or payload->'turn' is distinct from body->'turn' or received<(body->>'start')::bigint
      then return '{"error":"changed"}'; end if;
    if received<(body->>'end')::bigint and not (room.picks ? player_key) and not (participant ? 'answer') then
      q:=body->'cards'->(case when room.round_view is null then (body->>'turn')::int else 0 end)->'question';
      pick:=(payload->>'choice')::int;
      if pick is null or (case when q->>'kind'='multi' then pick not between 1 and 15
         else pick<0 or pick>=jsonb_array_length(q->'options') end) then return '{"error":"invalid"}'; end if;
      update hanami_private.live_rooms set revision=gen_random_uuid(),
        picks=picks||jsonb_build_object(player_key,jsonb_build_array(pick,received))
        where pin=pin_code returning * into room;
    end if;
  end if;
  if op='load' then
    body:=room.game;
  elsif room.round_view is not null then
    card_count:=(body->>'totalCards')::int;
  end if;
  return jsonb_build_object('game',body,'revision',room.revision,'picks',room.picks,
    'count',card_count,'now',floor(extract(epoch from clock_timestamp())*1000));
end $$;
revoke all on function hanami_private.live_round(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.live_round(jsonb) to anon;
create or replace function public.live_quiz(payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select hanami_private.live_round(payload) $$;
reset lock_timeout;
