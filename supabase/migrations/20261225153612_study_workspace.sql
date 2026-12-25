-- P0/B. Reading preferences are per-account. A bookmark belongs to the immutable attempt.
alter table public.profiles
 add column furigana boolean not null default true,
 add column romaji boolean not null default false,
 add column font_scale text not null default 'normal' check(font_scale in ('normal','large','extra'));
alter table public.lesson_revisions add column withdrawn_at timestamptz;
alter table public.attempts
 add column step smallint not null default 0 check(step between 0 and 3),
 add column positions jsonb not null default '{}',
 add column seen_lines text[] not null default '{}',
 add column opened_sense text,
 add column completed boolean not null default false,
 add column bookmark_version integer not null default 0;
update public.attempts a set completed=true from public.lesson_revisions r
 where a.revision_id=r.id and a.score >= (r.body#>>'{quiz,pass_min_correct}')::int;

-- Only the newest published version enters the catalogue. Withdrawal does not revive an older version.
create view hanami_private.current_lessons with (security_invoker=true) as
 select * from (select distinct on (lesson_id) * from public.lesson_revisions
 where published_at is not null order by lesson_id,revision desc) l where withdrawn_at is null;
revoke all on hanami_private.current_lessons from public,anon,authenticated;

create or replace function hanami_private.catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('lesson_id',r.lesson_id,'revision',r.revision,
  'title',r.body->>'title_vi','level',r.body->>'level','topic',coalesce(r.body->>'topic','Giao tiếp'),
  'before',coalesce(r.body->'recommended_before','[]'),'active',a.id,'step',a.step,
  'completed',exists(select from public.attempts x where x.owner_id=me.id and x.lesson_id=r.lesson_id and x.completed))
  order by r.lesson_id),'[]'::jsonb)
 from hanami_private.current_lessons r
 cross join (select hanami_private.account_id() id) me
 left join public.attempts a on a.owner_id=me.id and a.lesson_id=r.lesson_id and a.submitted_at is null
 where me.id is not null
$$;

-- No quiz fields in the dictionary, kana or grammar feed.
create function hanami_private.references_for_study() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('code',lesson_id,'title',body->>'title_vi',
 'words',body->'vocabulary','grammar',body->'grammar','lines',body->'dialogue') order by lesson_id),'[]'::jsonb)
 from hanami_private.current_lessons where (select hanami_private.account_id()) is not null
$$;

create or replace function hanami_private.audio_visible(asset text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.lesson_revisions r where r.published_at is not null and r.withdrawn_at is null
  and r.body->'dialogue' @> jsonb_build_array(jsonb_build_object('audio_asset_id',asset)))
$$;

create function hanami_private.save_bookmark(attempt_id uuid,expected integer,step_no integer,position_no integer,sense text,read_line text)
 returns integer language plpgsql security definer set search_path='' as $$
declare doc jsonb; version integer; line_count integer;
begin
 select r.body into strict doc from public.attempts a join public.lesson_revisions r on a.revision_id=r.id
 where a.id=attempt_id and a.owner_id=hanami_private.account_id() and a.submitted_at is null
 and r.published_at is not null and r.withdrawn_at is null;
 line_count:=case step_no when 0 then jsonb_array_length(doc->'dialogue') when 1 then jsonb_array_length(doc->'vocabulary')
 when 2 then greatest(1,jsonb_array_length(doc->'grammar')) when 3 then jsonb_array_length(doc#>'{quiz,questions}') else 0 end;
 if position_no is null or position_no<0 or position_no>=line_count then raise exception 'INVALID_POSITION'; end if;
 if read_line is not null and not exists(select from jsonb_array_elements(doc->'dialogue') l where l->>'id'=read_line)
 then raise exception 'UNKNOWN_LINE'; end if;
 if sense is not null and not exists(select from jsonb_array_elements(doc->'vocabulary') w where w->>'sense_id'=sense)
 then raise exception 'UNKNOWN_WORD'; end if;
 update public.attempts a set step=step_no,positions=jsonb_set(a.positions,array[step_no::text],to_jsonb(position_no)),
 seen_lines=case when read_line is null or read_line=any(a.seen_lines) then a.seen_lines else array_append(a.seen_lines,read_line) end,
 opened_sense=coalesce(sense,a.opened_sense),bookmark_version=a.bookmark_version+1
 where a.id=attempt_id and a.owner_id=hanami_private.account_id() and a.submitted_at is null and a.bookmark_version=expected
 returning a.bookmark_version into version;
 if not found then raise exception 'STALE_BOOKMARK'; end if;
 return version;
end $$;

-- Both quiz submission and skipping an optional quiz go through the same completion checks.
create function hanami_private.check_progress() returns trigger language plpgsql set search_path='' as $$
declare doc jsonb;
begin
 select body into strict doc from public.lesson_revisions where id=new.revision_id and published_at is not null and withdrawn_at is null;
 if (doc->'required_steps' ? 'read_dialogue' and cardinality(new.seen_lines)<jsonb_array_length(doc->'dialogue'))
 or (doc->'required_steps' ? 'open_word' and new.opened_sense is null)
 or (doc->'required_steps' ? 'pass_quiz' and new.score is null) then raise exception 'REQUIRED_STEP'; end if;
 new.completed:=not (doc->'required_steps' ? 'pass_quiz') or new.score >= (doc#>>'{quiz,pass_min_correct}')::int;
 return new;
end $$;
create trigger enforce_progress before update of submitted_at on public.attempts
 for each row when (new.submitted_at is not null) execute function hanami_private.check_progress();
create function hanami_private.finish_reading(attempt_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.attempts set submitted_at=now() where id=attempt_id and owner_id=hanami_private.account_id() and submitted_at is null;
 if not found then raise no_data_found; end if;
end $$;

-- Store interval unions rather than a sum of seconds reported by devices.
create table hanami_private.active_days(
 account_id uuid references hanami_private.accounts on delete cascade, day_utc date,
 spans tstzmultirange not null, primary key(account_id,day_utc)
);
alter table hanami_private.active_days enable row level security;
revoke all on hanami_private.active_days from public,anon,authenticated;
create function hanami_private.record_span(actor uuid,ending timestamptz,seconds integer) returns void
 language sql set search_path='' as $$
 insert into hanami_private.active_days(account_id,day_utc,spans)
 values(actor,(ending at time zone 'UTC')::date,tstzmultirange(tstzrange(ending-make_interval(secs=>seconds),ending,'[)')))
 on conflict(account_id,day_utc) do update set spans=hanami_private.active_days.spans+excluded.spans
$$;
create function hanami_private.heartbeat(seconds integer) returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id();
begin
 if me is null or seconds is null or seconds not between 1 and 15 then raise insufficient_privilege; end if;
 perform hanami_private.record_span(me,date_trunc('second',statement_timestamp()),seconds);
end $$;
create function hanami_private.today_seconds() returns integer language sql stable security definer set search_path='' as $$
 with bounds as (select user_id, date_trunc('day',now(),timezone) as midnight from public.profiles where user_id=hanami_private.account_id()),
 periods as (select unnest(range_agg(span*tstzrange(midnight,now(),'[)'))) p
 from bounds b join hanami_private.active_days d on d.account_id=b.user_id cross join lateral unnest(d.spans) span
 where d.day_utc>=(b.midnight at time zone 'UTC')::date)
 select coalesce(sum(extract(epoch from upper(p)-lower(p))),0)::int from periods
$$;

create table public.audio_reports(
 account_id uuid not null default hanami_private.account_id() references hanami_private.accounts on delete cascade,
 attempt_id uuid not null references public.attempts on delete cascade,line_id text not null,
 reported_at timestamptz not null default now(),primary key(account_id,attempt_id,line_id)
);
create index audio_report_attempt on public.audio_reports(attempt_id);
alter table public.audio_reports enable row level security;
revoke all on public.audio_reports from public,anon,authenticated;
grant select(attempt_id,line_id,reported_at) on public.audio_reports to anon;
create policy review_reports on public.audio_reports for select to anon using ((select hanami_private.member_role()) in ('editor','admin'));
create function hanami_private.report_audio(attempt_id uuid,line_id text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.attempts a join public.lesson_revisions r on a.revision_id=r.id,
  jsonb_array_elements(r.body->'dialogue') l where a.id=$1 and a.owner_id=hanami_private.account_id() and l->>'id'=$2)
 then raise insufficient_privilege; end if;
 insert into public.audio_reports(attempt_id,line_id) values($1,$2) on conflict do nothing;
end $$;
create or replace function hanami_private.validate_package(doc jsonb) returns void language plpgsql set search_path='' as $$
declare item jsonb; key_name text;
begin
 if extensions.jsonb_matches_schema($schema${"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"revision":{"type":"integer","exclusiveMinimum":0,"maximum":1000000},"title_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"topic":{"type":"string","maxLength":2400,"pattern":"\\S"},"recommended_before":{"maxItems":10,"type":"array","items":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"}},"level":{"type":"string","enum":["N5","N4","N3","N2","N1"]},"status":{"type":"string","const":"draft"},"source":{"type":"string","maxLength":2400,"pattern":"\\S"},"rights_status":{"type":"string","enum":["approved","pending_editor_review"]},"required_steps":{"minItems":1,"maxItems":3,"type":"array","items":{"type":"string","enum":["read_dialogue","open_word","pass_quiz"]}},"dialogue":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"speaker_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"ja":{"type":"string","maxLength":2400,"pattern":"\\S"},"vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"audio_asset_id":{"anyOf":[{"type":"string","pattern":"^[A-Za-z0-9_-]{1,96}\\.(mp3|wav)$"},{"type":"null"}]},"terms":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"surface":{"type":"string","maxLength":2400,"pattern":"\\S"},"sense_id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"reading":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["surface","sense_id"],"additionalProperties":false}}},"required":["id","speaker_vi","ja","vi","audio_asset_id","terms"],"additionalProperties":false}},"vocabulary":{"minItems":1,"maxItems":300,"type":"array","items":{"type":"object","properties":{"sense_id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"surface":{"type":"string","maxLength":2400,"pattern":"\\S"},"reading":{"type":"string","allOf":[{"type":"string","pattern":"^[ぁ-ゖァ-ヺー・ 　]+$"},{"type":"string","pattern":"[ぁ-ゖァ-ヺ]"}]},"gloss_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"part_of_speech":{"type":"string","maxLength":2400,"pattern":"\\S"},"example_ja":{"type":"string","maxLength":2400,"pattern":"\\S"},"example_vi":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["sense_id","surface","reading","gloss_vi","part_of_speech","example_ja","example_vi"],"additionalProperties":false}},"grammar":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"pattern":{"type":"string","maxLength":2400,"pattern":"\\S"},"explanation_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"formula":{"type":"string","maxLength":2400,"pattern":"\\S"},"context_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"note_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"example_ja":{"type":"string","maxLength":2400,"pattern":"\\S"},"example_vi":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["id","pattern","explanation_vi"],"additionalProperties":false}},"quiz":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"pass_min_correct":{"type":"integer","exclusiveMinimum":0,"maximum":100},"questions":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"level":{"type":"string","enum":["N5","N4","N3","N2","N1"]},"skill":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"type":{"type":"string","const":"single_choice"},"prompt":{"type":"string","maxLength":2400,"pattern":"\\S"},"choices":{"type":"object","propertyNames":{"type":"string","pattern":"^[A-Z]$"},"additionalProperties":{"type":"string","maxLength":2400,"pattern":"\\S"}},"correct_option_id":{"type":"string","pattern":"^[A-Z]$"},"explanation_vi":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["id","level","skill","type","prompt","choices","correct_option_id","explanation_vi"],"additionalProperties":false}}},"required":["id","pass_min_correct","questions"],"additionalProperties":false}},"required":["id","revision","title_vi","level","status","source","rights_status","required_steps","dialogue","vocabulary","grammar","quiz"],"additionalProperties":false}$schema$::json,doc) is not true then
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
create or replace function hanami_private.start_lesson(code text) returns uuid language plpgsql security definer set search_path='' as $$
declare chosen uuid; attempt uuid;
begin
 if hanami_private.member_role() is null then raise insufficient_privilege; end if;
 select id into strict chosen from hanami_private.current_lessons where lesson_id=code and published_at is not null order by revision desc limit 1;
 if exists(select from public.attempts a join public.lesson_revisions r on r.id=a.revision_id
 where a.lesson_id=code and a.owner_id=hanami_private.account_id() and a.submitted_at is null and r.withdrawn_at is not null)
 then raise exception 'WITHDRAWN'; end if;
 insert into public.attempts(owner_id,revision_id,lesson_id) values(hanami_private.account_id(),chosen,code)
  on conflict (owner_id,lesson_id) where submitted_at is null do update set lesson_id=excluded.lesson_id returning id into attempt;
 return attempt;
end $$;
create or replace function hanami_private.read_attempt(attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select case when r.withdrawn_at is not null or r.published_at is null then '{"removed":true}'::jsonb else
 jsonb_build_object('step',a.step,'positions',a.positions,'version',a.bookmark_version,'seen',a.seen_lines,
 'opened',a.opened_sense,'required',r.body->'required_steps','finished',a.submitted_at is not null,'completed',a.completed,'title',r.body->>'title_vi','revision',r.revision,'level',r.body->>'level',
  'dialogue',r.body->'dialogue','vocabulary',r.body->'vocabulary','grammar',r.body->'grammar',
  'score',a.score,'pass',r.body#>'{quiz,pass_min_correct}',
  'questions',(select jsonb_agg(jsonb_build_object('id',q->>'id','prompt',q->>'prompt','choices',q->'choices') ||
    case when a.submitted_at is null then '{}'::jsonb else jsonb_build_object(
     'answer',q->>'correct_option_id','note',q->>'explanation_vi','picked',a.answers->(q->>'id')) end order by pos)
    from jsonb_array_elements(r.body#>'{quiz,questions}') with ordinality as items(q,pos))) end
 from public.attempts a join public.lesson_revisions r on a.revision_id=r.id
 where a.id=attempt_id and a.owner_id=hanami_private.account_id() and hanami_private.member_role() is not null
$$;
revoke all on function hanami_private.check_progress() from public,anon,authenticated;
revoke all on function hanami_private.record_span(uuid,timestamptz,integer) from public,anon,authenticated;
create function public.today_seconds() returns integer language sql stable security invoker set search_path='' as $$
 select hanami_private.today_seconds()
$$;
revoke all on function public.today_seconds(),hanami_private.today_seconds() from public,anon,authenticated;
grant execute on function public.today_seconds(),hanami_private.today_seconds() to anon;

create function public.references_for_study() returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.references_for_study()
$$;
revoke all on function public.references_for_study(),hanami_private.references_for_study() from public,anon,authenticated;
grant execute on function public.references_for_study(),hanami_private.references_for_study() to anon;

create function public.save_bookmark(attempt_id uuid,expected integer,step_no integer,position_no integer,sense text,read_line text) returns integer language sql  security invoker set search_path='' as $$
 select hanami_private.save_bookmark($1,$2,$3,$4,$5,$6)
$$;
revoke all on function public.save_bookmark(uuid,integer,integer,integer,text,text),hanami_private.save_bookmark(uuid,integer,integer,integer,text,text) from public,anon,authenticated;
grant execute on function public.save_bookmark(uuid,integer,integer,integer,text,text),hanami_private.save_bookmark(uuid,integer,integer,integer,text,text) to anon;

create function public.finish_reading(attempt_id uuid) returns void language sql  security invoker set search_path='' as $$
 select hanami_private.finish_reading($1)
$$;
revoke all on function public.finish_reading(uuid),hanami_private.finish_reading(uuid) from public,anon,authenticated;
grant execute on function public.finish_reading(uuid),hanami_private.finish_reading(uuid) to anon;

create function public.heartbeat(seconds integer) returns void language sql  security invoker set search_path='' as $$
 select hanami_private.heartbeat($1)
$$;
revoke all on function public.heartbeat(integer),hanami_private.heartbeat(integer) from public,anon,authenticated;
grant execute on function public.heartbeat(integer),hanami_private.heartbeat(integer) to anon;

create function public.report_audio(attempt_id uuid,line_id text) returns void language sql  security invoker set search_path='' as $$
 select hanami_private.report_audio($1,$2)
$$;
revoke all on function public.report_audio(uuid,text),hanami_private.report_audio(uuid,text) from public,anon,authenticated;
grant execute on function public.report_audio(uuid,text),hanami_private.report_audio(uuid,text) to anon;
