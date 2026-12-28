begin;
do $test$
declare
  owner uuid;
  questions jsonb;
  roster jsonb;
  snapshot jsonb;
  drafts jsonb;
begin
  insert into hanami_private.accounts(firebase_uid,email) values ('bulk-test','bulk@example.invalid') returning id into owner;
  select jsonb_agg(jsonb_build_object('prompt',lpad(n::text,200,'語'),'kind','single',
    'options',array[repeat('一',100),repeat('二',100),repeat('三',100),repeat('四',100)],
    'correct',2,'explanation',repeat('語',350))) into questions from generate_series(1,500) n;
  drafts:=jsonb_build_object('questions',questions,'rights',true,'level','N1','title','最大');
  insert into hanami_private.quiz_sets(owner_id,draft) values(owner,drafts);
  begin
    insert into hanami_private.quiz_sets(owner_id,draft)
      values(owner,jsonb_build_object('questions',questions||jsonb_build_array(questions->0)));
    raise exception 'accepted 501 questions';
  exception when check_violation then null; end;
  select jsonb_agg(jsonb_build_object('id',gen_random_uuid(),'name','player'||n,'status','in',
    'marks',(select jsonb_agg(jsonb_build_object('choice',12,'elapsed',60000,'bonus',20))
             from generate_series(1,500)))) into roster from generate_series(1,30) n;
  snapshot:=jsonb_build_object('title','最大','cards',questions,'players',roster);
  if octet_length(snapshot::text)<=2097152 then raise exception 'large fixture too small';end if;
  insert into hanami_private.quiz_assignments(owner_id,deadline,quiz,players)
    values(owner,now()+interval '1 hour',snapshot-'players',roster);
  insert into hanami_private.live_rooms(pin,owner_key,game) values('89123125',repeat('a',64),snapshot);
  insert into hanami_private.quiz_reports(id,owner_id,snapshot) values(gen_random_uuid(),owner,snapshot);
end $test$;
rollback;
select 'QUIZ_BULK PASS';
