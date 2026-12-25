-- RPC 1: Real-time library overview (single aggregated call, zero fake numbers).
create or replace function hanami_private.content_library_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
 perform hanami_private.require_staff();
 return jsonb_build_object(
  'lessons_total', (select count(*)::int from public.lesson_revisions where withdrawn_at is null),
  'lessons_draft', (select count(*)::int from public.lesson_revisions where published_at is null and withdrawn_at is null),
  'lessons_published', (select count(*)::int from public.lesson_revisions where published_at is not null and withdrawn_at is null),
  'by_type', jsonb_build_object(
   'vocabulary', (select count(*)::int from hanami_private.content_items where item_type='vocabulary' and status<>'archived'),
   'kanji', (select count(*)::int from hanami_private.content_items where item_type='kanji' and status<>'archived'),
   'grammar', (select count(*)::int from hanami_private.content_items where item_type='grammar' and status<>'archived'),
   'question', (select count(*)::int from hanami_private.content_items where item_type='question' and status<>'archived'),
   'dialogue', (select count(*)::int from hanami_private.content_items where item_type='dialogue' and status<>'archived')
  ),
  'by_level', (
   select jsonb_build_object(
    'N5', count(*) filter (where level='N5')::int,
    'N4', count(*) filter (where level='N4')::int,
    'N3', count(*) filter (where level='N3')::int,
    'N2', count(*) filter (where level='N2')::int,
    'N1', count(*) filter (where level='N1')::int
   ) from hanami_private.content_items where status<>'archived'
  ),
  'draft_count', (select count(*)::int from hanami_private.content_items where status='draft'),
  'published_count', (select count(*)::int from hanami_private.content_items where status='published'),
  'archived_count', (select count(*)::int from hanami_private.content_items where status='archived'),
  'pending_review_count', (select count(*)::int from hanami_private.content_items where status<>'archived' and rights_status='pending_editor_review'),
  'missing_audio_count', (
   select count(*)::int from hanami_private.content_items
   where status<>'archived'
     and item_type in ('vocabulary','dialogue','question')
     and (
      audio_asset_id is null
      or not exists(select 1 from storage.objects o where o.bucket_id='lesson-audio' and o.name=audio_asset_id and coalesce((o.metadata->>'size')::bigint,0)>0)
     )
  ),
  'assets_audio_count', (select count(*)::int from storage.objects where bucket_id='lesson-audio'),
  'assets_media_count', (select count(*)::int from storage.objects where bucket_id='lesson-media'),
  'recent_imports', coalesce((
   select jsonb_agg(jsonb_build_object(
    'id', b.id, 'batch_code', b.batch_code, 'entity_type', b.entity_type,
    'source_format', b.source_format, 'file_name', b.file_name, 'status', b.status,
    'total_rows', b.total_rows, 'created_count', b.created_count, 'updated_count', b.updated_count,
    'skipped_count', b.skipped_count, 'error_count', b.error_count, 'duration_ms', b.duration_ms,
    'created_at', b.created_at
   ) order by b.created_at desc)
   from (select * from hanami_private.import_batches order by created_at desc limit 5) b
  ), '[]'::jsonb)
 );
end $$;

-- RPC 2: Paginated server-side library search & filter.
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
 v_items jsonb;
begin
 perform hanami_private.require_staff();
 if filters ? 'ids' and jsonb_typeof(filters->'ids') = 'array' then
  select array_agg(val::uuid) into p_ids
  from jsonb_array_elements_text(filters->'ids') val
  where val ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
 end if;
 if p_query is not null then
  v_like := '%' || replace(replace(replace(lower(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%';
 end if;

 select count(*)::int into v_total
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
   i.updated_at desc, i.code asc
  offset (p_page - 1) * p_size
  limit p_size
 ) sub;

 return jsonb_build_object(
  'items', v_items,
  'total', v_total,
  'page', p_page,
  'page_size', p_size,
  'topics', coalesce((
   select jsonb_agg(distinct topic order by topic)
   from hanami_private.content_items
   where (p_type is null or item_type = p_type) and status <> 'archived'
  ), '[]'::jsonb)
 );
end $$;

-- RPC 3: Read single content item with revision history & linked lessons.
create or replace function hanami_private.get_content_item(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
 r hanami_private.content_items;
begin
 perform hanami_private.require_staff();
 select * into r from hanami_private.content_items where id = p_id;
 if r.id is null then return null; end if;
 return jsonb_build_object(
  'item', hanami_private.content_item_snapshot(r) || jsonb_build_object('created_at', r.created_at, 'updated_at', r.updated_at, 'last_import_batch_id', r.last_import_batch_id),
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

-- RPC 4: Create or update single content item with optimistic lock.
-- Never allows direct edit of published item or self-approving rights/status from draft payload.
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

 insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
 values (saved.id, 1, 'create', hanami_private.content_item_snapshot(saved), me, nullif(trim(coalesce(payload->>'reason','')), ''));
 return jsonb_build_object('conflict', false, 'id', saved.id, 'code', saved.code, 'version', saved.version, 'updated_at', saved.updated_at);
end $$;

-- RPC 5: Soft-archive or restore items (never hard-deletes referenced or published items).
create or replace function hanami_private.archive_content_items(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_staff();
 p_action text := coalesce(payload->>'action', 'archive');
 p_reason text := nullif(trim(coalesce(payload->>'reason', '')), '');
 p_id uuid;
 r hanami_private.content_items;
 changed int := 0;
 blocked jsonb := '[]'::jsonb;
begin
 if p_action not in ('archive', 'restore') then raise invalid_parameter_value; end if;
 for p_id in select jsonb_array_elements_text(coalesce(payload->'ids', '[]'::jsonb))::uuid loop
  select * into r from hanami_private.content_items where id = p_id for update;
  if r.id is null then continue; end if;
  if p_action = 'archive' then
   if r.status = 'published' then
    blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Mục đã xuất bản không thể lưu trữ trực tiếp.');
    continue;
   end if;
   if exists(select 1 from hanami_private.lesson_content_links where item_id = r.id) then
    blocked := blocked || jsonb_build_object('id', r.id, 'code', r.code, 'reason_vi', 'Mục đang được liên kết trong bài học.');
    continue;
   end if;
   if r.status = 'archived' then continue; end if;
   update hanami_private.content_items set status='archived', archived_at=now(), version=version+1, updated_by=me, updated_at=now() where id=r.id returning * into r;
   insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
   values (r.id, r.version, 'archive', hanami_private.content_item_snapshot(r), me, p_reason);
   insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
   values ('content_item', r.id, 'content_archive', p_reason, me);
   changed := changed + 1;
  else
   if r.status <> 'archived' then continue; end if;
   update hanami_private.content_items set status='draft', archived_at=null, version=version+1, updated_by=me, updated_at=now() where id=r.id returning * into r;
   insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
   values (r.id, r.version, 'restore', hanami_private.content_item_snapshot(r), me, p_reason);
   insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
   values ('content_item', r.id, 'content_restore', p_reason, me);
   changed := changed + 1;
  end if;
 end loop;
 return jsonb_build_object('changed', changed, 'blocked', blocked);
end $$;

-- RPC 6: Detect duplicates in batch against DB (exact_code, exact_content, homographs, homophones).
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
 )
 select coalesce(jsonb_agg(jsonb_build_object(
  'row_number', inp.row_number,
  'match_kind', case
   when by_code.id is not null and inp.content_hash = by_code.content_hash then 'exact_content'
   when by_code.id is not null then 'exact_code'
   when by_hash.id is not null then 'exact_content'
   when by_surf.id is not null then 'same_surface_diff_reading'
   when by_read.id is not null then 'same_reading_diff_meaning'
  end,
  'existing', case
   when by_code.id is not null then hanami_private.content_item_snapshot(by_code)
   when by_hash.id is not null then hanami_private.content_item_snapshot(by_hash)
   when by_surf.id is not null then hanami_private.content_item_snapshot(by_surf)
   else hanami_private.content_item_snapshot(by_read)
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
    and coalesce(ci.reading_text, '') is distinct from coalesce(inp.reading_text, '')
  limit 1
 ) by_surf on true
 left join lateral (
  select * from hanami_private.content_items ci
  where by_code.id is null and by_hash.id is null and by_surf.id is null and ci.item_type = p_type and ci.status <> 'archived'
    and inp.reading_text is not null and ci.reading_text = inp.reading_text
    and lower(ci.meaning_vi) is distinct from lower(coalesce(inp.meaning_vi, ''))
  limit 1
 ) by_read on true
 where by_code.id is not null or by_hash.id is not null or by_surf.id is not null or by_read.id is not null;

 return jsonb_build_object('matches', v_matches);
end $$;

-- RPC 7: Transactional chunked bulk import (idempotent per actor + idempotency_key + chunk_index).
-- Always forces status='draft' and rights_status='pending_editor_review'. Never overwrites published items.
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
 c_created int := 0;
 c_updated int := 0;
 c_skipped int := 0;
 c_errors int := 0;
 v_suffix int;
begin
 if length(p_key) < 8 then raise invalid_parameter_value; end if;
 if p_type not in ('vocabulary','kanji','grammar','question','dialogue') then raise invalid_parameter_value; end if;
 if p_strategy not in ('skip','update_draft','create_new','correction_draft') then raise invalid_parameter_value; end if;
 if jsonb_array_length(p_rows) > 1000 then raise exception 'CHUNK_TOO_LARGE'; end if;

 if p_batch_id is null then
  select * into b from hanami_private.import_batches where actor_id = me and idempotency_key = p_key for update;
  if b.id is not null then
   return jsonb_build_object(
    'replayed', true, 'batch_id', b.id, 'batch_code', b.batch_code, 'status', b.status,
    'total_rows', b.total_rows, 'created_count', b.created_count, 'updated_count', b.updated_count,
    'skipped_count', b.skipped_count, 'error_count', b.error_count, 'duration_ms', b.duration_ms
   );
  end if;
  insert into hanami_private.import_batches(
   batch_code, idempotency_key, actor_id, entity_type, source_format, file_name, sheet_name,
   duplicate_strategy, status, total_rows, mapping_snapshot, summary
  ) values (
   'IMP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
   p_key, me, p_type, p_format, p_file, p_sheet, p_strategy, 'processing',
   greatest(p_total, jsonb_array_length(p_rows)),
   coalesce(payload->'mapping_snapshot', '{}'::jsonb),
   jsonb_build_object('chunks', '[]'::jsonb)
  ) returning * into b;
 else
  select * into strict b from hanami_private.import_batches where id = p_batch_id and actor_id = me for update;
  if b.idempotency_key <> p_key then raise exception 'IDEMPOTENCY_MISMATCH'; end if;
  v_chunks := coalesce(b.summary->'chunks', '[]'::jsonb);
  if v_chunks @> to_jsonb(p_chunk_index) then
   return jsonb_build_object(
    'replayed', true, 'chunk_replayed', true, 'batch_id', b.id, 'batch_code', b.batch_code, 'status', b.status,
    'total_rows', b.total_rows, 'created_count', b.created_count, 'updated_count', b.updated_count,
    'skipped_count', b.skipped_count, 'error_count', b.error_count, 'duration_ms', b.duration_ms
   );
  end if;
 end if;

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
  if existing.id is not null then
   if p_strategy = 'skip' then
    insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, target_item_id, previous_version, resulting_version, error_message_vi)
    values (b.id, v_row_num, nullif(item->>'sheet_name',''), v_code, 'skipped', existing.id, existing.version, existing.version, 'Bỏ qua do trùng mã ổn định.');
    c_skipped := c_skipped + 1;
    continue;
   elsif p_strategy in ('update_draft', 'correction_draft') then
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
     content_hash = v_hash,
     updated_by = me,
     last_import_batch_id = b.id,
     updated_at = now()
    where id = existing.id
    returning * into saved;

    insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, import_batch_id, reason)
    values (saved.id, saved.version, 'import_update', hanami_private.content_item_snapshot(saved), me, b.id, 'Cập nhật từ lần nhập ' || b.batch_code);
    insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, target_item_id, previous_version, resulting_version)
    values (b.id, v_row_num, nullif(item->>'sheet_name',''), saved.code, 'updated', saved.id, existing.version, saved.version);
    c_updated := c_updated + 1;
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

  insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, import_batch_id, reason)
  values (saved.id, 1, 'import_create', hanami_private.content_item_snapshot(saved), me, b.id, 'Tạo từ lần nhập ' || b.batch_code);
  insert into hanami_private.import_batch_items(batch_id, row_number, sheet_name, item_code, action, target_item_id, previous_version, resulting_version)
  values (b.id, v_row_num, nullif(item->>'sheet_name',''), saved.code, 'created', saved.id, null, 1);
  c_created := c_created + 1;
 end loop;

 v_chunks := coalesce(b.summary->'chunks', '[]'::jsonb) || to_jsonb(p_chunk_index);
 update hanami_private.import_batches set
  created_count = created_count + c_created,
  updated_count = updated_count + c_updated,
  skipped_count = skipped_count + c_skipped,
  error_count = error_count + c_errors,
  duration_ms = duration_ms + p_duration,
  summary = jsonb_set(coalesce(summary, '{}'::jsonb), '{chunks}', v_chunks),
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
  values ('import_batch', b.id, 'bulk_import', format('Nhập %s: +%s mới, %s cập nhật, %s bỏ qua, %s lỗi', b.entity_type, b.created_count, b.updated_count, b.skipped_count, b.error_count), me);
 end if;

 return jsonb_build_object(
  'replayed', false, 'batch_id', b.id, 'batch_code', b.batch_code, 'status', b.status,
  'total_rows', b.total_rows, 'created_count', b.created_count, 'updated_count', b.updated_count,
  'skipped_count', b.skipped_count, 'error_count', b.error_count, 'duration_ms', b.duration_ms
 );
end $$;
