-- Firebase Auth verifies the email. Next exchanges the verified UID for a revocable
-- opaque app session. Only its digest is stored. No Supabase Auth user is created.
create table hanami_private.accounts(
 id uuid primary key default gen_random_uuid(), firebase_uid text unique not null check(length(firebase_uid) between 1 and 128),
 email text not null check(length(email) between 3 and 320), created_at timestamptz not null default now()
);
create table hanami_private.sessions(
 token_hash bytea primary key, account_id uuid not null references hanami_private.accounts on delete cascade,
 expires_at timestamptz not null default (now()+interval '24 hours')
);
create index sessions_account on hanami_private.sessions(account_id);
create index sessions_expiry on hanami_private.sessions(expires_at);
create table hanami_private.session_issuer(
 singleton boolean primary key default true check(singleton), digest bytea not null check(octet_length(digest)=32)
);
alter table hanami_private.accounts enable row level security;
alter table hanami_private.sessions enable row level security;
alter table hanami_private.session_issuer enable row level security;
revoke all on all tables in schema hanami_private from public,anon,authenticated;

-- This migration targets the new, empty Hanami project. An existing account requires
-- an explicit verified UID mapping before migrating, never match by email.
alter table hanami_private.staff drop constraint staff_user_id_fkey,
 add foreign key (user_id) references hanami_private.accounts on delete cascade;
alter table public.profiles drop constraint profiles_user_id_fkey,
 add foreign key (user_id) references hanami_private.accounts on delete cascade;
alter table public.cards drop constraint cards_owner_id_fkey,
 add foreign key (owner_id) references hanami_private.accounts on delete cascade;
alter table public.attempts drop constraint attempts_owner_id_fkey,
 add foreign key (owner_id) references hanami_private.accounts on delete cascade;
alter table public.lesson_revisions drop constraint lesson_revisions_author_id_fkey,
 add foreign key (author_id) references hanami_private.accounts on delete set null;
alter table public.lesson_revisions drop constraint lesson_revisions_approved_by_fkey,
 add foreign key (approved_by) references hanami_private.accounts on delete set null;

create function hanami_private.session_hash() returns bytea language sql stable set search_path='' as $$
 select sha256(convert_to(nullif(current_setting('request.headers',true),'')::jsonb->>'x-hanami-session','UTF8'))
$$;
create function hanami_private.account_id() returns uuid language sql stable security definer set search_path='' as $$
 select account_id from hanami_private.sessions where token_hash=hanami_private.session_hash() and expires_at>now()
$$;
create or replace function hanami_private.member_role() returns text language sql stable security definer set search_path='' as $$
 select coalesce(s.role,'learner') from hanami_private.accounts a left join hanami_private.staff s on a.id=s.user_id
 where a.id=hanami_private.account_id()
$$;
create function hanami_private.current_account() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',id,'email',email,'role',hanami_private.member_role()) from hanami_private.accounts
 where id=hanami_private.account_id()
$$;

create function hanami_private.issue_session(issuer text, subject text, address text) returns text language plpgsql security definer set search_path='' as $$
declare actor uuid; token text;
begin
 if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(issuer,'UTF8'))) then
  raise insufficient_privilege; end if;
 insert into hanami_private.accounts(firebase_uid,email) values(subject,address)
  on conflict (firebase_uid) do update set email=excluded.email returning id into actor;
 delete from hanami_private.sessions where expires_at<=now();
 token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into hanami_private.sessions(token_hash,account_id) values(sha256(convert_to(token,'UTF8')),actor);
 return token;
end $$;
create function hanami_private.end_session() returns void language sql security definer set search_path='' as $$
 delete from hanami_private.sessions where token_hash=hanami_private.session_hash()
$$;

alter table public.profiles alter column user_id set default hanami_private.account_id();
alter table public.cards alter column owner_id set default hanami_private.account_id();
-- Only the server sends x-hanami-session to PostgREST and private Storage.
grant usage on schema hanami_private to anon;
revoke all on public.profiles,public.cards,public.attempts,public.lesson_revisions from authenticated;
grant select,insert,update on public.profiles to anon;
grant select,insert,update,delete on public.cards to anon;
grant select on public.attempts,public.lesson_revisions to anon;
alter policy own_profile on public.profiles to anon
 using (user_id=(select hanami_private.account_id()))
 with check (user_id=(select hanami_private.account_id()));
alter policy own_card on public.cards to anon
 using (owner_id=(select hanami_private.account_id()))
 with check (owner_id=(select hanami_private.account_id()));
alter policy own_attempt on public.attempts to anon
 using (owner_id=(select hanami_private.account_id()));
alter policy editorial_read on public.lesson_revisions to anon;
alter policy audio_read on storage.objects to anon;
alter policy audio_add on storage.objects to anon;

-- Replace owner checks on existing functions without changing the published payload.
create or replace function hanami_private.import_lessons(package jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare doc jsonb; idx int:=0; seen text[]:='{}';
begin
 if coalesce(hanami_private.member_role(),'') not in ('editor','admin') then raise insufficient_privilege; end if;
 if jsonb_typeof(package) is distinct from 'array' or jsonb_array_length(package) not between 1 and 25 or octet_length(package::text)>1048576
 then raise exception 'INVALID_PACKAGE'; end if;
 for doc in select value from jsonb_array_elements(package) loop
  idx:=idx+1;
  perform hanami_private.validate_package(doc);
  if doc->>'id'=any(seen) then raise exception 'DUPLICATE_LESSON % %',idx,doc->>'id'; end if;
  seen:=array_append(seen,doc->>'id');
  insert into public.lesson_revisions(lesson_id,revision,body,author_id)
   values(doc->>'id',(doc->>'revision')::integer,doc,hanami_private.account_id()) on conflict (lesson_id,revision) do nothing;
  if not found then raise exception 'DUPLICATE_LESSON % %',idx,doc->>'id'; end if;
 end loop;
 return idx;
end $$;
create or replace function hanami_private.publish_lesson(draft_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare draft public.lesson_revisions;
begin
 if hanami_private.member_role() is distinct from 'admin' then raise insufficient_privilege; end if;
 select * into strict draft from public.lesson_revisions where id=draft_id;
 perform pg_advisory_xact_lock(hashtextextended(draft.lesson_id,0));
 perform hanami_private.validate_package(draft.body);
 if cardinality(hanami_private.blockers(draft.body))>0 then raise exception 'BLOCKED'; end if;
 if exists(select from public.lesson_revisions r where r.lesson_id=draft.lesson_id and r.published_at is not null and r.revision>=draft.revision)
 then raise exception 'STALE'; end if;
 update public.lesson_revisions set approved_by=hanami_private.account_id(),published_at=now() where id=draft_id;
end $$;
create or replace function hanami_private.start_lesson(code text) returns uuid language plpgsql security definer set search_path='' as $$
declare chosen uuid; attempt uuid;
begin
 if hanami_private.member_role() is null then raise insufficient_privilege; end if;
 select id into strict chosen from public.lesson_revisions where lesson_id=code and published_at is not null order by revision desc limit 1;
 insert into public.attempts(owner_id,revision_id,lesson_id) values(hanami_private.account_id(),chosen,code)
  on conflict (owner_id,lesson_id) where submitted_at is null do update set lesson_id=excluded.lesson_id returning id into attempt;
 return attempt;
end $$;
create or replace function hanami_private.read_attempt(attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('title',r.body->>'title_vi','revision',r.revision,'level',r.body->>'level',
  'dialogue',r.body->'dialogue','vocabulary',r.body->'vocabulary','grammar',r.body->'grammar',
  'score',a.score,'pass',r.body#>'{quiz,pass_min_correct}',
  'questions',(select jsonb_agg(jsonb_build_object('id',q->>'id','prompt',q->>'prompt','choices',q->'choices') ||
    case when a.submitted_at is null then '{}'::jsonb else jsonb_build_object(
     'answer',q->>'correct_option_id','note',q->>'explanation_vi','picked',a.answers->(q->>'id')) end order by pos)
    from jsonb_array_elements(r.body#>'{quiz,questions}') with ordinality as items(q,pos)))
 from public.attempts a join public.lesson_revisions r on a.revision_id=r.id
 where a.id=attempt_id and a.owner_id=hanami_private.account_id() and hanami_private.member_role() is not null
$$;
create or replace function hanami_private.submit_attempt(attempt_id uuid, responses jsonb) returns void language plpgsql security definer set search_path='' as $$
declare questions jsonb; correct integer;
begin
 if hanami_private.member_role() is null then raise insufficient_privilege; end if;
 select r.body#>'{quiz,questions}' into strict questions from public.attempts a join public.lesson_revisions r on a.revision_id=r.id
 where a.id=attempt_id and a.owner_id=hanami_private.account_id() and a.submitted_at is null for update of a;
 if jsonb_typeof(responses) is distinct from 'object' or
  (select count(*) from jsonb_object_keys(responses))<>jsonb_array_length(questions) or
  exists(select from jsonb_array_elements(questions) q where jsonb_typeof(responses->(q->>'id')) is distinct from 'string'
     or not ((q->'choices') ? (responses->>(q->>'id')))) then raise exception 'INVALID_ANSWERS'; end if;
 select count(*) into correct from jsonb_array_elements(questions) q where responses->>(q->>'id')=q->>'correct_option_id';
 update public.attempts set answers=responses,score=correct,submitted_at=now() where id=attempt_id and owner_id=hanami_private.account_id();
end $$;

create function public.issue_session(issuer text, subject text, address text) returns text language sql security invoker set search_path='' as $$
 select hanami_private.issue_session(issuer,subject,address)
$$;
create function public.end_session() returns void language sql security invoker set search_path='' as $$
 select hanami_private.end_session()
$$;
create function public.current_account() returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.current_account()
$$;
revoke all on all functions in schema hanami_private from public,anon,authenticated;
grant execute on function hanami_private.valid_zone(text),hanami_private.account_id(),hanami_private.audio_visible(text) to anon;
revoke all on function public.issue_session(text,text,text) from public,anon,authenticated;
grant execute on function public.issue_session(text,text,text),hanami_private.issue_session(text,text,text) to anon;
revoke all on function public.end_session() from public,anon,authenticated;
grant execute on function public.end_session(),hanami_private.end_session() to anon;
revoke all on function public.current_account() from public,anon,authenticated;
grant execute on function public.current_account(),hanami_private.current_account() to anon;
revoke all on function public.member_role() from public,anon,authenticated;
grant execute on function public.member_role(),hanami_private.member_role() to anon;
revoke all on function public.import_lessons(jsonb) from public,anon,authenticated;
grant execute on function public.import_lessons(jsonb),hanami_private.import_lessons(jsonb) to anon;
revoke all on function public.review_issues(uuid) from public,anon,authenticated;
grant execute on function public.review_issues(uuid),hanami_private.review_issues(uuid) to anon;
revoke all on function public.publish_lesson(uuid) from public,anon,authenticated;
grant execute on function public.publish_lesson(uuid),hanami_private.publish_lesson(uuid) to anon;
revoke all on function public.catalog() from public,anon,authenticated;
grant execute on function public.catalog(),hanami_private.catalog() to anon;
revoke all on function public.start_lesson(text) from public,anon,authenticated;
grant execute on function public.start_lesson(text),hanami_private.start_lesson(text) to anon;
revoke all on function public.read_attempt(uuid) from public,anon,authenticated;
grant execute on function public.read_attempt(uuid),hanami_private.read_attempt(uuid) to anon;
revoke all on function public.submit_attempt(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.submit_attempt(uuid,jsonb),hanami_private.submit_attempt(uuid,jsonb) to anon;
