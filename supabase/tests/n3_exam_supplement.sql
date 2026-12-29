begin;
insert into hanami_private.session_issuer(digest) values(sha256(convert_to('exam2','UTF8')));
insert into hanami_private.accounts(firebase_uid,email) values('exam2','extra@example.invalid');
insert into hanami_private.sessions(token_hash,account_id)
 select sha256(convert_to(firebase_uid,'UTF8')),id from hanami_private.accounts where firebase_uid='exam2';
insert into hanami_private.resource_rights(resource,version,origin,provenance,reviewer,evidence,scope,credit)
 select 'jlpt-n3-periods',i,'fixture','licensed','test','test','study','test' from generate_series(1,2)i;
insert into storage.objects(bucket_id,name,metadata)
 select 'n3-sessions',i::text,'{"size":5}' from generate_series(1,28)i;
insert into storage.objects values ('n3-exam','29','{"size":5}');
set local role anon;
do $$
declare
 spec record; cmd jsonb; r jsonb; p jsonb; n int;
begin
 if hanami_private.n3_extra_object(false) then raise exception 'guest';end if;
 perform set_config('request.headers',jsonb_build_object('x-hanami-session','exam2','x-hanami-n3',
  encode(sha256(convert_to('n3-read-v2','UTF8')||sha256(convert_to('exam2','UTF8'))),'hex'))::text,true);
 if not hanami_private.n3_extra_object(false) or hanami_private.n3_extra_object(true) then raise exception 'scope';end if;
 for spec in select * from (values ('2022-07',34,22,28),('2011-07',35,23,27),
  ('2011-12',35,23,27),('2015-12',35,23,28),('2025-12',35,22,28)) as x(period,v,g,l) loop
  n:=spec.v+spec.g+16+spec.l;
  cmd:=jsonb_build_object('issuer','exam2','op','start','period',spec.period,'speaker',true,
    'solution',array_fill(1,array[n]),'choices',array_fill(4,array[n]),
    'assets',(select jsonb_object_agg(i::text,5) from generate_series(1,spec.l)i));
  if spec.period='2011-12' then cmd:=jsonb_set(cmd,'{assets}',((cmd->'assets')-'27')||'{"29":5}'::jsonb);end if;
  if public.n3_exam(cmd||'{"solution":[]}')->>'error' is distinct from 'invalid' then raise exception 'wrong shape';end if;
  r:=public.n3_exam(cmd);
  if r?'key' or r->>'stage' is distinct from '0' then raise exception 'start %',r;end if;
  p:=jsonb_build_object('issuer','exam2','id',r->>'id');
  r:=public.n3_exam(p||jsonb_build_object('op','save','pos',spec.v-1,'flags','[]'::jsonb,
     'marks',array_fill(1,array[spec.v]),'revision',1));
  if r->>'revision' is distinct from '2' then raise exception 'vocab';end if;
  r:=public.n3_exam(p||'{"op":"finish","revision":2}');
  if (r->>'pos')::int is distinct from spec.v then raise exception 'part2';end if;
  r:=public.n3_exam(p||'{"op":"next","revision":3}');
  r:=public.n3_exam(p||jsonb_build_object('op','save','pos',n-spec.l-1,'flags','[]'::jsonb,
     'marks',array_fill(1,array[spec.g+16]),'revision',4));
  r:=public.n3_exam(p||'{"op":"finish","revision":5}');
  r:=public.n3_exam(p||'{"op":"next","revision":6}');
  for j in 0..spec.l-1 loop
   if (r->>'pos')::int is distinct from n-spec.l+j or r?'key' then raise exception 'sound %',j;end if;
   r:=public.n3_exam(p||jsonb_build_object('op','advance','revision',7+j));
  end loop;
  if public.n3_exam(p||jsonb_build_object('op','advance','revision',7+spec.l))->>'error' is distinct from 'invalid' then raise exception 'overrun';end if;
  r:=public.n3_exam(p||jsonb_build_object('op','finish','revision',7+spec.l));
  if (r->>'score')::int is distinct from n-spec.l or jsonb_array_length(r->'key')<>n then raise exception 'grade';end if;
 end loop;
end $$;
reset role;
update hanami_private.resource_rights set scope='withdrawn' where resource='jlpt-n3-periods' and version=2;
set local role anon;
do $$ begin
 if hanami_private.n3_extra_object(false) or public.n3_exam('{"issuer":"exam2","op":"start","period":"2011-12","speaker":true}')->>'error' is distinct from 'denied' then raise exception 'withdraw';end if;
end $$;
rollback;
select 'N3_EXAM_SUPPLEMENT PASS';
