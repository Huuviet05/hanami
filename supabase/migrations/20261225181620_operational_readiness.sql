-- P0/E. Operational readiness: real Today dashboard, skill analytics, content reports,
-- revision corrections/withdrawal audit log, sanitized incident monitoring, account deletion saga,
-- backup/restore verification tracking and missing FK/analytics indexes.
-- Never edit prior migrations. Keeps full compatibility with P0/A-D RPC signatures and RLS.

-- 1. Covering indexes for foreign keys and analytics/dashboard queries.
create index if not exists attempt_items_qrev_idx on hanami_private.attempt_items(question_revision_id);
create index if not exists mistakes_qrev_idx on hanami_private.mistakes(question_revision_id);
create index if not exists mistakes_last_attempt_idx on hanami_private.mistakes(last_attempt_id) where last_attempt_id is not null;
create index if not exists mistake_events_attempt_idx on hanami_private.mistake_events(attempt_id);
create index if not exists mistake_events_qrev_idx on hanami_private.mistake_events(question_revision_id);
create index if not exists cards_owner_note_idx on public.cards(owner_id,note_id) where note_id is not null;
create index if not exists attempts_owner_local_day on public.attempts(owner_id,submitted_local_day desc) where submitted_at is not null;
create index if not exists review_log_owner_day on hanami_private.review_log(owner_id,local_day desc);

-- 2. Extend existing tables cleanly.
alter table public.attempts
 add column is_retry boolean not null default false,
 add column technical_error boolean not null default false,
 add column technical_error_code text check(technical_error_code is null or length(technical_error_code) between 1 and 80);

alter table public.lesson_revisions
 add column withdrawn_by uuid references hanami_private.accounts(id) on delete set null,
 add column withdrawal_mode text check(withdrawal_mode in ('hide','purge')),
 add column withdrawal_reason text check(withdrawal_reason is null or length(trim(withdrawal_reason)) between 1 and 1000);

alter table hanami_private.question_revisions
 add column cancelled_at timestamptz,
 add column withdrawn_at timestamptz,
 add column withdrawal_mode text check(withdrawal_mode in ('hide','purge')),
 add column withdrawal_reason text check(withdrawal_reason is null or length(trim(withdrawal_reason)) between 1 and 1000);

alter table hanami_private.accounts
 add column deletion_requested_at timestamptz,
 add column deleted_at timestamptz;

create or replace view hanami_private.current_questions with (security_invoker=true) as
 select q.*
 from hanami_private.question_revisions q
 join hanami_private.current_lessons l on l.id=q.lesson_revision_id
 where q.source_kind='lesson' and q.withdrawn_at is null and q.cancelled_at is null;
revoke all on hanami_private.current_questions from public,anon,authenticated;

-- 3. New internal operational tables (all RLS enabled, direct grants revoked).
create table hanami_private.content_reports(
 id uuid primary key default gen_random_uuid(),
 report_code text unique not null,
 reporter_hash bytea not null check(octet_length(reporter_hash)=32),
 content_type text not null check(content_type in ('lesson','dialogue','vocabulary','grammar','question','explanation','image','audio')),
 content_id text not null check(length(trim(content_id)) between 1 and 160),
 lesson_id text,
 lesson_revision_id uuid references public.lesson_revisions(id) on delete set null,
 question_revision_id uuid references hanami_private.question_revisions(id) on delete set null,
 content_version integer not null default 1 check(content_version>=1),
 reason text not null check(reason in ('typo','wrong_reading','wrong_meaning','wrong_grammar','wrong_answer','wrong_explanation','audio_broken','image_broken','other')),
 description text check(description is null or length(description)<=1000),
 status text not null default 'open' check(status in ('open','triaged','resolved','dismissed')),
 category text check(category is null or length(trim(category)) between 1 and 80),
 resolution_note text check(resolution_note is null or length(resolution_note)<=1000),
 handled_by uuid references hanami_private.accounts(id) on delete set null,
 handled_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index content_reports_status_idx on hanami_private.content_reports(status,created_at desc);
create index content_reports_rev_idx on hanami_private.content_reports(lesson_revision_id) where lesson_revision_id is not null;
create index content_reports_dedupe_idx on hanami_private.content_reports(reporter_hash,content_type,content_id,content_version,reason,created_at desc);
alter table hanami_private.content_reports enable row level security;
revoke all on hanami_private.content_reports from public,anon,authenticated;

create table hanami_private.content_audit_log(
 id uuid primary key default gen_random_uuid(),
 target_type text not null check(target_type in ('lesson_revision','question_revision')),
 target_id uuid not null,
 lesson_id text,
 revision integer,
 action text not null check(action in ('publish','hide','purge','create_correction','cancel_question')),
 reason text check(reason is null or length(reason)<=1000),
 actor_id uuid references hanami_private.accounts(id) on delete set null,
 occurred_at timestamptz not null default now()
);
create index content_audit_lesson_idx on hanami_private.content_audit_log(lesson_id,occurred_at desc);
create index content_audit_target_idx on hanami_private.content_audit_log(target_id,occurred_at desc);
alter table hanami_private.content_audit_log enable row level security;
revoke all on hanami_private.content_audit_log from public,anon,authenticated;

create table hanami_private.ops_incidents(
 id uuid primary key default gen_random_uuid(),
 incident_code text unique not null,
 category text not null check(category in ('auth','session','audio','content','review','progress','quiz','deletion','backup','sync')),
 operation text not null check(length(trim(operation)) between 1 and 80),
 severity text not null check(severity in ('info','warn','error','critical')),
 http_status integer,
 error_code text check(error_code is null or length(error_code) between 1 and 80),
 safe_meta jsonb not null default '{}',
 occurred_at timestamptz not null default now(),
 acknowledged_at timestamptz,
 acknowledged_by uuid references hanami_private.accounts(id) on delete set null
);
create index ops_incidents_time_idx on hanami_private.ops_incidents(occurred_at desc);
create index ops_incidents_cat_idx on hanami_private.ops_incidents(category,severity,occurred_at desc);
alter table hanami_private.ops_incidents enable row level security;
revoke all on hanami_private.ops_incidents from public,anon,authenticated;

create table hanami_private.ops_counters(
 bucket_hour timestamptz not null,
 category text not null check(category in ('auth','session','audio','content','review','progress','quiz','deletion','backup','sync')),
 operation text not null check(length(trim(operation)) between 1 and 80),
 total_count bigint not null default 0 check(total_count>=0),
 error_count bigint not null default 0 check(error_count>=0),
 primary key(bucket_hour,category,operation)
);
alter table hanami_private.ops_counters enable row level security;
revoke all on hanami_private.ops_counters from public,anon,authenticated;

create table hanami_private.deletion_requests(
 id uuid primary key default gen_random_uuid(),
 tracking_code text unique not null,
 account_id uuid not null,
 firebase_uid_hash bytea unique not null check(octet_length(firebase_uid_hash)=32),
 status text not null default 'sessions_revoked' check(status in ('sessions_revoked','db_purged','completed','failed')),
 sessions_revoked_at timestamptz not null default now(),
 supabase_purged_at timestamptz,
 storage_cleaned_at timestamptz,
 firebase_deleted_at timestamptz,
 active_purge_deadline_at timestamptz not null default (now()+interval '7 days'),
 backup_expiry_at timestamptz not null default (now()+interval '30 days'),
 attempts integer not null default 0 check(attempts>=0),
 last_error_code text check(last_error_code is null or length(last_error_code) between 1 and 80),
 created_at timestamptz not null default now(),
 completed_at timestamptz
);
create index deletion_requests_status_idx on hanami_private.deletion_requests(status,created_at desc);
alter table hanami_private.deletion_requests enable row level security;
revoke all on hanami_private.deletion_requests from public,anon,authenticated;

create table hanami_private.backup_runs(
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('database','storage','full')),
 status text not null check(status in ('running','succeeded','failed','verified')),
 started_at timestamptz not null default now(),
 finished_at timestamptz,
 storage_target text check(storage_target is null or length(storage_target)<=240),
 checksum_sha256 text check(checksum_sha256 is null or checksum_sha256 ~ '^[a-f0-9]{64}$'),
 size_bytes bigint check(size_bytes is null or size_bytes>=0),
 row_counts jsonb not null default '{}',
 restore_verified_at timestamptz,
 error_summary text check(error_summary is null or length(error_summary)<=400),
 created_by text not null default 'manual' check(length(trim(created_by)) between 1 and 80)
);
create index backup_runs_started_idx on hanami_private.backup_runs(started_at desc);
alter table hanami_private.backup_runs enable row level security;
revoke all on hanami_private.backup_runs from public,anon,authenticated;

-- 4. Guard sessions and login issuance against accounts pending deletion / tombstoned.
create or replace function hanami_private.account_id() returns uuid language sql stable security definer set search_path='' as $$
 select s.account_id
 from hanami_private.sessions s
 join hanami_private.accounts a on a.id=s.account_id
 where s.token_hash=hanami_private.session_hash()
  and s.expires_at>now()
  and a.deletion_requested_at is null
  and a.deleted_at is null
$$;

create or replace function hanami_private.issue_session(issuer text, subject text, address text) returns text language plpgsql security definer set search_path='' as $$
declare actor uuid; token text; subj_hash bytea;
begin
 if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(issuer,'UTF8'))) then
  raise insufficient_privilege;
 end if;
 subj_hash:=sha256(convert_to(subject,'UTF8'));
 if exists(select from hanami_private.deletion_requests where firebase_uid_hash=subj_hash)
  or exists(select from hanami_private.accounts where firebase_uid=subject and (deletion_requested_at is not null or deleted_at is not null)) then
  raise exception 'ACCOUNT_DELETED';
 end if;
 insert into hanami_private.accounts(firebase_uid,email) values(subject,address)
  on conflict (firebase_uid) do update set email=excluded.email returning id into actor;
 delete from hanami_private.sessions where expires_at<=now();
 token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into hanami_private.sessions(token_hash,account_id) values(sha256(convert_to(token,'UTF8')),actor);
 return token;
end $$;

-- 5. Update publish_lesson (audit log), retry_lesson (is_retry), create_quiz_attempt (is_retry + exclude withdrawn).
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
 insert into hanami_private.content_audit_log(target_type,target_id,lesson_id,revision,action,reason,actor_id)
 values('lesson_revision',draft.id,draft.lesson_id,draft.revision,'publish','Duyệt và xuất bản phiên bản mới',hanami_private.account_id());
end $$;

create or replace function hanami_private.retry_lesson(code text) returns uuid language plpgsql security definer set search_path='' as $$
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
 insert into public.attempts(owner_id,revision_id,lesson_id,mode,step,seen_lines,opened_sense,is_retry)
 values(
  me,chosen,code,'lesson',
  case when prev.id is not null then 3 else 0 end,
  coalesce(prev.seen_lines,'{}'),
  prev.opened_sense,
  prev.id is not null
 ) returning id into attempt;
 perform hanami_private.populate_lesson_items(attempt,me,chosen);
 return attempt;
end $$;

create or replace function hanami_private.create_quiz_attempt(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
  insert into public.attempts(owner_id,mode,config,create_request_id,is_retry)
   values(me,'kana',v_config,v_req_id,false) returning id into v_attempt_id;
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
   join hanami_private.question_revisions qr on qr.id=m.question_revision_id
   where m.owner_id=me and m.id=any(v_mistake_ids)
    and qr.withdrawn_at is null and qr.cancelled_at is null;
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

 insert into public.attempts(owner_id,mode,config,create_request_id,is_retry)
  values(me,v_mode,v_config,v_req_id,v_mode='mistake') returning id into v_attempt_id;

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

-- 6. Handle purged content gracefully in read_attempt, read_quiz_attempt, list_mistakes and deck_library.
create or replace function hanami_private.read_attempt(attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select case when r.withdrawn_at is not null or r.published_at is null then
  jsonb_build_object(
   'removed',true,
   'withdrawal_mode',r.withdrawal_mode,
   'removed_notice_vi',case when r.withdrawal_mode='purge'
     then 'Nội dung học liệu này đã được gỡ hoàn toàn khỏi hệ thống. Điểm số đã chốt trước đó vẫn được bảo lưu.'
     else 'Phiên bản học liệu này đã tạm ẩn để chỉnh sửa.' end,
   'finished',a.submitted_at is not null,
   'completed',a.completed,
   'score',a.score,
   'revision',r.revision
  )
 else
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
     'prompt',case when qr.withdrawal_mode='purge' then 'Câu hỏi này đã được gỡ khỏi hệ thống.' else q->>'prompt' end,
     'prompt_ja',case when qr.withdrawal_mode='purge' then null else q->>'prompt_ja' end,
     'skill',q->>'skill',
     'image_asset_id',case when qr.withdrawal_mode='purge' then null else q->>'image_asset_id' end,
     'audio_asset_id',case when qr.withdrawal_mode='purge' then null else q->>'audio_asset_id' end,
     'choices',case when qr.withdrawal_mode='purge' then '{}'::jsonb else q->'choices' end,
     'option_order',case when qr.withdrawal_mode='purge' then '[]'::jsonb else coalesce(to_jsonb(ai.option_order),(select jsonb_agg(k) from jsonb_object_keys(q->'choices') k)) end,
     'selected_option_id',ai.selected_option_id,
     'answer_sequence',coalesce(ai.answer_sequence,0),
     'removed',qr.withdrawal_mode='purge'
    ) || case when a.submitted_at is null then '{}'::jsonb else jsonb_build_object(
     'answer',case when qr.withdrawal_mode='purge' then null else q->>'correct_option_id' end,
     'note',case when qr.withdrawal_mode='purge' then 'Nội dung lời giải đã được gỡ bỏ.' else q->>'explanation_vi' end,
     'picked',coalesce(ai.selected_option_id,a.answers->>(q->>'id')),
     'outcome',coalesce(ai.outcome,case
       when coalesce(ai.selected_option_id,a.answers->>(q->>'id')) is null then 'blank'
       when coalesce(ai.selected_option_id,a.answers->>(q->>'id'))=q->>'correct_option_id' then 'correct'
       else 'wrong' end),
     'particle',case when qr.withdrawal_mode='purge' then null else q->'particle' end,
     'sense_snapshot',case when qr.withdrawal_mode='purge' then null else qr.sense_snapshot end
    ) end order by pos)
   from jsonb_array_elements(r.body#>'{quiz,questions}') with ordinality as items(q,pos)
   left join hanami_private.question_revisions qr on qr.lesson_revision_id=r.id and qr.question_id=q->>'id'
   left join hanami_private.attempt_items ai on ai.attempt_id=a.id and ai.question_revision_id=qr.id
  ),'[]'::jsonb)
 ) end
 from public.attempts a join public.lesson_revisions r on a.revision_id=r.id
 where a.id=attempt_id and a.owner_id=hanami_private.account_id() and hanami_private.member_role() is not null
$$;

create or replace function hanami_private.read_quiz_attempt(attempt_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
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
     'lesson_revision_id',qr.lesson_revision_id,
     'question_revision_id',qr.id,
     'content_version',qr.revision,
     'removed',qr.withdrawal_mode='purge',
     'prompt',case when qr.withdrawal_mode='purge' then 'Câu hỏi này đã được gỡ hoàn toàn khỏi hệ thống.' else qr.prompt end,
     'prompt_ja',case when qr.withdrawal_mode='purge' then null else qr.prompt_ja end,
     'image_asset_id',case when qr.withdrawal_mode='purge' then null else qr.image_asset_id end,
     'audio_asset_id',case when qr.withdrawal_mode='purge' then null else qr.audio_asset_id end,
     'choices',case when qr.withdrawal_mode='purge' then '{}'::jsonb else ai.choices end,
     'option_order',case when qr.withdrawal_mode='purge' then '[]'::jsonb else to_jsonb(ai.option_order) end,
     'selected_option_id',ai.selected_option_id,
     'answer_sequence',ai.answer_sequence,
     'has_linked_vocab',qr.withdrawal_mode is distinct from 'purge' and qr.sense_snapshot is not null
    ) || case when a.submitted_at is null then '{}'::jsonb else jsonb_build_object(
     'correct_option_id',case when qr.withdrawal_mode='purge' then null else ai.correct_option_id end,
     'explanation_vi',case when qr.withdrawal_mode='purge' then 'Nội dung lời giải đã được gỡ bỏ.' else qr.explanation_vi end,
     'outcome',ai.outcome,
     'is_correct',ai.is_correct,
     'particle',case when qr.withdrawal_mode='purge' then null else qr.particle end,
     'sense_snapshot',case when qr.withdrawal_mode='purge' then null else qr.sense_snapshot end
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

create or replace function hanami_private.list_mistakes(payload jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 with me as (
  select p.user_id,p.timezone from public.profiles p where p.user_id=hanami_private.account_id()
 ), filtered as (
  select m.*,qr.question_id,qr.level,qr.topic,qr.skill,qr.jlpt_group,qr.prompt,qr.prompt_ja,
   qr.image_asset_id,qr.audio_asset_id,qr.choices,qr.correct_option_id,qr.explanation_vi,
   qr.particle,qr.sense_snapshot,qr.lesson_revision_id,qr.revision as content_version,
   qr.withdrawn_at,qr.withdrawal_mode,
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
   'jlpt_group',p.jlpt_group,'lesson_revision_id',p.lesson_revision_id,'content_version',p.content_version,
   'removed',p.withdrawal_mode='purge','withdrawn',p.withdrawn_at is not null,
   'prompt',case when p.withdrawal_mode='purge' then 'Câu hỏi này đã được gỡ hoàn toàn khỏi hệ thống.' else p.prompt end,
   'prompt_ja',case when p.withdrawal_mode='purge' then null else p.prompt_ja end,
   'image_asset_id',case when p.withdrawal_mode='purge' then null else p.image_asset_id end,
   'audio_asset_id',case when p.withdrawal_mode='purge' then null else p.audio_asset_id end,
   'choices',case when p.withdrawal_mode='purge' then '{}'::jsonb else p.choices end,
   'correct_option_id',case when p.withdrawal_mode='purge' then '' else p.correct_option_id end,
   'explanation_vi',case when p.withdrawal_mode='purge' then 'Nội dung câu hỏi và lời giải đã được gỡ bỏ.' else p.explanation_vi end,
   'particle',case when p.withdrawal_mode='purge' then null else p.particle end,
   'sense_snapshot',case when p.withdrawal_mode='purge' then null else p.sense_snapshot end,
   'saved_note_id',p.saved_note_id,
   'wrong_count',p.wrong_count,'status',p.status,'correct_day_streak',p.correct_day_streak,
   'last_correct_local_day',p.last_correct_local_day,'last_wrong_at',p.last_wrong_at,
   'last_wrong_local_day',p.last_wrong_local_day,'last_outcome',p.last_outcome,
   'last_selected_option_id',p.last_selected_option_id,'last_attempt_id',p.last_attempt_id,
   'source_mode',p.source_mode,'source_label',p.source_label,'source_lesson_id',p.source_lesson_id
  ) order by p.last_wrong_at desc,p.id) from paged p),'[]'::jsonb)
 )
 where exists(select from me)
$$;

create or replace function hanami_private.deck_library() returns jsonb language sql stable security definer set search_path='' as $$
 with purged_lessons as (
  select distinct r.lesson_id
  from public.lesson_revisions r
  where r.withdrawal_mode='purge'
   and not exists(select from hanami_private.current_lessons cl where cl.lesson_id=r.lesson_id)
 )
 select jsonb_build_object(
  'decks',coalesce((select jsonb_agg(to_jsonb(d)-'owner_id' order by is_default desc,name)
   from hanami_private.decks d where owner_id=p.user_id),'[]'),
  'notes',coalesce((select jsonb_agg(jsonb_build_object(
   'id',n.id,'deck',n.deck_id,'surface',n.surface,'reading',n.reading,'gloss',n.gloss,
   'examples',case when pl.lesson_id is not null then '[]'::jsonb else n.examples end,
   'source',case when pl.lesson_id is not null then null else n.source end,
   'source_removed',pl.lesson_id is not null,
   'question_sources',case when pl.lesson_id is not null then '[]'::jsonb else n.question_sources end,
   'cards',(select jsonb_agg(jsonb_build_object('direction',direction,
    'state',state,'due_at',due_at,'version',version) order by direction) from public.cards c where c.note_id=n.id)
  ) order by n.created_at desc,n.id)
  from hanami_private.notes n
  left join purged_lessons pl on pl.lesson_id=n.source
  where n.owner_id=p.user_id),'[]'),
  'timezone',timezone,'limit',daily_new_limit
 )
 from public.profiles p where user_id=(select hanami_private.account_id())
$$;

-- 7. PLN-01 & PLN-05: Unified Today Dashboard RPC (real data, single query).
create function hanami_private.today_dashboard() returns jsonb language sql stable security definer set search_path='' as $$
 with me as (
  select p.user_id,p.target_level,p.daily_minutes,p.timezone,p.daily_new_limit,
   p.furigana,p.romaji,p.font_scale,
   case when p.target_level='beginner' then 'N5' else p.target_level end as target_jlpt,
   (now() at time zone p.timezone)::date as local_today
  from public.profiles p
  where p.user_id=hanami_private.account_id()
 ),
 days as (
  select gs as offset_days,
   (me.local_today - gs) as local_day,
   ((me.local_today - gs)::timestamp at time zone me.timezone) as start_utc,
   (((me.local_today - gs) + 1)::timestamp at time zone me.timezone) as end_utc
  from me, generate_series(6,0,-1) gs
 ),
 day_secs as (
  select d.local_day,d.offset_days,
   coalesce((
    select sum(extract(epoch from upper(p)-lower(p)))::int
    from (
     select unnest(range_agg(span*tstzrange(d.start_utc,least(d.end_utc,now()),'[)'))) as p
     from hanami_private.active_days ad, me, lateral unnest(ad.spans) span
     where ad.account_id=me.user_id
      and ad.day_utc between (d.start_utc at time zone 'UTC')::date - 1 and (d.end_utc at time zone 'UTC')::date + 1
    ) sliced
   ),0) as seconds
  from days d
 ),
 streak_calc as (
  select coalesce((
   with hist as (
    select ds.local_day,ds.seconds,
     (select max(local_day) from day_secs where seconds>0) as latest_day
    from day_secs ds
   ),
   ordered as (
    select local_day,seconds,latest_day,
     row_number() over(order by local_day desc) as rn
    from hist, me
    where latest_day is not null and latest_day>=me.local_today-1 and local_day<=latest_day
   )
   select count(*)::int from ordered o
   where not exists(select from ordered o2 where o2.rn<=o.rn and o2.seconds<=0)
  ),0) as streak_days
 ),
 card_stats as (
  select
   count(*) filter (where c.id is not null and d.id is not null and not d.archived and c.state<>'new' and c.due_at<=now())::int as due_review,
   count(*) filter (where c.id is not null and d.id is not null and not d.archived and c.state='new')::int as new_pool,
   (select min(c2.due_at) from public.cards c2
    join hanami_private.notes n2 on n2.id=c2.note_id
    join hanami_private.decks d2 on d2.id=n2.deck_id
    where c2.owner_id=me.user_id and not d2.archived and c2.state<>'new' and c2.due_at>now()) as next_due_at,
   hanami_private.new_used(me.user_id,me.local_today) as new_used_today
  from me
  left join public.cards c on c.owner_id=me.user_id and c.note_id is not null
  left join hanami_private.notes n on n.id=c.note_id
  left join hanami_private.decks d on d.id=n.deck_id
  group by me.user_id,me.local_today
 ),
 mistake_stats as (
  select
   count(*) filter (where m.status='needs_review')::int as needs_review,
   count(*) filter (where m.status='consolidating')::int as consolidating,
   count(*) filter (where m.status='resolved')::int as resolved
  from me
  left join hanami_private.mistakes m on m.owner_id=me.user_id
 ),
 lesson_rows as (
  select r.lesson_id,r.revision,r.body->>'title_vi' as title,r.body->>'level' as level,
   coalesce(r.body->>'topic','Giao tiếp') as topic,
   a.id as active_attempt_id,a.step as active_step,
   exists(select from public.attempts x where x.owner_id=me.user_id and x.lesson_id=r.lesson_id and x.completed) as completed
  from hanami_private.current_lessons r
  cross join me
  left join public.attempts a on a.owner_id=me.user_id and a.lesson_id=r.lesson_id and a.mode='lesson' and a.submitted_at is null
 ),
 target_lessons as (
  select * from lesson_rows, me where level=me.target_jlpt order by lesson_id
 ),
 open_lesson as (
  select * from lesson_rows where active_attempt_id is not null
  order by case when level=(select target_jlpt from me) then 0 else 1 end, lesson_id
  limit 1
 ),
 next_lesson as (
  select * from target_lessons where not completed and active_attempt_id is null
  order by lesson_id limit 1
 ),
 today_sec as (
  select coalesce((select seconds from day_secs where offset_days=0),0) as secs
 ),
 new_avail as (
  select least(greatest(0,me.daily_new_limit - cs.new_used_today),cs.new_pool)::int as cnt
  from me, card_stats cs
 ),
 bank_counts as (
  select count(*)::int as total_questions,
   count(*) filter (where q.level='N5')::int as n5_questions
  from hanami_private.current_questions q
 ),
 recent_rows as (
  select coalesce(jsonb_agg(item order by ts desc),'[]'::jsonb) as items from (
   select ts,item from (
    (select a.submitted_at as ts,
     jsonb_build_object(
      'kind',case when a.mode='lesson' then 'lesson_quiz' else a.mode end,
      'title',coalesce(lr.body->>'title_vi',hanami_private.mode_source_label(a.mode,a.config,null)),
      'correct',(a.result->>'correct')::int,'total',(a.result->>'total')::int,
      'percent',(a.result->>'percent')::float8,
      'href',case when a.mode='lesson' then '/luot-hoc/'||a.id else '/luyen-tap/'||a.id end,
      'at',a.submitted_at
     ) as item
     from public.attempts a
     cross join me
     left join public.lesson_revisions lr on lr.id=a.revision_id
     where a.owner_id=me.user_id and a.submitted_at is not null and not a.technical_error
     order by a.submitted_at desc limit 5)
    union all
    (select rl.reviewed_at as ts,
     jsonb_build_object(
      'kind','review',
      'title','Ôn thẻ ghi nhớ',
      'correct',case when rl.rating>=3 then 1 else 0 end,'total',1,
      'percent',null,'href','/on-the','at',rl.reviewed_at
     ) as item
     from hanami_private.review_log rl
     cross join me
     where rl.owner_id=me.user_id
     order by rl.reviewed_at desc limit 3)
   ) merged
   order by ts desc limit 6
  ) top6
 )
 select jsonb_build_object(
  'profile',jsonb_build_object(
   'target_level',me.target_level,'target_jlpt',me.target_jlpt,
   'daily_minutes',me.daily_minutes,'timezone',me.timezone,
   'daily_new_limit',me.daily_new_limit
  ),
  'study',jsonb_build_object(
   'today_seconds',ts.secs,
   'today_minutes',round((ts.secs::numeric/60),1)::float8,
   'today_whole_minutes',floor(ts.secs/60)::int,
   'daily_goal_minutes',me.daily_minutes,
   'goal_percent',case when me.daily_minutes>0 then round((ts.secs::numeric/(me.daily_minutes*60))*100,0)::int else 0 end,
   'over_goal_minutes',greatest(0,floor(ts.secs/60)::int - me.daily_minutes),
   'streak_days',sc.streak_days,
   'week_days',coalesce((select jsonb_agg(jsonb_build_object('day',ds.local_day,'seconds',ds.seconds,'minutes',round((ds.seconds::numeric/60),1)::float8) order by ds.local_day) from day_secs ds),'[]'::jsonb)
  ),
  'cards',jsonb_build_object(
   'due_review',cs.due_review,
   'new_available',na.cnt,
   'new_used_today',cs.new_used_today,
   'daily_new_limit',me.daily_new_limit,
   'total_queue',cs.due_review + na.cnt,
   'next_due_at',cs.next_due_at
  ),
  'mistakes',jsonb_build_object(
   'needs_review',ms.needs_review,
   'consolidating',ms.consolidating,
   'resolved',ms.resolved
  ),
  'bank',jsonb_build_object(
   'total_questions',bc.total_questions,
   'n5_questions',bc.n5_questions
  ),
  'lessons',jsonb_build_object(
   'target',me.target_jlpt,
   'published_in_target',(select count(*)::int from target_lessons),
   'completed_in_target',(select count(*)::int from target_lessons where completed),
   'open_lesson',(select jsonb_build_object('lesson_id',lesson_id,'title',title,'level',level,'attempt_id',active_attempt_id,'step',active_step,'revision',revision) from open_lesson),
   'next_lesson',(select jsonb_build_object('lesson_id',lesson_id,'title',title,'level',level,'revision',revision,'topic',topic) from next_lesson),
   'items',coalesce((select jsonb_agg(jsonb_build_object('lesson_id',lesson_id,'title',title,'level',level,'topic',topic,'revision',revision,'active_attempt_id',active_attempt_id,'active_step',active_step,'completed',completed) order by lesson_id) from target_lessons),'[]'::jsonb),
   'outside_open',coalesce((select jsonb_agg(jsonb_build_object('lesson_id',lesson_id,'title',title,'level',level,'attempt_id',active_attempt_id,'step',active_step) order by lesson_id) from lesson_rows where active_attempt_id is not null and level<>me.target_jlpt),'[]'::jsonb)
  ),
  'open_quizzes',coalesce((select jsonb_agg(jsonb_build_object(
   'id',a.id,'mode',a.mode,'started_at',a.started_at,
   'total',(select count(*)::int from hanami_private.attempt_items ai where ai.attempt_id=a.id),
   'answered',(select count(*)::int from hanami_private.attempt_items ai where ai.attempt_id=a.id and ai.selected_option_id is not null)
  ) order by a.started_at desc) from public.attempts a where a.owner_id=me.user_id and a.mode<>'lesson' and a.submitted_at is null),'[]'::jsonb),
  'recent_activity',coalesce(rr.items,'[]'::jsonb),
  'next_action',case
   when cs.due_review>0 then jsonb_build_object(
    'kind','review_due','count',cs.due_review,
    'label','Ôn '||cs.due_review||' thẻ','href','/on-the',
    'reason','Bạn có '||cs.due_review||' thẻ đã đến hạn ôn theo lịch FSRS.'
   )
   when ms.needs_review>0 then jsonb_build_object(
    'kind','mistakes','count',ms.needs_review,
    'label','Sửa '||ms.needs_review||' lỗi','href','/so-loi',
    'reason','Ưu tiên ôn lại câu vừa sai hoặc bỏ trống để giữ chuỗi khắc phục.'
   )
   when exists(select from open_lesson) then (
    select jsonb_build_object(
     'kind','open_lesson','count',1,'lesson_id',ol.lesson_id,'attempt_id',ol.active_attempt_id,
     'label','Học tiếp '||ol.title,'href','/luot-hoc/'||ol.active_attempt_id,
     'reason','Tiếp tục đúng bước học bạn đang dừng ở bài '||ol.title||'.'
    ) from open_lesson ol
   )
   when exists(select from next_lesson) then (
    select jsonb_build_object(
     'kind','next_lesson','count',1,'lesson_id',nl.lesson_id,
     'label','Bắt đầu '||nl.title,'href','/bai-hoc',
     'reason','Bài học tiếp theo phù hợp mục tiêu '||me.target_jlpt||' của bạn.'
    ) from next_lesson nl
   )
   when na.cnt>0 then jsonb_build_object(
    'kind','review_new','count',na.cnt,
    'label','Học '||na.cnt||' thẻ mới','href','/on-the',
    'reason','Hôm nay bạn còn suất học '||na.cnt||' thẻ mới trong bộ thẻ.'
   )
   else jsonb_build_object(
    'kind','practice_kana','count',0,
    'label','Luyện nhận mặt chữ','href','/bang-chu?tab=luyen',
    'reason','Kho bài đang chờ cập nhật — bạn vẫn có thể luyện Hiragana và Katakana ngay.'
   )
  end
 )
 from me, streak_calc sc, card_stats cs, mistake_stats ms, today_sec ts, new_avail na, bank_counts bc, recent_rows rr
$$;

-- 8. ERR-05: Weighted skill analytics RPC (separates retry, hinted, technical errors & cancelled questions).
create function hanami_private.skill_analytics(payload jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 with me as (
  select p.user_id,p.timezone,(now() at time zone p.timezone)::date as local_today
  from public.profiles p where p.user_id=hanami_private.account_id()
 ),
 params as (
  select
   case when (payload->>'days') ~ '^\d+$' then greatest(1,least(365,(payload->>'days')::int)) else null end as days,
   nullif(payload->>'skill','') as skill,
   nullif(payload->>'topic','') as topic,
   nullif(payload->>'mode','') as mode,
   coalesce((payload->>'include_retry')::boolean,false) as include_retry,
   coalesce((payload->>'include_hinted')::boolean,false) as include_hinted
 ),
 raw_items as (
  select
   ai.id,ai.is_correct,ai.outcome,ai.used_hint,
   a.mode,a.is_retry,a.technical_error,a.submitted_local_day,a.submitted_at,
   qr.skill,qr.topic,qr.jlpt_group,qr.cancelled_at
  from hanami_private.attempt_items ai
  join public.attempts a on a.id=ai.attempt_id
  join hanami_private.question_revisions qr on qr.id=ai.question_revision_id
  join me on a.owner_id=me.user_id
  cross join params pr
  where a.submitted_at is not null
   and (pr.days is null or a.submitted_local_day >= me.local_today - (pr.days - 1))
   and (pr.skill is null or qr.skill=pr.skill)
   and (pr.topic is null or qr.topic=pr.topic)
   and (pr.mode is null or a.mode=pr.mode)
 ),
 excluded as (
  select
   count(*) filter (where technical_error)::int as technical_items,
   count(*) filter (where not technical_error and cancelled_at is not null)::int as cancelled_items,
   count(*) filter (where not technical_error and cancelled_at is null and (is_retry or mode='mistake'))::int as retry_items,
   count(*) filter (where not technical_error and cancelled_at is null and used_hint)::int as hinted_items,
   count(*) filter (where not technical_error and cancelled_at is null and not is_retry and mode<>'mistake' and not used_hint)::int as first_attempt_items
  from raw_items
 ),
 valid_items as (
  select ri.*
  from raw_items ri, params pr
  where not ri.technical_error
   and ri.cancelled_at is null
   and (pr.include_retry or (not ri.is_retry and ri.mode<>'mistake'))
   and (pr.include_hinted or not ri.used_hint)
 ),
 totals as (
  select
   count(*)::int as total,
   count(*) filter (where outcome='correct')::int as correct,
   count(*) filter (where outcome='wrong')::int as wrong,
   count(*) filter (where outcome='blank')::int as blank
  from valid_items
 ),
 all_filters as (
  select
   coalesce((select jsonb_agg(distinct qr.skill order by qr.skill)
    from hanami_private.attempt_items ai
    join public.attempts a on a.id=ai.attempt_id
    join hanami_private.question_revisions qr on qr.id=ai.question_revision_id
    join me on a.owner_id=me.user_id
    where a.submitted_at is not null),'[]'::jsonb) as skills,
   coalesce((select jsonb_agg(distinct qr.topic order by qr.topic)
    from hanami_private.attempt_items ai
    join public.attempts a on a.id=ai.attempt_id
    join hanami_private.question_revisions qr on qr.id=ai.question_revision_id
    join me on a.owner_id=me.user_id
    where a.submitted_at is not null),'[]'::jsonb) as topics
 ),
 fc_stats as (
  select
   count(*)::int as reviews_in_range,
   count(*) filter (where rl.rating>=3)::int as remembered_in_range
  from hanami_private.review_log rl, me, params pr
  where rl.owner_id=me.user_id
   and (pr.days is null or rl.local_day >= me.local_today - (pr.days - 1))
 ),
 study_time as (
  select coalesce((
   select sum(extract(epoch from upper(p)-lower(p)))::int
   from (
    select unnest(range_agg(span*tstzrange(
     case when pr.days is null then '-infinity'::timestamptz else ((me.local_today - (pr.days - 1))::timestamp at time zone me.timezone) end,
     now(),'[)'))) as p
    from hanami_private.active_days ad, me, params pr, lateral unnest(ad.spans) span
    where ad.account_id=me.user_id
     and (pr.days is null or ad.day_utc >= (me.local_today - pr.days))
   ) s
  ),0) as seconds
 )
 select jsonb_build_object(
  'timezone',me.timezone,
  'filters',jsonb_build_object(
   'days',pr.days,'skill',pr.skill,'topic',pr.topic,'mode',pr.mode,
   'include_retry',pr.include_retry,'include_hinted',pr.include_hinted
  ),
  'available_filters',jsonb_build_object('skills',af.skills,'topics',af.topics),
  'summary',jsonb_build_object(
   'total',t.total,'correct',t.correct,'wrong',t.wrong,'blank',t.blank,
   'percent',case when t.total=0 then null else round((t.correct::numeric*100)/t.total,1)::float8 end
  ),
  'cohorts',jsonb_build_object(
   'first_attempt_items',ex.first_attempt_items,
   'retry_items',ex.retry_items,
   'hinted_items',ex.hinted_items,
   'excluded_technical',ex.technical_items,
   'excluded_cancelled',ex.cancelled_items
  ),
  'by_skill',coalesce((select jsonb_agg(jsonb_build_object(
   'skill',s.skill,'correct',s.correct,'wrong',s.wrong,'blank',s.blank,'total',s.total,
   'percent',case when s.total=0 then null else round((s.correct::numeric*100)/s.total,1)::float8 end
  ) order by (s.correct::numeric/greatest(1,s.total)) asc, s.total desc, s.skill)
  from (select skill,count(*) filter (where outcome='correct')::int correct,count(*) filter (where outcome='wrong')::int wrong,count(*) filter (where outcome='blank')::int blank,count(*)::int total from valid_items group by skill) s),'[]'::jsonb),
  'by_topic',coalesce((select jsonb_agg(jsonb_build_object(
   'topic',s.topic,'correct',s.correct,'total',s.total,
   'percent',case when s.total=0 then null else round((s.correct::numeric*100)/s.total,1)::float8 end
  ) order by s.total desc, s.topic)
  from (select topic,count(*) filter (where outcome='correct')::int correct,count(*)::int total from valid_items group by topic) s),'[]'::jsonb),
  'by_mode',coalesce((select jsonb_agg(jsonb_build_object(
   'mode',s.mode,'correct',s.correct,'total',s.total,
   'percent',case when s.total=0 then null else round((s.correct::numeric*100)/s.total,1)::float8 end
  ) order by s.total desc, s.mode)
  from (select mode,count(*) filter (where outcome='correct')::int correct,count(*)::int total from valid_items group by mode) s),'[]'::jsonb),
  'trend_days',coalesce((select jsonb_agg(jsonb_build_object(
   'day',d.submitted_local_day,'correct',d.correct,'total',d.total,
   'percent',case when d.total=0 then null else round((d.correct::numeric*100)/d.total,1)::float8 end
  ) order by d.submitted_local_day)
  from (select submitted_local_day,count(*) filter (where outcome='correct')::int correct,count(*)::int total from valid_items where submitted_local_day is not null group by submitted_local_day) d),'[]'::jsonb),
  'flashcards',jsonb_build_object(
   'reviews_in_range',fc.reviews_in_range,
   'remembered_in_range',fc.remembered_in_range,
   'retention_percent',case when fc.reviews_in_range=0 then null else round((fc.remembered_in_range::numeric*100)/fc.reviews_in_range,1)::float8 end
  ),
  'study_seconds',st.seconds
 )
 from me, params pr, totals t, excluded ex, all_filters af, fc_stats fc, study_time st
$$;

-- 9. CMS-06: Content reports (no PII saved or attached).
create function hanami_private.submit_content_report(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 r_hash bytea;
 v_type text:=payload->>'content_type';
 v_cid text:=trim(coalesce(payload->>'content_id',''));
 v_reason text:=payload->>'reason';
 v_desc text:=nullif(trim(coalesce(payload->>'description','')),'');
 v_lesson_id text:=nullif(trim(coalesce(payload->>'lesson_id','')),'');
 v_lrev uuid:=nullif(payload->>'lesson_revision_id','')::uuid;
 v_qrev uuid:=nullif(payload->>'question_revision_id','')::uuid;
 v_version integer:=coalesce((payload->>'content_version')::int,1);
 v_existing record;
 v_recent int;
 v_code text;
 v_id uuid;
begin
 if me is null or hanami_private.member_role() is null then raise insufficient_privilege; end if;
 if v_type not in ('lesson','dialogue','vocabulary','grammar','question','explanation','image','audio')
  or v_reason not in ('typo','wrong_reading','wrong_meaning','wrong_grammar','wrong_answer','wrong_explanation','audio_broken','image_broken','other')
  or length(v_cid) not between 1 and 160
  or (v_desc is not null and length(v_desc)>1000) then
  raise invalid_parameter_value;
 end if;

 -- Resolve authoritative version from DB when revision IDs are provided.
 if v_qrev is not null then
  select qr.lesson_revision_id,qr.lesson_id,qr.revision into v_lrev,v_lesson_id,v_version
   from hanami_private.question_revisions qr where qr.id=v_qrev;
 elsif v_lrev is not null then
  select lr.lesson_id,lr.revision into v_lesson_id,v_version
   from public.lesson_revisions lr where lr.id=v_lrev;
 elsif v_lesson_id is not null then
  select lr.id,lr.revision into v_lrev,v_version
   from hanami_private.current_lessons lr where lr.lesson_id=v_lesson_id order by lr.revision desc limit 1;
 end if;

 r_hash:=sha256(convert_to(me::text,'UTF8'));

 -- Dedupe identical open report from same reporter within 24h.
 select id,report_code,status into v_existing from hanami_private.content_reports
  where reporter_hash=r_hash and content_type=v_type and content_id=v_cid
   and content_version=v_version and reason=v_reason and status in ('open','triaged')
   and created_at>now()-interval '24 hours'
  limit 1;
 if found then
  return jsonb_build_object('id',v_existing.id,'report_code',v_existing.report_code,'status',v_existing.status,'duplicate',true);
 end if;

 -- Simple rate limit: max 10 reports per hour per account hash.
 select count(*)::int into v_recent from hanami_private.content_reports
  where reporter_hash=r_hash and created_at>now()-interval '1 hour';
 if v_recent>=10 then
  return jsonb_build_object('error','RATE_LIMITED','retry_after_seconds',3600);
 end if;

 v_code:='RP-'||upper(substr(encode(extensions.gen_random_bytes(5),'hex'),1,8));
 insert into hanami_private.content_reports(
  report_code,reporter_hash,content_type,content_id,lesson_id,lesson_revision_id,question_revision_id,
  content_version,reason,description
 ) values(
  v_code,r_hash,v_type,v_cid,v_lesson_id,v_lrev,v_qrev,greatest(1,v_version),v_reason,v_desc
 ) returning id into v_id;

 return jsonb_build_object('id',v_id,'report_code',v_code,'status','open','content_version',greatest(1,v_version),'duplicate',false);
end $$;

create function hanami_private.list_content_reports(payload jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 with filtered as (
  select cr.*,lr.body->>'title_vi' as lesson_title
  from hanami_private.content_reports cr
  left join public.lesson_revisions lr on lr.id=cr.lesson_revision_id
  where (select hanami_private.member_role()) in ('editor','admin')
   and (nullif(payload->>'status','') is null or cr.status=payload->>'status')
   and (nullif(payload->>'reason','') is null or cr.reason=payload->>'reason')
   and (nullif(payload->>'content_type','') is null or cr.content_type=payload->>'content_type')
 )
 select jsonb_build_object(
  'total',(select count(*)::int from filtered),
  'counts',jsonb_build_object(
   'open',(select count(*)::int from hanami_private.content_reports where (select hanami_private.member_role()) in ('editor','admin') and status='open'),
   'triaged',(select count(*)::int from hanami_private.content_reports where (select hanami_private.member_role()) in ('editor','admin') and status='triaged'),
   'resolved',(select count(*)::int from hanami_private.content_reports where (select hanami_private.member_role()) in ('editor','admin') and status='resolved'),
   'dismissed',(select count(*)::int from hanami_private.content_reports where (select hanami_private.member_role()) in ('editor','admin') and status='dismissed')
  ),
  'items',coalesce((select jsonb_agg(jsonb_build_object(
   'id',f.id,'report_code',f.report_code,'content_type',f.content_type,'content_id',f.content_id,
   'lesson_id',f.lesson_id,'lesson_title',f.lesson_title,'lesson_revision_id',f.lesson_revision_id,
   'question_revision_id',f.question_revision_id,'content_version',f.content_version,
   'reason',f.reason,'description',f.description,'status',f.status,'category',f.category,
   'resolution_note',f.resolution_note,'handled_at',f.handled_at,'created_at',f.created_at
  ) order by f.created_at desc) from (select * from filtered order by created_at desc limit 100) f),'[]'::jsonb)
 )
 where (select hanami_private.member_role()) in ('editor','admin')
$$;

create function hanami_private.resolve_content_report(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 v_id uuid:=(payload->>'id')::uuid;
 v_status text:=payload->>'status';
 v_cat text:=nullif(trim(coalesce(payload->>'category','')),'');
 v_note text:=nullif(trim(coalesce(payload->>'resolution_note','')),'');
 v_row hanami_private.content_reports;
begin
 if coalesce(hanami_private.member_role(),'') not in ('editor','admin') then raise insufficient_privilege; end if;
 if v_status not in ('open','triaged','resolved','dismissed')
  or (v_note is not null and length(v_note)>1000) then raise invalid_parameter_value; end if;
 update hanami_private.content_reports set
  status=v_status,
  category=coalesce(v_cat,category),
  resolution_note=v_note,
  handled_by=me,
  handled_at=now(),
  updated_at=now()
 where id=v_id returning * into v_row;
 if not found then raise no_data_found; end if;
 return jsonb_build_object('id',v_row.id,'report_code',v_row.report_code,'status',v_row.status,'category',v_row.category,'resolution_note',v_row.resolution_note,'handled_at',v_row.handled_at);
end $$;

-- 10. CMS-07: Withdraw, purge, create correction draft & audit trail.
create function hanami_private.withdraw_lesson_revision(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 v_rev_id uuid:=(payload->>'revision_id')::uuid;
 v_mode text:=coalesce(payload->>'mode','hide');
 v_reason text:=trim(coalesce(payload->>'reason',''));
 r public.lesson_revisions;
begin
 if hanami_private.member_role() is distinct from 'admin' then raise insufficient_privilege; end if;
 if v_mode not in ('hide','purge') or length(v_reason) not between 3 and 1000 then raise invalid_parameter_value; end if;
 select * into strict r from public.lesson_revisions where id=v_rev_id for update;
 update public.lesson_revisions set
  withdrawn_at=coalesce(withdrawn_at,now()),
  withdrawn_by=me,
  withdrawal_mode=v_mode,
  withdrawal_reason=v_reason
 where id=v_rev_id;
 update hanami_private.question_revisions set
  withdrawn_at=coalesce(withdrawn_at,now()),
  cancelled_at=case when v_mode='purge' then coalesce(cancelled_at,now()) else cancelled_at end,
  withdrawal_mode=v_mode,
  withdrawal_reason=v_reason
 where lesson_revision_id=v_rev_id;
 insert into hanami_private.content_audit_log(target_type,target_id,lesson_id,revision,action,reason,actor_id)
 values('lesson_revision',r.id,r.lesson_id,r.revision,v_mode,v_reason,me);
 return jsonb_build_object('revision_id',r.id,'lesson_id',r.lesson_id,'revision',r.revision,'mode',v_mode,'withdrawn',true);
end $$;

create function hanami_private.withdraw_question_revision(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 v_qrev_id uuid:=(payload->>'question_revision_id')::uuid;
 v_mode text:=coalesce(payload->>'mode','hide');
 v_reason text:=trim(coalesce(payload->>'reason',''));
 qr hanami_private.question_revisions;
begin
 if hanami_private.member_role() is distinct from 'admin' then raise insufficient_privilege; end if;
 if v_mode not in ('hide','purge') or length(v_reason) not between 3 and 1000 then raise invalid_parameter_value; end if;
 select * into strict qr from hanami_private.question_revisions where id=v_qrev_id for update;
 update hanami_private.question_revisions set
  withdrawn_at=coalesce(withdrawn_at,now()),
  cancelled_at=coalesce(cancelled_at,now()),
  withdrawal_mode=v_mode,
  withdrawal_reason=v_reason
 where id=v_qrev_id;
 insert into hanami_private.content_audit_log(target_type,target_id,lesson_id,revision,action,reason,actor_id)
 values('question_revision',qr.id,qr.lesson_id,qr.revision,'cancel_question',v_reason,me);
 return jsonb_build_object('question_revision_id',qr.id,'question_id',qr.question_id,'mode',v_mode,'withdrawn',true);
end $$;

create function hanami_private.create_correction_draft(revision_id uuid, reason text) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 r public.lesson_revisions;
 next_rev int;
 new_body jsonb;
 new_id uuid;
 v_reason text:=trim(coalesce(reason,''));
begin
 if coalesce(hanami_private.member_role(),'') not in ('editor','admin') then raise insufficient_privilege; end if;
 if length(v_reason) not between 3 and 1000 then raise invalid_parameter_value; end if;
 select * into strict r from public.lesson_revisions where id=revision_id;
 perform pg_advisory_xact_lock(hashtextextended(r.lesson_id,0));
 select coalesce(max(revision),0)+1 into next_rev from public.lesson_revisions where lesson_id=r.lesson_id;
 new_body:=jsonb_set(jsonb_set(r.body,'{revision}',to_jsonb(next_rev)),'{status}','"draft"');
 perform hanami_private.validate_package(new_body);
 insert into public.lesson_revisions(lesson_id,revision,body,author_id)
 values(r.lesson_id,next_rev,new_body,me) returning id into new_id;
 insert into hanami_private.content_audit_log(target_type,target_id,lesson_id,revision,action,reason,actor_id)
 values('lesson_revision',new_id,r.lesson_id,next_rev,'create_correction',v_reason,me);
 return jsonb_build_object('id',new_id,'lesson_id',r.lesson_id,'revision',next_rev);
end $$;

create function hanami_private.content_audit_history(lesson_code text default null) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',l.id,'target_type',l.target_type,'target_id',l.target_id,'lesson_id',l.lesson_id,
  'revision',l.revision,'action',l.action,'reason',l.reason,'occurred_at',l.occurred_at,
  'has_actor',l.actor_id is not null
 ) order by l.occurred_at desc),'[]'::jsonb)
 from (
  select * from hanami_private.content_audit_log
  where (select hanami_private.member_role()) in ('editor','admin')
   and (nullif(lesson_code,'') is null or lesson_id=lesson_code)
  order by occurred_at desc limit 100
 ) l
$$;

-- 11. OPS-08: Sanitized operational event logging & health summary.
create function hanami_private.log_ops_event(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_cat text:=payload->>'category';
 v_op text:=trim(coalesce(payload->>'operation',''));
 v_ok boolean:=coalesce((payload->>'ok')::boolean,true);
 v_sev text:=coalesce(payload->>'severity',case when v_ok then 'info' else 'error' end);
 v_status int:=(payload->>'http_status')::int;
 v_code text:=nullif(trim(coalesce(payload->>'error_code','')),'');
 v_meta jsonb:=coalesce(payload->'safe_meta','{}'::jsonb);
 v_clean_meta jsonb:='{}'::jsonb;
 v_key text;
 v_val jsonb;
 v_bucket timestamptz:=date_trunc('hour',now());
 v_inc text:=null;
begin
 if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(payload->>'issuer','UTF8'))) then
  raise insufficient_privilege;
 end if;
 if v_cat not in ('auth','session','audio','content','review','progress','quiz','deletion','backup','sync')
  or length(v_op) not between 1 and 80
  or v_sev not in ('info','warn','error','critical') then
  raise invalid_parameter_value;
 end if;

 -- Defense-in-depth PII scrubbing inside PostgreSQL.
 if jsonb_typeof(v_meta)='object' then
  for v_key,v_val in select key,value from jsonb_each(v_meta) loop
   if lower(v_key) in ('email','password','token','access_token','refresh_token','id_token','cookie','secret','key','api_key','auth','session','answer','answers','note','notes','audio','body','payload','stack','url','href','firebase_uid') then
    continue;
   end if;
   if jsonb_typeof(v_val)='string' and (v_val #>> '{}') ~* '(@|eyJ|[a-f0-9]{32,})' then
    continue;
   end if;
   if jsonb_typeof(v_val) in ('number','boolean','null','string') and length(v_val::text)<=120 then
    v_clean_meta:=v_clean_meta||jsonb_build_object(v_key,v_val);
   end if;
  end loop;
 end if;

 insert into hanami_private.ops_counters(bucket_hour,category,operation,total_count,error_count)
 values(v_bucket,v_cat,v_op,1,case when v_ok then 0 else 1 end)
 on conflict(bucket_hour,category,operation) do update set
  total_count=hanami_private.ops_counters.total_count+1,
  error_count=hanami_private.ops_counters.error_count+(case when v_ok then 0 else 1 end);

 if not v_ok or v_sev in ('warn','error','critical') then
  v_inc:='INC-'||upper(substr(encode(extensions.gen_random_bytes(5),'hex'),1,8));
  insert into hanami_private.ops_incidents(incident_code,category,operation,severity,http_status,error_code,safe_meta)
  values(v_inc,v_cat,v_op,v_sev,v_status,v_code,v_clean_meta);
 end if;

 return jsonb_build_object('logged',true,'incident_code',v_inc);
end $$;

create function hanami_private.ops_health_summary(hours integer default 24) returns jsonb language sql stable security definer set search_path='' as $$
 with win as (select greatest(1,least(168,coalesce(hours,24))) as h),
 rates as (
  select c.category,sum(c.total_count)::bigint as total,sum(c.error_count)::bigint as errors
  from hanami_private.ops_counters c, win
  where c.bucket_hour >= date_trunc('hour',now()) - make_interval(hours => win.h)
  group by c.category
 ),
 alerts as (
  select jsonb_agg(jsonb_build_object(
   'category',r.category,
   'error_rate',round((r.errors::numeric*100)/greatest(1,r.total),1)::float8,
   'errors',r.errors,'total',r.total,
   'level',case when r.errors::numeric/greatest(1,r.total)>=0.2 then 'critical' else 'warn' end
  ) order by r.errors desc) as items
  from rates r
  where r.errors>=1 and (r.errors::numeric/greatest(1,r.total)>=0.05 or r.errors>=5)
 )
 select jsonb_build_object(
  'window_hours',(select h from win),
  'rates',coalesce((select jsonb_agg(jsonb_build_object(
   'category',r.category,'total',r.total,'errors',r.errors,
   'error_rate',round((r.errors::numeric*100)/greatest(1,r.total),1)::float8
  ) order by r.category) from rates r),'[]'::jsonb),
  'alerts',coalesce((select items from alerts),'[]'::jsonb),
  'recent_incidents',coalesce((select jsonb_agg(jsonb_build_object(
   'incident_code',i.incident_code,'category',i.category,'operation',i.operation,
   'severity',i.severity,'http_status',i.http_status,'error_code',i.error_code,
   'safe_meta',i.safe_meta,'occurred_at',i.occurred_at,'acknowledged_at',i.acknowledged_at
  ) order by i.occurred_at desc)
  from (select * from hanami_private.ops_incidents where occurred_at >= now() - make_interval(hours => (select h from win)) order by occurred_at desc limit 50) i),'[]'::jsonb)
 )
 where (select hanami_private.member_role()) in ('editor','admin')
$$;

-- 12. ACC-08: Idempotent account deletion saga & tombstone enforcement.
create function hanami_private.request_account_deletion(issuer text) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 acc hanami_private.accounts;
 uid_hash bytea;
 req hanami_private.deletion_requests;
 v_code text;
begin
 if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(issuer,'UTF8'))) then
  raise insufficient_privilege;
 end if;
 if me is null then raise insufficient_privilege; end if;
 select * into strict acc from hanami_private.accounts where id=me for update;
 uid_hash:=sha256(convert_to(acc.firebase_uid,'UTF8'));
 select * into req from hanami_private.deletion_requests where firebase_uid_hash=uid_hash;
 if not found then
  v_code:='DEL-'||upper(substr(encode(extensions.gen_random_bytes(5),'hex'),1,8));
  insert into hanami_private.deletion_requests(tracking_code,account_id,firebase_uid_hash,status)
  values(v_code,me,uid_hash,'sessions_revoked') returning * into req;
 end if;
 update hanami_private.accounts set deletion_requested_at=coalesce(deletion_requested_at,now()) where id=me;
 delete from hanami_private.sessions where account_id=me;
 return jsonb_build_object(
  'request_id',req.id,
  'tracking_code',req.tracking_code,
  'firebase_uid',acc.firebase_uid,
  'status',req.status,
  'active_purge_deadline_at',req.active_purge_deadline_at,
  'backup_expiry_at',req.backup_expiry_at
 );
end $$;

create function hanami_private.execute_account_purge(issuer text, request_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 req hanami_private.deletion_requests;
begin
 if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(issuer,'UTF8'))) then
  raise insufficient_privilege;
 end if;
 select * into strict req from hanami_private.deletion_requests where id=request_id for update;
 -- Delete user-owned operational/learning records while preserving shared lesson_revisions/question_revisions.
 delete from hanami_private.sessions where account_id=req.account_id;
 delete from public.audio_reports where account_id=req.account_id;
 delete from hanami_private.active_days where account_id=req.account_id;
 delete from hanami_private.review_log where owner_id=req.account_id;
 delete from hanami_private.mistake_events where owner_id=req.account_id;
 delete from hanami_private.mistakes where owner_id=req.account_id;
 delete from hanami_private.attempt_items where owner_id=req.account_id;
 delete from public.attempts where owner_id=req.account_id;
 delete from public.cards where owner_id=req.account_id;
 delete from hanami_private.notes where owner_id=req.account_id;
 delete from hanami_private.decks where owner_id=req.account_id;
 delete from public.profiles where user_id=req.account_id;
 delete from hanami_private.staff where user_id=req.account_id;
 delete from hanami_private.accounts where id=req.account_id;
 update hanami_private.deletion_requests set
  supabase_purged_at=coalesce(supabase_purged_at,now()),
  attempts=attempts+1,
  status=case when firebase_deleted_at is not null then 'completed' else 'db_purged' end,
  completed_at=case when firebase_deleted_at is not null then coalesce(completed_at,now()) else completed_at end
 where id=req.id returning * into req;
 return jsonb_build_object(
  'request_id',req.id,'tracking_code',req.tracking_code,'status',req.status,
  'supabase_purged_at',req.supabase_purged_at,'firebase_deleted_at',req.firebase_deleted_at,
  'completed_at',req.completed_at
 );
end $$;

create function hanami_private.mark_deletion_step(issuer text, request_id uuid, step_name text, err_code text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 req hanami_private.deletion_requests;
begin
 if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(issuer,'UTF8'))) then
  raise insufficient_privilege;
 end if;
 if step_name not in ('storage_cleaned','firebase_deleted','failed') then raise invalid_parameter_value; end if;
 select * into strict req from hanami_private.deletion_requests where id=request_id for update;
 update hanami_private.deletion_requests set
  storage_cleaned_at=case when step_name='storage_cleaned' then coalesce(storage_cleaned_at,now()) else storage_cleaned_at end,
  firebase_deleted_at=case when step_name='firebase_deleted' then coalesce(firebase_deleted_at,now()) else firebase_deleted_at end,
  last_error_code=case when step_name='failed' then left(coalesce(err_code,'UNKNOWN'),80) else null end,
  status=case
   when step_name='failed' then 'failed'
   when supabase_purged_at is not null and (step_name='firebase_deleted' or firebase_deleted_at is not null) then 'completed'
   else status
  end,
  completed_at=case
   when supabase_purged_at is not null and (step_name='firebase_deleted' or firebase_deleted_at is not null) then coalesce(completed_at,now())
   else completed_at
  end
 where id=req.id returning * into req;
 return jsonb_build_object(
  'request_id',req.id,'tracking_code',req.tracking_code,'status',req.status,
  'supabase_purged_at',req.supabase_purged_at,'storage_cleaned_at',req.storage_cleaned_at,
  'firebase_deleted_at',req.firebase_deleted_at,'last_error_code',req.last_error_code,
  'completed_at',req.completed_at
 );
end $$;

-- 13. OPS-06: Backup run tracking, health check & post-restore tombstone reconciliation.
create function hanami_private.record_backup_run(payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_id uuid:=nullif(payload->>'id','')::uuid;
 v_row hanami_private.backup_runs;
begin
 if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(payload->>'issuer','UTF8'))) then
  raise insufficient_privilege;
 end if;
 if v_id is not null then
  update hanami_private.backup_runs set
   status=coalesce(payload->>'status',status),
   finished_at=case when (payload->>'status') in ('succeeded','failed','verified') then coalesce(finished_at,now()) else finished_at end,
   checksum_sha256=coalesce(nullif(payload->>'checksum_sha256',''),checksum_sha256),
   size_bytes=coalesce((payload->>'size_bytes')::bigint,size_bytes),
   row_counts=coalesce(payload->'row_counts',row_counts),
   restore_verified_at=case when (payload->>'status')='verified' then now() else restore_verified_at end,
   error_summary=left(nullif(payload->>'error_summary',''),400)
  where id=v_id returning * into v_row;
  if not found then raise no_data_found; end if;
 else
  insert into hanami_private.backup_runs(
   kind,status,storage_target,checksum_sha256,size_bytes,row_counts,
   restore_verified_at,finished_at,error_summary,created_by
  ) values(
   coalesce(payload->>'kind','database'),
   coalesce(payload->>'status','running'),
   nullif(payload->>'storage_target',''),
   nullif(payload->>'checksum_sha256',''),
   (payload->>'size_bytes')::bigint,
   coalesce(payload->'row_counts','{}'::jsonb),
   case when (payload->>'status')='verified' then now() else null end,
   case when (payload->>'status') in ('succeeded','failed','verified') then now() else null end,
   left(nullif(payload->>'error_summary',''),400),
   coalesce(nullif(payload->>'created_by',''),'script')
  ) returning * into v_row;
 end if;
 return jsonb_build_object('id',v_row.id,'kind',v_row.kind,'status',v_row.status,'started_at',v_row.started_at,'finished_at',v_row.finished_at,'restore_verified_at',v_row.restore_verified_at);
end $$;

create function hanami_private.backup_health() returns jsonb language sql stable security definer set search_path='' as $$
 with last_ok as (
  select * from hanami_private.backup_runs where status in ('succeeded','verified') order by finished_at desc nulls last limit 1
 ),
 last_verified as (
  select * from hanami_private.backup_runs where status='verified' order by restore_verified_at desc nulls last limit 1
 ),
 last_fail as (
  select * from hanami_private.backup_runs where status='failed' order by finished_at desc nulls last limit 1
 )
 select jsonb_build_object(
  'last_success_at',(select finished_at from last_ok),
  'last_success_checksum',(select checksum_sha256 from last_ok),
  'last_verified_at',(select restore_verified_at from last_verified),
  'last_failure_at',(select finished_at from last_fail),
  'stale',not exists(select from last_ok where finished_at > now() - interval '26 hours'),
  'pending_deletions',(select count(*)::int from hanami_private.deletion_requests where status<>'completed'),
  'recent_runs',coalesce((select jsonb_agg(jsonb_build_object(
   'id',b.id,'kind',b.kind,'status',b.status,'started_at',b.started_at,'finished_at',b.finished_at,
   'size_bytes',b.size_bytes,'checksum_sha256',b.checksum_sha256,'restore_verified_at',b.restore_verified_at,
   'error_summary',b.error_summary,'created_by',b.created_by
  ) order by b.started_at desc) from (select * from hanami_private.backup_runs order by started_at desc limit 10) b),'[]'::jsonb)
 )
 where (select hanami_private.member_role()) in ('editor','admin')
$$;

create function hanami_private.reconcile_after_restore(issuer text) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r record;
 purged integer:=0;
 checked integer:=0;
begin
 if not exists(select from hanami_private.session_issuer where digest=sha256(convert_to(issuer,'UTF8'))) then
  raise insufficient_privilege;
 end if;
 for r in select id,account_id,firebase_uid_hash from hanami_private.deletion_requests loop
  checked:=checked+1;
  if exists(select from hanami_private.accounts a where sha256(convert_to(a.firebase_uid,'UTF8'))=r.firebase_uid_hash) then
   update hanami_private.deletion_requests set account_id=(
    select a.id from hanami_private.accounts a where sha256(convert_to(a.firebase_uid,'UTF8'))=r.firebase_uid_hash limit 1
   ) where id=r.id;
   perform hanami_private.execute_account_purge(issuer,r.id);
   purged:=purged+1;
  end if;
 end loop;
 return jsonb_build_object('checked_requests',checked,'purged_count',purged);
end $$;

-- 14. Public SECURITY INVOKER wrappers granted strictly to anon (Hanami session-gated).
create function public.today_dashboard() returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.today_dashboard()
$$;
create function public.skill_analytics(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.skill_analytics(payload)
$$;
create function public.submit_content_report(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.submit_content_report(payload)
$$;
create function public.list_content_reports(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.list_content_reports(payload)
$$;
create function public.resolve_content_report(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.resolve_content_report(payload)
$$;
create function public.withdraw_lesson_revision(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.withdraw_lesson_revision(payload)
$$;
create function public.withdraw_question_revision(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.withdraw_question_revision(payload)
$$;
create function public.create_correction_draft(revision_id uuid, reason text) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.create_correction_draft(revision_id,reason)
$$;
create function public.content_audit_history(lesson_code text default null) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.content_audit_history(lesson_code)
$$;
create function public.log_ops_event(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.log_ops_event(payload)
$$;
create function public.ops_health_summary(hours integer default 24) returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.ops_health_summary(hours)
$$;
create function public.request_account_deletion(issuer text) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.request_account_deletion(issuer)
$$;
create function public.execute_account_purge(issuer text, request_id uuid) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.execute_account_purge(issuer,request_id)
$$;
create function public.mark_deletion_step(issuer text, request_id uuid, step_name text, err_code text default null) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.mark_deletion_step(issuer,request_id,step_name,err_code)
$$;
create function public.record_backup_run(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.record_backup_run(payload)
$$;
create function public.backup_health() returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.backup_health()
$$;
create function public.reconcile_after_restore(issuer text) returns jsonb language sql security invoker set search_path='' as $$
 select hanami_private.reconcile_after_restore(issuer)
$$;

revoke all on function
 public.today_dashboard(),hanami_private.today_dashboard(),
 public.skill_analytics(jsonb),hanami_private.skill_analytics(jsonb),
 public.submit_content_report(jsonb),hanami_private.submit_content_report(jsonb),
 public.list_content_reports(jsonb),hanami_private.list_content_reports(jsonb),
 public.resolve_content_report(jsonb),hanami_private.resolve_content_report(jsonb),
 public.withdraw_lesson_revision(jsonb),hanami_private.withdraw_lesson_revision(jsonb),
 public.withdraw_question_revision(jsonb),hanami_private.withdraw_question_revision(jsonb),
 public.create_correction_draft(uuid,text),hanami_private.create_correction_draft(uuid,text),
 public.content_audit_history(text),hanami_private.content_audit_history(text),
 public.log_ops_event(jsonb),hanami_private.log_ops_event(jsonb),
 public.ops_health_summary(integer),hanami_private.ops_health_summary(integer),
 public.request_account_deletion(text),hanami_private.request_account_deletion(text),
 public.execute_account_purge(text,uuid),hanami_private.execute_account_purge(text,uuid),
 public.mark_deletion_step(text,uuid,text,text),hanami_private.mark_deletion_step(text,uuid,text,text),
 public.record_backup_run(jsonb),hanami_private.record_backup_run(jsonb),
 public.backup_health(),hanami_private.backup_health(),
 public.reconcile_after_restore(text),hanami_private.reconcile_after_restore(text)
 from public,anon,authenticated;

grant execute on function
 public.today_dashboard(),hanami_private.today_dashboard(),
 public.skill_analytics(jsonb),hanami_private.skill_analytics(jsonb),
 public.submit_content_report(jsonb),hanami_private.submit_content_report(jsonb),
 public.list_content_reports(jsonb),hanami_private.list_content_reports(jsonb),
 public.resolve_content_report(jsonb),hanami_private.resolve_content_report(jsonb),
 public.withdraw_lesson_revision(jsonb),hanami_private.withdraw_lesson_revision(jsonb),
 public.withdraw_question_revision(jsonb),hanami_private.withdraw_question_revision(jsonb),
 public.create_correction_draft(uuid,text),hanami_private.create_correction_draft(uuid,text),
 public.content_audit_history(text),hanami_private.content_audit_history(text),
 public.log_ops_event(jsonb),hanami_private.log_ops_event(jsonb),
 public.ops_health_summary(integer),hanami_private.ops_health_summary(integer),
 public.request_account_deletion(text),hanami_private.request_account_deletion(text),
 public.execute_account_purge(text,uuid),hanami_private.execute_account_purge(text,uuid),
 public.mark_deletion_step(text,uuid,text,text),hanami_private.mark_deletion_step(text,uuid,text,text),
 public.record_backup_run(jsonb),hanami_private.record_backup_run(jsonb),
 public.backup_health(),hanami_private.backup_health(),
 public.reconcile_after_restore(text),hanami_private.reconcile_after_restore(text)
 to anon;
