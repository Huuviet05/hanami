-- Keep current PINs and snapshots. Only the server may resolve a seat or copy its answers.
set lock_timeout='5s';

create function hanami_private.save_live_result(game jsonb, seat jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
  me uuid:=hanami_private.account_id();
  run uuid:=(seat->>'id')::uuid;
  source_id text:='live:'||(game->>'matchId');
  n int:=jsonb_array_length(game->'cards');
  completed timestamptz;
begin
  if me is null then return '{"error":"signin"}';end if;
  if game->>'phase' is distinct from 'finished' or seat->>'status' is distinct from 'in'
    then return '{"error":"denied"}';end if;
  select finished_at into completed from hanami_private.quiz_reports where id=(game->>'matchId')::uuid;
  if completed is null then return '{"error":"expired"}';end if;
  insert into hanami_private.quiz_runs(owner_id,id,source,title,total,answered,correct,finished_at)
    values(me,run,source_id,game->>'title',n,n,(seat->>'right')::int,completed) on conflict do nothing;
  if found then
    insert into hanami_private.quiz_run_answers(owner_id,run_id,turn,item)
    select me,run,i,jsonb_build_object(
      'kind',coalesce(q->>'kind','single'),'direction','ja','prompts',q->'prompts','options',q->'options',
      'explanation',coalesce(c->>'explanation',''),'readings',jsonb_build_array(coalesce(c->>'reading','')),
      'hints',0,'ms',m->'activeMs',
      'outcome',case when m->>'choice' is null then 'blank' when m->'choice'=c->'correct' then 'correct' else 'wrong' end,
      'correct',case when q->>'kind'='multi' then
        (select jsonb_agg(j order by j) from generate_series(0,3) j where ((c->>'correct')::int & (1<<j))<>0)
        else jsonb_build_array(c->'correct') end,
      'selected',case when m->>'choice' is null then '[]'::jsonb when q->>'kind'='multi' then
        (select jsonb_agg(j order by j) from generate_series(0,3) j where ((m->>'choice')::int & (1<<j))<>0)
        else jsonb_build_array(m->'choice') end)
    from (select (ord-1)::int i,c,c->'question' q,seat->'marks'->((ord-1)::int) m
      from jsonb_array_elements(game->'cards') with ordinality as cards(c,ord)) s;
  elsif not exists(select from hanami_private.quiz_runs where owner_id=me and id=run and source=source_id)
    then return '{"error":"changed"}';
  end if;
  return jsonb_build_object('saved',run);
end $$;
revoke all on function hanami_private.save_live_result(jsonb,jsonb) from public,anon,authenticated;

-- Small reads for the host menu and synchronized corrections. Never send the
-- entire game on a correction poll, even for a 500-question match.
create function hanami_private.live_classroom(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  op text:=payload->>'op';
  who text:=payload->>'key';
  g jsonb;
  seat jsonb;
begin
  if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(payload->>'issuer','UTF8')))
    then raise insufficient_privilege; end if;
  if op='rooms' then
    if hanami_private.account_id() is null then return '{"error":"signin"}';end if;
    return jsonb_build_object('rooms',coalesce((select jsonb_agg(jsonb_build_object(
      'pin',pin,'title',game->>'title','phase',game->>'phase','count',jsonb_array_length(game->'cards'),
      'players',(select count(*) from jsonb_array_elements(game->'players') p where p->>'status'='in'))
      order by expires_at desc)
      from hanami_private.live_rooms where owner_key=who and expires_at>clock_timestamp()
        and (game->>'phase'='playing' or (game->>'phase'='lobby' and (game->>'joinUntil')::bigint>extract(epoch from clock_timestamp())*1000))),'[]'));
  end if;
  select game into g from hanami_private.live_rooms where pin=payload->>'pin' and expires_at>clock_timestamp();
  if g is null or g->>'matchId' is distinct from payload->>'match' then return '{"error":"expired"}';end if;
  select p into seat from jsonb_array_elements(g->'players') p where p->>'key'=who and p->>'status'='in';
  if seat is null then return '{"error":"denied"}';end if;
  if g->>'phase' is distinct from 'finished' then return '{"error":"closed"}';end if;
  if op='signal' then return jsonb_build_object('review',g->'review');end if;
  if op='save-result' then return hanami_private.save_live_result(g,seat);end if;
  raise invalid_parameter_value;
end $$;
revoke all on function hanami_private.live_classroom(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.live_classroom(jsonb) to anon;

create or replace function hanami_private.live_round(payload jsonb) returns jsonb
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
  if op in ('rooms','signal','save-result') then return hanami_private.live_classroom(payload); end if;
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
    if body ? 'pausedAt' or body ? 'sealed' then return '{"error":"changed"}';end if;
    if received<(body->>'end')::bigint and not (room.picks ? player_key) and not (participant ? 'answer') then
      q:=body->'cards'->(case when room.round_view is null then (body->>'turn')::int else 0 end)->'question';
      pick:=(payload->>'choice')::int;
      if pick is null or (case when q->>'kind'='multi' then pick not between 1 and 15
         else pick<0 or pick>=jsonb_array_length(q->'options') end) then return '{"error":"invalid"}'; end if;
      update hanami_private.live_rooms set revision=gen_random_uuid(),
        picks=picks||jsonb_build_object(player_key,jsonb_build_array(pick,received,case when (payload->>'activeMs')::int>0 then least((payload->>'activeMs')::int,received-(body->>'start')::bigint) end))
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
reset lock_timeout;
