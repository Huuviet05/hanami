-- XP is derived only from finalized server records. No client award operation.
set lock_timeout='5s';
alter table hanami_private.accounts
  drop constraint accounts_quiz_look_check,
  alter column quiz_look type integer,
  add constraint accounts_quiz_look_check check(quiz_look between 0 and 54599);

create table hanami_private.quiz_xp (
  owner_id uuid not null references hanami_private.accounts(id) on delete cascade,
  kind text not null check(kind in ('live','solo','classic')),
  event_id uuid not null,
  local_day date not null,
  earned_at timestamptz not null default clock_timestamp(),
  rule smallint not null default 1,
  correct int not null check(correct>=0),
  base smallint not null check(base between 0 and 25),
  first_play boolean not null,
  five_right boolean not null,
  three_days boolean not null,
  prior bigint not null check(prior>=0),
  xp smallint not null check(xp=base+10*first_play::int+15*five_right::int+40*three_days::int),
  primary key(owner_id,kind,event_id)
);
create index quiz_xp_daily on hanami_private.quiz_xp(owner_id,local_day);
alter table hanami_private.quiz_xp enable row level security;
revoke all on hanami_private.quiz_xp from public,anon,authenticated;
grant select on hanami_private.quiz_xp to hanami_backup_role;
create policy backup_read on hanami_private.quiz_xp for select to hanami_backup_role using (true);
alter function hanami_private.backup_coverage() rename to backup_coverage_v7;
create function hanami_private.backup_coverage() returns jsonb language sql stable security definer set search_path='' as $$
 select hanami_private.backup_coverage_v7() || jsonb_build_object('quiz_xp',(select count(*) from hanami_private.quiz_xp))
$$;
revoke all on function hanami_private.backup_coverage() from public,anon,authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

-- Keep identity links out of the report, game JSON and backups. Delete them at finish or room expiry.
create unlogged table hanami_private.quiz_seats (
  pin text not null references hanami_private.live_rooms(pin) on delete cascade,
  seat text not null,
  owner_id uuid not null references hanami_private.accounts(id) on delete cascade,
  primary key(pin,seat), unique(pin,owner_id)
);
create index quiz_seats_owner on hanami_private.quiz_seats(owner_id);
alter table hanami_private.quiz_seats enable row level security;
revoke all on hanami_private.quiz_seats from public,anon,authenticated,hanami_backup_role;

create function hanami_private.award_quiz(who uuid, origin text, event uuid, hits int, stamp timestamptz)
returns void language plpgsql set search_path='' as $$
declare
  d date; monday date; prior_xp bigint; earned int; today_right bigint; days int;
  first_today boolean; accuracy boolean; weekly boolean; already_weekly boolean;
begin
  -- All paths lock one owner before reading totals. Live players use ascending UUID order.
  perform 1 from hanami_private.accounts where id=who for no key update;
  if not found or exists(select from hanami_private.quiz_xp where owner_id=who and kind=origin and event_id=event) then return;end if;
  d:=(stamp at time zone coalesce((select timezone from public.profiles where user_id=who),'Asia/Ho_Chi_Minh'))::date;
  monday:=d-(extract(isodow from d)::int-1);
  select coalesce(sum(xp),0),
    least(5+least(hits,10)*2,100-coalesce(sum(base) filter(where local_day=d),0)),
    coalesce(sum(correct) filter(where local_day=d),0),
    count(*) filter(where local_day=d)=0,
    count(distinct local_day) filter(where local_day between monday and monday+6),
    coalesce(bool_or(three_days) filter(where local_day between monday and monday+6),false)
  into prior_xp,earned,today_right,first_today,days,already_weekly
  from hanami_private.quiz_xp where owner_id=who;
  accuracy:=today_right<5 and today_right+hits>=5;
  weekly:=first_today and days>=2 and not already_weekly;
  insert into hanami_private.quiz_xp(owner_id,kind,event_id,local_day,earned_at,correct,base,first_play,five_right,three_days,prior,xp)
  values(who,origin,event,d,stamp,hits,earned,first_today,accuracy,weekly,prior_xp,
    earned+10*first_today::int+15*accuracy::int+40*weekly::int);
end $$;
revoke all on function hanami_private.award_quiz(uuid,text,uuid,int,timestamptz) from public,anon,authenticated;

create function hanami_private.quiz_credit() returns trigger
language plpgsql security definer set search_path='' as $$
declare me uuid; p jsonb; row_player record; stamp timestamptz:=clock_timestamp();
begin
  if tg_table_name='quiz_runs' then
    -- Live copies are inserted finished and never receive credit as solo attempts.
    if (new.source like 'deck:%' or new.source like 'studio:%:false' or new.source like 'retry:%')
      and exists(select from hanami_private.quiz_run_answers where owner_id=new.owner_id and run_id=new.id
        and item->>'outcome' in ('correct','wrong')) then
      perform hanami_private.award_quiz(new.owner_id,'solo',new.id,new.correct,new.finished_at);
    end if;
  elsif tg_table_name='attempts' then
    if (new.result->>'correct')::int+(new.result->>'wrong')::int>0 then
      perform hanami_private.award_quiz(new.owner_id,'classic',new.id,(new.result->>'correct')::int,new.submitted_at);
    end if;
  elsif new.game->>'phase'='lobby' then
    if tg_op='INSERT' or jsonb_array_length(new.game->'players')>jsonb_array_length(old.game->'players') then
      me:=hanami_private.account_id();
      p:=new.game->'players'->-1;
      if me is not null and p->>'id' is not null then
        insert into hanami_private.quiz_seats values(new.pin,p->>'id',me)
          on conflict(pin,owner_id) do update set seat=excluded.seat;
      end if;
    end if;
  elsif new.game->>'phase'='finished' and old.game->>'phase'='playing' then
    for row_player in
      select s.owner_id, (player->>'right')::int hits
      from hanami_private.quiz_seats s join jsonb_array_elements(new.game->'players') player on player->>'id'=s.seat
      where s.pin=new.pin and player->>'status'='in' and new.game ? 'matchId'
        and exists(select from jsonb_array_elements(player->'marks') mark where mark->>'choice' is not null)
      order by s.owner_id
    loop
      perform hanami_private.award_quiz(row_player.owner_id,'live',(new.game->>'matchId')::uuid,row_player.hits,stamp);
    end loop;
    delete from hanami_private.quiz_seats where pin=new.pin;
  elsif new.game->>'phase'='closed' then
    delete from hanami_private.quiz_seats where pin=new.pin;
  end if;
  return new;
end $$;
revoke all on function hanami_private.quiz_credit() from public,anon,authenticated;
create trigger credit_solo after update of finished_at on hanami_private.quiz_runs for each row
 when(old.finished_at is null and new.finished_at is not null) execute function hanami_private.quiz_credit();
create trigger credit_classic after update of submitted_at on public.attempts for each row
 when(old.submitted_at is null and new.submitted_at is not null) execute function hanami_private.quiz_credit();
create trigger credit_room after insert or update of game on hanami_private.live_rooms for each row
 when(new.game->>'phase' in ('lobby','finished','closed')) execute function hanami_private.quiz_credit();

-- Match the append-only packing in outfit.ts. All codes through 31679 remain free.
create function hanami_private.quiz_look_cost(code integer) returns integer language plpgsql immutable set search_path='' as $$
declare n int; hat int; lens int; style int;
begin
  if code<31680 then return 0;end if;
  if code<37440 then n:=(code-31680)/30; hat:=11+n%2; lens:=(n/2)%8; style:=n/16;
  elsif code<46800 then n:=(code-37440)/30; hat:=n%13; lens:=8+(n/13)%2; style:=n/26;
  else n:=(code-46800)/30; hat:=n%13; lens:=(n/13)%10; style:=12+n/130; end if;
  return greatest(case hat when 11 then 15 when 12 then 160 else 0 end,
    case lens when 8 then 40 when 9 then 250 else 0 end,
    case style when 12 then 90 when 13 then 380 else 0 end);
end $$;
revoke all on function hanami_private.quiz_look_cost(integer) from public,anon,authenticated;

create function hanami_private.quiz_progress(who uuid, origin text, event uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare zone text; d date; monday date;
begin
  zone:=coalesce((select timezone from public.profiles where user_id=who),'Asia/Ho_Chi_Minh');
  d:=(now() at time zone zone)::date;
  monday:=d-(extract(isodow from d)::int-1);
  return (select jsonb_build_object('xp',coalesce(sum(xp),0),'day',d,'weekEnd',monday+6,'zone',zone,
    'plays',count(*) filter(where local_day=d),'right',coalesce(sum(correct) filter(where local_day=d),0),
    'days',count(distinct local_day) filter(where local_day between monday and monday+6),
    'base',coalesce(sum(base) filter(where local_day=d),0),
    'event',(select jsonb_build_object('gain',q.xp,'prior',q.prior,'first',q.first_play,'accuracy',q.five_right,'weekly',q.three_days)
      from hanami_private.quiz_xp q where q.owner_id=who and q.kind=origin and q.event_id=event))
    from hanami_private.quiz_xp where owner_id=who);
end $$;
revoke all on function hanami_private.quiz_progress(uuid,text,uuid) from public,anon,authenticated;

create or replace function hanami_private.quiz_wardrobe(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me uuid:=hanami_private.account_id();
  wanted integer;
  prior integer;
  look integer;
  rev integer;
begin
  if me is null or not exists(select from hanami_private.session_issuer
      where digest=sha256(convert_to(payload->>'issuer','UTF8'))) then
    return '{"error":"denied"}';
  end if;
  if payload->>'op'='progress' then
    if payload-array['op','issuer','kind','event'] <> '{}'::jsonb or payload->>'kind' not in ('solo','classic','live') then return '{"error":"invalid"}';end if;
    return hanami_private.quiz_progress(me,payload->>'kind',(payload->>'event')::uuid);
  end if;
  if payload->>'op'='save' then
    if payload-array['op','issuer','avatar','revision'] <> '{}'::jsonb
       or jsonb_typeof(payload->'avatar') is distinct from 'number'
       or jsonb_typeof(payload->'revision') is distinct from 'number'
       or payload->>'avatar' !~ '^[0-9]{1,5}$' or payload->>'revision' !~ '^[0-9]{1,10}$'
    then return '{"error":"invalid"}'; end if;
    wanted:=(payload->>'avatar')::int;
    if wanted>54599 or (payload->>'revision')::bigint>2147483647 then return '{"error":"invalid"}'; end if;
    if wanted>=31680 and hanami_private.quiz_look_cost(wanted)>(select coalesce(sum(xp),0) from hanami_private.quiz_xp where owner_id=me)
      then return '{"error":"locked"}';end if;
    prior:=(payload->>'revision')::int;
    update hanami_private.accounts set quiz_look=wanted,quiz_look_revision=quiz_look_revision+1
      where id=me and quiz_look_revision=prior and quiz_look<>wanted
      returning quiz_look,quiz_look_revision into look,rev;
  elsif payload->>'op' is distinct from 'read' or payload-array['op','issuer'] <> '{}'::jsonb then
    return '{"error":"invalid"}';
  end if;
  if rev is null then
    select quiz_look,quiz_look_revision into look,rev from hanami_private.accounts where id=me;
  end if;
  if rev is null then return '{"error":"denied"}';end if;
  return jsonb_build_object('progress',hanami_private.quiz_progress(me,null,null),'avatar',look,'revision',rev,'conflict',wanted is not null and wanted<>look);
end $$;
revoke all on function hanami_private.quiz_wardrobe(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.quiz_wardrobe(jsonb) to anon;

reset lock_timeout;
