-- P0/A. No key with service privileges is needed by the web server.
create schema hanami_private;
revoke all on schema hanami_private from public, anon, authenticated;
grant usage on schema hanami_private to authenticated;
create extension if not exists pg_jsonschema with schema extensions;

create table hanami_private.staff (
 user_id uuid primary key references auth.users on delete cascade,
 role text not null check(role in ('teacher','editor','admin')),
 granted_at timestamptz not null default now()
);
-- A signed JWT can outlive signOut. Recheck its session and the current role on each request.
create function hanami_private.member_role() returns text language sql stable security definer set search_path='' as $$
 select coalesce(s.role,'learner')
 from auth.sessions a join auth.users u on u.id=a.user_id
 left join hanami_private.staff s on s.user_id=u.id
 where a.id=nullif(auth.jwt()->>'session_id','')::uuid and u.id=auth.uid()
 and (a.not_after is null or a.not_after>now()) and u.email_confirmed_at is not null
 and not u.is_anonymous and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
$$;
create function public.member_role() returns text language sql stable security invoker set search_path='' as $$
 select hanami_private.member_role()
$$;

create function hanami_private.valid_zone(zone text) returns boolean language sql stable set search_path='' as $$
 select exists(select from pg_catalog.pg_timezone_names where name=zone)
$$;
create table public.profiles (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 target_level text not null default 'N5' check(target_level in ('beginner','N5','N4','N3','N2','N1')),
 daily_minutes smallint not null default 15 check(daily_minutes between 1 and 240),
 timezone text not null default 'Asia/Ho_Chi_Minh' check(hanami_private.valid_zone(timezone))
);
create table public.cards (
 id uuid primary key default gen_random_uuid(),owner_id uuid not null default auth.uid() references auth.users on delete cascade,
 front text not null check(length(front) between 1 and 500),back text not null check(length(back) between 1 and 1000),
 created_at timestamptz not null default now()
);
create index cards_owner on public.cards(owner_id);
alter table public.profiles enable row level security;
alter table public.cards enable row level security;
revoke all on public.profiles,public.cards from public,anon,authenticated;
grant select,insert,update on public.profiles to authenticated;
grant select,insert,update,delete on public.cards to authenticated;
create policy own_profile on public.profiles for all to authenticated
 using (user_id=(select auth.uid()) and (select hanami_private.member_role()) is not null)
 with check (user_id=(select auth.uid()) and (select hanami_private.member_role()) is not null);
create policy own_card on public.cards for all to authenticated
 using (owner_id=(select auth.uid()) and (select hanami_private.member_role()) is not null)
 with check (owner_id=(select auth.uid()) and (select hanami_private.member_role()) is not null);

-- Immutable packages. Corrections use the next revision. Only editorial staff may inspect keys.
create table public.lesson_revisions (
 id uuid primary key default gen_random_uuid(), lesson_id text not null,revision integer not null,
 body jsonb not null, author_id uuid references auth.users on delete set null,
 submitted_at timestamptz not null default now(),
 published_at timestamptz,approved_by uuid references auth.users on delete set null,
 unique(lesson_id,revision)
);
create index revisions_author on public.lesson_revisions(author_id);
create index revisions_reviewer on public.lesson_revisions(approved_by);
create index revisions_catalog on public.lesson_revisions(lesson_id,revision desc) where published_at is not null;
alter table public.lesson_revisions enable row level security;
revoke all on public.lesson_revisions from public,anon,authenticated;
grant select on public.lesson_revisions to authenticated;
create policy editorial_read on public.lesson_revisions for select to authenticated
 using ((select hanami_private.member_role()) in ('editor','admin'));

create table public.attempts (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users on delete cascade,
 revision_id uuid not null references public.lesson_revisions, lesson_id text not null,
 started_at timestamptz not null default now(),submitted_at timestamptz,answers jsonb, score integer
);
create index attempts_revision on public.attempts(revision_id);
create index attempts_history on public.attempts(owner_id,started_at desc);
create unique index attempts_active on public.attempts(owner_id,lesson_id) where submitted_at is null;
alter table public.attempts enable row level security;
revoke all on public.attempts from public,anon,authenticated;
grant select on public.attempts to authenticated;
create policy own_attempt on public.attempts for select to authenticated
 using (owner_id=(select auth.uid()) and (select hanami_private.member_role()) is not null);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('lesson-audio','lesson-audio',false,8388608,array['audio/mpeg','audio/wav']);
create policy audio_add on storage.objects for insert to authenticated with check (
 bucket_id='lesson-audio' and (select hanami_private.member_role()) in ('editor','admin')
 and name ~ '^[A-Za-z0-9_-]{1,96}[.](mp3|wav)$'
);
create function hanami_private.audio_visible(asset text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.lesson_revisions r where r.published_at is not null
   and r.body->'dialogue' @> jsonb_build_array(jsonb_build_object('audio_asset_id',asset)))
$$;
create policy audio_read on storage.objects for select to authenticated using (
 bucket_id='lesson-audio' and (select hanami_private.member_role()) is not null
 and ((select hanami_private.member_role()) in ('editor','admin') or hanami_private.audio_visible(name))
);

-- JSON Schema generated from lessonSchema by z.toJSONSchema(...,{target:'draft-7'}).
create function hanami_private.validate_package(doc jsonb) returns void language plpgsql set search_path='' as $$
declare item jsonb; key_name text;
begin
 if extensions.jsonb_matches_schema($schema${"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"revision":{"type":"integer","exclusiveMinimum":0,"maximum":1000000},"title_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"level":{"type":"string","enum":["N5","N4","N3","N2","N1"]},"status":{"type":"string","const":"draft"},"source":{"type":"string","maxLength":2400,"pattern":"\\S"},"rights_status":{"type":"string","enum":["approved","pending_editor_review"]},"required_steps":{"minItems":1,"maxItems":3,"type":"array","items":{"type":"string","enum":["read_dialogue","open_word","pass_quiz"]}},"dialogue":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"speaker_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"ja":{"type":"string","maxLength":2400,"pattern":"\\S"},"vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"audio_asset_id":{"anyOf":[{"type":"string","pattern":"^[A-Za-z0-9_-]{1,96}\\.(mp3|wav)$"},{"type":"null"}]},"terms":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"surface":{"type":"string","maxLength":2400,"pattern":"\\S"},"sense_id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"}},"required":["surface","sense_id"],"additionalProperties":false}}},"required":["id","speaker_vi","ja","vi","audio_asset_id","terms"],"additionalProperties":false}},"vocabulary":{"minItems":1,"maxItems":300,"type":"array","items":{"type":"object","properties":{"sense_id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"surface":{"type":"string","maxLength":2400,"pattern":"\\S"},"reading":{"type":"string","allOf":[{"type":"string","pattern":"^[ぁ-ゖァ-ヺー・ 　]+$"},{"type":"string","pattern":"[ぁ-ゖァ-ヺ]"}]},"gloss_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"part_of_speech":{"type":"string","maxLength":2400,"pattern":"\\S"},"example_ja":{"type":"string","maxLength":2400,"pattern":"\\S"},"example_vi":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["sense_id","surface","reading","gloss_vi","part_of_speech","example_ja","example_vi"],"additionalProperties":false}},"grammar":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"pattern":{"type":"string","maxLength":2400,"pattern":"\\S"},"explanation_vi":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["id","pattern","explanation_vi"],"additionalProperties":false}},"quiz":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"pass_min_correct":{"type":"integer","exclusiveMinimum":0,"maximum":100},"questions":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"level":{"type":"string","enum":["N5","N4","N3","N2","N1"]},"skill":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"type":{"type":"string","const":"single_choice"},"prompt":{"type":"string","maxLength":2400,"pattern":"\\S"},"choices":{"type":"object","propertyNames":{"type":"string","pattern":"^[A-Z]$"},"additionalProperties":{"type":"string","maxLength":2400,"pattern":"\\S"}},"correct_option_id":{"type":"string","pattern":"^[A-Z]$"},"explanation_vi":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["id","level","skill","type","prompt","choices","correct_option_id","explanation_vi"],"additionalProperties":false}}},"required":["id","pass_min_correct","questions"],"additionalProperties":false}},"required":["id","revision","title_vi","level","status","source","rights_status","required_steps","dialogue","vocabulary","grammar","quiz"],"additionalProperties":false}$schema$::json,doc) is not true then
  raise exception 'INVALID_PACKAGE'; end if;
 foreach key_name in array array['dialogue','grammar','vocabulary','required_steps'] loop
  if exists(select 1 from jsonb_array_elements(doc->key_name) x
    group by coalesce(x->>'id',x->>'sense_id',x::text) having count(*)>1)
    then raise exception 'DUPLICATE_ID'; end if;
 end loop;
 if exists(select 1 from jsonb_array_elements(doc#>'{quiz,questions}') q group by q->>'id' having count(*)>1)
   or (doc#>>'{quiz,pass_min_correct}')::integer>jsonb_array_length(doc#>'{quiz,questions}')
   then raise exception 'INVALID_QUIZ'; end if;
 for item in select value from jsonb_array_elements(doc#>'{quiz,questions}') loop
  if not ((item->'choices') ? (item->>'correct_option_id'))
    or (select count(*) from jsonb_each_text(item->'choices'))<2
    or exists (select 1 from jsonb_each_text(item->'choices') group by btrim(value) having count(*)>1)
    then raise exception 'INVALID_QUESTION %',item->>'id'; end if;
 end loop;
 if exists(select from jsonb_array_elements(doc->'dialogue') d, jsonb_array_elements(d->'terms') t
   where strpos(d->>'ja',t->>'surface')=0 or not exists(
     select from jsonb_array_elements(doc->'vocabulary') v where v->>'sense_id'=t->>'sense_id'))
   then raise exception 'INVALID_REFERENCE'; end if;
end $$;

create function hanami_private.import_lessons(package jsonb) returns integer language plpgsql security definer set search_path='' as $$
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
   values(doc->>'id',(doc->>'revision')::integer,doc,auth.uid()) on conflict (lesson_id,revision) do nothing;
  if not found then raise exception 'DUPLICATE_LESSON % %',idx,doc->>'id'; end if;
 end loop;
 return idx;
end $$;

create function hanami_private.blockers(doc jsonb) returns text[] language plpgsql stable set search_path='' as $$
declare errors text[]:='{}'; line jsonb;
begin
 if doc->>'rights_status' is distinct from 'approved' then errors:=array_append(errors,'Chưa xác nhận quyền sử dụng.'); end if;
 for line in select value from jsonb_array_elements(doc->'dialogue') loop
  if not exists(select 1 from storage.objects o where o.bucket_id='lesson-audio' and o.name=line->>'audio_asset_id'
    and o.metadata->>'mimetype' in ('audio/mpeg','audio/wav') and (o.metadata->>'size')::bigint>0)
    then errors:=array_append(errors,'Thiếu âm thanh ở '||(line->>'id')||'.'); end if;
 end loop;
 return errors;
end $$;
create function hanami_private.review_issues(draft_id uuid) returns text[] language plpgsql stable security definer set search_path='' as $$
declare doc jsonb;
begin
 if coalesce(hanami_private.member_role(),'') not in ('editor','admin') then raise insufficient_privilege; end if;
 select body into strict doc from public.lesson_revisions where id=draft_id;
 perform hanami_private.validate_package(doc);
 return hanami_private.blockers(doc);
end $$;
create function hanami_private.publish_lesson(draft_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare draft public.lesson_revisions;
begin
 if hanami_private.member_role() is distinct from 'admin' then raise insufficient_privilege; end if;
 select * into strict draft from public.lesson_revisions where id=draft_id;
 perform pg_advisory_xact_lock(hashtextextended(draft.lesson_id,0));
 perform hanami_private.validate_package(draft.body);
 if cardinality(hanami_private.blockers(draft.body))>0 then raise exception 'BLOCKED'; end if;
 if exists(select from public.lesson_revisions r where r.lesson_id=draft.lesson_id and r.published_at is not null and r.revision>=draft.revision)
 then raise exception 'STALE'; end if;
 update public.lesson_revisions set approved_by=auth.uid(),published_at=now() where id=draft_id;
end $$;

create function hanami_private.catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('lesson_id',lesson_id,'revision',revision,
  'title',body->>'title_vi','level',body->>'level') order by lesson_id),'[]'::jsonb)
 from (select distinct on (lesson_id) lesson_id,revision,body from public.lesson_revisions
   where published_at is not null and (select hanami_private.member_role()) is not null
   order by lesson_id,revision desc) latest
$$;
create function hanami_private.start_lesson(code text) returns uuid language plpgsql security definer set search_path='' as $$
declare chosen uuid; attempt uuid;
begin
 if hanami_private.member_role() is null then raise insufficient_privilege; end if;
 select id into strict chosen from public.lesson_revisions where lesson_id=code and published_at is not null order by revision desc limit 1;
 insert into public.attempts(owner_id,revision_id,lesson_id) values(auth.uid(),chosen,code)
  on conflict (owner_id,lesson_id) where submitted_at is null do update set lesson_id=excluded.lesson_id returning id into attempt;
 return attempt;
end $$;

-- Only project the fields required to render an attempt. Never forward the original quiz.
create function hanami_private.read_attempt(attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('title',r.body->>'title_vi','revision',r.revision,'level',r.body->>'level',
  'dialogue',r.body->'dialogue','vocabulary',r.body->'vocabulary','grammar',r.body->'grammar',
  'score',a.score,'pass',r.body#>'{quiz,pass_min_correct}',
  'questions',(select jsonb_agg(jsonb_build_object('id',q->>'id','prompt',q->>'prompt','choices',q->'choices') ||
    case when a.submitted_at is null then '{}'::jsonb else jsonb_build_object(
     'answer',q->>'correct_option_id','note',q->>'explanation_vi','picked',a.answers->(q->>'id')) end order by pos)
    from jsonb_array_elements(r.body#>'{quiz,questions}') with ordinality as items(q,pos)))
 from public.attempts a join public.lesson_revisions r on a.revision_id=r.id
 where a.id=attempt_id and a.owner_id=auth.uid() and hanami_private.member_role() is not null
$$;
create function hanami_private.submit_attempt(attempt_id uuid, responses jsonb) returns void language plpgsql security definer set search_path='' as $$
declare questions jsonb; correct integer;
begin
 if hanami_private.member_role() is null then raise insufficient_privilege; end if;
 select r.body#>'{quiz,questions}' into strict questions from public.attempts a join public.lesson_revisions r on a.revision_id=r.id
 where a.id=attempt_id and a.owner_id=auth.uid() and a.submitted_at is null for update of a;
 if jsonb_typeof(responses) is distinct from 'object' or
  (select count(*) from jsonb_object_keys(responses))<>jsonb_array_length(questions) or
  exists(select from jsonb_array_elements(questions) q where jsonb_typeof(responses->(q->>'id')) is distinct from 'string'
     or not ((q->'choices') ? (responses->>(q->>'id')))) then raise exception 'INVALID_ANSWERS'; end if;
 select count(*) into correct from jsonb_array_elements(questions) q where responses->>(q->>'id')=q->>'correct_option_id';
 update public.attempts set answers=responses,score=correct,submitted_at=now() where id=attempt_id and owner_id=auth.uid();
end $$;

-- Keep definer routines outside the exposed API. Revoke Postgres default EXECUTE.
revoke all on all tables in schema hanami_private from public,anon,authenticated;
revoke all on all functions in schema hanami_private from public,anon,authenticated;
grant execute on function hanami_private.valid_zone(text),hanami_private.audio_visible(text) to authenticated;
revoke all on function public.member_role() from public,anon,authenticated;
grant execute on function public.member_role(),hanami_private.member_role() to authenticated;
create function public.import_lessons(package jsonb) returns integer language sql security invoker set search_path='' as $$
 select hanami_private.import_lessons(package)
$$;
revoke all on function public.import_lessons(jsonb) from public,anon,authenticated;
grant execute on function public.import_lessons(jsonb),hanami_private.import_lessons(jsonb) to authenticated;
create function public.publish_lesson(draft_id uuid) returns void language sql security invoker set search_path='' as $$
 select hanami_private.publish_lesson(draft_id)
$$;
revoke all on function public.publish_lesson(uuid) from public,anon,authenticated;
grant execute on function public.publish_lesson(uuid),hanami_private.publish_lesson(uuid) to authenticated;
create function public.review_issues(draft_id uuid) returns text[] language sql stable security invoker set search_path='' as $$
 select hanami_private.review_issues(draft_id)
$$;
revoke all on function public.review_issues(uuid) from public,anon,authenticated;
grant execute on function public.review_issues(uuid),hanami_private.review_issues(uuid) to authenticated;
create function public.catalog() returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.catalog()
$$;
revoke all on function public.catalog() from public,anon,authenticated;
grant execute on function public.catalog(),hanami_private.catalog() to authenticated;
create function public.start_lesson(code text) returns uuid language sql security invoker set search_path='' as $$
 select hanami_private.start_lesson(code)
$$;
revoke all on function public.start_lesson(text) from public,anon,authenticated;
grant execute on function public.start_lesson(text),hanami_private.start_lesson(text) to authenticated;
create function public.read_attempt(attempt_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.read_attempt(attempt_id)
$$;
revoke all on function public.read_attempt(uuid) from public,anon,authenticated;
grant execute on function public.read_attempt(uuid),hanami_private.read_attempt(uuid) to authenticated;
create function public.submit_attempt(attempt_id uuid, responses jsonb) returns void language sql security invoker set search_path='' as $$
 select hanami_private.submit_attempt(attempt_id, responses)
$$;
revoke all on function public.submit_attempt(uuid, jsonb) from public,anon,authenticated;
grant execute on function public.submit_attempt(uuid, jsonb),hanami_private.submit_attempt(uuid, jsonb) to authenticated;
