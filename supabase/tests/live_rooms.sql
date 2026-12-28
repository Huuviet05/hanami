begin;
insert into hanami_private.session_issuer(digest) values (sha256(convert_to('local-live-test','UTF8'))) on conflict do nothing;
set local role anon;
do $$
declare
  args jsonb := jsonb_build_object('pin','01345678','op','create','game',jsonb_build_object('host',repeat('a',64),'phase','lobby'));
  first_read jsonb;
  update_args jsonb;
begin
  begin
    perform public.live_quiz(args);
    raise exception 'issuer not checked';
  exception when insufficient_privilege then null; end;
  begin
    perform * from hanami_private.live_rooms;
    raise exception 'direct read allowed';
  exception when insufficient_privilege then null; end;
  args := args || '{"issuer":"local-live-test"}';
  first_read := public.live_quiz(args);
  if first_read->>'revision' is null or public.live_quiz(args)->>'error' is distinct from 'conflict'
    then raise exception 'creation or unique PIN failed'; end if;
  update_args := args || jsonb_build_object('op','write','revision',first_read->>'revision');
  if public.live_quiz(update_args)->>'revision' is null or public.live_quiz(update_args)->>'error' is distinct from 'conflict'
    then raise exception 'stale write'; end if;
end $$;
reset role;
update hanami_private.live_rooms set expires_at = now() - interval '1 minute' where pin = '01345678';
do $$ begin
 if public.live_quiz('{"issuer":"local-live-test","pin":"01345678","op":"read"}')->>'error' is distinct from 'expired'
 then raise exception 'expired room still accessible'; end if;
end $$;
rollback;
select 'LIVE_ROOMS PASS';
