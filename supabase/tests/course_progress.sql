-- Only synthetic users and sessions. Never persist a test account or test grades.
begin;
set local plpgsql.check_asserts = on;
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  token_a text := gen_random_uuid()::text;
  token_b text := gen_random_uuid()::text;
  op uuid := gen_random_uuid();
  key text := 'mimi-n3-u01-001';
  entry jsonb := '{"level":"N3","unit":1,"stt":1,"schedule":{"due":"2026-12-28T07:00:00.000Z","last_review":"2026-12-27T07:00:00.000Z","state":2,"stability":1.2,"difficulty":3,"scheduled_days":1,"learning_steps":0,"reps":1,"lapses":0}}';
  cmd jsonb;
  r jsonb;
begin
  assert not has_table_privilege('anon','hanami_private.course_progress','select');
  assert not has_table_privilege('authenticated','hanami_private.course_progress','update');
  assert has_function_privilege('anon','public.sync_course_progress(jsonb)','execute');
  assert not has_function_privilege('authenticated','public.sync_course_progress(jsonb)','execute');
  insert into hanami_private.accounts(id,firebase_uid,email) values
    (a,a::text,'a-'||a||'@example.invalid'),(b,b::text,'b-'||b||'@example.invalid');
  insert into hanami_private.sessions(token_hash,account_id) values
    (sha256(convert_to(token_a,'UTF8')),a),(sha256(convert_to(token_b,'UTF8')),b);
  perform set_config('request.headers','{}',true);
  begin
    perform public.sync_course_progress(jsonb_build_object('owner',a,'action','read'));
    assert false, 'session required';
  exception when insufficient_privilege then null; end;
  perform set_config('request.headers',jsonb_build_object('x-hanami-session',token_a)::text,true);
  cmd := jsonb_build_object('owner',a,'action','grade','expected',0,'since',0,'event',op,'rating',3,
         'id',key,'before',null,'after',entry,'last','N3/1/2');
  r := public.sync_course_progress(cmd);
  assert r->>'status'='ok' and r->>'version'='1' and r->>'last'='N3/1/2';
  assert r#>'{changes,0,value}'=entry;
  r := public.sync_course_progress(cmd);
  assert r->>'status'='duplicate' and r->>'version'='1';
  r := public.sync_course_progress(cmd || jsonb_build_object('event',gen_random_uuid()));
  assert r->>'status'='conflict' and r->>'version'='1';
  r := public.sync_course_progress(jsonb_build_object('owner',a,'action','position','last','N3/1/1','since',0));
  assert r->>'last'='N3/1/2';
  r := public.sync_course_progress(jsonb_build_object('owner',a,'action','undo','id',key,'since',1,'expected',1,
    'event',gen_random_uuid(),'undoEvent',op,'last','N3/1/1'));
  assert r->>'version'='2' and r#>'{changes,0,value}'='null'::jsonb;
  r := public.sync_course_progress(jsonb_build_object('owner',a,'action','import','cards',jsonb_build_object(key,entry),'last','N3/1/2'));
  assert r->>'version'='2' and r->>'last'='N3/1/1' and r#>'{changes,0,value}'='null'::jsonb;
  perform set_config('request.headers',jsonb_build_object('x-hanami-session',token_b)::text,true);
  begin
    perform public.sync_course_progress(cmd);
    assert false, 'wrong owner';
  exception when insufficient_privilege then null; end;
  r := public.sync_course_progress(jsonb_build_object('action','read','owner',b));
  assert r->>'version'='0' and r->'changes'='[]'::jsonb;
  r := public.sync_course_progress(jsonb_build_object('owner',b,'action','import','cards',jsonb_build_object(key,entry),'last','N3/1/2'));
  assert r->>'version'='1' and r->>'last'='N3/1/2' and r#>'{changes,0,value}'=entry;
  -- A guest copy can contain both a conflicting schedule and a missing card.
  -- A lost response followed by retry must keep the original schedule and cursor.
  cmd := jsonb_build_object('owner',b,'action','import','last','N3/1/3','since',0,'cards',
    jsonb_build_object(
      key, jsonb_set(entry,'{schedule,due}','"2027-01-02T10:00:00.000Z"'),
      'mimi-n3-u01-002', jsonb_set(entry,'{stt}','2')
    ));
  for i in 1..2 loop
    r := public.sync_course_progress(cmd);
    assert r->>'version'='2' and r->>'last'='N3/1/2' and jsonb_array_length(r->'changes')=2;
    assert exists(select from jsonb_array_elements(r->'changes') as x(item)
      where item->>'id'=key and item->'value'=entry and item->>'revision'='1');
    assert exists(select from jsonb_array_elements(r->'changes') as x(item)
      where item->>'id'='mimi-n3-u01-002' and item->'value'=jsonb_set(entry,'{stt}','2'));
  end loop;
  delete from hanami_private.accounts where id=a;
  assert not exists(select from hanami_private.course_progress where owner_id=a);
end
$$;
rollback;
select 'COURSE_PROGRESS PASS';
