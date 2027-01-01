-- Only synthetic users and sessions. Never persist test accounts or grammar progress.
begin;
set local plpgsql.check_asserts = on;
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  token_a text := gen_random_uuid()::text;
  token_b text := gen_random_uuid()::text;
  r jsonb;
begin
  assert not has_table_privilege('anon', 'hanami_private.grammar_progress', 'select');
  assert not has_table_privilege('authenticated', 'hanami_private.grammar_progress', 'update');
  assert has_function_privilege('anon', 'public.sync_grammar_progress(jsonb)', 'execute');
  assert not has_function_privilege('authenticated', 'public.sync_grammar_progress(jsonb)', 'execute');

  insert into hanami_private.accounts(id, firebase_uid, email) values
    (a, a::text, 'ga-' || a || '@example.invalid'),
    (b, b::text, 'gb-' || b || '@example.invalid');
  insert into hanami_private.sessions(token_hash, account_id) values
    (sha256(convert_to(token_a, 'UTF8')), a),
    (sha256(convert_to(token_b, 'UTF8')), b);

  -- Unauthenticated call rejected
  perform set_config('request.headers', '{}', true);
  begin
    perform public.sync_grammar_progress(jsonb_build_object('owner', a, 'action', 'read', 'since', 0));
    assert false, 'session required';
  exception when insufficient_privilege then null; end;

  -- Account A updates pattern status & last position
  perform set_config('request.headers', jsonb_build_object('x-hanami-session', token_a)::text, true);
  r := public.sync_grammar_progress(jsonb_build_object(
    'owner', a,
    'action', 'update',
    'since', 0,
    'id', 'jlpt-n5-u01-001',
    'status', 'mastered',
    'favorite', true,
    'last', 'jlpt-n5-u01-001'
  ));
  assert r->>'status' = 'ok' and r->>'version' = '1' and r->>'last' = 'jlpt-n5-u01-001';
  assert jsonb_array_length(r->'changes') = 1;

  -- Non-destructive guest import never downgrades mastered or clears favorite
  r := public.sync_grammar_progress(jsonb_build_object(
    'owner', a,
    'action', 'import',
    'since', 0,
    'last', 'jlpt-n5-u01-002',
    'items', jsonb_build_object(
      'jlpt-n5-u01-001', jsonb_build_object('status', 'learning', 'favorite', false, 'updated_at', '2027-01-01T00:00:00Z'),
      'jlpt-n5-u01-002', jsonb_build_object('status', 'learning', 'favorite', true, 'updated_at', '2027-01-01T00:00:00Z')
    )
  ));
  assert r->>'version' = '2' and r->>'last' = 'jlpt-n5-u01-001';
  assert exists(
    select from hanami_private.grammar_progress
    where owner_id = a and grammar_id = 'jlpt-n5-u01-001' and status = 'mastered' and favorite = true
  );
  assert exists(
    select from hanami_private.grammar_progress
    where owner_id = a and grammar_id = 'jlpt-n5-u01-002' and status = 'learning' and favorite = true
  );

  -- Partial writes from another device must preserve independently edited fields.
  r := public.sync_grammar_progress(jsonb_build_object(
    'owner', a, 'action', 'update', 'since', 1, 'id', 'jlpt-n5-u01-001',
    'field', 'favorite', 'favorite', false, 'status', 'unseen'
  ));
  assert r->>'version' = '3' and r->'changes' @> '[{"id":"jlpt-n5-u01-001","status":"mastered","favorite":false}]';
  r := public.sync_grammar_progress(jsonb_build_object(
    'owner', a, 'action', 'update', 'since', 3, 'id', 'jlpt-n5-u01-001',
    'field', 'status', 'status', 'learning', 'favorite', true
  ));
  assert r->>'version' = '4' and r->'changes' @> '[{"id":"jlpt-n5-u01-001","status":"learning","favorite":false}]';

  -- Account B cannot access Account A's data
  perform set_config('request.headers', jsonb_build_object('x-hanami-session', token_b)::text, true);
  begin
    perform public.sync_grammar_progress(jsonb_build_object('owner', a, 'action', 'read', 'since', 0));
    assert false, 'cross-account read must fail';
  exception when insufficient_privilege then null; end;

  r := public.sync_grammar_progress(jsonb_build_object('owner', b, 'action', 'read', 'since', 0));
  assert r->>'version' = '0' and r->'changes' = '[]'::jsonb;

  -- Account deletion cascades cleanly
  delete from hanami_private.accounts where id = a;
  assert not exists(select from hanami_private.grammar_progress where owner_id = a);
end
$$;
rollback;
select 'GRAMMAR_PROGRESS PASS';
