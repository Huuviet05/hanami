-- P0/D. Unified quiz engine, question revisions, particle drills, JLPT N5 short practice,
-- automatic mistake book and multi-day recovery tracking.
-- Never edit prior migrations. Keeps full compatibility with P0/A, P0/B and P0/C RPC signatures.

-- 1. Private storage bucket for question images (audio continues to use lesson-audio).
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('lesson-media','lesson-media',false,4194304,array['image/png','image/webp','image/jpeg'])
 on conflict(id) do nothing;

create function hanami_private.media_visible(asset text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(
  select from public.lesson_revisions r
  where r.published_at is not null and r.withdrawn_at is null
    and r.body#>'{quiz,questions}' @> jsonb_build_array(jsonb_build_object('image_asset_id',asset))
 )
$$;
create policy media_add on storage.objects for insert to anon with check (
 bucket_id='lesson-media' and (select hanami_private.member_role()) in ('editor','admin')
 and name ~ '^[A-Za-z0-9_-]{1,96}[.](png|webp|jpg|jpeg)$'
);
create policy media_read on storage.objects for select to anon using (
 bucket_id='lesson-media' and (select hanami_private.member_role()) is not null
 and ((select hanami_private.member_role()) in ('editor','admin') or hanami_private.media_visible(name))
);

create or replace function hanami_private.audio_visible(asset text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(
  select from public.lesson_revisions r
  where r.published_at is not null and r.withdrawn_at is null
    and (
      r.body->'dialogue' @> jsonb_build_array(jsonb_build_object('audio_asset_id',asset))
      or r.body#>'{quiz,questions}' @> jsonb_build_array(jsonb_build_object('audio_asset_id',asset))
    )
 )
$$;

-- 2. Extend public.attempts to support lesson + standalone quiz modes.
alter table public.attempts
 alter column revision_id drop not null,
 alter column lesson_id drop not null,
 add column mode text not null default 'lesson' check(mode in ('lesson','quick','kana','particle','jlpt','mistake')),
 add column config jsonb not null default '{}',
 add column create_request_id text check(create_request_id is null or length(trim(create_request_id)) between 1 and 100),
 add column submit_request_id text check(submit_request_id is null or length(trim(submit_request_id)) between 1 and 100),
 add column submit_payload_hash bytea,
 add column result jsonb,
 add column submitted_local_day date,
 add constraint attempts_lesson_ref check((mode='lesson' and revision_id is not null and lesson_id is not null) or mode<>'lesson');

create unique index attempts_create_request on public.attempts(owner_id,create_request_id) where create_request_id is not null;
create index attempts_owner_mode_submitted on public.attempts(owner_id,mode,submitted_at desc);

create or replace function hanami_private.check_progress() returns trigger language plpgsql set search_path='' as $$
declare doc jsonb;
begin
 if old.submitted_at is not null then
  raise exception 'ALREADY_SUBMITTED';
 end if;
 if new.mode<>'lesson' then
  return new;
 end if;
 select body into strict doc from public.lesson_revisions where id=new.revision_id and published_at is not null and withdrawn_at is null;
 if (doc->'required_steps' ? 'read_dialogue' and cardinality(new.seen_lines)<jsonb_array_length(doc->'dialogue'))
 or (doc->'required_steps' ? 'open_word' and new.opened_sense is null)
 or (doc->'required_steps' ? 'pass_quiz' and new.score is null) then raise exception 'REQUIRED_STEP'; end if;
 new.completed:=not (doc->'required_steps' ? 'pass_quiz') or new.score >= (doc#>>'{quiz,pass_min_correct}')::int;
 return new;
end $$;

-- 3. Immutable question revisions & current bank view.
create table hanami_private.question_revisions(
 id uuid primary key default gen_random_uuid(),
 source_kind text not null check(source_kind in ('lesson','kana')),
 lesson_revision_id uuid references public.lesson_revisions(id) on delete cascade,
 lesson_id text,
 lesson_title text,
 question_id text not null,
 revision integer not null default 1 check(revision>=1),
 level text not null check(level in ('N5','N4','N3','N2','N1')),
 topic text not null default 'Giao tiếp',
 skill text not null,
 jlpt_group text not null check(jlpt_group in ('vocab','grammar','reading','listening')),
 prompt text not null,
 prompt_ja text,
 image_asset_id text,
 audio_asset_id text,
 choices jsonb not null,
 correct_option_id text not null,
 explanation_vi text not null,
 particle jsonb,
 sense_id text,
 sense_snapshot jsonb,
 grammar_id text,
 published_at timestamptz not null default now()
);
create unique index qrev_lesson_unique on hanami_private.question_revisions(lesson_revision_id,question_id) where lesson_revision_id is not null;
create unique index qrev_kana_unique on hanami_private.question_revisions(source_kind,question_id,revision) where lesson_revision_id is null;
create index qrev_bank_filter on hanami_private.question_revisions(level,topic,skill,jlpt_group);
create index qrev_by_lesson_rev on hanami_private.question_revisions(lesson_revision_id);
alter table hanami_private.question_revisions enable row level security;
revoke all on hanami_private.question_revisions from public,anon,authenticated;

create function hanami_private.infer_jlpt_group(skill text, explicit text) returns text language sql immutable set search_path='' as $$
 select case
  when explicit in ('vocab','grammar','reading','listening') then explicit
  when lower(skill) in ('listening','audio','nghe') then 'listening'
  when lower(skill) in ('grammar','particle','ngu_phap') then 'grammar'
  when lower(skill) in ('comprehension','reading','doc_hieu') then 'reading'
  else 'vocab'
 end
$$;

create function hanami_private.sync_lesson_questions(rev_id uuid) returns void language plpgsql set search_path='' as $$
declare r public.lesson_revisions; q jsonb; snap jsonb; line_obj jsonb;
begin
 select * into strict r from public.lesson_revisions where id=rev_id;
 for q in select value from jsonb_array_elements(r.body#>'{quiz,questions}') loop
  snap:=null;
  if q->>'sense_id' is not null then
   select v into snap from jsonb_array_elements(r.body->'vocabulary') v where v->>'sense_id'=q->>'sense_id' limit 1;
   if snap is not null then
    select l into line_obj from jsonb_array_elements(r.body->'dialogue') l
     where l->'terms' @> jsonb_build_array(jsonb_build_object('sense_id',q->>'sense_id')) limit 1;
    snap:=jsonb_build_object(
     'sense_id',snap->>'sense_id',
     'surface',snap->>'surface',
     'reading',snap->>'reading',
     'gloss_vi',snap->>'gloss_vi',
     'part_of_speech',snap->>'part_of_speech',
     'example_ja',coalesce(line_obj->>'ja',snap->>'example_ja'),
     'example_vi',coalesce(line_obj->>'vi',snap->>'example_vi'),
     'lesson_id',r.lesson_id,
     'line_id',line_obj->>'id'
    );
   end if;
  end if;
  insert into hanami_private.question_revisions(
   source_kind,lesson_revision_id,lesson_id,lesson_title,question_id,revision,
   level,topic,skill,jlpt_group,prompt,prompt_ja,image_asset_id,audio_asset_id,
   choices,correct_option_id,explanation_vi,particle,sense_id,sense_snapshot,grammar_id,published_at
  ) values (
   'lesson',r.id,r.lesson_id,r.body->>'title_vi',q->>'id',r.revision,
   q->>'level',coalesce(q->>'topic',r.body->>'topic','Giao tiếp'),q->>'skill',
   hanami_private.infer_jlpt_group(q->>'skill',q->>'jlpt_group'),
   q->>'prompt',q->>'prompt_ja',q->>'image_asset_id',q->>'audio_asset_id',
   q->'choices',q->>'correct_option_id',q->>'explanation_vi',q->'particle',
   q->>'sense_id',snap,q->>'grammar_id',coalesce(r.published_at,now())
  ) on conflict (lesson_revision_id,question_id) where lesson_revision_id is not null do nothing;
 end loop;
end $$;

-- Backfill already-published revisions if any exist.
do $$
declare rev uuid;
begin
 for rev in select id from public.lesson_revisions where published_at is not null loop
  perform hanami_private.sync_lesson_questions(rev);
 end loop;
end $$;

create view hanami_private.current_questions with (security_invoker=true) as
 select q.*
 from hanami_private.question_revisions q
 join hanami_private.current_lessons l on l.id=q.lesson_revision_id
 where q.source_kind='lesson';
revoke all on hanami_private.current_questions from public,anon,authenticated;

-- 4. Attempt items (frozen order, shuffled option_order, latest saved draft answer).
create table hanami_private.attempt_items(
 id uuid primary key default gen_random_uuid(),
 attempt_id uuid not null references public.attempts(id) on delete cascade,
 owner_id uuid not null references hanami_private.accounts(id) on delete cascade,
 position smallint not null check(position>=0),
 question_revision_id uuid not null references hanami_private.question_revisions(id),
 question_code text not null,
 choices jsonb not null,
 option_order text[] not null,
 correct_option_id text not null,
 selected_option_id text,
 answer_sequence integer not null default 0 check(answer_sequence>=0),
 used_hint boolean not null default false,
 is_correct boolean,
 outcome text check(outcome in ('correct','wrong','blank')),
 unique(attempt_id,position),
 unique(attempt_id,question_revision_id)
);
create index attempt_items_owner on hanami_private.attempt_items(owner_id,attempt_id);
alter table hanami_private.attempt_items enable row level security;
revoke all on hanami_private.attempt_items from public,anon,authenticated;

-- 5. Mistake book & recovery event ledger (ERR-01, ERR-02, ERR-03).
create table hanami_private.mistakes(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references hanami_private.accounts(id) on delete cascade,
 question_revision_id uuid not null references hanami_private.question_revisions(id),
 unique(owner_id,question_revision_id),
 wrong_count integer not null default 1 check(wrong_count>=1),
 status text not null default 'needs_review' check(status in ('needs_review','consolidating','resolved')),
 correct_day_streak smallint not null default 0 check(correct_day_streak>=0),
 last_correct_local_day date,
 last_wrong_at timestamptz not null,
 last_wrong_local_day date not null,
 last_outcome text not null check(last_outcome in ('wrong','blank')),
 last_selected_option_id text,
 last_attempt_id uuid references public.attempts(id) on delete set null,
 source_mode text not null,
 source_label text not null,
 source_lesson_id text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index mistakes_owner_status on hanami_private.mistakes(owner_id,status,last_wrong_at desc);
create index mistakes_owner_recent on hanami_private.mistakes(owner_id,last_wrong_at desc,id);

create table hanami_private.mistake_events(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references hanami_private.accounts(id) on delete cascade,
 mistake_id uuid not null references hanami_private.mistakes(id) on delete cascade,
 attempt_id uuid not null references public.attempts(id) on delete cascade,
 question_revision_id uuid not null references hanami_private.question_revisions(id),
 unique(owner_id,attempt_id,question_revision_id),
 outcome text not null check(outcome in ('correct','wrong','blank')),
 used_hint boolean not null default false,
 occurred_at timestamptz not null,
 local_day date not null,
 before_status text,
 after_status text not null,
 before_streak smallint not null default 0,
 after_streak smallint not null default 0
);
create index mistake_events_lookup on hanami_private.mistake_events(owner_id,mistake_id,occurred_at desc);

alter table hanami_private.mistakes enable row level security;
alter table hanami_private.mistake_events enable row level security;
revoke all on hanami_private.mistakes,hanami_private.mistake_events from public,anon,authenticated;

-- 6. Extend notes with question_sources for ERR-02 without disturbing FSRS schedules.
alter table hanami_private.notes add column question_sources jsonb not null default '[]';

create or replace function hanami_private.deck_library() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('decks',coalesce((select jsonb_agg(to_jsonb(d)-'owner_id' order by is_default desc,name)
 from hanami_private.decks d where owner_id=p.user_id),'[]'),
 'notes',coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'deck',deck_id,'surface',surface,'reading',reading,
 'gloss',gloss,'examples',examples,'source',source,'question_sources',question_sources,
 'cards',(select jsonb_agg(jsonb_build_object('direction',direction,
 'state',state,'due_at',due_at,'version',version) order by direction) from public.cards c where c.note_id=n.id))
 order by created_at desc,id) from hanami_private.notes n where n.owner_id=p.user_id),'[]'),
 'timezone',timezone,'limit',daily_new_limit)
 from public.profiles p where user_id=(select hanami_private.account_id())
$$;

create or replace function hanami_private.save_note(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); dest uuid:=(payload->>'deck')::uuid; nid uuid:=(payload->>'id')::uuid;
 sid text:=payload->>'sense'; code text:=payload->>'code'; term jsonb; doc jsonb; src_line jsonb;
 ja text:=trim(payload->>'surface'); kana text:=trim(payload->>'reading'); vi text:=trim(payload->>'gloss');
 ex jsonb:=payload->'example'; fingerprint text; dirs jsonb:=payload->'directions';
 matched uuid; editing boolean:=nid is not null; added integer;
 q_source jsonb; m_row hanami_private.mistakes; q_item hanami_private.attempt_items; q_rev hanami_private.question_revisions;
 a_row public.attempts;
begin
 perform 1 from public.profiles where user_id=me for update;
 if not found or not exists(select from hanami_private.decks where id=dest and owner_id=me and not archived) then raise insufficient_privilege; end if;
 if jsonb_typeof(dirs) is distinct from 'array' or jsonb_array_length(dirs) not between 1 and 2
  or not dirs <@ '["ja","vi"]'::jsonb then raise invalid_parameter_value; end if;
 if editing then
  select sense_id,source into sid,code from hanami_private.notes where id=nid and owner_id=me;
  if not found then raise insufficient_privilege; end if;
 elsif payload->>'mistake' is not null then
  select * into m_row from hanami_private.mistakes where id=(payload->>'mistake')::uuid and owner_id=me;
  if not found then raise insufficient_privilege; end if;
  select * into strict q_rev from hanami_private.question_revisions where id=m_row.question_revision_id;
  if q_rev.sense_snapshot is null then raise invalid_parameter_value; end if;
  sid:=q_rev.sense_snapshot->>'sense_id';
  code:=q_rev.lesson_id;
  ja:=q_rev.sense_snapshot->>'surface';
  kana:=q_rev.sense_snapshot->>'reading';
  vi:=q_rev.sense_snapshot->>'gloss_vi';
  ex:=jsonb_build_object('ja',q_rev.sense_snapshot->>'example_ja','vi',q_rev.sense_snapshot->>'example_vi');
  q_source:=jsonb_build_object('question_code',q_rev.question_id,'source_label',m_row.source_label,'lesson_id',q_rev.lesson_id);
 elsif payload->>'question_item' is not null then
  select * into q_item from hanami_private.attempt_items where id=(payload->>'question_item')::uuid and owner_id=me;
  if not found then raise insufficient_privilege; end if;
  select * into strict a_row from public.attempts where id=q_item.attempt_id and owner_id=me;
  if a_row.submitted_at is null then raise insufficient_privilege; end if;
  select * into strict q_rev from hanami_private.question_revisions where id=q_item.question_revision_id;
  if q_rev.sense_snapshot is null then raise invalid_parameter_value; end if;
  sid:=q_rev.sense_snapshot->>'sense_id';
  code:=q_rev.lesson_id;
  ja:=q_rev.sense_snapshot->>'surface';
  kana:=q_rev.sense_snapshot->>'reading';
  vi:=q_rev.sense_snapshot->>'gloss_vi';
  ex:=jsonb_build_object('ja',q_rev.sense_snapshot->>'example_ja','vi',q_rev.sense_snapshot->>'example_vi');
  q_source:=jsonb_build_object('question_code',q_rev.question_id,'source_label',coalesce(q_rev.lesson_title,q_rev.topic),'lesson_id',q_rev.lesson_id);
 elsif sid is not null then
  if payload->>'attempt' is not null then
   select r.body,r.lesson_id into doc,code from public.attempts a join public.lesson_revisions r on a.revision_id=r.id
    where a.owner_id=me and a.id=(payload->>'attempt')::uuid and r.withdrawn_at is null;
  else
   select body into doc from hanami_private.current_lessons where lesson_id=code;
  end if;
  select v into term from jsonb_array_elements(doc->'vocabulary') v where v->>'sense_id'=sid;
  if not found then raise insufficient_privilege; end if;
  ja:=term->>'surface'; kana:=term->>'reading'; vi:=term->>'gloss_vi';
  if payload->>'line' is not null then
   select l into src_line from jsonb_array_elements(doc->'dialogue') l where l->>'id'=payload->>'line'
    and l->'terms' @> jsonb_build_array(jsonb_build_object('sense_id',sid));
   if not found then raise invalid_parameter_value; end if;
   ex:=jsonb_build_object('ja',src_line->>'ja','vi',src_line->>'vi');
  else
   ex:=jsonb_build_object('ja',term->>'example_ja','vi',term->>'example_vi');
  end if;
 end if;
 if ex is not null and (jsonb_typeof(ex)<>'object' or coalesce(length(trim(ex->>'ja')),0) not between 1 and 2000
  or length(ex->>'vi')>2000) then raise invalid_parameter_value; end if;
 if sid is null then
  code:=null;
  fingerprint:=encode(sha256(convert_to(jsonb_build_array(hanami_private.normal_term(ja),
   hanami_private.normal_term(kana),hanami_private.normal_term(vi))::text,'UTF8')),'hex');
 end if;
 select id into matched from hanami_private.notes where owner_id=me and (sense_id=sid or manual_key=fingerprint);
 if matched is not null and matched is distinct from nid then
  if q_source is not null then
   update hanami_private.notes set question_sources=question_sources||jsonb_build_array(q_source)
    where id=matched and not question_sources @> jsonb_build_array(q_source);
  end if;
  if editing or exists(select from public.cards c where c.note_id=matched and dirs ? c.direction) then
   return jsonb_build_object('id',matched,'duplicate',true);
  end if;
  nid:=matched;
 elsif editing then
  update hanami_private.notes set surface=ja,reading=kana,gloss=vi,manual_key=fingerprint,deck_id=dest where id=nid;
  update public.cards set version=version+1 where note_id=nid;
 else
  insert into hanami_private.notes(owner_id,deck_id,sense_id,source,surface,reading,gloss,manual_key,question_sources)
   values(me,dest,sid,code,ja,kana,vi,fingerprint,case when q_source is null then '[]'::jsonb else jsonb_build_array(q_source) end)
   returning id into nid;
 end if;
 if ex is not null then
  update hanami_private.notes set examples=examples||jsonb_build_array(ex) where id=nid and not examples @> jsonb_build_array(ex);
 end if;
 insert into public.cards(owner_id,note_id,direction)
  select me,nid,d from jsonb_array_elements_text(dirs) d on conflict(note_id,direction) do nothing;
 get diagnostics added=row_count;
 return jsonb_build_object('id',nid,'added',added,'duplicate',false);
end $$;

-- 7. Update validate_package, blockers and publish_lesson with optional question fields.
create or replace function hanami_private.validate_package(doc jsonb) returns void language plpgsql set search_path='' as $$
declare item jsonb; key_name text; c_key text;
begin
 if extensions.jsonb_matches_schema($schema${"$schema":"http://json-schema.org/draft-07/schema#","type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"revision":{"type":"integer","exclusiveMinimum":0,"maximum":1000000},"title_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"topic":{"type":"string","maxLength":2400,"pattern":"\\S"},"recommended_before":{"maxItems":10,"type":"array","items":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"}},"level":{"type":"string","enum":["N5","N4","N3","N2","N1"]},"status":{"type":"string","const":"draft"},"source":{"type":"string","maxLength":2400,"pattern":"\\S"},"rights_status":{"type":"string","enum":["approved","pending_editor_review"]},"required_steps":{"minItems":1,"maxItems":3,"type":"array","items":{"type":"string","enum":["read_dialogue","open_word","pass_quiz"]}},"dialogue":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"speaker_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"ja":{"type":"string","maxLength":2400,"pattern":"\\S"},"vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"audio_asset_id":{"anyOf":[{"type":"string","pattern":"^[A-Za-z0-9_-]{1,96}\\.(mp3|wav)$"},{"type":"null"}]},"terms":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"surface":{"type":"string","maxLength":2400,"pattern":"\\S"},"sense_id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"reading":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["surface","sense_id"],"additionalProperties":false}}},"required":["id","speaker_vi","ja","vi","audio_asset_id","terms"],"additionalProperties":false}},"vocabulary":{"minItems":1,"maxItems":300,"type":"array","items":{"type":"object","properties":{"sense_id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"surface":{"type":"string","maxLength":2400,"pattern":"\\S"},"reading":{"type":"string","allOf":[{"type":"string","pattern":"^[ぁ-ゖァ-ヺー・ 　]+$"},{"type":"string","pattern":"[ぁ-ゖァ-ヺ]"}]},"gloss_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"part_of_speech":{"type":"string","maxLength":2400,"pattern":"\\S"},"example_ja":{"type":"string","maxLength":2400,"pattern":"\\S"},"example_vi":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["sense_id","surface","reading","gloss_vi","part_of_speech","example_ja","example_vi"],"additionalProperties":false}},"grammar":{"maxItems":100,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"pattern":{"type":"string","maxLength":2400,"pattern":"\\S"},"explanation_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"formula":{"type":"string","maxLength":2400,"pattern":"\\S"},"context_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"note_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"example_ja":{"type":"string","maxLength":2400,"pattern":"\\S"},"example_vi":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["id","pattern","explanation_vi"],"additionalProperties":false}},"quiz":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"pass_min_correct":{"type":"integer","exclusiveMinimum":0,"maximum":100},"questions":{"minItems":1,"maxItems":100,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"level":{"type":"string","enum":["N5","N4","N3","N2","N1"]},"skill":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"type":{"type":"string","const":"single_choice"},"prompt":{"type":"string","maxLength":2400,"pattern":"\\S"},"topic":{"type":"string","maxLength":2400,"pattern":"\\S"},"jlpt_group":{"type":"string","enum":["vocab","grammar","reading","listening"]},"prompt_ja":{"type":"string","maxLength":2400,"pattern":"\\S"},"image_asset_id":{"anyOf":[{"type":"string","pattern":"^[A-Za-z0-9_-]{1,96}\\.(png|webp|jpg|jpeg)$"},{"type":"null"}]},"audio_asset_id":{"anyOf":[{"type":"string","pattern":"^[A-Za-z0-9_-]{1,96}\\.(mp3|wav)$"},{"type":"null"}]},"sense_id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"grammar_id":{"type":"string","pattern":"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$"},"particle":{"type":"object","properties":{"sentence_ja":{"type":"string","maxLength":2400,"pattern":"\\S"},"sentence_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"role_vi":{"type":"string","maxLength":2400,"pattern":"\\S"},"distractor_notes_vi":{"type":"object","propertyNames":{"type":"string","pattern":"^[A-Z]$"},"additionalProperties":{"type":"string","maxLength":2400,"pattern":"\\S"}}},"required":["sentence_ja","sentence_vi","role_vi","distractor_notes_vi"],"additionalProperties":false},"choices":{"type":"object","propertyNames":{"type":"string","pattern":"^[A-Z]$"},"additionalProperties":{"type":"string","maxLength":2400,"pattern":"\\S"}},"correct_option_id":{"type":"string","pattern":"^[A-Z]$"},"explanation_vi":{"type":"string","maxLength":2400,"pattern":"\\S"}},"required":["id","level","skill","type","prompt","choices","correct_option_id","explanation_vi"],"additionalProperties":false}}},"required":["id","pass_min_correct","questions"],"additionalProperties":false}},"required":["id","revision","title_vi","level","status","source","rights_status","required_steps","dialogue","vocabulary","grammar","quiz"],"additionalProperties":false}$schema$::json,doc) is not true then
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
  if item->>'sense_id' is not null and not exists(
    select from jsonb_array_elements(doc->'vocabulary') v where v->>'sense_id'=item->>'sense_id')
    then raise exception 'INVALID_QUESTION %',item->>'id'; end if;
  if item->>'grammar_id' is not null and not exists(
    select from jsonb_array_elements(doc->'grammar') g where g->>'id'=item->>'grammar_id')
    then raise exception 'INVALID_QUESTION %',item->>'id'; end if;
  if item ? 'particle' then
   for c_key in select jsonb_object_keys(item#>'{particle,distractor_notes_vi}') loop
    if not ((item->'choices') ? c_key) then raise exception 'INVALID_QUESTION %',item->>'id'; end if;
   end loop;
   for c_key in select jsonb_object_keys(item->'choices') loop
    if c_key<>item->>'correct_option_id' and not ((item#>'{particle,distractor_notes_vi}') ? c_key)
     then raise exception 'INVALID_QUESTION %',item->>'id'; end if;
   end loop;
  end if;
 end loop;
 if exists(select from jsonb_array_elements(doc->'dialogue') d, jsonb_array_elements(d->'terms') t
   where strpos(d->>'ja',t->>'surface')=0 or not exists(
     select from jsonb_array_elements(doc->'vocabulary') v where v->>'sense_id'=t->>'sense_id'))
   then raise exception 'INVALID_REFERENCE'; end if;
end $$;

create or replace function hanami_private.blockers(doc jsonb) returns text[] language plpgsql stable set search_path='' as $$
declare errors text[]:='{}'; line jsonb;
begin
 if doc->>'rights_status' is distinct from 'approved' then errors:=array_append(errors,'Chưa xác nhận quyền sử dụng.'); end if;
 for line in select value from jsonb_array_elements(doc->'dialogue') loop
  if not exists(select 1 from storage.objects o where o.bucket_id='lesson-audio' and o.name=line->>'audio_asset_id'
    and o.metadata->>'mimetype' in ('audio/mpeg','audio/wav') and (o.metadata->>'size')::bigint>0)
    then errors:=array_append(errors,'Thiếu âm thanh ở '||(line->>'id')||'.'); end if;
 end loop;
 for line in select value from jsonb_array_elements(doc->'grammar') loop
  if not (line ?& array['formula','context_vi','note_vi','example_ja','example_vi']) then
    errors:=array_append(errors,'Bổ sung cấu trúc, ngữ cảnh, lưu ý và ví dụ song ngữ cho '||(line->>'id')||'.');
  end if;
 end loop;
 for line in select value from jsonb_array_elements(doc#>'{quiz,questions}') loop
  if line->>'audio_asset_id' is not null and not exists(
    select 1 from storage.objects o where o.bucket_id='lesson-audio' and o.name=line->>'audio_asset_id'
    and o.metadata->>'mimetype' in ('audio/mpeg','audio/wav') and (o.metadata->>'size')::bigint>0)
    then errors:=array_append(errors,'Thiếu âm thanh ở câu '||(line->>'id')||'.'); end if;
  if line->>'image_asset_id' is not null and not exists(
    select 1 from storage.objects o where o.bucket_id='lesson-media' and o.name=line->>'image_asset_id'
    and o.metadata->>'mimetype' in ('image/png','image/webp','image/jpeg') and (o.metadata->>'size')::bigint>0)
    then errors:=array_append(errors,'Thiếu hình ảnh ở câu '||(line->>'id')||'.'); end if;
 end loop;
 return errors;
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
 perform hanami_private.sync_lesson_questions(draft_id);
end $$;

-- 8. Helper to populate lesson attempt items with shuffled option order.
create function hanami_private.populate_lesson_items(p_attempt_id uuid, p_owner_id uuid, p_revision_id uuid) returns void language plpgsql set search_path='' as $$
begin
 perform hanami_private.sync_lesson_questions(p_revision_id);
 insert into hanami_private.attempt_items(
  attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id
 )
 select
  p_attempt_id,p_owner_id,(pos-1)::smallint,qr.id,qr.question_id,qr.choices,
  array(select k from jsonb_object_keys(qr.choices) k order by random()),
  qr.correct_option_id
 from public.lesson_revisions r
 cross join lateral jsonb_array_elements(r.body#>'{quiz,questions}') with ordinality as items(q,pos)
 join hanami_private.question_revisions qr on qr.lesson_revision_id=r.id and qr.question_id=q->>'id'
 where r.id=p_revision_id
 on conflict do nothing;
end $$;

create function hanami_private.mode_source_label(p_mode text, p_config jsonb, p_lesson_title text) returns text language sql immutable set search_path='' as $$
 select case p_mode
  when 'lesson' then coalesce(p_lesson_title,'Bài học')
  when 'quick' then 'Luyện nhanh'
  when 'kana' then case when p_config->>'script'='katakana' then 'Luyện Katakana' else 'Luyện Hiragana' end
  when 'particle' then 'Bài tập trợ từ'
  when 'jlpt' then 'JLPT N5 rút gọn'
  when 'mistake' then 'Luyện lại câu sai'
  else 'Luyện tập'
 end
$$;

-- 9. Upgrade start_lesson (keep 1-arg signature) & add retry_lesson for LES-04.
create or replace function hanami_private.start_lesson(code text) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); chosen uuid; attempt uuid; existing_rev uuid;
begin
 if hanami_private.member_role() is null then raise insufficient_privilege; end if;
 select id into strict chosen from hanami_private.current_lessons where lesson_id=code and published_at is not null order by revision desc limit 1;
 if exists(select from public.attempts a join public.lesson_revisions r on r.id=a.revision_id
 where a.lesson_id=code and a.owner_id=me and a.submitted_at is null and a.mode='lesson' and r.withdrawn_at is not null)
 then raise exception 'WITHDRAWN'; end if;
 insert into public.attempts(owner_id,revision_id,lesson_id,mode) values(me,chosen,code,'lesson')
  on conflict (owner_id,lesson_id) where submitted_at is null do update set lesson_id=excluded.lesson_id
  returning id,revision_id into attempt,existing_rev;
 perform hanami_private.populate_lesson_items(attempt,me,existing_rev);
 return attempt;
end $$;

create function hanami_private.retry_lesson(code text) returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=hanami_private.account_id(); chosen uuid; prev public.attempts; attempt uuid; existing_rev uuid;
begin
 if hanami_private.member_role() is null then raise insufficient_privilege; end if;
 select id into strict chosen from hanami_private.current_lessons where lesson_id=code and published_at is not null order by revision desc limit 1;
 select id,revision_id into attempt,existing_rev from public.attempts where owner_id=me and lesson_id=code and mode='lesson' and submitted_at is null;
 if found then
  perform hanami_private.populate_lesson_items(attempt,me,existing_rev);
  return attempt;
 end if;
 select * into prev from public.attempts
  where owner_id=me and lesson_id=code and mode='lesson' and revision_id=chosen and submitted_at is not null
  order by submitted_at desc limit 1;
 insert into public.attempts(owner_id,revision_id,lesson_id,mode,step,seen_lines,opened_sense)
 values(
  me,chosen,code,'lesson',
  case when prev.id is not null then 3 else 0 end,
  coalesce(prev.seen_lines,'{}'),
  prev.opened_sense
 ) returning id into attempt;
 perform hanami_private.populate_lesson_items(attempt,me,chosen);
 return attempt;
end $$;

-- 10. Core atomic grading helper (reused by both submit_attempt and grade_attempt).
create function hanami_private.finalize_attempt(
 p_attempt public.attempts,
 p_responses jsonb,
 p_request_id text,
 p_payload_hash bytea
) returns jsonb language plpgsql set search_path='' as $$
declare
 me uuid:=p_attempt.owner_id;
 tz text;
 now_utc timestamptz:=now();
 local_day date;
 doc jsonb;
 pass_min integer;
 total_count integer:=0;
 correct_count integer:=0;
 wrong_count integer:=0;
 blank_count integer:=0;
 pct float8;
 mistake_ids text[]:='{}';
 answered_map jsonb:='{}'::jsonb;
 item_row record;
 qr hanami_private.question_revisions;
 m_row hanami_private.mistakes;
 v_outcome text;
 v_is_correct boolean;
 v_next_status text;
 v_next_streak smallint;
 v_before_status text;
 v_before_streak smallint;
 v_src_label text;
 v_completed boolean;
 v_result jsonb;
 v_updates jsonb:='[]'::jsonb;
begin
 select coalesce((select timezone from public.profiles where user_id=me),'Asia/Ho_Chi_Minh') into tz;
 local_day:=(now_utc at time zone tz)::date;
 if p_attempt.mode='lesson' then
  select body into strict doc from public.lesson_revisions
   where id=p_attempt.revision_id and published_at is not null and withdrawn_at is null;
  if (doc->'required_steps' ? 'read_dialogue' and cardinality(p_attempt.seen_lines)<jsonb_array_length(doc->'dialogue'))
   or (doc->'required_steps' ? 'open_word' and p_attempt.opened_sense is null) then
   raise exception 'REQUIRED_STEP';
  end if;
  pass_min:=(doc#>>'{quiz,pass_min_correct}')::integer;
  perform hanami_private.populate_lesson_items(p_attempt.id,me,p_attempt.revision_id);
 end if;
 if p_responses is not null then
  if jsonb_typeof(p_responses) is distinct from 'object' then
   raise exception 'INVALID_ANSWERS';
  end if;
  -- Reject unknown keys or invalid option codes.
  if exists(
   select from jsonb_each(p_responses) e
   left join hanami_private.attempt_items ai
     on ai.attempt_id=p_attempt.id and (ai.question_code=e.key or ai.id::text=e.key)
   where ai.id is null
     or (jsonb_typeof(e.value) is distinct from 'null' and (
      jsonb_typeof(e.value) is distinct from 'string' or not (ai.choices ? (e.value #>> '{}'))
     ))
  ) then
   raise exception 'INVALID_ANSWERS';
  end if;
  update hanami_private.attempt_items ai
   set selected_option_id=case
     when jsonb_typeof(e.value)='null' then null
     else e.value #>> '{}'
   end,
   answer_sequence=ai.answer_sequence+1
   from jsonb_each(p_responses) e
   where ai.attempt_id=p_attempt.id and (ai.question_code=e.key or ai.id::text=e.key);
 end if;

 for item_row in
  select ai.* from hanami_private.attempt_items ai
  where ai.attempt_id=p_attempt.id order by ai.position
 loop
  total_count:=total_count+1;
  if item_row.selected_option_id is null then
   blank_count:=blank_count+1;
   v_outcome:='blank';
   v_is_correct:=false;
   mistake_ids:=array_append(mistake_ids,item_row.question_code);
  elsif item_row.selected_option_id=item_row.correct_option_id then
   correct_count:=correct_count+1;
   v_outcome:='correct';
   v_is_correct:=true;
  else
   wrong_count:=wrong_count+1;
   v_outcome:='wrong';
   v_is_correct:=false;
   mistake_ids:=array_append(mistake_ids,item_row.question_code);
  end if;

  if item_row.selected_option_id is not null then
   answered_map:=answered_map||jsonb_build_object(item_row.question_code,item_row.selected_option_id);
  end if;

  update hanami_private.attempt_items
   set is_correct=v_is_correct,outcome=v_outcome
   where id=item_row.id;

  select * into strict qr from hanami_private.question_revisions where id=item_row.question_revision_id;
  v_src_label:=hanami_private.mode_source_label(p_attempt.mode,p_attempt.config,qr.lesson_title);

  -- Mistake ledger update (ERR-01 & ERR-03).
  select * into m_row from hanami_private.mistakes
   where owner_id=me and question_revision_id=item_row.question_revision_id for update;

  if v_outcome in ('wrong','blank') then
   if not found then
    insert into hanami_private.mistakes(
     owner_id,question_revision_id,wrong_count,status,correct_day_streak,
     last_wrong_at,last_wrong_local_day,last_outcome,last_selected_option_id,
     last_attempt_id,source_mode,source_label,source_lesson_id,created_at,updated_at
    ) values (
     me,item_row.question_revision_id,1,'needs_review',0,
     now_utc,local_day,v_outcome,item_row.selected_option_id,
     p_attempt.id,p_attempt.mode,v_src_label,qr.lesson_id,now_utc,now_utc
    ) returning * into m_row;
    v_before_status:=null;
    v_before_streak:=0;
   else
    v_before_status:=m_row.status;
    v_before_streak:=m_row.correct_day_streak;
    update hanami_private.mistakes set
     wrong_count=hanami_private.mistakes.wrong_count+1,
     status='needs_review',
     correct_day_streak=0,
     last_correct_local_day=null,
     last_wrong_at=now_utc,
     last_wrong_local_day=local_day,
     last_outcome=v_outcome,
     last_selected_option_id=item_row.selected_option_id,
     last_attempt_id=p_attempt.id,
     source_mode=case when p_attempt.mode='mistake' then source_mode else p_attempt.mode end,
     source_label=case when p_attempt.mode='mistake' then source_label else v_src_label end,
     source_lesson_id=case when p_attempt.mode='mistake' then source_lesson_id else qr.lesson_id end,
     updated_at=now_utc
    where id=m_row.id returning * into m_row;
   end if;
   insert into hanami_private.mistake_events(
    owner_id,mistake_id,attempt_id,question_revision_id,outcome,used_hint,
    occurred_at,local_day,before_status,after_status,before_streak,after_streak
   ) values (
    me,m_row.id,p_attempt.id,item_row.question_revision_id,v_outcome,item_row.used_hint,
    now_utc,local_day,v_before_status,m_row.status,v_before_streak,m_row.correct_day_streak
   );
   v_updates:=v_updates||jsonb_build_array(jsonb_build_object(
    'question_code',item_row.question_code,'status',m_row.status,
    'streak',m_row.correct_day_streak,'wrong_count',m_row.wrong_count
   ));
  elsif found then
   -- Correct answer on an existing mistake: apply ERR-03 rules.
   v_before_status:=m_row.status;
   v_before_streak:=m_row.correct_day_streak;
   v_next_status:=m_row.status;
   v_next_streak:=m_row.correct_day_streak;
   if not item_row.used_hint and m_row.status<>'resolved' and (m_row.last_correct_local_day is null or m_row.last_correct_local_day<>local_day) then
    v_next_streak:=least(32767,m_row.correct_day_streak+1)::smallint;
    v_next_status:=case when v_next_streak>=2 then 'resolved' else 'consolidating' end;
    update hanami_private.mistakes set
     status=v_next_status,
     correct_day_streak=v_next_streak,
     last_correct_local_day=local_day,
     updated_at=now_utc
    where id=m_row.id returning * into m_row;
   end if;
   insert into hanami_private.mistake_events(
    owner_id,mistake_id,attempt_id,question_revision_id,outcome,used_hint,
    occurred_at,local_day,before_status,after_status,before_streak,after_streak
   ) values (
    me,m_row.id,p_attempt.id,item_row.question_revision_id,'correct',item_row.used_hint,
    now_utc,local_day,v_before_status,v_next_status,v_before_streak,v_next_streak
   );
   v_updates:=v_updates||jsonb_build_array(jsonb_build_object(
    'question_code',item_row.question_code,'status',v_next_status,
    'streak',v_next_streak,'wrong_count',m_row.wrong_count
   ));
  end if;
 end loop;

 pct:=case when total_count=0 then null else round((correct_count::numeric*100)/total_count,1)::float8 end;
 v_completed:=case
  when p_attempt.mode='lesson' then not (doc->'required_steps' ? 'pass_quiz') or correct_count>=pass_min
  else true
 end;
 v_result:=jsonb_build_object(
  'attempt_id',p_attempt.id,
  'status','submitted',
  'mode',p_attempt.mode,
  'correct',correct_count,
  'wrong',wrong_count,
  'blank',blank_count,
  'total',total_count,
  'percent',pct,
  'pass_min',pass_min,
  'lesson_completed',case when p_attempt.mode='lesson' then to_jsonb(v_completed) else 'null'::jsonb end,
  'mistake_item_ids',to_jsonb(mistake_ids),
  'mistake_updates',v_updates,
  'submitted_at',now_utc,
  'submitted_local_day',local_day
 );

 update public.attempts set
  answers=answered_map,
  score=correct_count,
  completed=v_completed,
  submitted_at=now_utc,
  submitted_local_day=local_day,
  submit_request_id=p_request_id,
  submit_payload_hash=p_payload_hash,
  result=v_result
 where id=p_attempt.id and owner_id=me;

 return v_result;
end $$;

-- 11. Preserve legacy submit_attempt signature while delegating to finalize_attempt.
create or replace function hanami_private.submit_attempt(attempt_id uuid, responses jsonb) returns void language plpgsql security definer set search_path='' as $$
declare a public.attempts; doc jsonb; req_hash bytea;
begin
 if hanami_private.member_role() is null then raise insufficient_privilege; end if;
 select * into strict a from public.attempts
  where id=attempt_id and owner_id=hanami_private.account_id() and submitted_at is null for update;
 if a.mode='lesson' then
  select body into strict doc from public.lesson_revisions where id=a.revision_id;
  if jsonb_typeof(responses) is distinct from 'object' or
   (select count(*) from jsonb_object_keys(responses))<>jsonb_array_length(doc#>'{quiz,questions}') or
   exists(select from jsonb_array_elements(doc#>'{quiz,questions}') q where jsonb_typeof(responses->(q->>'id')) is distinct from 'string'
     or not ((q->'choices') ? (responses->>(q->>'id')))) then raise exception 'INVALID_ANSWERS'; end if;
 end if;
 req_hash:=sha256(convert_to('legacy:'||coalesce(responses,'null'::jsonb)::text,'UTF8'));
 perform hanami_private.finalize_attempt(a,responses,null,req_hash);
end $$;

-- 12. Upgrade read_attempt to expose shuffled options, saved choices, particle, sense_snapshot & history
--     while keeping zero leak before submission.
create or replace function hanami_private.read_attempt(attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select case when r.withdrawn_at is not null or r.published_at is null then '{"removed":true}'::jsonb else
 jsonb_build_object(
  'lesson_id',a.lesson_id,'mode',a.mode,'step',a.step,'positions',a.positions,'version',a.bookmark_version,
  'seen',a.seen_lines,'opened',a.opened_sense,'required',r.body->'required_steps',
  'finished',a.submitted_at is not null,'completed',a.completed,
  'ever_completed',exists(select from public.attempts x where x.owner_id=a.owner_id and x.lesson_id=a.lesson_id and x.completed),
  'title',r.body->>'title_vi','revision',r.revision,'level',r.body->>'level',
  'dialogue',r.body->'dialogue','vocabulary',r.body->'vocabulary','grammar',r.body->'grammar',
  'score',a.score,'pass',r.body#>'{quiz,pass_min_correct}','result',a.result,
  'history',coalesce((select jsonb_agg(jsonb_build_object(
    'id',h.id,'revision',hr.revision,'score',h.score,
    'total',coalesce((h.result->>'total')::int,jsonb_array_length(hr.body#>'{quiz,questions}')),
    'percent',(h.result->>'percent')::float8,
    'completed',h.completed,'submitted_at',h.submitted_at
  ) order by h.submitted_at desc)
  from public.attempts h join public.lesson_revisions hr on hr.id=h.revision_id
  where h.owner_id=a.owner_id and h.lesson_id=a.lesson_id and h.mode='lesson' and h.submitted_at is not null),'[]'::jsonb),
  'questions',coalesce((
   select jsonb_agg(
    jsonb_build_object(
     'id',q->>'id',
     'item_id',ai.id,
     'prompt',q->>'prompt',
     'prompt_ja',q->>'prompt_ja',
     'skill',q->>'skill',
     'image_asset_id',q->>'image_asset_id',
     'audio_asset_id',q->>'audio_asset_id',
     'choices',q->'choices',
     'option_order',coalesce(to_jsonb(ai.option_order),(select jsonb_agg(k) from jsonb_object_keys(q->'choices') k)),
     'selected_option_id',ai.selected_option_id,
     'answer_sequence',coalesce(ai.answer_sequence,0)
    ) || case when a.submitted_at is null then '{}'::jsonb else jsonb_build_object(
     'answer',q->>'correct_option_id',
     'note',q->>'explanation_vi',
     'picked',coalesce(ai.selected_option_id,a.answers->>(q->>'id')),
     'outcome',coalesce(ai.outcome,case
       when coalesce(ai.selected_option_id,a.answers->>(q->>'id')) is null then 'blank'
       when coalesce(ai.selected_option_id,a.answers->>(q->>'id'))=q->>'correct_option_id' then 'correct'
       else 'wrong' end),
     'particle',q->'particle',
     'sense_snapshot',qr.sense_snapshot
    ) end order by pos)
   from jsonb_array_elements(r.body#>'{quiz,questions}') with ordinality as items(q,pos)
   left join hanami_private.question_revisions qr on qr.lesson_revision_id=r.id and qr.question_id=q->>'id'
   left join hanami_private.attempt_items ai on ai.attempt_id=a.id and ai.question_revision_id=qr.id
  ),'[]'::jsonb)
 ) end
 from public.attempts a join public.lesson_revisions r on a.revision_id=r.id
 where a.id=attempt_id and a.owner_id=hanami_private.account_id() and hanami_private.member_role() is not null
$$;

-- 13. Bank count & practice overview RPCs (no answer keys ever exposed).
create function hanami_private.question_bank_count(payload jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 with filtered as (
  select q.id
  from hanami_private.current_questions q
  where hanami_private.member_role() is not null
   and (nullif(payload->>'level','') is null or q.level=payload->>'level')
   and (nullif(payload->>'topic','') is null or q.topic=payload->>'topic')
   and (nullif(payload->>'jlpt_group','') is null or q.jlpt_group=payload->>'jlpt_group')
   and (coalesce(payload->>'mode','quick')<>'particle' or q.particle is not null)
   and (coalesce(payload->>'mode','quick')<>'jlpt' or q.level=coalesce(nullif(payload->>'level',''),'N5'))
 )
 select jsonb_build_object(
  'available',(select count(*)::int from filtered),
  'mode',coalesce(payload->>'mode','quick'),
  'level',nullif(payload->>'level',''),
  'topic',nullif(payload->>'topic',''),
  'jlpt_group',nullif(payload->>'jlpt_group','')
 )
$$;

create function hanami_private.practice_overview() returns jsonb language sql stable security definer set search_path='' as $$
 with me as (select hanami_private.account_id() id),
 bank as (select * from hanami_private.current_questions where (select id from me) is not null)
 select jsonb_build_object(
  'total_questions',(select count(*)::int from bank),
  'particle_count',(select count(*)::int from bank where particle is not null),
  'levels',coalesce((select jsonb_agg(jsonb_build_object('level',lvl,'count',cnt) order by lvl)
   from (select level lvl,count(*)::int cnt from bank group by level) s),'[]'::jsonb),
  'topics',coalesce((select jsonb_agg(jsonb_build_object('topic',tp,'level',lvl,'count',cnt) order by tp,lvl)
   from (select topic tp,level lvl,count(*)::int cnt from bank group by topic,level) s),'[]'::jsonb),
  'jlpt_n5',jsonb_build_object(
   'total',(select count(*)::int from bank where level='N5'),
   'vocab',(select count(*)::int from bank where level='N5' and jlpt_group='vocab'),
   'grammar',(select count(*)::int from bank where level='N5' and jlpt_group='grammar'),
   'reading',(select count(*)::int from bank where level='N5' and jlpt_group='reading'),
   'listening',(select count(*)::int from bank where level='N5' and jlpt_group='listening')
  ),
  'mistakes',jsonb_build_object(
   'needs_review',(select count(*)::int from hanami_private.mistakes m, me where m.owner_id=me.id and m.status='needs_review'),
   'consolidating',(select count(*)::int from hanami_private.mistakes m, me where m.owner_id=me.id and m.status='consolidating'),
   'resolved',(select count(*)::int from hanami_private.mistakes m, me where m.owner_id=me.id and m.status='resolved')
  ),
  'open_attempts',coalesce((select jsonb_agg(jsonb_build_object(
   'id',a.id,'mode',a.mode,'config',a.config,'started_at',a.started_at,
   'total',(select count(*)::int from hanami_private.attempt_items ai where ai.attempt_id=a.id),
   'answered',(select count(*)::int from hanami_private.attempt_items ai where ai.attempt_id=a.id and ai.selected_option_id is not null)
  ) order by a.started_at desc)
  from public.attempts a, me where a.owner_id=me.id and a.mode<>'lesson' and a.submitted_at is null),'[]'::jsonb),
  'recent_attempts',coalesce((select jsonb_agg(jsonb_build_object(
   'id',a.id,'mode',a.mode,'config',a.config,'submitted_at',a.submitted_at,
   'correct',(a.result->>'correct')::int,'total',(a.result->>'total')::int,
   'percent',(a.result->>'percent')::float8
  ) order by a.submitted_at desc)
  from (select r.* from public.attempts r, me where r.owner_id=me.id and r.mode<>'lesson' and r.submitted_at is not null order by r.submitted_at desc limit 10) a),'[]'::jsonb)
 )
 where (select id from me) is not null
$$;

-- 14. Create standalone quiz attempt (quick, kana, particle, jlpt, mistake).
create function hanami_private.create_quiz_attempt(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 v_mode text:=payload->>'mode';
 v_req_id text:=nullif(trim(payload->>'request_id'),'');
 v_count integer:=coalesce((payload->>'count')::integer,5);
 v_allow_fewer boolean:=coalesce((payload->>'allow_fewer')::boolean,false);
 v_level text:=nullif(payload->>'level','');
 v_topic text:=nullif(payload->>'topic','');
 v_group text:=nullif(payload->>'jlpt_group','');
 v_existing uuid;
 v_selected uuid[];
 v_available integer;
 v_attempt_id uuid;
 v_item jsonb;
 v_qrev_id uuid;
 v_pos smallint:=0;
 v_mistake_ids uuid[];
 v_config jsonb:='{}'::jsonb;
begin
 if me is null or hanami_private.member_role() is null then raise insufficient_privilege; end if;
 if v_mode not in ('quick','kana','particle','jlpt','mistake') then raise invalid_parameter_value; end if;

 if v_req_id is not null then
  select id into v_existing from public.attempts where owner_id=me and create_request_id=v_req_id;
  if found then
   return jsonb_build_object('attempt_id',v_existing,'replayed',true);
  end if;
 end if;

 if v_mode='kana' then
  if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(payload->>'issuer','UTF8'))) then
   raise insufficient_privilege;
  end if;
  if jsonb_typeof(payload->'items') is distinct from 'array' or jsonb_array_length(payload->'items') not between 1 and 20 then
   raise invalid_parameter_value;
  end if;
  v_config:=jsonb_build_object(
   'script',coalesce(payload->>'script','hiragana'),
   'direction',coalesce(payload->>'direction','char_to_sound'),
   'rows',coalesce(payload->'rows','[]'::jsonb),
   'requested',v_count
  );
  insert into public.attempts(owner_id,mode,config,create_request_id)
   values(me,'kana',v_config,v_req_id) returning id into v_attempt_id;
  for v_item in select value from jsonb_array_elements(payload->'items') loop
   if jsonb_typeof(v_item->'choices') is distinct from 'object'
    or not ((v_item->'choices') ? (v_item->>'correct_option_id')) then
    raise invalid_parameter_value;
   end if;
   insert into hanami_private.question_revisions(
    source_kind,lesson_revision_id,lesson_id,lesson_title,question_id,revision,
    level,topic,skill,jlpt_group,prompt,prompt_ja,choices,correct_option_id,explanation_vi
   ) values (
    'kana',null,null,'Bảng chữ',v_item->>'question_id',1,
    'N5','Bảng chữ','kana','vocab',
    v_item->>'prompt',v_item->>'prompt_ja',v_item->'choices',
    v_item->>'correct_option_id',v_item->>'explanation_vi'
   ) on conflict (source_kind,question_id,revision) where lesson_revision_id is null
     do update set prompt=excluded.prompt,prompt_ja=excluded.prompt_ja,choices=excluded.choices,
      correct_option_id=excluded.correct_option_id,explanation_vi=excluded.explanation_vi
   returning id into v_qrev_id;

   insert into hanami_private.attempt_items(
    attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id
   ) values (
    v_attempt_id,me,v_pos,v_qrev_id,v_item->>'question_id',v_item->'choices',
    array(select jsonb_array_elements_text(v_item->'option_order')),
    v_item->>'correct_option_id'
   );
   v_pos:=v_pos+1;
  end loop;
  return jsonb_build_object('attempt_id',v_attempt_id,'replayed',false,'total',v_pos);
 end if;

 if v_mode='mistake' then
  if jsonb_typeof(payload->'mistake_ids') is distinct from 'array' or jsonb_array_length(payload->'mistake_ids') not between 1 and 50 then
   raise invalid_parameter_value;
  end if;
  select array_agg(distinct x::uuid) into v_mistake_ids from jsonb_array_elements_text(payload->'mistake_ids') x;
  select array_agg(m.question_revision_id order by m.last_wrong_at desc,m.id) into v_selected
   from hanami_private.mistakes m
   where m.owner_id=me and m.id=any(v_mistake_ids);
  if coalesce(array_length(v_selected,1),0)=0 then
   return jsonb_build_object('error','NO_QUESTIONS','available',0,'requested',array_length(v_mistake_ids,1));
  end if;
  v_config:=jsonb_build_object('mistake_ids',to_jsonb(v_mistake_ids),'requested',array_length(v_selected,1));
 else
  if v_count not between 1 and 20 then raise invalid_parameter_value; end if;
  if v_mode='jlpt' then v_level:=coalesce(v_level,'N5'); end if;
  select count(*)::int into v_available
   from hanami_private.current_questions q
   where (v_level is null or q.level=v_level)
    and (v_topic is null or q.topic=v_topic)
    and (v_group is null or q.jlpt_group=v_group)
    and (v_mode<>'particle' or q.particle is not null);
  if v_available=0 then
   return jsonb_build_object('error','NO_QUESTIONS','available',0,'requested',v_count);
  end if;
  if v_available<v_count and not v_allow_fewer then
   return jsonb_build_object('error','INSUFFICIENT_QUESTIONS','available',v_available,'requested',v_count);
  end if;
  select array_agg(id) into v_selected from (
   select q.id from hanami_private.current_questions q
   where (v_level is null or q.level=v_level)
    and (v_topic is null or q.topic=v_topic)
    and (v_group is null or q.jlpt_group=v_group)
    and (v_mode<>'particle' or q.particle is not null)
   order by random() limit least(v_count,v_available)
  ) picked;
  v_config:=jsonb_build_object(
   'level',v_level,'topic',v_topic,'jlpt_group',v_group,
   'requested',v_count,'actual',array_length(v_selected,1)
  );
 end if;

 insert into public.attempts(owner_id,mode,config,create_request_id)
  values(me,v_mode,v_config,v_req_id) returning id into v_attempt_id;

 for v_qrev_id in select unnest(v_selected) loop
  insert into hanami_private.attempt_items(
   attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id
  )
  select
   v_attempt_id,me,v_pos,qr.id,qr.question_id,qr.choices,
   array(select k from jsonb_object_keys(qr.choices) k order by random()),
   qr.correct_option_id
  from hanami_private.question_revisions qr where qr.id=v_qrev_id;
  v_pos:=v_pos+1;
 end loop;

 return jsonb_build_object('attempt_id',v_attempt_id,'replayed',false,'total',v_pos);
end $$;

-- 15. Read any owned quiz attempt (never leaks answers/keys/particle before submit).
create function hanami_private.read_quiz_attempt(attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'id',a.id,
  'mode',a.mode,
  'config',a.config,
  'lesson_id',a.lesson_id,
  'finished',a.submitted_at is not null,
  'started_at',a.started_at,
  'submitted_at',a.submitted_at,
  'timezone',coalesce(p.timezone,'Asia/Ho_Chi_Minh'),
  'result',a.result,
  'items',coalesce((
   select jsonb_agg(
    jsonb_build_object(
     'item_id',ai.id,
     'position',ai.position,
     'question_code',ai.question_code,
     'level',qr.level,
     'topic',qr.topic,
     'skill',qr.skill,
     'jlpt_group',qr.jlpt_group,
     'source_label',hanami_private.mode_source_label(a.mode,a.config,qr.lesson_title),
     'lesson_id',qr.lesson_id,
     'prompt',qr.prompt,
     'prompt_ja',qr.prompt_ja,
     'image_asset_id',qr.image_asset_id,
     'audio_asset_id',qr.audio_asset_id,
     'choices',ai.choices,
     'option_order',to_jsonb(ai.option_order),
     'selected_option_id',ai.selected_option_id,
     'answer_sequence',ai.answer_sequence,
     'has_linked_vocab',qr.sense_snapshot is not null
    ) || case when a.submitted_at is null then '{}'::jsonb else jsonb_build_object(
     'correct_option_id',ai.correct_option_id,
     'explanation_vi',qr.explanation_vi,
     'outcome',ai.outcome,
     'is_correct',ai.is_correct,
     'particle',qr.particle,
     'sense_snapshot',qr.sense_snapshot
    ) end order by ai.position)
   from hanami_private.attempt_items ai
   join hanami_private.question_revisions qr on qr.id=ai.question_revision_id
   where ai.attempt_id=a.id
  ),'[]'::jsonb)
 )
 from public.attempts a
 left join public.profiles p on p.user_id=a.owner_id
 where a.id=attempt_id and a.owner_id=hanami_private.account_id() and hanami_private.member_role() is not null
$$;

-- 16. Save latest draft answer with sequence guard & submit lock.
create function hanami_private.save_attempt_answer(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 v_attempt_id uuid:=(payload->>'attempt_id')::uuid;
 v_item_id uuid:=(payload->>'item_id')::uuid;
 v_option text:=nullif(payload->>'option_id','');
 v_seq integer:=(payload->>'sequence')::integer;
 a public.attempts;
 ai hanami_private.attempt_items;
begin
 if me is null or hanami_private.member_role() is null then raise insufficient_privilege; end if;
 if v_seq is null or v_seq<1 then raise invalid_parameter_value; end if;
 select * into strict a from public.attempts where id=v_attempt_id and owner_id=me for update;
 if a.submitted_at is not null then
  return jsonb_build_object('conflict','locked','message_vi','Lượt làm đã nộp và không thể thay đổi.');
 end if;
 select * into strict ai from hanami_private.attempt_items where id=v_item_id and attempt_id=a.id and owner_id=me for update;
 if v_option is not null and not (ai.choices ? v_option) then
  raise invalid_parameter_value;
 end if;
 if v_seq<=ai.answer_sequence then
  return jsonb_build_object(
   'conflict','stale_sequence',
   'current_sequence',ai.answer_sequence,
   'selected_option_id',ai.selected_option_id
  );
 end if;
 update hanami_private.attempt_items set selected_option_id=v_option,answer_sequence=v_seq where id=ai.id;
 return jsonb_build_object('saved',true,'item_id',ai.id,'option_id',v_option,'sequence',v_seq);
end $$;

-- 17. Idempotent, single-transaction server grading RPC (QUI-03, LES-04, ERR-01, ERR-03).
create function hanami_private.grade_attempt(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 v_attempt_id uuid:=(payload->>'attempt_id')::uuid;
 v_req_id text:=trim(coalesce(payload->>'request_id',''));
 v_answers jsonb:=payload->'answers';
 v_hash bytea;
 a public.attempts;
 v_res jsonb;
begin
 if me is null or hanami_private.member_role() is null then raise insufficient_privilege; end if;
 if length(v_req_id) not between 1 and 100 then raise invalid_parameter_value; end if;
 select * into strict a from public.attempts where id=v_attempt_id and owner_id=me for update;
 v_hash:=sha256(convert_to(v_req_id||':'||coalesce(v_answers,'null'::jsonb)::text,'UTF8'));
 if a.submitted_at is not null then
  if a.submit_request_id=v_req_id and a.submit_payload_hash=v_hash then
   return jsonb_build_object('replayed',true,'result',a.result);
  end if;
  return jsonb_build_object(
   'conflict',case when a.submit_request_id=v_req_id then 'payload_mismatch' else 'already_submitted' end,
   'result',a.result
  );
 end if;
 v_res:=hanami_private.finalize_attempt(a,v_answers,v_req_id,v_hash);
 return jsonb_build_object('replayed',false,'result',v_res);
end $$;

-- 18. Mistake Book listing RPC (ERR-01, ERR-02, ERR-03).
create function hanami_private.list_mistakes(payload jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 with me as (
  select p.user_id,p.timezone from public.profiles p where p.user_id=hanami_private.account_id()
 ), filtered as (
  select m.*,qr.question_id,qr.level,qr.topic,qr.skill,qr.jlpt_group,qr.prompt,qr.prompt_ja,
   qr.image_asset_id,qr.audio_asset_id,qr.choices,qr.correct_option_id,qr.explanation_vi,
   qr.particle,qr.sense_snapshot,
   (select n.id from hanami_private.notes n
     where n.owner_id=m.owner_id and qr.sense_snapshot is not null and n.sense_id=qr.sense_snapshot->>'sense_id'
     limit 1) saved_note_id
  from hanami_private.mistakes m
  join me on m.owner_id=me.user_id
  join hanami_private.question_revisions qr on qr.id=m.question_revision_id
  where (nullif(payload->>'status','') is null or m.status=payload->>'status')
   and (nullif(payload->>'skill','') is null or qr.skill=payload->>'skill')
   and (nullif(payload->>'source_mode','') is null or m.source_mode=payload->>'source_mode')
 ), paged as (
  select * from filtered order by last_wrong_at desc,id
  limit greatest(1,least(100,coalesce((payload->>'limit')::int,30)))
  offset greatest(0,coalesce((payload->>'offset')::int,0))
 )
 select jsonb_build_object(
  'timezone',(select timezone from me),
  'total',(select count(*)::int from filtered),
  'counts',jsonb_build_object(
   'needs_review',(select count(*)::int from hanami_private.mistakes m,me where m.owner_id=me.user_id and m.status='needs_review'),
   'consolidating',(select count(*)::int from hanami_private.mistakes m,me where m.owner_id=me.user_id and m.status='consolidating'),
   'resolved',(select count(*)::int from hanami_private.mistakes m,me where m.owner_id=me.user_id and m.status='resolved')
  ),
  'skills',coalesce((select jsonb_agg(distinct qr.skill order by qr.skill)
   from hanami_private.mistakes m
   join me on m.owner_id=me.user_id
   join hanami_private.question_revisions qr on qr.id=m.question_revision_id),'[]'::jsonb),
  'items',coalesce((select jsonb_agg(jsonb_build_object(
   'id',p.id,'question_code',p.question_id,'level',p.level,'topic',p.topic,'skill',p.skill,
   'jlpt_group',p.jlpt_group,'prompt',p.prompt,'prompt_ja',p.prompt_ja,
   'image_asset_id',p.image_asset_id,'audio_asset_id',p.audio_asset_id,
   'choices',p.choices,'correct_option_id',p.correct_option_id,'explanation_vi',p.explanation_vi,
   'particle',p.particle,'sense_snapshot',p.sense_snapshot,'saved_note_id',p.saved_note_id,
   'wrong_count',p.wrong_count,'status',p.status,'correct_day_streak',p.correct_day_streak,
   'last_correct_local_day',p.last_correct_local_day,'last_wrong_at',p.last_wrong_at,
   'last_wrong_local_day',p.last_wrong_local_day,'last_outcome',p.last_outcome,
   'last_selected_option_id',p.last_selected_option_id,'last_attempt_id',p.last_attempt_id,
   'source_mode',p.source_mode,'source_label',p.source_label,'source_lesson_id',p.source_lesson_id
  ) order by p.last_wrong_at desc,p.id) from paged p),'[]'::jsonb)
 )
 where exists(select from me)
$$;

-- 19. Lock down private functions and expose public invoker wrappers to anon.
revoke all on function
 hanami_private.media_visible(text),
 hanami_private.infer_jlpt_group(text,text),
 hanami_private.sync_lesson_questions(uuid),
 hanami_private.populate_lesson_items(uuid,uuid,uuid),
 hanami_private.mode_source_label(text,jsonb,text),
 hanami_private.finalize_attempt(public.attempts,jsonb,text,bytea)
 from public,anon,authenticated;
grant execute on function hanami_private.media_visible(text) to anon;

create function public.practice_overview() returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.practice_overview()
$$;
create function public.question_bank_count(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.question_bank_count(payload)
$$;
create function public.create_quiz_attempt(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.create_quiz_attempt(payload)
$$;
create function public.read_quiz_attempt(attempt_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.read_quiz_attempt(attempt_id)
$$;
create function public.save_attempt_answer(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.save_attempt_answer(payload)
$$;
create function public.grade_attempt(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.grade_attempt(payload)
$$;
create function public.list_mistakes(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.list_mistakes(payload)
$$;
create function public.retry_lesson(code text) returns uuid language sql security invoker set search_path='' as $$
 select hanami_private.retry_lesson(code)
$$;

revoke all on function
 public.practice_overview(),hanami_private.practice_overview(),
 public.question_bank_count(jsonb),hanami_private.question_bank_count(jsonb),
 public.create_quiz_attempt(jsonb),hanami_private.create_quiz_attempt(jsonb),
 public.read_quiz_attempt(uuid),hanami_private.read_quiz_attempt(uuid),
 public.save_attempt_answer(jsonb),hanami_private.save_attempt_answer(jsonb),
 public.grade_attempt(jsonb),hanami_private.grade_attempt(jsonb),
 public.list_mistakes(jsonb),hanami_private.list_mistakes(jsonb),
 public.retry_lesson(text),hanami_private.retry_lesson(text)
 from public,anon,authenticated;

grant execute on function
 public.practice_overview(),hanami_private.practice_overview(),
 public.question_bank_count(jsonb),hanami_private.question_bank_count(jsonb),
 public.create_quiz_attempt(jsonb),hanami_private.create_quiz_attempt(jsonb),
 public.read_quiz_attempt(uuid),hanami_private.read_quiz_attempt(uuid),
 public.save_attempt_answer(jsonb),hanami_private.save_attempt_answer(jsonb),
 public.grade_attempt(jsonb),hanami_private.grade_attempt(jsonb),
 public.list_mistakes(jsonb),hanami_private.list_mistakes(jsonb),
 public.retry_lesson(text),hanami_private.retry_lesson(text)
 to anon;
