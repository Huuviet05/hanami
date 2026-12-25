-- Centralized Learning Content Library & Bulk Import Schema (Migration #11).
-- Preserves all P0/A-E tables, RLS, FSRS, quizzes, published lessons and lessonSchema.
-- All new tables live in hanami_private with RLS enabled and zero direct anon/authenticated grants.
-- All staff FK columns use ON DELETE SET NULL so account deletion never blocks or erases shared content.

-- 1. Extend content_audit_log constraints safely to record library & import operations.
do $$
declare
 cname text;
begin
 for cname in
  select c.conname from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'hanami_private'
    and t.relname = 'content_audit_log'
    and c.contype = 'c'
    and (pg_get_constraintdef(c.oid) ilike '%target_type%' or pg_get_constraintdef(c.oid) ilike '%action%')
 loop
  execute format('alter table hanami_private.content_audit_log drop constraint %I', cname);
 end loop;
end $$;

alter table hanami_private.content_audit_log
 add constraint content_audit_log_target_type_check
  check(target_type in ('lesson_revision','question_revision','content_item','import_batch')),
 add constraint content_audit_log_action_check
  check(action in (
   'publish','hide','purge','create_correction','cancel_question',
   'bulk_import','undo_import','content_archive','content_restore','link_asset'
  ));

-- 2. Standalone learning content library (vocabulary, kanji, grammar, question, dialogue).
create table hanami_private.content_items(
 id uuid primary key default gen_random_uuid(),
 item_type text not null check(item_type in ('vocabulary','kanji','grammar','question','dialogue')),
 code text not null check(code ~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$'),
 secondary_code text check(secondary_code is null or secondary_code ~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$'),
 level text not null check(level in ('N5','N4','N3','N2','N1')),
 topic text not null default 'Giao tiếp' check(length(topic) <= 120),
 subtype text check(subtype is null or length(subtype) <= 80),
 primary_text text not null check(length(primary_text) between 1 and 2400),
 reading_text text check(reading_text is null or length(reading_text) <= 2400),
 meaning_vi text not null default '' check(length(meaning_vi) <= 2400),
 search_text text not null default '' check(length(search_text) <= 8000),
 data jsonb not null default '{}'::jsonb,
 audio_asset_id text check(audio_asset_id is null or audio_asset_id ~ '^[A-Za-z0-9_-]{1,96}\.(mp3|wav)$'),
 image_asset_id text check(image_asset_id is null or image_asset_id ~ '^[A-Za-z0-9_-]{1,96}\.(png|webp|jpg|jpeg)$'),
 source text not null default 'Tự biên soạn cho Hanami' check(length(source) <= 500),
 rights_status text not null default 'pending_editor_review' check(rights_status in ('pending_editor_review','approved')),
 status text not null default 'draft' check(status in ('draft','reviewed','published','archived')),
 version integer not null default 1 check(version >= 1),
 content_hash text not null check(content_hash ~ '^[a-f0-9]{64}$'),
 created_by uuid references hanami_private.accounts(id) on delete set null,
 updated_by uuid references hanami_private.accounts(id) on delete set null,
 last_import_batch_id uuid,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 archived_at timestamptz,
 unique (item_type, code)
);

create index content_items_browse_idx on hanami_private.content_items(item_type, status, level, updated_at desc);
create index content_items_level_status_idx on hanami_private.content_items(level, status);
create index content_items_primary_idx on hanami_private.content_items(item_type, primary_text);
create index content_items_reading_idx on hanami_private.content_items(item_type, reading_text);
create index content_items_hash_idx on hanami_private.content_items(item_type, content_hash);
create index content_items_audio_idx on hanami_private.content_items(audio_asset_id) where audio_asset_id is not null;
create index content_items_image_idx on hanami_private.content_items(image_asset_id) where image_asset_id is not null;
create index content_items_search_gin_idx on hanami_private.content_items using gin(to_tsvector('simple', search_text));

alter table hanami_private.content_items enable row level security;
revoke all on hanami_private.content_items from public, anon, authenticated;

-- 3. Immutable per-version snapshots for safe undo and revision history.
create table hanami_private.content_item_revisions(
 id uuid primary key default gen_random_uuid(),
 item_id uuid not null references hanami_private.content_items(id) on delete cascade,
 version integer not null check(version >= 1),
 action text not null check(action in (
  'create','update','import_create','import_update','archive','restore','undo_archive','undo_restore'
 )),
 snapshot jsonb not null,
 actor_id uuid references hanami_private.accounts(id) on delete set null,
 import_batch_id uuid,
 reason text check(reason is null or length(reason) <= 1000),
 created_at timestamptz not null default now(),
 unique (item_id, version)
);
create index content_item_rev_item_idx on hanami_private.content_item_revisions(item_id, version desc);
alter table hanami_private.content_item_revisions enable row level security;
revoke all on hanami_private.content_item_revisions from public, anon, authenticated;

-- 4. Links between draft/published lesson revisions and standalone library items.
--    Note: lesson_revisions.body still stores a standalone snapshot so editing library items
--    never silently mutates published lessons.
create table hanami_private.lesson_content_links(
 id uuid primary key default gen_random_uuid(),
 lesson_revision_id uuid not null references public.lesson_revisions(id) on delete cascade,
 item_id uuid not null references hanami_private.content_items(id) on delete restrict,
 item_type text not null check(item_type in ('vocabulary','kanji','grammar','question','dialogue')),
 sort_order integer not null default 0 check(sort_order >= 0),
 linked_version integer not null check(linked_version >= 1),
 created_by uuid references hanami_private.accounts(id) on delete set null,
 created_at timestamptz not null default now(),
 unique (lesson_revision_id, item_id)
);
create index lesson_content_links_item_idx on hanami_private.lesson_content_links(item_id);
create index lesson_content_links_rev_idx on hanami_private.lesson_content_links(lesson_revision_id, item_type, sort_order);
alter table hanami_private.lesson_content_links enable row level security;
revoke all on hanami_private.lesson_content_links from public, anon, authenticated;

-- 5. Bulk import batches & per-row outcomes.
create table hanami_private.import_batches(
 id uuid primary key default gen_random_uuid(),
 batch_code text not null unique check(batch_code ~ '^IMP-[A-Z0-9]{6,16}$'),
 idempotency_key text not null check(length(idempotency_key) between 8 and 128),
 actor_id uuid references hanami_private.accounts(id) on delete set null,
 entity_type text not null check(entity_type in ('vocabulary','kanji','grammar','question','dialogue','lesson')),
 source_format text not null check(source_format in ('xlsx','csv','tsv','json')),
 file_name text not null check(length(file_name) between 1 and 255),
 sheet_name text check(sheet_name is null or length(sheet_name) <= 120),
 duplicate_strategy text not null default 'skip' check(duplicate_strategy in ('skip','update_draft','create_new','correction_draft')),
 status text not null default 'processing' check(status in ('processing','completed','partial','failed','undone')),
 total_rows integer not null default 0 check(total_rows >= 0),
 created_count integer not null default 0 check(created_count >= 0),
 updated_count integer not null default 0 check(updated_count >= 0),
 skipped_count integer not null default 0 check(skipped_count >= 0),
 error_count integer not null default 0 check(error_count >= 0),
 duration_ms integer not null default 0 check(duration_ms >= 0),
 mapping_snapshot jsonb not null default '{}'::jsonb,
 summary jsonb not null default '{}'::jsonb,
 undone_at timestamptz,
 undone_by uuid references hanami_private.accounts(id) on delete set null,
 undo_reason text check(undo_reason is null or length(undo_reason) <= 1000),
 created_at timestamptz not null default now(),
 completed_at timestamptz,
 unique (actor_id, idempotency_key)
);
create index import_batches_created_idx on hanami_private.import_batches(created_at desc);
create index import_batches_type_status_idx on hanami_private.import_batches(entity_type, status, created_at desc);
alter table hanami_private.import_batches enable row level security;
revoke all on hanami_private.import_batches from public, anon, authenticated;

create table hanami_private.import_batch_items(
 id uuid primary key default gen_random_uuid(),
 batch_id uuid not null references hanami_private.import_batches(id) on delete cascade,
 row_number integer not null check(row_number >= 0),
 sheet_name text check(sheet_name is null or length(sheet_name) <= 120),
 item_code text check(item_code is null or length(item_code) <= 120),
 action text not null check(action in ('created','updated','skipped','error')),
 target_item_id uuid references hanami_private.content_items(id) on delete set null,
 target_lesson_revision_id uuid references public.lesson_revisions(id) on delete set null,
 previous_version integer,
 resulting_version integer,
 column_name text check(column_name is null or length(column_name) <= 120),
 error_message_vi text check(error_message_vi is null or length(error_message_vi) <= 1000),
 guidance_vi text check(guidance_vi is null or length(guidance_vi) <= 1000),
 created_at timestamptz not null default now()
);
create index import_batch_items_batch_idx on hanami_private.import_batch_items(batch_id, row_number);
create index import_batch_items_target_idx on hanami_private.import_batch_items(target_item_id) where target_item_id is not null;
alter table hanami_private.import_batch_items enable row level security;
revoke all on hanami_private.import_batch_items from public, anon, authenticated;

-- 6. Saved column-mapping presets per staff member & entity type.
create table hanami_private.import_mapping_presets(
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(name) between 1 and 80),
 entity_type text not null check(entity_type in ('vocabulary','kanji','grammar','question','dialogue','lesson')),
 mapping jsonb not null default '{}'::jsonb,
 defaults jsonb not null default '{}'::jsonb,
 created_by uuid references hanami_private.accounts(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (created_by, entity_type, name)
);
alter table hanami_private.import_mapping_presets enable row level security;
revoke all on hanami_private.import_mapping_presets from public, anon, authenticated;

-- Helper: build JSON snapshot of a content item for revisions & undo.
create or replace function hanami_private.content_item_snapshot(p hanami_private.content_items)
returns jsonb language sql immutable set search_path = '' as $$
 select jsonb_build_object(
  'id', p.id,
  'item_type', p.item_type,
  'code', p.code,
  'secondary_code', p.secondary_code,
  'level', p.level,
  'topic', p.topic,
  'subtype', p.subtype,
  'primary_text', p.primary_text,
  'reading_text', p.reading_text,
  'meaning_vi', p.meaning_vi,
  'search_text', p.search_text,
  'data', p.data,
  'audio_asset_id', p.audio_asset_id,
  'image_asset_id', p.image_asset_id,
  'source', p.source,
  'rights_status', p.rights_status,
  'status', p.status,
  'version', p.version,
  'content_hash', p.content_hash,
  'archived_at', p.archived_at
 )
$$;

-- Helper: enforce staff role.
create or replace function hanami_private.require_staff() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
 me uuid := hanami_private.account_id();
begin
 if me is null or coalesce(hanami_private.member_role(), '') not in ('editor','admin') then
  raise insufficient_privilege;
 end if;
 return me;
end $$;

create or replace function hanami_private.require_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
 me uuid := hanami_private.account_id();
begin
 if me is null or coalesce(hanami_private.member_role(), '') <> 'admin' then
  raise insufficient_privilege;
 end if;
 return me;
end $$;
