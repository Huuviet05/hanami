-- The account is private, RLS protected and already included in encrypted backups.
set lock_timeout='5s';
alter table hanami_private.accounts
  add column quiz_look smallint not null default 0 check (quiz_look between 0 and 2999),
  add column quiz_look_revision integer not null default 0 check (quiz_look_revision>=0);

create function hanami_private.quiz_wardrobe(payload jsonb) returns jsonb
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
  if payload->>'op'='save' then
    if payload-array['op','issuer','avatar','revision'] <> '{}'::jsonb
       or jsonb_typeof(payload->'avatar') is distinct from 'number'
       or jsonb_typeof(payload->'revision') is distinct from 'number'
       or payload->>'avatar' !~ '^[0-9]{1,4}$' or payload->>'revision' !~ '^[0-9]{1,10}$'
    then return '{"error":"invalid"}'; end if;
    wanted:=(payload->>'avatar')::int;
    if wanted>2999 or (payload->>'revision')::bigint>2147483647 then return '{"error":"invalid"}'; end if;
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
  return jsonb_build_object('avatar',look,'revision',rev,'conflict',wanted is not null and wanted<>look);
end $$;
revoke all on function hanami_private.quiz_wardrobe(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.quiz_wardrobe(jsonb) to anon;

create function public.quiz_wardrobe(payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  select hanami_private.quiz_wardrobe(payload)
$$;
revoke all on function public.quiz_wardrobe(jsonb) from public,anon,authenticated;
grant execute on function public.quiz_wardrobe(jsonb) to anon;
reset lock_timeout;
