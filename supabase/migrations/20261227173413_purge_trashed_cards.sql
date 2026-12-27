-- Adds an explicit owner-only action. Installing the RPC never purges any data.
set lock_timeout='5s';
create function hanami_private.purge_trashed_cards(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me uuid:=hanami_private.account_id();
  scope text:=payload->>'scope';
  target uuid:=(payload->>'card')::uuid;
  container uuid:=(payload->>'deck')::uuid;
  expected integer:=(payload->>'count')::integer;
  affected integer;
  note_ids uuid[];
begin
  perform 1 from public.profiles where user_id=me for update;
  if not found or not exists(select from hanami_private.session_issuer
    where digest=sha256(convert_to(payload->>'issuer','UTF8'))) then raise insufficient_privilege; end if;
  if scope is null or scope not in ('single','deck','account')
    or (target is not null) <> (scope='single') or (container is not null) <> (scope='deck')
    or expected is null or expected<1 or (scope='single' and expected<>1)
    or payload->'confirmed' is distinct from 'true'::jsonb
    or (scope<>'single' and payload->>'confirmation' is distinct from 'XÓA')
    then raise invalid_parameter_value; end if;
  if payload->>'revision' is distinct from hanami_private.collection_version(me)
    then return '{"conflict":"revision"}'; end if;

  -- Lock related notes before testing for orphans. A concurrent change must
  -- never expand an action beyond the count and revision the learner saw.
  select array_agg(distinct n.id) into note_ids
    from hanami_private.notes n join public.cards c on c.note_id=n.id
    where n.owner_id=me and c.owner_id=me and c.trashed_at is not null
      and (container is null or n.deck_id=container) and (target is null or c.id=target);
  if note_ids is null then return '{"conflict":"revision"}'; end if;
  perform 1 from hanami_private.notes where owner_id=me and id=any(note_ids) order by id for update;
  if payload->>'revision' is distinct from hanami_private.collection_version(me)
    then return '{"conflict":"revision"}'; end if;
  delete from public.cards c using hanami_private.notes n
    where c.note_id=n.id and n.owner_id=me and c.owner_id=me and n.id=any(note_ids)
      and c.trashed_at is not null and (container is null or n.deck_id=container)
      and (target is null or c.id=target);
  get diagnostics affected=row_count;
  if affected<>expected then raise serialization_failure; end if;

  -- review_log cascades only for the removed cards. A surviving reverse card
  -- (even if suspended or trashed) still needs the note and its references.
  delete from hanami_private.notes n where n.owner_id=me and n.id=any(note_ids)
    and not exists(select from public.cards c where c.note_id=n.id);
  return jsonb_build_object('changed',affected);
end $$;
revoke all on function hanami_private.purge_trashed_cards(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.purge_trashed_cards(jsonb) to anon;
create function public.purge_trashed_cards(payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  select hanami_private.purge_trashed_cards(payload)
$$;
revoke all on function public.purge_trashed_cards(jsonb) from public,anon,authenticated;
grant execute on function public.purge_trashed_cards(jsonb) to anon;
reset lock_timeout;
