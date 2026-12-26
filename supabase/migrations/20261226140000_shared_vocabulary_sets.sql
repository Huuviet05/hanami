-- Migration #20: Shared vocabulary sets, source placements, per-user progress,
-- standalone CMS review/publish workflow, learner read RPCs, and FSRS save_note support.
-- Additive & backward-compatible. Never modifies lessonSchema, FSRS schedules, or published lessons.
set lock_timeout = '5s';

-- 1. Extend audit & revision action constraints safely.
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
    and pg_get_constraintdef(c.oid) ilike '%action%'
 loop
  execute format('alter table hanami_private.content_audit_log drop constraint %I', cname);
 end loop;
 for cname in
  select c.conname from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'hanami_private'
    and t.relname = 'content_item_revisions'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%action%'
 loop
  execute format('alter table hanami_private.content_item_revisions drop constraint %I', cname);
 end loop;
end $$;

alter table hanami_private.content_audit_log
 add constraint content_audit_log_action_check
  check (action in (
   'publish','hide','purge','create_correction','cancel_question',
   'bulk_import','undo_import','content_archive','content_restore','link_asset',
   'review','approve_rights','unpublish'
  ));

alter table hanami_private.content_item_revisions
 add constraint content_item_revisions_action_check
  check (action in (
   'create','update','import_create','import_update','archive','restore','undo_archive','undo_restore',
   'review','approve_rights','publish','unpublish'
  ));

-- 2. Normalized shared vocabulary placement table & per-learner study progress table.
create table hanami_private.word_set_placements (
 id uuid primary key default gen_random_uuid(),
 item_id uuid not null references hanami_private.content_items(id) on delete cascade,
 collection_name text not null check (length(trim(collection_name)) between 1 and 120),
 edition text not null default '1' check (length(trim(edition)) between 1 and 60),
 level text not null check (level in ('N5','N4','N3','N2','N1')),
 unit_number integer not null check (unit_number between 1 and 9999),
 group_name text not null check (length(trim(group_name)) between 1 and 120),
 lesson_number integer check (lesson_number is null or lesson_number between 1 and 9999),
 source_order integer not null check (source_order between 1 and 999999),
 source_range text check (source_range is null or length(trim(source_range)) <= 60),
 status text not null default 'draft' check (status in ('draft','published','archived')),
 import_batch_id uuid references hanami_private.import_batches(id) on delete set null,
 created_at timestamptz not null default now()
);

create unique index word_set_placements_slot_uniq
 on hanami_private.word_set_placements (
  collection_name, edition, level, unit_number, group_name, coalesce(lesson_number, 0), source_order
 ) where status <> 'archived';
create index word_set_placements_item_idx on hanami_private.word_set_placements (item_id);
create index word_set_placements_batch_idx on hanami_private.word_set_placements (import_batch_id) where import_batch_id is not null;
create index word_set_placements_browse_idx on hanami_private.word_set_placements (
 status, level, collection_name, edition, unit_number, group_name, lesson_number nulls first, source_order
);

alter table hanami_private.word_set_placements enable row level security;
revoke all on hanami_private.word_set_placements from public, anon, authenticated;
grant select on hanami_private.word_set_placements to hanami_backup_role;
create policy backup_read on hanami_private.word_set_placements for select to hanami_backup_role using (true);

create table hanami_private.word_set_progress (
 owner_id uuid not null references public.profiles(user_id) on delete cascade,
 placement_id uuid not null references hanami_private.word_set_placements(id) on delete cascade,
 seen_count integer not null default 1 check (seen_count >= 1),
 first_seen_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now(),
 primary key (owner_id, placement_id)
);

create index word_set_progress_owner_recent_idx on hanami_private.word_set_progress (owner_id, last_seen_at desc);
create index word_set_progress_placement_idx on hanami_private.word_set_progress (placement_id);

alter table hanami_private.word_set_progress enable row level security;
revoke all on hanami_private.word_set_progress from public, anon, authenticated;
grant select on hanami_private.word_set_progress to hanami_backup_role;
create policy backup_read on hanami_private.word_set_progress for select to hanami_backup_role using (true);

-- 3. Keep OPS-06 backup operator coverage aligned with the two new tables.
alter function hanami_private.backup_coverage() rename to backup_coverage_v1;
revoke all on function hanami_private.backup_coverage_v1() from hanami_backup_role;
create function hanami_private.backup_coverage() returns jsonb
language sql stable security definer set search_path = '' as $$
 select hanami_private.backup_coverage_v1() || jsonb_build_object(
  'word_set_placements', (select count(*) from hanami_private.word_set_placements),
  'word_set_progress', (select count(*) from hanami_private.word_set_progress)
 )
$$;
revoke all on function hanami_private.backup_coverage() from public, anon, authenticated;
grant execute on function hanami_private.backup_coverage() to hanami_backup_role;

-- 4. Allow learners to download audio referenced by published & approved standalone vocab items.
create or replace function hanami_private.audio_visible(asset text) returns boolean
language sql stable security definer set search_path = '' as $$
 select exists (
  select 1 from public.lesson_revisions r
  where r.published_at is not null and r.withdrawn_at is null
    and r.body->'dialogue' @> jsonb_build_array(jsonb_build_object('audio_asset_id', asset))
 ) or exists (
  select 1 from hanami_private.content_items ci
  where ci.status = 'published' and ci.rights_status = 'approved'
    and ci.audio_asset_id = asset
 )
$$;

-- 5. Search folding helper (NFKC + lowercase + Katakana->Hiragana).
create or replace function hanami_private.fold_search_text(input text) returns text
language sql immutable set search_path = '' as $$
 select translate(
  lower(trim(pg_catalog.normalize(coalesce(input, ''), 'NFKC'))),
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンァィゥェォャュョッガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポヴ',
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんぁぃぅぇぉゃゅょっがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゔ'
 )
$$;
revoke all on function hanami_private.fold_search_text(text) from public, anon, authenticated;

-- 6. Internal helper: sync placements for a vocabulary content item.
-- Supports both short keys (series, edition, unit, title, lesson, position)
-- and canonical keys (collection_name, edition, unit_number, group_name, lesson_number, source_order).
create or replace function hanami_private.sync_item_placements(
 p_item_id uuid,
 p_level text,
 p_placements jsonb,
 p_batch_id uuid default null,
 p_replace_drafts boolean default true
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
 entry jsonb;
 v_collection text;
 v_edition text;
 v_unit integer;
 v_group text;
 v_lesson integer;
 v_order integer;
 v_range text;
 v_existing hanami_private.word_set_placements;
 v_keep_keys text[] := '{}'::text[];
 v_key text;
 v_added integer := 0;
begin
 if p_placements is null or jsonb_typeof(p_placements) <> 'array' then
  return 0;
 end if;
 if jsonb_array_length(p_placements) > 64 then
  raise exception 'PLACEMENT_INVALID_COUNT';
 end if;

 for entry in select value from jsonb_array_elements(p_placements) loop
  v_collection := trim(coalesce(entry->>'collection_name', entry->>'series', ''));
  v_edition := trim(coalesce(entry->>'edition', '1'));
  v_group := trim(coalesce(entry->>'group_name', entry->>'title', ''));
  v_range := nullif(trim(coalesce(entry->>'source_range', '')), '');

  if coalesce(nullif(trim(coalesce(entry->>'unit_number', entry->>'unit', '')), ''), '') !~ '^\d+$'
     or coalesce(nullif(trim(coalesce(entry->>'source_order', entry->>'position', '')), ''), '') !~ '^\d+$'
     or (nullif(trim(coalesce(entry->>'lesson_number', entry->>'lesson', '')), '') is not null
         and trim(coalesce(entry->>'lesson_number', entry->>'lesson', '')) !~ '^\d+$') then
   raise exception 'PLACEMENT_INVALID_FIELDS';
  end if;

  v_unit := trim(coalesce(entry->>'unit_number', entry->>'unit', ''))::integer;
  v_lesson := nullif(trim(coalesce(entry->>'lesson_number', entry->>'lesson', '')), '')::integer;
  v_order := trim(coalesce(entry->>'source_order', entry->>'position', ''))::integer;

  if length(v_collection) not between 1 and 120
     or length(v_edition) not between 1 and 60
     or v_unit is null or v_unit not between 1 and 9999
     or length(v_group) not between 1 and 120
     or (v_lesson is not null and v_lesson not between 1 and 9999)
     or v_order is null or v_order not between 1 and 999999 then
   raise exception 'PLACEMENT_INVALID_FIELDS';
  end if;

  v_key := jsonb_build_array(v_collection, v_edition, p_level, v_unit, v_group, coalesce(v_lesson, 0), v_order)::text;
  if v_key = any(v_keep_keys) then
   raise exception 'PLACEMENT_DUPLICATE_IN_ITEM %', v_key;
  end if;
  v_keep_keys := array_append(v_keep_keys, v_key);

  select * into v_existing
  from hanami_private.word_set_placements
  where status <> 'archived'
    and collection_name = v_collection
    and edition = v_edition
    and level = p_level
    and unit_number = v_unit
    and group_name = v_group
    and coalesce(lesson_number, 0) = coalesce(v_lesson, 0)
    and source_order = v_order
  for update;

  if v_existing.id is not null then
   if v_existing.item_id <> p_item_id then
    raise exception 'PLACEMENT_SLOT_CONFLICT % Unit % #% ', v_collection, v_unit, v_order;
   end if;
   if v_existing.status = 'draft' and v_existing.source_range is distinct from v_range then
    update hanami_private.word_set_placements set source_range = v_range where id = v_existing.id;
   end if;
  else
   insert into hanami_private.word_set_placements (
    item_id, collection_name, edition, level, unit_number, group_name,
    lesson_number, source_order, source_range, status, import_batch_id
   ) values (
    p_item_id, v_collection, v_edition, p_level, v_unit, v_group,
    v_lesson, v_order, v_range, 'draft', p_batch_id
   );
   v_added := v_added + 1;
  end if;
 end loop;

 if p_replace_drafts then
  delete from hanami_private.word_set_placements
  where item_id = p_item_id
    and status = 'draft'
    and not (
     jsonb_build_array(collection_name, edition, level, unit_number, group_name, coalesce(lesson_number, 0), source_order)::text = any(v_keep_keys)
    );
 end if;

 return v_added;
end $$;
revoke all on function hanami_private.sync_item_placements(uuid, text, jsonb, uuid, boolean) from public, anon, authenticated;

-- 7. Helper to format placements array for CMS read RPCs.
create or replace function hanami_private.item_placements_json(p_item_id uuid) returns jsonb
language sql stable set search_path = '' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id', wp.id,
  'collection_name', wp.collection_name,
  'edition', wp.edition,
  'level', wp.level,
  'unit_number', wp.unit_number,
  'group_name', wp.group_name,
  'lesson_number', wp.lesson_number,
  'source_order', wp.source_order,
  'source_range', wp.source_range,
  'status', wp.status,
  'import_batch_id', wp.import_batch_id
 ) order by wp.level, wp.collection_name, wp.unit_number, wp.lesson_number nulls first, wp.source_order), '[]'::jsonb)
 from hanami_private.word_set_placements wp
 where wp.item_id = p_item_id and wp.status <> 'archived'
$$;
revoke all on function hanami_private.item_placements_json(uuid) from public, anon, authenticated;

-- 8. Update detect_content_duplicates to check BOTH library content_items AND published lesson vocabulary.
-- Distinguishes exact_code, exact_content, same_surface_reading_diff_meaning (ambiguous),
-- same_surface_diff_reading (e.g. 開く あく/ひらく), and same_reading_diff_meaning (e.g. 橋/箸 はし).
create or replace function hanami_private.detect_content_duplicates(payload jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
 p_type text := payload->>'item_type';
 v_rows jsonb := coalesce(payload->'rows', '[]'::jsonb);
 v_matches jsonb;
begin
 perform hanami_private.require_staff();
 with input_rows as (
  select
   (r->>'row_number')::int as row_number,
   nullif(trim(coalesce(r->>'code','')), '') as code,
   nullif(trim(coalesce(r->>'primary_text','')), '') as primary_text,
   nullif(trim(coalesce(r->>'reading_text','')), '') as reading_text,
   nullif(trim(coalesce(r->>'meaning_vi','')), '') as meaning_vi,
   nullif(r->>'content_hash', '') as content_hash
  from jsonb_array_elements(v_rows) r
 ),
 lesson_vocab as (
  select
   l.lesson_id,
   l.body->>'level' as level,
   coalesce(l.body->>'title_vi', l.lesson_id) as title_vi,
   v->>'sense_id' as code,
   v->>'surface' as primary_text,
   v->>'reading' as reading_text,
   v->>'gloss_vi' as meaning_vi,
   v->>'part_of_speech' as subtype
  from hanami_private.current_lessons l
  cross join lateral jsonb_array_elements(l.body->'vocabulary') v
  where p_type = 'vocabulary'
 )
 select coalesce(jsonb_agg(jsonb_build_object(
  'row_number', inp.row_number,
  'match_source', case
   when by_code.id is not null or by_hash.id is not null or by_ambig.id is not null or by_surf.id is not null or by_read.id is not null
    then 'library'
   else 'lesson'
  end,
  'lesson_id', case
   when by_code.id is not null or by_hash.id is not null or by_ambig.id is not null or by_surf.id is not null or by_read.id is not null
    then null
   else coalesce(l_code.lesson_id, l_exact.lesson_id, l_ambig.lesson_id, l_surf.lesson_id, l_read.lesson_id)
  end,
  'match_kind', case
   when by_code.id is not null and inp.content_hash = by_code.content_hash then 'exact_content'
   when by_code.id is not null then 'exact_code'
   when by_hash.id is not null then 'exact_content'
   when by_ambig.id is not null then 'same_surface_reading_diff_meaning'
   when by_surf.id is not null then 'same_surface_diff_reading'
   when by_read.id is not null then 'same_reading_diff_meaning'
   when l_code.code is not null and lower(trim(coalesce(l_code.meaning_vi,''))) = lower(trim(coalesce(inp.meaning_vi,'')))
        and coalesce(l_code.reading_text,'') = coalesce(inp.reading_text,'') then 'exact_content'
   when l_code.code is not null then 'exact_code'
   when l_exact.code is not null then 'exact_content'
   when l_ambig.code is not null then 'same_surface_reading_diff_meaning'
   when l_surf.code is not null then 'same_surface_diff_reading'
   when l_read.code is not null then 'same_reading_diff_meaning'
  end,
  'existing', case
   when by_code.id is not null then hanami_private.content_item_snapshot(by_code)
   when by_hash.id is not null then hanami_private.content_item_snapshot(by_hash)
   when by_ambig.id is not null then hanami_private.content_item_snapshot(by_ambig)
   when by_surf.id is not null then hanami_private.content_item_snapshot(by_surf)
   when by_read.id is not null then hanami_private.content_item_snapshot(by_read)
   when l_code.code is not null then jsonb_build_object(
    'id', gen_random_uuid(), 'code', l_code.code, 'primary_text', l_code.primary_text,
    'reading_text', l_code.reading_text, 'meaning_vi', l_code.meaning_vi,
    'level', l_code.level, 'status', 'published', 'version', 1, 'lesson_id', l_code.lesson_id
   )
   when l_exact.code is not null then jsonb_build_object(
    'id', gen_random_uuid(), 'code', l_exact.code, 'primary_text', l_exact.primary_text,
    'reading_text', l_exact.reading_text, 'meaning_vi', l_exact.meaning_vi,
    'level', l_exact.level, 'status', 'published', 'version', 1, 'lesson_id', l_exact.lesson_id
   )
   when l_ambig.code is not null then jsonb_build_object(
    'id', gen_random_uuid(), 'code', l_ambig.code, 'primary_text', l_ambig.primary_text,
    'reading_text', l_ambig.reading_text, 'meaning_vi', l_ambig.meaning_vi,
    'level', l_ambig.level, 'status', 'published', 'version', 1, 'lesson_id', l_ambig.lesson_id
   )
   when l_surf.code is not null then jsonb_build_object(
    'id', gen_random_uuid(), 'code', l_surf.code, 'primary_text', l_surf.primary_text,
    'reading_text', l_surf.reading_text, 'meaning_vi', l_surf.meaning_vi,
    'level', l_surf.level, 'status', 'published', 'version', 1, 'lesson_id', l_surf.lesson_id
   )
   else jsonb_build_object(
    'id', gen_random_uuid(), 'code', l_read.code, 'primary_text', l_read.primary_text,
    'reading_text', l_read.reading_text, 'meaning_vi', l_read.meaning_vi,
    'level', l_read.level, 'status', 'published', 'version', 1, 'lesson_id', l_read.lesson_id
   )
  end
 )), '[]'::jsonb) into v_matches
 from input_rows inp
 left join lateral (
  select * from hanami_private.content_items ci
  where ci.item_type = p_type and inp.code is not null and ci.code = inp.code
  limit 1
 ) by_code on true
 left join lateral (
  select * from hanami_private.content_items ci
  where by_code.id is null and ci.item_type = p_type and ci.status <> 'archived'
    and inp.content_hash is not null and ci.content_hash = inp.content_hash
  limit 1
 ) by_hash on true
 left join lateral (
  select * from hanami_private.content_items ci
  where by_code.id is null and by_hash.id is null and ci.item_type = p_type and ci.status <> 'archived'
    and inp.primary_text is not null and ci.primary_text = inp.primary_text
    and inp.reading_text is not null and ci.reading_text = inp.reading_text
    and lower(trim(ci.meaning_vi)) is distinct from lower(trim(coalesce(inp.meaning_vi, '')))
  limit 1
 ) by_ambig on true
 left join lateral (
  select * from hanami_private.content_items ci
  where by_code.id is null and by_hash.id is null and by_ambig.id is null and ci.item_type = p_type and ci.status <> 'archived'
    and inp.primary_text is not null and ci.primary_text = inp.primary_text
    and coalesce(ci.reading_text, '') is distinct from coalesce(inp.reading_text, '')
  limit 1
 ) by_surf on true
 left join lateral (
  select * from hanami_private.content_items ci
  where by_code.id is null and by_hash.id is null and by_ambig.id is null and by_surf.id is null
    and ci.item_type = p_type and ci.status <> 'archived'
    and inp.reading_text is not null and ci.reading_text = inp.reading_text
    and lower(ci.meaning_vi) is distinct from lower(coalesce(inp.meaning_vi, ''))
  limit 1
 ) by_read on true
 left join lateral (
  select * from lesson_vocab lv
  where by_code.id is null and by_hash.id is null and by_ambig.id is null and by_surf.id is null and by_read.id is null
    and inp.code is not null and lv.code = inp.code
  limit 1
 ) l_code on true
 left join lateral (
  select * from lesson_vocab lv
  where by_code.id is null and by_hash.id is null and by_ambig.id is null and by_surf.id is null and by_read.id is null
    and l_code.code is null
    and inp.primary_text is not null and lv.primary_text = inp.primary_text
    and inp.reading_text is not null and lv.reading_text = inp.reading_text
    and lower(trim(lv.meaning_vi)) = lower(trim(coalesce(inp.meaning_vi, '')))
  limit 1
 ) l_exact on true
 left join lateral (
  select * from lesson_vocab lv
  where by_code.id is null and by_hash.id is null and by_ambig.id is null and by_surf.id is null and by_read.id is null
    and l_code.code is null and l_exact.code is null
    and inp.primary_text is not null and lv.primary_text = inp.primary_text
    and inp.reading_text is not null and lv.reading_text = inp.reading_text
    and lower(trim(lv.meaning_vi)) is distinct from lower(trim(coalesce(inp.meaning_vi, '')))
  limit 1
 ) l_ambig on true
 left join lateral (
  select * from lesson_vocab lv
  where by_code.id is null and by_hash.id is null and by_ambig.id is null and by_surf.id is null and by_read.id is null
    and l_code.code is null and l_exact.code is null and l_ambig.code is null
    and inp.primary_text is not null and lv.primary_text = inp.primary_text
    and coalesce(lv.reading_text, '') is distinct from coalesce(inp.reading_text, '')
  limit 1
 ) l_surf on true
 left join lateral (
  select * from lesson_vocab lv
  where by_code.id is null and by_hash.id is null and by_ambig.id is null and by_surf.id is null and by_read.id is null
    and l_code.code is null and l_exact.code is null and l_ambig.code is null and l_surf.code is null
    and inp.reading_text is not null and lv.reading_text = inp.reading_text
    and lower(lv.meaning_vi) is distinct from lower(coalesce(inp.meaning_vi, ''))
  limit 1
 ) l_read on true
 where by_code.id is not null or by_hash.id is not null or by_ambig.id is not null or by_surf.id is not null or by_read.id is not null
    or l_code.code is not null or l_exact.code is not null or l_ambig.code is not null or l_surf.code is not null or l_read.code is not null;

 return jsonb_build_object('matches', v_matches);
end $$;

-- 9. Update get_content_item and list_content_items to include normalized placements.
create or replace function hanami_private.get_content_item(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
 r hanami_private.content_items;
begin
 perform hanami_private.require_staff();
 select * into r from hanami_private.content_items where id = p_id;
 if r.id is null then return null; end if;
 return jsonb_build_object(
  'item', hanami_private.content_item_snapshot(r) || jsonb_build_object(
   'created_at', r.created_at, 'updated_at', r.updated_at,
   'last_import_batch_id', r.last_import_batch_id,
   'placements', hanami_private.item_placements_json(r.id)
  ),
  'revisions', coalesce((
   select jsonb_agg(jsonb_build_object(
    'version', rv.version, 'action', rv.action, 'reason', rv.reason,
    'import_batch_id', rv.import_batch_id, 'created_at', rv.created_at, 'snapshot', rv.snapshot
   ) order by rv.version desc)
   from (select * from hanami_private.content_item_revisions where item_id = p_id order by version desc limit 30) rv
  ), '[]'::jsonb),
  'linked_lessons', coalesce((
   select jsonb_agg(jsonb_build_object(
    'lesson_revision_id', l.lesson_revision_id, 'lesson_id', lr.lesson_id,
    'revision', lr.revision, 'title_vi', coalesce(lr.body->>'title_vi', lr.lesson_id),
    'published_at', lr.published_at, 'linked_version', l.linked_version
   ) order by lr.updated_at desc)
   from hanami_private.lesson_content_links l
   join public.lesson_revisions lr on lr.id = l.lesson_revision_id
   where l.item_id = p_id
  ), '[]'::jsonb)
 );
end $$;

create or replace function hanami_private.list_content_items(filters jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
 p_type text := nullif(filters->>'item_type', '');
 p_level text := nullif(filters->>'level', '');
 p_status text := nullif(filters->>'status', '');
 p_topic text := nullif(filters->>'topic', '');
 p_subtype text := nullif(filters->>'subtype', '');
 p_missing_media boolean := coalesce((filters->>'missing_media')::boolean, false);
 p_query text := nullif(trim(coalesce(filters->>'query', '')), '');
 p_sort text := coalesce(nullif(filters->>'sort', ''), 'updated_desc');
 p_page int := greatest(1, coalesce((filters->>'page')::int, 1));
 p_size int := least(100, greatest(1, coalesce((filters->>'page_size')::int, 25)));
 p_ids uuid[];
 v_like text;
 v_total int;
 v_snapshot text;
 v_items jsonb;
begin
 perform hanami_private.require_staff();
 if filters ? 'ids' and jsonb_typeof(filters->'ids') = 'array' then
  select coalesce(array_agg(val::uuid), array[]::uuid[]) into p_ids
  from jsonb_array_elements_text(filters->'ids') val
  where val ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
 end if;
 if p_query is not null then
  v_like := '%' || replace(replace(replace(lower(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%';
 end if;

 select count(*)::int,
  case when filters->>'export'='true'
   then md5(coalesce(string_agg(i.id::text || ':' || i.version::text, ',' order by i.id)
    filter (where filters->>'export'='true'), ''))
  end into v_total, v_snapshot
 from hanami_private.content_items i
 where (p_type is null or i.item_type = p_type)
   and (p_level is null or i.level = p_level)
   and (case when p_status is null then i.status <> 'archived' when p_status = 'all' then true else i.status = p_status end)
   and (p_topic is null or i.topic = p_topic)
   and (p_subtype is null or i.subtype = p_subtype)
   and (p_ids is null or i.id = any(p_ids))
   and (not p_missing_media or (
    (i.audio_asset_id is null and i.item_type in ('vocabulary','dialogue'))
    or (i.audio_asset_id is not null and not exists(select 1 from storage.objects o where o.bucket_id='lesson-audio' and o.name=i.audio_asset_id))
    or (i.image_asset_id is not null and not exists(select 1 from storage.objects o where o.bucket_id='lesson-media' and o.name=i.image_asset_id))
   ))
   and (v_like is null or i.search_text like v_like or lower(i.code) like v_like or lower(i.primary_text) like v_like or lower(coalesce(i.reading_text,'')) like v_like or lower(i.meaning_vi) like v_like);

 select coalesce(jsonb_agg(row_json), '[]'::jsonb) into v_items
 from (
  select jsonb_build_object(
   'id', i.id, 'item_type', i.item_type, 'code', i.code, 'secondary_code', i.secondary_code,
   'level', i.level, 'topic', i.topic, 'subtype', i.subtype,
   'primary_text', i.primary_text, 'reading_text', i.reading_text, 'meaning_vi', i.meaning_vi,
   'data', i.data, 'audio_asset_id', i.audio_asset_id, 'image_asset_id', i.image_asset_id,
   'source', i.source, 'rights_status', i.rights_status, 'status', i.status,
   'version', i.version, 'content_hash', i.content_hash,
   'last_import_batch_id', i.last_import_batch_id,
   'created_at', i.created_at, 'updated_at', i.updated_at, 'archived_at', i.archived_at,
   'linked_lessons_count', (select count(*)::int from hanami_private.lesson_content_links l where l.item_id = i.id),
   'placements', case when i.item_type = 'vocabulary' then hanami_private.item_placements_json(i.id) else '[]'::jsonb end,
   'audio_exists', case when i.audio_asset_id is null then null else exists(select 1 from storage.objects o where o.bucket_id='lesson-audio' and o.name=i.audio_asset_id and coalesce((o.metadata->>'size')::bigint,0)>0) end,
   'image_exists', case when i.image_asset_id is null then null else exists(select 1 from storage.objects o where o.bucket_id='lesson-media' and o.name=i.image_asset_id and coalesce((o.metadata->>'size')::bigint,0)>0) end
  ) as row_json
  from hanami_private.content_items i
  where (p_type is null or i.item_type = p_type)
    and (p_level is null or i.level = p_level)
    and (case when p_status is null then i.status <> 'archived' when p_status = 'all' then true else i.status = p_status end)
    and (p_topic is null or i.topic = p_topic)
    and (p_subtype is null or i.subtype = p_subtype)
    and (p_ids is null or i.id = any(p_ids))
    and (not p_missing_media or (
     (i.audio_asset_id is null and i.item_type in ('vocabulary','dialogue'))
     or (i.audio_asset_id is not null and not exists(select 1 from storage.objects o where o.bucket_id='lesson-audio' and o.name=i.audio_asset_id))
     or (i.image_asset_id is not null and not exists(select 1 from storage.objects o where o.bucket_id='lesson-media' and o.name=i.image_asset_id))
    ))
    and (v_like is null or i.search_text like v_like or lower(i.code) like v_like or lower(i.primary_text) like v_like or lower(coalesce(i.reading_text,'')) like v_like or lower(i.meaning_vi) like v_like)
  order by
   case when p_sort = 'created_desc' then i.created_at end desc nulls last,
   case when p_sort = 'created_asc' then i.created_at end asc nulls last,
   case when p_sort = 'code_asc' then i.code end asc nulls last,
   case when p_sort = 'updated_asc' then i.updated_at end asc nulls last,
   i.updated_at desc, i.code asc, i.id asc
  offset (p_page - 1) * p_size
  limit p_size
 ) sub;

 return jsonb_build_object(
  'items', v_items,
  'total', v_total, 'snapshot', v_snapshot,
  'page', p_page,
  'page_size', p_size,
  'topics', coalesce((
   select jsonb_agg(distinct topic order by topic)
   from hanami_private.content_items
   where (p_type is null or item_type = p_type) and status <> 'archived'
  ), '[]'::jsonb)
 );
end $$;

-- 10. Sync placements inside upsert_content_item.
create or replace function hanami_private.upsert_content_item(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_staff();
 p_id uuid := nullif(payload->>'id', '')::uuid;
 p_expected integer := (payload->>'expected_version')::integer;
 p_type text := payload->>'item_type';
 p_code text := trim(coalesce(payload->>'code', ''));
 existing hanami_private.content_items;
 saved hanami_private.content_items;
 v_hash text;
begin
 v_hash := coalesce(
  nullif(payload->>'content_hash', ''),
  encode(sha256(convert_to(coalesce(payload->>'primary_text','')||'|'||coalesce(payload->>'reading_text','')||'|'||coalesce(payload->>'meaning_vi',''), 'UTF8')), 'hex')
 );
 if p_id is not null then
  select * into strict existing from hanami_private.content_items where id = p_id for update;
  if existing.status = 'published' then
   raise exception 'PUBLISHED_IMMUTABLE';
  end if;
  if p_expected is null or existing.version <> p_expected then
   return jsonb_build_object('conflict', true, 'id', existing.id, 'current_version', existing.version, 'updated_at', existing.updated_at);
  end if;
  update hanami_private.content_items set
   secondary_code = nullif(trim(coalesce(payload->>'secondary_code','')), ''),
   level = coalesce(nullif(payload->>'level',''), existing.level),
   topic = coalesce(nullif(trim(coalesce(payload->>'topic','')), ''), existing.topic),
   subtype = nullif(trim(coalesce(payload->>'subtype','')), ''),
   primary_text = coalesce(nullif(trim(coalesce(payload->>'primary_text','')), ''), existing.primary_text),
   reading_text = nullif(trim(coalesce(payload->>'reading_text','')), ''),
   meaning_vi = coalesce(payload->>'meaning_vi', existing.meaning_vi),
   search_text = lower(coalesce(nullif(payload->>'search_text',''), existing.search_text)),
   data = coalesce(payload->'data', existing.data),
   audio_asset_id = nullif(trim(coalesce(payload->>'audio_asset_id','')), ''),
   image_asset_id = nullif(trim(coalesce(payload->>'image_asset_id','')), ''),
   source = coalesce(nullif(trim(coalesce(payload->>'source','')), ''), existing.source),
   version = existing.version + 1,
   content_hash = v_hash,
   updated_by = me,
   updated_at = now()
  where id = p_id
  returning * into saved;

  if saved.item_type = 'vocabulary' and saved.data ? 'placements' then
   perform hanami_private.sync_item_placements(saved.id, saved.level, saved.data->'placements', null, true);
  end if;

  insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
  values (saved.id, saved.version, 'update', hanami_private.content_item_snapshot(saved), me, nullif(trim(coalesce(payload->>'reason','')), ''));
  return jsonb_build_object('conflict', false, 'id', saved.id, 'code', saved.code, 'version', saved.version, 'updated_at', saved.updated_at);
 end if;

 insert into hanami_private.content_items(
  item_type, code, secondary_code, level, topic, subtype,
  primary_text, reading_text, meaning_vi, search_text, data,
  audio_asset_id, image_asset_id, source, rights_status, status,
  version, content_hash, created_by, updated_by
 ) values (
  p_type, p_code, nullif(trim(coalesce(payload->>'secondary_code','')), ''),
  coalesce(nullif(payload->>'level',''), 'N5'),
  coalesce(nullif(trim(coalesce(payload->>'topic','')), ''), 'Giao tiếp'),
  nullif(trim(coalesce(payload->>'subtype','')), ''),
  trim(coalesce(payload->>'primary_text','')),
  nullif(trim(coalesce(payload->>'reading_text','')), ''),
  coalesce(payload->>'meaning_vi',''),
  lower(coalesce(payload->>'search_text','')),
  coalesce(payload->'data', '{}'::jsonb),
  nullif(trim(coalesce(payload->>'audio_asset_id','')), ''),
  nullif(trim(coalesce(payload->>'image_asset_id','')), ''),
  coalesce(nullif(trim(coalesce(payload->>'source','')), ''), 'Tự biên soạn cho Hanami'),
  'pending_editor_review',
  'draft',
  1, v_hash, me, me
 )
 on conflict (item_type, code) do nothing
 returning * into saved;

 if saved.id is null then
  raise exception 'DUPLICATE_CODE %', p_code;
 end if;

 if saved.item_type = 'vocabulary' and saved.data ? 'placements' then
  perform hanami_private.sync_item_placements(saved.id, saved.level, saved.data->'placements', null, true);
 end if;

 insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
 values (saved.id, 1, 'create', hanami_private.content_item_snapshot(saved), me, nullif(trim(coalesce(payload->>'reason','')), ''));
 return jsonb_build_object('conflict', false, 'id', saved.id, 'code', saved.code, 'version', saved.version, 'updated_at', saved.updated_at);
end $$;

-- 11. Sync placements atomically inside commit_content_import (including idempotent re-import & multi-group reuse).
create or replace function hanami_private.commit_content_import(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_staff();
 p_key text := trim(coalesce(payload->>'idempotency_key', ''));
 p_batch_id uuid := nullif(payload->>'batch_id', '')::uuid;
 p_chunk_index int := coalesce((payload->>'chunk_index')::int, 0);
 p_final boolean := coalesce((payload->>'is_final_chunk')::boolean, true);
 p_type text := payload->>'entity_type';
 p_format text := coalesce(payload->>'source_format', 'xlsx');
 p_file text := left(coalesce(nullif(payload->>'file_name',''), 'import'), 255);
 p_sheet text := nullif(left(coalesce(payload->>'sheet_name',''), 120), '');
 p_strategy text := coalesce(payload->>'duplicate_strategy', 'skip');
 p_total int := coalesce((payload->>'total_rows')::int, 0);
 p_duration int := greatest(0, coalesce((payload->>'duration_ms')::int, 0));
 p_rows jsonb := coalesce(payload->'rows', '[]'::jsonb);
 b hanami_private.import_batches;
 item jsonb;
 existing hanami_private.content_items;
 saved hanami_private.content_items;
 v_code text;
 v_new_code text;
 v_hash text;
 v_row_num int;
 v_chunks jsonb;
 v_digest text;
 v_received int;
 c_created int := 0;
 c_updated int := 0;
 c_skipped int := 0;
 c_errors int := 0;
 c_placements_added int := 0;
 v_p_added int := 0;
 v_suffix int;
begin
 if length(p_key) < 8 then raise invalid_parameter_value; end if;
 if p_type not in ('vocabulary','kanji','grammar','question','dialogue') then raise invalid_parameter_value; end if;
 if p_strategy not in ('skip','update_draft','create_new','correction_draft') then raise invalid_parameter_value; end if;
 if jsonb_array_length(p_rows) not between 1 and 500 or p_total not between 1 and 20000
    or p_chunk_index < 0 then raise exception 'INVALID_CHUNK'; end if;
 perform pg_advisory_xact_lock(71609, hashtext(p_type));
 v_digest := encode(sha256(convert_to(jsonb_build_array(
   p_type,p_format,p_file,p_sheet,p_strategy,p_total,p_chunk_index,p_final,p_rows,
   coalesce(payload->'mapping_snapshot','{}'::jsonb))::text, 'UTF8')), 'hex');
 select * into b from hanami_private.import_batches
 where actor_id=me and idempotency_key=p_key for update;
 if b.id is null then
  if p_batch_id is not null or p_chunk_index <> 0 then raise exception 'INVALID_CHUNK'; end if;
  insert into hanami_private.import_batches(
   batch_code, idempotency_key, actor_id, entity_type, source_format, file_name, sheet_name,
   duplicate_strategy, status, total_rows, mapping_snapshot, summary
  ) values (
   'IMP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
   p_key, me, p_type, p_format, p_file, p_sheet, p_strategy, 'processing',
   greatest(p_total, jsonb_array_length(p_rows)),
   coalesce(payload->'mapping_snapshot', '{}'::jsonb),
   jsonb_build_object('chunks', '[]'::jsonb, 'placements_added', 0)
  ) returning * into b;
 else
  if b.undone_at is not null or b.status='undone' or b.summary ? 'stopped' then
   raise exception 'BATCH_CLOSED';
  end if;
  if (p_batch_id is distinct from b.id and (p_chunk_index <> 0 or p_batch_id is not null))
    or (b.entity_type,b.source_format,b.file_name,b.sheet_name,b.duplicate_strategy,b.total_rows,b.mapping_snapshot)
       is distinct from (p_type,p_format,p_file,p_sheet,p_strategy,p_total,coalesce(payload->'mapping_snapshot','{}'::jsonb))
  then raise exception 'IDEMPOTENCY_MISMATCH'; end if;
  v_chunks := b.summary->'chunks';
  if p_chunk_index < jsonb_array_length(v_chunks) then
   if v_chunks->>p_chunk_index is distinct from v_digest then raise exception 'IDEMPOTENCY_MISMATCH'; end if;
   return jsonb_build_object(
    'replayed', true, 'chunk_replayed', true, 'batch_id', b.id, 'batch_code', b.batch_code, 'status', b.status,
    'total_rows', b.total_rows, 'created_count', b.created_count, 'updated_count', b.updated_count,
    'skipped_count', b.skipped_count, 'error_count', b.error_count, 'duration_ms', b.duration_ms,
    'placements_added', coalesce((b.summary->>'placements_added')::int, 0)
   );
  end if;
  if b.status <> 'processing' then raise exception 'BATCH_CLOSED'; end if;
 end if;
 v_received := b.created_count + b.updated_count + b.skipped_count + b.error_count + jsonb_array_length(p_rows);
 if p_chunk_index <> jsonb_array_length(b.summary->'chunks') or v_received > p_total
    or p_final <> (v_received = p_total) then raise exception 'INVALID_CHUNK'; end if;

 perform ci.id from hanami_private.content_items ci
 join (select distinct trim(r->>'code') code from jsonb_array_elements(p_rows) r) incoming on incoming.code=ci.code
 where ci.item_type=p_type order by ci.id for update of ci;

 for item in select * from jsonb_array_elements(p_rows) loop
  v_row_num := greatest(0, coalesce((item->>'row_number')::int, 0));
  v_code := trim(coalesce(item->>'code', ''));
  if v_code !~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$' then
   insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, column_name, error_message_vi, guidance_vi)
   values (b.id, v_row_num, nullif(item->>'sheet_name',''), left(v_code, 80), 'error', 'code', 'Mã học liệu không hợp lệ.', 'Chỉ dùng chữ Latin, số, gạch ngang hoặc gạch dưới.');
   c_errors := c_errors + 1;
   continue;
  end if;
  v_hash := coalesce(
   nullif(item->>'content_hash',''),
   encode(sha256(convert_to(coalesce(item->>'primary_text','')||'|'||coalesce(item->>'reading_text','')||'|'||coalesce(item->>'meaning_vi',''), 'UTF8')), 'hex')
  );

  select * into existing from hanami_private.content_items where item_type = p_type and code = v_code for update;
  if existing.id is null and (item->>'expected_item_id' is not null or item->>'expected_version' is not null)
    and p_strategy in ('update_draft','correction_draft') then raise exception 'IMPORT_CONFLICT %', v_code; end if;
  if existing.id is null and p_strategy <> 'create_new' then
   select * into existing from hanami_private.content_items
   where item_type=p_type and content_hash=v_hash and status <> 'archived' order by id limit 1;
  end if;
  if existing.id is not null then
   if p_strategy='skip' or (p_strategy <> 'create_new' and existing.code <> v_code) then
    if p_type = 'vocabulary' and existing.status <> 'archived'
       and existing.code = v_code and existing.content_hash = v_hash
       and jsonb_typeof(item->'data'->'placements') = 'array' then
     begin
      v_p_added := hanami_private.sync_item_placements(existing.id, existing.level, item->'data'->'placements', b.id, false);
      c_placements_added := c_placements_added + v_p_added;
     exception when others then
      if sqlerrm like 'PLACEMENT_%' then
       insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, target_item_id, column_name, error_message_vi, guidance_vi)
       values (b.id, v_row_num, nullif(item->>'sheet_name',''), v_code, 'error', existing.id, 'placements', 'Vị trí trong bộ bị trùng với một từ khác hoặc sai định dạng.', 'Kiểm tra Unit, nhóm, Bài và số thứ tự gốc.');
       c_errors := c_errors + 1;
       continue;
      end if;
      raise;
     end;
    end if;
    insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, target_item_id, previous_version, resulting_version, error_message_vi)
    values (b.id, v_row_num, nullif(item->>'sheet_name',''), v_code, 'skipped', existing.id, existing.version, existing.version, 'Bỏ qua do trùng mã hoặc nội dung.');
    c_skipped := c_skipped + 1;
    continue;
   elsif p_strategy in ('update_draft', 'correction_draft') then
    if existing.id is distinct from (item->>'expected_item_id')::uuid
      or existing.version is distinct from (item->>'expected_version')::int
      or exists (select 1 from hanami_private.import_batch_items
                 where batch_id=b.id and target_item_id=existing.id and action in ('created','updated'))
    then raise exception 'IMPORT_CONFLICT %', v_code; end if;
    if existing.status = 'published' then
     insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, target_item_id, column_name, error_message_vi, guidance_vi)
     values (b.id, v_row_num, nullif(item->>'sheet_name',''), v_code, 'error', existing.id, 'code', 'Không thể ghi đè mục đã xuất bản.', 'Tạo mã mới hoặc quy trình đính chính riêng.');
     c_errors := c_errors + 1;
     continue;
    end if;
    if existing.status = 'archived' then
     insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, target_item_id, column_name, error_message_vi, guidance_vi)
     values (b.id, v_row_num, nullif(item->>'sheet_name',''), v_code, 'skipped', existing.id, 'code', 'Mục hiện đang lưu trữ.', 'Khôi phục mục trước khi cập nhật.');
     c_skipped := c_skipped + 1;
     continue;
    end if;
    begin
     update hanami_private.content_items set
      secondary_code = nullif(trim(coalesce(item->>'secondary_code','')), ''),
      level = coalesce(nullif(item->>'level',''), existing.level),
      topic = coalesce(nullif(trim(coalesce(item->>'topic','')), ''), existing.topic),
      subtype = nullif(trim(coalesce(item->>'subtype','')), ''),
      primary_text = coalesce(nullif(trim(coalesce(item->>'primary_text','')), ''), existing.primary_text),
      reading_text = nullif(trim(coalesce(item->>'reading_text','')), ''),
      meaning_vi = coalesce(item->>'meaning_vi', existing.meaning_vi),
      search_text = lower(coalesce(nullif(item->>'search_text',''), existing.search_text)),
      data = coalesce(item->'data', existing.data),
      audio_asset_id = coalesce(nullif(trim(coalesce(item->>'audio_asset_id','')), ''), existing.audio_asset_id),
      image_asset_id = coalesce(nullif(trim(coalesce(item->>'image_asset_id','')), ''), existing.image_asset_id),
      source = coalesce(nullif(trim(coalesce(item->>'source','')), ''), existing.source),
      version = existing.version + 1,
      status = 'draft', rights_status = 'pending_editor_review',
      content_hash = v_hash,
      updated_by = me,
      last_import_batch_id = b.id,
      updated_at = now()
     where id = existing.id
     returning * into saved;

     if p_type = 'vocabulary' and saved.data ? 'placements' then
      v_p_added := hanami_private.sync_item_placements(saved.id, saved.level, saved.data->'placements', b.id, true);
      c_placements_added := c_placements_added + v_p_added;
     end if;

     insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, import_batch_id, reason)
     values (saved.id, saved.version, 'import_update', hanami_private.content_item_snapshot(saved), me, b.id, 'Cập nhật từ lần nhập ' || b.batch_code);
     insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, target_item_id, previous_version, resulting_version)
     values (b.id, v_row_num, nullif(item->>'sheet_name',''), saved.code, 'updated', saved.id, existing.version, saved.version);
     c_updated := c_updated + 1;
    exception when others then
     if sqlerrm like 'PLACEMENT_%' then
      insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, target_item_id, column_name, error_message_vi, guidance_vi)
      values (b.id, v_row_num, nullif(item->>'sheet_name',''), v_code, 'error', existing.id, 'placements', 'Vị trí trong bộ bị trùng với một từ khác hoặc sai định dạng.', 'Kiểm tra Unit, nhóm, Bài và số thứ tự gốc.');
      c_errors := c_errors + 1;
     else
      raise;
     end if;
    end;
    continue;
   elsif p_strategy = 'create_new' then
    v_suffix := 2;
    loop
     v_new_code := left(v_code, 72) || '-' || v_suffix;
     exit when not exists(select 1 from hanami_private.content_items where item_type = p_type and code = v_new_code);
     v_suffix := v_suffix + 1;
    end loop;
    v_code := v_new_code;
   end if;
  end if;

  begin
   insert into hanami_private.content_items(
    item_type, code, secondary_code, level, topic, subtype,
    primary_text, reading_text, meaning_vi, search_text, data,
    audio_asset_id, image_asset_id, source, rights_status, status,
    version, content_hash, created_by, updated_by, last_import_batch_id
   ) values (
    p_type, v_code, nullif(trim(coalesce(item->>'secondary_code','')), ''),
    coalesce(nullif(item->>'level',''), 'N5'),
    coalesce(nullif(trim(coalesce(item->>'topic','')), ''), 'Giao tiếp'),
    nullif(trim(coalesce(item->>'subtype','')), ''),
    trim(coalesce(item->>'primary_text','')),
    nullif(trim(coalesce(item->>'reading_text','')), ''),
    coalesce(item->>'meaning_vi',''),
    lower(coalesce(item->>'search_text','')),
    coalesce(item->'data', '{}'::jsonb),
    nullif(trim(coalesce(item->>'audio_asset_id','')), ''),
    nullif(trim(coalesce(item->>'image_asset_id','')), ''),
    coalesce(nullif(trim(coalesce(item->>'source','')), ''), 'Tự biên soạn cho Hanami'),
    'pending_editor_review',
    'draft',
    1, v_hash, me, me, b.id
   ) returning * into saved;

   if p_type = 'vocabulary' and saved.data ? 'placements' then
    v_p_added := hanami_private.sync_item_placements(saved.id, saved.level, saved.data->'placements', b.id, true);
    c_placements_added := c_placements_added + v_p_added;
   end if;

   insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, import_batch_id, reason)
   values (saved.id, 1, 'import_create', hanami_private.content_item_snapshot(saved), me, b.id, 'Tạo từ lần nhập ' || b.batch_code);
   insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, target_item_id, previous_version, resulting_version)
   values (b.id, v_row_num, nullif(item->>'sheet_name',''), saved.code, 'created', saved.id, null, 1);
   c_created := c_created + 1;
  exception when others then
   if sqlerrm like 'PLACEMENT_%' then
    insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, column_name, error_message_vi, guidance_vi)
    values (b.id, v_row_num, nullif(item->>'sheet_name',''), v_code, 'error', 'placements', 'Vị trí trong bộ bị trùng với một từ khác hoặc sai định dạng.', 'Kiểm tra Unit, nhóm, Bài và số thứ tự gốc.');
    c_errors := c_errors + 1;
   else
    raise;
   end if;
  end;
 end loop;

 v_chunks := coalesce(b.summary->'chunks', '[]'::jsonb) || to_jsonb(v_digest);
 update hanami_private.import_batches set
  created_count = created_count + c_created,
  updated_count = updated_count + c_updated,
  skipped_count = skipped_count + c_skipped,
  error_count = error_count + c_errors,
  duration_ms = greatest(duration_ms, p_duration),
  summary = jsonb_set(
   jsonb_set(coalesce(summary, '{}'::jsonb), '{chunks}', v_chunks),
   '{placements_added}',
   to_jsonb(coalesce((summary->>'placements_added')::int, 0) + c_placements_added)
  ),
  status = case
   when not p_final then 'processing'
   when (error_count + c_errors) > 0 and (created_count + c_created + updated_count + c_updated) = 0 then 'failed'
   when (error_count + c_errors) > 0 then 'partial'
   else 'completed'
  end,
  completed_at = case when p_final then now() else completed_at end
 where id = b.id
 returning * into b;

 if p_final then
  insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
  values ('import_batch', b.id, 'bulk_import', format('Nhập %s: +%s mới, %s cập nhật, %s bỏ qua, %s lỗi, +%s vị trí bộ từ', b.entity_type, b.created_count, b.updated_count, b.skipped_count, b.error_count, coalesce((b.summary->>'placements_added')::int, 0)), me);
 end if;

 return jsonb_build_object(
  'replayed', false, 'batch_id', b.id, 'batch_code', b.batch_code, 'status', b.status,
  'total_rows', b.total_rows, 'created_count', b.created_count, 'updated_count', b.updated_count,
  'skipped_count', b.skipped_count, 'error_count', b.error_count, 'duration_ms', b.duration_ms,
  'placements_added', coalesce((b.summary->>'placements_added')::int, 0)
 );
end $$;

-- 12. Clean up draft placements on undo_import_batch & block undo if placements are published.
create or replace function hanami_private.preview_undo_import_batch(p_batch_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
 b hanami_private.import_batches;
 will_archive int := 0;
 will_restore int := 0;
 blockers jsonb := '[]'::jsonb;
 bi record;
 ci hanami_private.content_items;
begin
 perform hanami_private.require_staff();
 select * into b from hanami_private.import_batches where id = p_batch_id;
 if b.id is null then return null; end if;
 if b.status not in ('completed','partial') or b.undone_at is not null then
  return jsonb_build_object('can_undo', false, 'will_archive', 0, 'will_restore', 0, 'blockers', jsonb_build_array(jsonb_build_object('code', b.batch_code, 'reason_vi', 'Chỉ hoàn tác đợt đã kết thúc và chưa được hoàn tác.')));
 end if;
 if b.entity_type = 'lesson' then
  return jsonb_build_object('can_undo', false, 'will_archive', 0, 'will_restore', 0, 'blockers', jsonb_build_array(jsonb_build_object('code', b.batch_code, 'reason_vi', 'Gói bài học được quản lý qua quy trình phiên bản và thu hồi riêng.')));
 end if;

 for bi in select * from hanami_private.import_batch_items where batch_id = p_batch_id and action in ('created','updated') order by row_number loop
  select * into ci from hanami_private.content_items where id = bi.target_item_id;
  if ci.id is null then
   blockers := blockers || jsonb_build_object('code',bi.item_code,'reason_vi','Không tìm thấy mục cần hoàn tác.');
   continue;
  end if;
  if ci.status = 'published' or exists(select 1 from hanami_private.word_set_placements where item_id = ci.id and status = 'published') then
   blockers := blockers || jsonb_build_object('code', ci.code, 'reason_vi', 'Học liệu hoặc vị trí bộ từ đã được xuất bản, không thể hoàn tác.');
  elsif exists(select 1 from hanami_private.lesson_content_links where item_id = ci.id) then
   blockers := blockers || jsonb_build_object('code', ci.code, 'reason_vi', 'Học liệu đang được liên kết trong bài học.');
  elsif ci.version is distinct from bi.resulting_version then
   blockers := blockers || jsonb_build_object('code', ci.code, 'reason_vi', format('Học liệu đã bị chỉnh sửa sau lần nhập (bản %s → %s).', bi.resulting_version, ci.version));
  elsif bi.action = 'created' then
   will_archive := will_archive + 1;
  else
   will_restore := will_restore + 1;
  end if;
 end loop;

 return jsonb_build_object(
  'can_undo', jsonb_array_length(blockers) = 0 and (will_archive + will_restore) > 0,
  'will_archive', will_archive,
  'will_restore', will_restore,
  'blockers', blockers
 );
end $$;

create or replace function hanami_private.undo_import_batch(p_batch_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_admin();
 v_reason text := trim(coalesce(p_reason, ''));
 b hanami_private.import_batches;
 preview jsonb;
 bi record;
 ci hanami_private.content_items;
 prev_snap jsonb;
 archived_n int := 0;
 restored_n int := 0;
begin
 if length(v_reason) < 3 or length(v_reason) > 1000 then
  raise exception 'INVALID_REASON';
 end if;
 select * into strict b from hanami_private.import_batches where id = p_batch_id for update;
 perform ci_locked.id from hanami_private.content_items ci_locked
 where ci_locked.id in (select target_item_id from hanami_private.import_batch_items
  where batch_id=p_batch_id and action in ('created','updated'))
 order by ci_locked.id for update;
 preview := hanami_private.preview_undo_import_batch(p_batch_id);
 if not coalesce((preview->>'can_undo')::boolean, false) then
  raise exception 'UNDO_BLOCKED %', coalesce(preview->'blockers'->0->>'reason_vi', 'Không đủ điều kiện hoàn tác.');
 end if;

 for bi in select * from hanami_private.import_batch_items where batch_id = p_batch_id and action in ('created','updated') order by row_number desc loop
  select * into strict ci from hanami_private.content_items where id = bi.target_item_id for update;
  if bi.action = 'created' then
   update hanami_private.word_set_placements set status='archived' where item_id=ci.id and status='draft';
   update hanami_private.content_items set status='archived', archived_at=now(), version=ci.version+1, updated_by=me, updated_at=now() where id=ci.id returning * into ci;
   insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, import_batch_id, reason)
   values (ci.id, ci.version, 'undo_archive', hanami_private.content_item_snapshot(ci), me, b.id, v_reason);
   archived_n := archived_n + 1;
  else
   select snapshot into strict prev_snap from hanami_private.content_item_revisions where item_id = ci.id and version = bi.previous_version;
   update hanami_private.content_items set
    secondary_code = prev_snap->>'secondary_code',
    level = prev_snap->>'level',
    topic = prev_snap->>'topic',
    subtype = prev_snap->>'subtype',
    primary_text = prev_snap->>'primary_text',
    reading_text = prev_snap->>'reading_text',
    meaning_vi = prev_snap->>'meaning_vi',
    search_text = prev_snap->>'search_text',
    data = prev_snap->'data',
    audio_asset_id = prev_snap->>'audio_asset_id',
    image_asset_id = prev_snap->>'image_asset_id',
    source = prev_snap->>'source',
    rights_status = prev_snap->>'rights_status',
    last_import_batch_id = (select import_batch_id from hanami_private.content_item_revisions
                            where item_id=ci.id and version=bi.previous_version),
    status = prev_snap->>'status',
    archived_at = null,
    version = ci.version + 1,
    content_hash = prev_snap->>'content_hash',
    updated_by = me,
    updated_at = now()
   where id = ci.id returning * into ci;
   if ci.item_type = 'vocabulary' and ci.data ? 'placements' then
    perform hanami_private.sync_item_placements(ci.id, ci.level, ci.data->'placements', null, true);
   else
    delete from hanami_private.word_set_placements where item_id = ci.id and status = 'draft';
   end if;
   insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, import_batch_id, reason)
   values (ci.id, ci.version, 'undo_restore', hanami_private.content_item_snapshot(ci), me, b.id, v_reason);
   restored_n := restored_n + 1;
  end if;
 end loop;

 delete from hanami_private.word_set_placements where import_batch_id = b.id and status = 'draft';
 update hanami_private.import_batches set status='undone', undone_at=now(), undone_by=me, undo_reason=v_reason where id=b.id;
 insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
 values ('import_batch', b.id, 'undo_import', v_reason, me);

 return jsonb_build_object('batch_code', b.batch_code, 'archived_count', archived_n, 'restored_count', restored_n);
end $$;

-- 13. Standalone CMS review, rights approval, publish (admin only), and unpublish (admin only) RPCs.
create or replace function hanami_private.review_content_items(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_staff();
 p_action text := coalesce(payload->>'action', '');
 p_reason text := nullif(trim(coalesce(payload->>'reason', '')), '');
 p_ids uuid[];
 r hanami_private.content_items;
 changed int := 0;
 blocked jsonb := '[]'::jsonb;
 has_placements boolean;
begin
 if p_action not in ('mark_reviewed', 'approve_rights', 'reset_draft') then
  raise invalid_parameter_value;
 end if;
 if p_action = 'approve_rights' and length(coalesce(p_reason, '')) < 5 then
  return jsonb_build_object('changed', 0, 'blocked', jsonb_build_array(jsonb_build_object(
   'code', 'RIGHTS', 'reason_vi', 'Cần ghi rõ căn cứ quyền sử dụng (tối thiểu 5 ký tự).'
  )));
 end if;
 select array_agg(distinct val::uuid order by val::uuid) into p_ids
 from jsonb_array_elements_text(coalesce(payload->'ids', '[]'::jsonb)) val
 where val ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
 if p_ids is null or cardinality(p_ids) = 0 then
  return jsonb_build_object('changed', 0, 'blocked', '[]'::jsonb);
 end if;

 perform id from hanami_private.content_items where id = any(p_ids) order by id for update;

 for r in select * from hanami_private.content_items where id = any(p_ids) order by id loop
  if r.status = 'archived' then
   blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Mục đã lưu trữ không thể duyệt.');
   continue;
  end if;
  if p_action = 'mark_reviewed' then
   if r.status = 'published' then
    blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Mục đã xuất bản.');
    continue;
   end if;
   has_placements := exists(select 1 from hanami_private.word_set_placements where item_id = r.id and status <> 'archived');
   if length(trim(r.primary_text)) = 0 or length(trim(r.meaning_vi)) = 0
      or (r.item_type = 'vocabulary' and length(trim(coalesce(r.reading_text, ''))) = 0) then
    blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Thiếu chữ viết, cách đọc hoặc nghĩa tiếng Việt.');
    continue;
   end if;
   if has_placements and (
      length(trim(coalesce(r.source, ''))) = 0
      or length(trim(coalesce(r.data->>'example_ja', ''))) = 0
      or length(trim(coalesce(r.data->>'example_vi', ''))) = 0
   ) then
    blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Từ thuộc bộ từ vựng cần có nguồn và ví dụ song ngữ.');
    continue;
   end if;
   if r.status = 'reviewed' then continue; end if;
   update hanami_private.content_items set status='reviewed', version=version+1, updated_by=me, updated_at=now()
    where id=r.id returning * into r;
   insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
    values (r.id, r.version, 'review', hanami_private.content_item_snapshot(r), me, coalesce(p_reason, 'Đã duyệt nội dung'));
   insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
    values ('content_item', r.id, 'review', coalesce(p_reason, 'Đã duyệt nội dung'), me);
   changed := changed + 1;
  elsif p_action = 'approve_rights' then
   if r.status = 'published' then
    blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Mục đã xuất bản không thể đổi trạng thái quyền.');
    continue;
   end if;
   if r.rights_status = 'approved' then continue; end if;
   update hanami_private.content_items set rights_status='approved', version=version+1, updated_by=me, updated_at=now()
    where id=r.id returning * into r;
   insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
    values (r.id, r.version, 'approve_rights', hanami_private.content_item_snapshot(r), me, p_reason);
   insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
    values ('content_item', r.id, 'approve_rights', p_reason, me);
   changed := changed + 1;
  else
   if r.status <> 'reviewed' then continue; end if;
   update hanami_private.content_items set status='draft', version=version+1, updated_by=me, updated_at=now()
    where id=r.id returning * into r;
   insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
    values (r.id, r.version, 'update', hanami_private.content_item_snapshot(r), me, coalesce(p_reason, 'Đưa về bản nháp'));
   changed := changed + 1;
  end if;
 end loop;
 return jsonb_build_object('changed', changed, 'blocked', blocked);
end $$;

create or replace function hanami_private.publish_content_items(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_admin();
 p_reason text := coalesce(nullif(trim(coalesce(payload->>'reason', '')), ''), 'Xuất bản học liệu lên kho chung');
 p_ids uuid[];
 r hanami_private.content_items;
 blocked jsonb := '[]'::jsonb;
 pub_items int := 0;
 pub_placements int := 0;
 v_p_count int := 0;
 has_placements boolean;
begin
 select array_agg(distinct val::uuid order by val::uuid) into p_ids
 from jsonb_array_elements_text(coalesce(payload->'ids', '[]'::jsonb)) val
 where val ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
 if p_ids is null or cardinality(p_ids) = 0 then
  return jsonb_build_object('published_count', 0, 'published_placements', 0, 'blocked', '[]'::jsonb);
 end if;

 perform id from hanami_private.content_items where id = any(p_ids) order by id for update;

 -- Validate every item first so publication is strictly all-or-nothing.
 for r in select * from hanami_private.content_items where id = any(p_ids) order by id loop
  if r.status = 'archived' then
   blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Mục đã lưu trữ không thể xuất bản.');
   continue;
  end if;
  if r.status not in ('reviewed', 'published') then
   blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Cần đánh dấu đã duyệt nội dung trước khi xuất bản.');
   continue;
  end if;
  if r.rights_status <> 'approved' then
   blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Chưa xác nhận quyền sử dụng (rights_status).');
   continue;
  end if;
  if length(trim(r.primary_text)) = 0 or length(trim(r.meaning_vi)) = 0
     or (r.item_type = 'vocabulary' and length(trim(coalesce(r.reading_text, ''))) = 0) then
   blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Thiếu chữ viết, cách đọc hoặc nghĩa tiếng Việt.');
   continue;
  end if;
  has_placements := exists(select 1 from hanami_private.word_set_placements where item_id = r.id and status <> 'archived');
  if has_placements and (
     length(trim(coalesce(r.source, ''))) = 0
     or length(trim(coalesce(r.data->>'example_ja', ''))) = 0
     or length(trim(coalesce(r.data->>'example_vi', ''))) = 0
  ) then
   blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Từ thuộc bộ từ vựng thiếu nguồn hoặc ví dụ song ngữ.');
   continue;
  end if;
  if r.audio_asset_id is not null and not exists (
   select 1 from storage.objects o
   where o.bucket_id = 'lesson-audio' and o.name = r.audio_asset_id and coalesce((o.metadata->>'size')::bigint, 0) > 0
  ) then
   blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Tệp âm thanh ' || r.audio_asset_id || ' chưa tồn tại trên Supabase Storage.');
   continue;
  end if;
  if r.image_asset_id is not null and not exists (
   select 1 from storage.objects o
   where o.bucket_id = 'lesson-media' and o.name = r.image_asset_id and coalesce((o.metadata->>'size')::bigint, 0) > 0
  ) then
   blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Tệp hình ảnh ' || r.image_asset_id || ' chưa tồn tại trên Supabase Storage.');
   continue;
  end if;
 end loop;

 if jsonb_array_length(blocked) > 0 then
  return jsonb_build_object('published_count', 0, 'published_placements', 0, 'blocked', blocked);
 end if;

 for r in select * from hanami_private.content_items where id = any(p_ids) order by id loop
  if r.status <> 'published' then
   update hanami_private.content_items set status='published', version=version+1, updated_by=me, updated_at=now()
    where id=r.id returning * into r;
   insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
    values (r.id, r.version, 'publish', hanami_private.content_item_snapshot(r), me, p_reason);
   insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
    values ('content_item', r.id, 'publish', p_reason, me);
   pub_items := pub_items + 1;
  end if;
  update hanami_private.word_set_placements set status='published'
   where item_id=r.id and status='draft';
  get diagnostics v_p_count = row_count;
  pub_placements := pub_placements + v_p_count;
 end loop;

 return jsonb_build_object('published_count', pub_items, 'published_placements', pub_placements, 'blocked', '[]'::jsonb);
end $$;

create or replace function hanami_private.unpublish_content_items(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_admin();
 p_reason text := trim(coalesce(payload->>'reason', ''));
 p_ids uuid[];
 r hanami_private.content_items;
 changed int := 0;
begin
 if length(p_reason) < 3 or length(p_reason) > 1000 then
  raise exception 'INVALID_REASON';
 end if;
 select array_agg(distinct val::uuid order by val::uuid) into p_ids
 from jsonb_array_elements_text(coalesce(payload->'ids', '[]'::jsonb)) val
 where val ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
 if p_ids is null or cardinality(p_ids) = 0 then
  return jsonb_build_object('changed', 0);
 end if;

 perform id from hanami_private.content_items where id = any(p_ids) order by id for update;
 for r in select * from hanami_private.content_items where id = any(p_ids) and status = 'published' order by id loop
  update hanami_private.word_set_placements set status='archived' where item_id=r.id and status='published';
  update hanami_private.content_items set status='archived', archived_at=now(), version=version+1, updated_by=me, updated_at=now()
   where id=r.id returning * into r;
  insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
   values (r.id, r.version, 'unpublish', hanami_private.content_item_snapshot(r), me, p_reason);
  insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
   values ('content_item', r.id, 'unpublish', p_reason, me);
  changed := changed + 1;
 end loop;
 return jsonb_build_object('changed', changed);
end $$;

-- 14. Extend save_note so learners can save published & approved standalone vocabulary items into FSRS.
create or replace function hanami_private.save_note(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.account_id();
 dest uuid := (payload->>'deck')::uuid;
 nid uuid := (payload->>'id')::uuid;
 sid text := payload->>'sense';
 code text := payload->>'code';
 term jsonb;
 doc jsonb;
 src_line jsonb;
 ja text := trim(payload->>'surface');
 kana text := trim(payload->>'reading');
 vi text := trim(payload->>'gloss');
 ex jsonb := payload->'example';
 fingerprint text;
 dirs jsonb := payload->'directions';
 matched uuid;
 editing boolean := nid is not null;
 added integer;
 q_source jsonb;
 m_row hanami_private.mistakes;
 q_item hanami_private.attempt_items;
 q_rev hanami_private.question_revisions;
 a_row public.attempts;
 ci hanami_private.content_items;
 wp hanami_private.word_set_placements;
begin
 perform 1 from public.profiles where user_id = me for update;
 if not found or not exists(select from hanami_private.decks where id = dest and owner_id = me and not archived) then
  raise insufficient_privilege;
 end if;
 if jsonb_typeof(dirs) is distinct from 'array' or jsonb_array_length(dirs) not between 1 and 2
    or not dirs <@ '["ja","vi"]'::jsonb then
  raise invalid_parameter_value;
 end if;

 if editing then
  select sense_id, source into sid, code from hanami_private.notes where id = nid and owner_id = me;
  if not found then raise insufficient_privilege; end if;
 elsif payload->>'content_item' is not null then
  select * into ci from hanami_private.content_items
  where id = (payload->>'content_item')::uuid
    and item_type = 'vocabulary'
    and status = 'published'
    and rights_status = 'approved';
  if not found then raise insufficient_privilege; end if;
  sid := ci.code;
  ja := ci.primary_text;
  kana := coalesce(nullif(trim(ci.reading_text), ''), ci.primary_text);
  vi := ci.meaning_vi;
  if payload->>'placement' is not null then
   select * into wp from hanami_private.word_set_placements
   where id = (payload->>'placement')::uuid and item_id = ci.id and status = 'published';
   if not found then raise insufficient_privilege; end if;
   code := wp.collection_name || ' · ' || wp.level || ' · Unit ' || lpad(wp.unit_number::text, 2, '0')
    || case when wp.lesson_number is not null then ' · Bài ' || wp.lesson_number else '' end;
  else
   code := 'Kho từ vựng · ' || ci.level || ' · ' || ci.topic;
  end if;
  if length(trim(coalesce(ci.data->>'example_ja', ''))) > 0 then
   ex := jsonb_build_object('ja', ci.data->>'example_ja', 'vi', coalesce(ci.data->>'example_vi', ''));
  else
   ex := null;
  end if;
 elsif payload->>'mistake' is not null then
  select * into m_row from hanami_private.mistakes where id = (payload->>'mistake')::uuid and owner_id = me;
  if not found then raise insufficient_privilege; end if;
  select * into strict q_rev from hanami_private.question_revisions where id = m_row.question_revision_id;
  if q_rev.sense_snapshot is null then raise invalid_parameter_value; end if;
  sid := q_rev.sense_snapshot->>'sense_id';
  code := q_rev.lesson_id;
  ja := q_rev.sense_snapshot->>'surface';
  kana := q_rev.sense_snapshot->>'reading';
  vi := q_rev.sense_snapshot->>'gloss_vi';
  ex := jsonb_build_object('ja', q_rev.sense_snapshot->>'example_ja', 'vi', q_rev.sense_snapshot->>'example_vi');
  q_source := jsonb_build_object('question_code', q_rev.question_id, 'source_label', m_row.source_label, 'lesson_id', q_rev.lesson_id);
 elsif payload->>'question_item' is not null then
  select * into q_item from hanami_private.attempt_items where id = (payload->>'question_item')::uuid and owner_id = me;
  if not found then raise insufficient_privilege; end if;
  select * into strict a_row from public.attempts where id = q_item.attempt_id and owner_id = me;
  if a_row.submitted_at is null then raise insufficient_privilege; end if;
  select * into strict q_rev from hanami_private.question_revisions where id = q_item.question_revision_id;
  if q_rev.sense_snapshot is null then raise invalid_parameter_value; end if;
  sid := q_rev.sense_snapshot->>'sense_id';
  code := q_rev.lesson_id;
  ja := q_rev.sense_snapshot->>'surface';
  kana := q_rev.sense_snapshot->>'reading';
  vi := q_rev.sense_snapshot->>'gloss_vi';
  ex := jsonb_build_object('ja', q_rev.sense_snapshot->>'example_ja', 'vi', q_rev.sense_snapshot->>'example_vi');
  q_source := jsonb_build_object('question_code', q_rev.question_id, 'source_label', coalesce(q_rev.lesson_title, q_rev.topic), 'lesson_id', q_rev.lesson_id);
 elsif sid is not null then
  if payload->>'attempt' is not null then
   select r.body, r.lesson_id into doc, code from public.attempts a join public.lesson_revisions r on a.revision_id = r.id
    where a.owner_id = me and a.id = (payload->>'attempt')::uuid and r.withdrawn_at is null;
  else
   select body into doc from hanami_private.current_lessons where lesson_id = code;
  end if;
  select v into term from jsonb_array_elements(doc->'vocabulary') v where v->>'sense_id' = sid;
  if not found then raise insufficient_privilege; end if;
  ja := term->>'surface'; kana := term->>'reading'; vi := term->>'gloss_vi';
  if payload->>'line' is not null then
   select l into src_line from jsonb_array_elements(doc->'dialogue') l where l->>'id' = payload->>'line'
    and l->'terms' @> jsonb_build_array(jsonb_build_object('sense_id', sid));
   if not found then raise invalid_parameter_value; end if;
   ex := jsonb_build_object('ja', src_line->>'ja', 'vi', src_line->>'vi');
  else
   ex := jsonb_build_object('ja', term->>'example_ja', 'vi', term->>'example_vi');
  end if;
 end if;

 if ex is not null and (jsonb_typeof(ex) <> 'object' or coalesce(length(trim(ex->>'ja')), 0) not between 1 and 2000
    or length(ex->>'vi') > 2000) then
  raise invalid_parameter_value;
 end if;
 if sid is null then
  code := null;
  fingerprint := encode(sha256(convert_to(jsonb_build_array(hanami_private.normal_term(ja),
   hanami_private.normal_term(kana), hanami_private.normal_term(vi))::text, 'UTF8')), 'hex');
 end if;

 select id into matched from hanami_private.notes where owner_id = me and (sense_id = sid or manual_key = fingerprint);
 if matched is not null and matched is distinct from nid then
  if q_source is not null then
   update hanami_private.notes set question_sources = question_sources || jsonb_build_array(q_source)
    where id = matched and not question_sources @> jsonb_build_array(q_source);
  end if;
  if editing or exists(select from public.cards c where c.note_id = matched and dirs ? c.direction) then
   return jsonb_build_object('id', matched, 'duplicate', true);
  end if;
  nid := matched;
 elsif editing then
  update hanami_private.notes set surface = ja, reading = kana, gloss = vi, manual_key = fingerprint, deck_id = dest where id = nid;
  update public.cards set version = version + 1 where note_id = nid;
 else
  insert into hanami_private.notes(owner_id, deck_id, sense_id, source, surface, reading, gloss, manual_key, question_sources)
   values(me, dest, sid, code, ja, kana, vi, fingerprint, case when q_source is null then '[]'::jsonb else jsonb_build_array(q_source) end)
   returning id into nid;
 end if;
 if ex is not null then
  update hanami_private.notes set examples = examples || jsonb_build_array(ex) where id = nid and not examples @> jsonb_build_array(ex);
 end if;
 insert into public.cards(owner_id, note_id, direction)
  select me, nid, d from jsonb_array_elements_text(dirs) d on conflict(note_id, direction) do nothing;
 get diagnostics added = row_count;
 return jsonb_build_object('id', nid, 'added', added, 'duplicate', false);
end $$;

-- 15. Learner-facing shared word sets browsing, card fetching, search & per-user progress RPCs.
create or replace function hanami_private.list_word_sets(filters jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
 me uuid := hanami_private.account_id();
 p_level text := nullif(trim(coalesce(filters->>'level', '')), '');
 v_levels jsonb;
 v_sets jsonb;
 v_resume jsonb;
 v_lesson_vocab int;
 v_standalone_vocab int;
 v_placements int;
begin
 if me is null then raise insufficient_privilege; end if;

 select count(*)::int into v_lesson_vocab
 from hanami_private.current_lessons l
 cross join lateral jsonb_array_elements(l.body->'vocabulary') v;

 select count(*)::int into v_standalone_vocab
 from hanami_private.content_items ci
 where ci.item_type = 'vocabulary' and ci.status = 'published' and ci.rights_status = 'approved';

 select count(*)::int into v_placements
 from hanami_private.word_set_placements wp
 join hanami_private.content_items ci on ci.id = wp.item_id
 where wp.status = 'published' and ci.item_type = 'vocabulary' and ci.status = 'published' and ci.rights_status = 'approved';

 with active_placements as (
  select
   wp.id as placement_id,
   wp.item_id,
   wp.collection_name,
   wp.edition,
   wp.level,
   wp.unit_number,
   wp.group_name,
   wp.lesson_number,
   wp.source_order,
   wp.source_range,
   ci.code as sense_id,
   (pr.placement_id is not null) as seen,
   exists(select 1 from hanami_private.notes n where n.owner_id = me and n.sense_id = ci.code) as saved
  from hanami_private.word_set_placements wp
  join hanami_private.content_items ci on ci.id = wp.item_id
  left join hanami_private.word_set_progress pr on pr.placement_id = wp.id and pr.owner_id = me
  where wp.status = 'published'
    and ci.item_type = 'vocabulary'
    and ci.status = 'published'
    and ci.rights_status = 'approved'
 ),
 level_list(lvl, ord) as (
  values ('N5', 1), ('N4', 2), ('N3', 3), ('N2', 4), ('N1', 5)
 )
 select coalesce(jsonb_agg(jsonb_build_object(
  'level', ll.lvl,
  'set_count', coalesce(stats.set_count, 0),
  'placement_count', coalesce(stats.placement_count, 0),
  'unique_sense_count', coalesce(stats.unique_sense_count, 0),
  'seen_count', coalesce(stats.seen_count, 0),
  'saved_count', coalesce(stats.saved_count, 0)
 ) order by ll.ord), '[]'::jsonb) into v_levels
 from level_list ll
 left join (
  select
   level,
   count(distinct (collection_name || E'\x1f' || edition))::int as set_count,
   count(*)::int as placement_count,
   count(distinct item_id)::int as unique_sense_count,
   count(*) filter (where seen)::int as seen_count,
   count(*) filter (where saved)::int as saved_count
  from active_placements
  group by level
 ) stats on stats.level = ll.lvl;

 with active_placements as (
  select
   wp.id as placement_id,
   wp.item_id,
   wp.collection_name,
   wp.edition,
   wp.level,
   wp.unit_number,
   wp.group_name,
   wp.lesson_number,
   wp.source_order,
   wp.source_range,
   ci.code as sense_id,
   (pr.placement_id is not null) as seen,
   exists(select 1 from hanami_private.notes n where n.owner_id = me and n.sense_id = ci.code) as saved
  from hanami_private.word_set_placements wp
  join hanami_private.content_items ci on ci.id = wp.item_id
  left join hanami_private.word_set_progress pr on pr.placement_id = wp.id and pr.owner_id = me
  where wp.status = 'published'
    and ci.item_type = 'vocabulary'
    and ci.status = 'published'
    and ci.rights_status = 'approved'
    and (p_level is null or wp.level = p_level)
 ),
 lesson_groups as (
  select
   level, collection_name, edition, unit_number, group_name, lesson_number,
   min(source_order)::int as min_order,
   max(source_order)::int as max_order,
   max(source_range) as source_range,
   count(*)::int as total_placements,
   count(distinct item_id)::int as unique_senses,
   count(*) filter (where seen)::int as seen_count,
   count(*) filter (where saved)::int as saved_count
  from active_placements
  group by level, collection_name, edition, unit_number, group_name, lesson_number
 ),
 unit_groups as (
  select
   level, collection_name, edition, unit_number, group_name,
   min(min_order)::int as min_order,
   max(max_order)::int as max_order,
   max(source_range) as source_range,
   sum(total_placements)::int as total_placements,
   sum(seen_count)::int as seen_count,
   sum(saved_count)::int as saved_count,
   jsonb_agg(jsonb_build_object(
    'lesson_number', lesson_number,
    'min_order', min_order,
    'max_order', max_order,
    'total_placements', total_placements,
    'unique_senses', unique_senses,
    'seen_count', seen_count,
    'saved_count', saved_count
   ) order by lesson_number nulls first, min_order) as lessons
  from lesson_groups
  group by level, collection_name, edition, unit_number, group_name
 ),
 set_groups as (
  select
   level, collection_name, edition,
   sum(total_placements)::int as total_placements,
   sum(seen_count)::int as seen_count,
   sum(saved_count)::int as saved_count,
   jsonb_agg(jsonb_build_object(
    'unit_number', unit_number,
    'group_name', group_name,
    'min_order', min_order,
    'max_order', max_order,
    'source_range', source_range,
    'total_placements', total_placements,
    'seen_count', seen_count,
    'saved_count', saved_count,
    'lessons', lessons
   ) order by unit_number, group_name) as units
  from unit_groups
  group by level, collection_name, edition
 )
 select coalesce(jsonb_agg(jsonb_build_object(
  'level', sg.level,
  'collection_name', sg.collection_name,
  'edition', sg.edition,
  'total_placements', sg.total_placements,
  'unique_senses', (
   select count(distinct item_id)::int from active_placements ap
   where ap.level = sg.level and ap.collection_name = sg.collection_name and ap.edition = sg.edition
  ),
  'seen_count', sg.seen_count,
  'saved_count', sg.saved_count,
  'units', sg.units
 ) order by array_position(array['N5','N4','N3','N2','N1'], sg.level), sg.collection_name, sg.edition), '[]'::jsonb)
 into v_sets
 from set_groups sg;

 select jsonb_build_object(
  'placement_id', wp.id,
  'level', wp.level,
  'collection_name', wp.collection_name,
  'edition', wp.edition,
  'unit_number', wp.unit_number,
  'group_name', wp.group_name,
  'lesson_number', wp.lesson_number,
  'source_order', wp.source_order,
  'surface', ci.primary_text,
  'last_seen_at', pr.last_seen_at
 ) into v_resume
 from hanami_private.word_set_progress pr
 join hanami_private.word_set_placements wp on wp.id = pr.placement_id
 join hanami_private.content_items ci on ci.id = wp.item_id
 where pr.owner_id = me
   and wp.status = 'published'
   and ci.item_type = 'vocabulary'
   and ci.status = 'published'
   and ci.rights_status = 'approved'
 order by pr.last_seen_at desc
 limit 1;

 return jsonb_build_object(
  'levels', v_levels,
  'sets', v_sets,
  'resume', v_resume,
  'counts', jsonb_build_object(
   'published_lesson_vocab', v_lesson_vocab,
   'published_standalone_vocab', v_standalone_vocab,
   'published_placements', v_placements
  )
 );
end $$;

create or replace function hanami_private.get_word_set_cards(payload jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
 me uuid := hanami_private.account_id();
 p_query text := nullif(trim(coalesce(payload->>'query', '')), '');
 p_level text := nullif(trim(coalesce(payload->>'level', '')), '');
 p_collection text := nullif(trim(coalesce(payload->>'collection_name', '')), '');
 p_edition text := nullif(trim(coalesce(payload->>'edition', '')), '');
 p_unit integer := nullif(trim(coalesce(payload->>'unit_number', '')), '')::integer;
 p_group text := nullif(trim(coalesce(payload->>'group_name', '')), '');
 p_has_lesson boolean := payload ? 'lesson_number';
 p_lesson integer := nullif(trim(coalesce(payload->>'lesson_number', '')), '')::integer;
 p_limit integer := least(200, greatest(1, coalesce((payload->>'limit')::integer, 100)));
 v_q_raw text;
 v_q_fold text;
 v_like_raw text;
 v_like_fold text;
 v_items jsonb;
begin
 if me is null then raise insufficient_privilege; end if;

 if p_query is not null then
  v_q_raw := lower(p_query);
  v_q_fold := hanami_private.fold_search_text(p_query);
  v_like_raw := '%' || replace(replace(replace(v_q_raw, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_like_fold := '%' || replace(replace(replace(v_q_fold, '\', '\\'), '%', '\%'), '_', '\_') || '%';
 end if;

 select coalesce(jsonb_agg(sub.card_json), '[]'::jsonb) into v_items
 from (
  select
   jsonb_build_object(
    'placement_id', wp.id,
    'item_id', ci.id,
    'sense_id', ci.code,
    'word_code', ci.secondary_code,
    'collection_name', wp.collection_name,
    'edition', wp.edition,
    'level', wp.level,
    'unit_number', wp.unit_number,
    'group_name', wp.group_name,
    'lesson_number', wp.lesson_number,
    'source_order', wp.source_order,
    'source_range', wp.source_range,
    'surface', ci.primary_text,
    'reading', coalesce(ci.reading_text, ''),
    'part_of_speech', coalesce(ci.subtype, ci.data->>'part_of_speech', 'noun'),
    'gloss_vi', ci.meaning_vi,
    'topic', ci.topic,
    'example_ja', coalesce(ci.data->>'example_ja', ''),
    'example_vi', coalesce(ci.data->>'example_vi', ''),
    'note_vi', coalesce(ci.data->>'note_vi', ''),
    'source', ci.source,
    'audio_asset_id', case
     when ci.audio_asset_id is not null and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'lesson-audio' and o.name = ci.audio_asset_id and coalesce((o.metadata->>'size')::bigint, 0) > 0
     ) then ci.audio_asset_id
     else null
    end,
    'has_audio', ci.audio_asset_id is not null and exists (
     select 1 from storage.objects o
     where o.bucket_id = 'lesson-audio' and o.name = ci.audio_asset_id and coalesce((o.metadata->>'size')::bigint, 0) > 0
    ),
    'seen', pr.placement_id is not null,
    'seen_count', coalesce(pr.seen_count, 0),
    'last_seen_at', pr.last_seen_at,
    'saved_note_id', n.id,
    'saved_directions', coalesce((
     select jsonb_agg(c.direction order by c.direction)
     from public.cards c where c.note_id = n.id
    ), '[]'::jsonb)
   ) as card_json
  from hanami_private.word_set_placements wp
  join hanami_private.content_items ci on ci.id = wp.item_id
  left join hanami_private.word_set_progress pr on pr.placement_id = wp.id and pr.owner_id = me
  left join hanami_private.notes n on n.owner_id = me and n.sense_id = ci.code
  where wp.status = 'published'
    and ci.item_type = 'vocabulary'
    and ci.status = 'published'
    and ci.rights_status = 'approved'
    and (p_level is null or wp.level = p_level)
    and (p_collection is null or wp.collection_name = p_collection)
    and (p_edition is null or wp.edition = p_edition)
    and (p_unit is null or wp.unit_number = p_unit)
    and (p_group is null or wp.group_name = p_group)
    and (not p_has_lesson or (p_lesson is null and wp.lesson_number is null) or wp.lesson_number = p_lesson)
    and (
     p_query is null
     or lower(ci.primary_text) like v_like_raw
     or lower(coalesce(ci.reading_text, '')) like v_like_raw
     or hanami_private.fold_search_text(ci.reading_text) like v_like_fold
     or lower(ci.meaning_vi) like v_like_raw
     or ci.search_text like v_like_raw
     or ci.search_text like v_like_fold
     or lower(ci.code) like v_like_raw
    )
  order by
   case
    when p_query is null then 0
    when lower(ci.primary_text) = v_q_raw or hanami_private.fold_search_text(ci.reading_text) = v_q_fold
         or lower(ci.meaning_vi) = v_q_raw or lower(ci.code) = v_q_raw then 0
    when lower(ci.primary_text) like (replace(replace(replace(v_q_raw,'\','\\'),'%','\%'),'_','\_') || '%')
         or hanami_private.fold_search_text(ci.reading_text) like (replace(replace(replace(v_q_fold,'\','\\'),'%','\%'),'_','\_') || '%')
         or lower(ci.meaning_vi) like (replace(replace(replace(v_q_raw,'\','\\'),'%','\%'),'_','\_') || '%') then 1
    else 2
   end,
   array_position(array['N5','N4','N3','N2','N1'], wp.level),
   wp.collection_name, wp.edition, wp.unit_number, wp.group_name,
   wp.lesson_number nulls first, wp.source_order
  limit p_limit
 ) sub;

 return jsonb_build_object('cards', v_items, 'total', jsonb_array_length(v_items));
end $$;

create or replace function hanami_private.mark_word_set_progress(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.account_id();
 p_placement_id uuid := nullif(payload->>'placement_id', '')::uuid;
 v_seen integer;
 v_last timestamptz;
begin
 if me is null then raise insufficient_privilege; end if;
 if p_placement_id is null then raise invalid_parameter_value; end if;
 if not exists (
  select 1 from hanami_private.word_set_placements wp
  join hanami_private.content_items ci on ci.id = wp.item_id
  where wp.id = p_placement_id and wp.status = 'published'
    and ci.item_type = 'vocabulary' and ci.status = 'published' and ci.rights_status = 'approved'
 ) then
  raise insufficient_privilege;
 end if;

 insert into hanami_private.word_set_progress (owner_id, placement_id, seen_count, first_seen_at, last_seen_at)
 values (me, p_placement_id, 1, now(), now())
 on conflict (owner_id, placement_id) do update
  set seen_count = hanami_private.word_set_progress.seen_count + 1,
      last_seen_at = now()
 returning seen_count, last_seen_at into v_seen, v_last;

 return jsonb_build_object('placement_id', p_placement_id, 'seen_count', v_seen, 'last_seen_at', v_last);
end $$;

-- 16. Public SECURITY INVOKER wrappers & strict anon-only grants (matching Firebase-session architecture).
create or replace function public.review_content_items(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.review_content_items(payload) $$;
create or replace function public.publish_content_items(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.publish_content_items(payload) $$;
create or replace function public.unpublish_content_items(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.unpublish_content_items(payload) $$;
create or replace function public.list_word_sets(filters jsonb default '{}'::jsonb) returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.list_word_sets(filters) $$;
create or replace function public.get_word_set_cards(payload jsonb) returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.get_word_set_cards(payload) $$;
create or replace function public.mark_word_set_progress(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.mark_word_set_progress(payload) $$;

revoke all on function
 hanami_private.review_content_items(jsonb),
 hanami_private.publish_content_items(jsonb),
 hanami_private.unpublish_content_items(jsonb),
 hanami_private.list_word_sets(jsonb),
 hanami_private.get_word_set_cards(jsonb),
 hanami_private.mark_word_set_progress(jsonb),
 public.review_content_items(jsonb),
 public.publish_content_items(jsonb),
 public.unpublish_content_items(jsonb),
 public.list_word_sets(jsonb),
 public.get_word_set_cards(jsonb),
 public.mark_word_set_progress(jsonb)
from public, anon, authenticated;

grant execute on function
 hanami_private.review_content_items(jsonb),
 hanami_private.publish_content_items(jsonb),
 hanami_private.unpublish_content_items(jsonb),
 hanami_private.list_word_sets(jsonb),
 hanami_private.get_word_set_cards(jsonb),
 hanami_private.mark_word_set_progress(jsonb),
 public.review_content_items(jsonb),
 public.publish_content_items(jsonb),
 public.unpublish_content_items(jsonb),
 public.list_word_sets(jsonb),
 public.get_word_set_cards(jsonb),
 public.mark_word_set_progress(jsonb)
to anon;
