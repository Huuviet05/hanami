-- RPC 8: List import batches with pagination.
create or replace function hanami_private.list_import_batches(filters jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
 p_type text := nullif(filters->>'entity_type', '');
 p_status text := nullif(filters->>'status', '');
 p_page int := greatest(1, coalesce((filters->>'page')::int, 1));
 p_size int := least(100, greatest(1, coalesce((filters->>'page_size')::int, 20)));
 v_total int;
 v_items jsonb;
begin
 perform hanami_private.require_staff();
 select count(*)::int into v_total from hanami_private.import_batches b
 where (p_type is null or b.entity_type = p_type) and (p_status is null or b.status = p_status);

 select coalesce(jsonb_agg(jsonb_build_object(
  'id', b.id, 'batch_code', b.batch_code, 'entity_type', b.entity_type,
  'source_format', b.source_format, 'file_name', b.file_name, 'sheet_name', b.sheet_name,
  'duplicate_strategy', b.duplicate_strategy, 'status', b.status,
  'total_rows', b.total_rows, 'created_count', b.created_count, 'updated_count', b.updated_count,
  'skipped_count', b.skipped_count, 'error_count', b.error_count, 'duration_ms', b.duration_ms,
  'actor_label', coalesce(split_part(a.email, '@', 1), 'Đã xóa'),
  'undone_at', b.undone_at, 'undo_reason', b.undo_reason,
  'created_at', b.created_at, 'completed_at', b.completed_at
 ) order by b.created_at desc), '[]'::jsonb) into v_items
 from (
  select * from hanami_private.import_batches b
  where (p_type is null or b.entity_type = p_type) and (p_status is null or b.status = p_status)
  order by b.created_at desc
  offset (p_page - 1) * p_size
  limit p_size
 ) b
 left join hanami_private.accounts a on a.id = b.actor_id;

 return jsonb_build_object('items', v_items, 'total', v_total, 'page', p_page, 'page_size', p_size);
end $$;

-- RPC 9: Get single import batch details & item outcomes.
create or replace function hanami_private.get_import_batch(p_batch_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
 b hanami_private.import_batches;
begin
 perform hanami_private.require_staff();
 select * into b from hanami_private.import_batches where id = p_batch_id;
 if b.id is null then return null; end if;
 return jsonb_build_object(
  'batch', jsonb_build_object(
   'id', b.id, 'batch_code', b.batch_code, 'entity_type', b.entity_type,
   'source_format', b.source_format, 'file_name', b.file_name, 'sheet_name', b.sheet_name,
   'duplicate_strategy', b.duplicate_strategy, 'status', b.status,
   'total_rows', b.total_rows, 'created_count', b.created_count, 'updated_count', b.updated_count,
   'skipped_count', b.skipped_count, 'error_count', b.error_count, 'duration_ms', b.duration_ms,
   'undone_at', b.undone_at, 'undo_reason', b.undo_reason,
   'created_at', b.created_at, 'completed_at', b.completed_at
  ),
  'items', coalesce((
   select jsonb_agg(jsonb_build_object(
    'row_number', bi.row_number, 'sheet_name', bi.sheet_name, 'item_code', bi.item_code,
    'action', bi.action, 'target_item_id', bi.target_item_id,
    'previous_version', bi.previous_version, 'resulting_version', bi.resulting_version,
    'column_name', bi.column_name, 'error_message_vi', bi.error_message_vi, 'guidance_vi', bi.guidance_vi
   ) order by bi.row_number)
   from (select * from hanami_private.import_batch_items where batch_id = p_batch_id order by row_number limit 500) bi
  ), '[]'::jsonb)
 );
end $$;

-- RPC 10: Preview safe undo impact before committing undo.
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
 if b.status = 'undone' then
  return jsonb_build_object('can_undo', false, 'will_archive', 0, 'will_restore', 0, 'blockers', jsonb_build_array(jsonb_build_object('code', b.batch_code, 'reason_vi', 'Lần nhập này đã được hoàn tác trước đó.')));
 end if;
 if b.entity_type = 'lesson' then
  return jsonb_build_object('can_undo', false, 'will_archive', 0, 'will_restore', 0, 'blockers', jsonb_build_array(jsonb_build_object('code', b.batch_code, 'reason_vi', 'Gói bài học được quản lý qua quy trình phiên bản và thu hồi riêng.')));
 end if;

 for bi in select * from hanami_private.import_batch_items where batch_id = p_batch_id and action in ('created','updated') order by row_number loop
  if bi.target_item_id is null then continue; end if;
  select * into ci from hanami_private.content_items where id = bi.target_item_id;
  if ci.id is null then continue; end if;
  if ci.status = 'published' then
   blockers := blockers || jsonb_build_object('code', ci.code, 'reason_vi', 'Học liệu đã được xuất bản, không thể hoàn tác.');
  elsif exists(select 1 from hanami_private.lesson_content_links where item_id = ci.id) then
   blockers := blockers || jsonb_build_object('code', ci.code, 'reason_vi', 'Học liệu đang được liên kết trong bài học.');
  elsif ci.version <> bi.resulting_version then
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

-- RPC 11: Execute safe undo (admin only, atomic soft-archive / snapshot restore).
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
 preview := hanami_private.preview_undo_import_batch(p_batch_id);
 if not coalesce((preview->>'can_undo')::boolean, false) then
  raise exception 'UNDO_BLOCKED %', coalesce(preview->'blockers'->0->>'reason_vi', 'Không đủ điều kiện hoàn tác.');
 end if;

 for bi in select * from hanami_private.import_batch_items where batch_id = p_batch_id and action in ('created','updated') order by row_number desc loop
  select * into strict ci from hanami_private.content_items where id = bi.target_item_id for update;
  if bi.action = 'created' then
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
    status = prev_snap->>'status',
    archived_at = null,
    version = ci.version + 1,
    content_hash = prev_snap->>'content_hash',
    updated_by = me,
    updated_at = now()
   where id = ci.id returning * into ci;
   insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, import_batch_id, reason)
   values (ci.id, ci.version, 'undo_restore', hanami_private.content_item_snapshot(ci), me, b.id, v_reason);
   restored_n := restored_n + 1;
  end if;
 end loop;

 update hanami_private.import_batches set status='undone', undone_at=now(), undone_by=me, undo_reason=v_reason where id=b.id;
 insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
 values ('import_batch', b.id, 'undo_import', v_reason, me);

 return jsonb_build_object('batch_code', b.batch_code, 'archived_count', archived_n, 'restored_count', restored_n);
end $$;

-- RPC 12: Sync lesson_content_links for a draft revision (never touches published/withdrawn lessons).
create or replace function hanami_private.sync_lesson_content_links(p_revision_id uuid, p_links jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_staff();
 lr public.lesson_revisions;
 entry jsonb;
 ci hanami_private.content_items;
 kept uuid[] := '{}'::uuid[];
 count_saved int := 0;
begin
 select * into strict lr from public.lesson_revisions where id = p_revision_id for update;
 if lr.published_at is not null or lr.withdrawn_at is not null then
  raise exception 'IMMUTABLE_REVISION';
 end if;

 for entry in select * from jsonb_array_elements(coalesce(p_links, '[]'::jsonb)) loop
  select * into ci from hanami_private.content_items where id = (entry->>'item_id')::uuid and status <> 'archived';
  if ci.id is null then continue; end if;
  insert into hanami_private.lesson_content_links(lesson_revision_id, item_id, item_type, sort_order, linked_version, created_by)
  values (p_revision_id, ci.id, ci.item_type, greatest(0, coalesce((entry->>'sort_order')::int, 0)), ci.version, me)
  on conflict (lesson_revision_id, item_id) do update set sort_order = excluded.sort_order;
  kept := array_append(kept, ci.id);
  count_saved := count_saved + 1;
 end loop;

 delete from hanami_private.lesson_content_links
 where lesson_revision_id = p_revision_id and not (item_id = any(kept));

 return jsonb_build_object('linked_count', count_saved);
end $$;

-- RPC 13 & 14: Column-mapping presets per staff member.
create or replace function hanami_private.list_mapping_presets(p_entity_type text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_staff();
begin
 return coalesce((
  select jsonb_agg(jsonb_build_object(
   'id', p.id, 'name', p.name, 'entity_type', p.entity_type,
   'mapping', p.mapping, 'defaults', p.defaults, 'updated_at', p.updated_at
  ) order by p.updated_at desc)
  from hanami_private.import_mapping_presets p
  where p.created_by = me and (p_entity_type is null or p.entity_type = p_entity_type)
 ), '[]'::jsonb);
end $$;

create or replace function hanami_private.save_mapping_preset(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_staff();
 p_name text := trim(coalesce(payload->>'name', ''));
 p_type text := payload->>'entity_type';
 saved hanami_private.import_mapping_presets;
begin
 if length(p_name) < 1 or length(p_name) > 80 then raise invalid_parameter_value; end if;
 if p_type not in ('vocabulary','kanji','grammar','question','dialogue','lesson') then raise invalid_parameter_value; end if;
 insert into hanami_private.import_mapping_presets(name, entity_type, mapping, defaults, created_by, updated_at)
 values (p_name, p_type, coalesce(payload->'mapping', '{}'::jsonb), coalesce(payload->'defaults', '{}'::jsonb), me, now())
 on conflict (created_by, entity_type, name) do update
  set mapping = excluded.mapping, defaults = excluded.defaults, updated_at = now()
 returning * into saved;
 return jsonb_build_object('id', saved.id, 'name', saved.name, 'entity_type', saved.entity_type, 'mapping', saved.mapping, 'defaults', saved.defaults, 'updated_at', saved.updated_at);
end $$;

-- RPC 15: Match uploaded asset names against content_items declarations + list orphan assets.
create or replace function hanami_private.match_unlinked_assets(p_names text[] default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
 perform hanami_private.require_staff();
 return jsonb_build_object(
  'matches', coalesce((
   select jsonb_agg(jsonb_build_object(
    'item_id', i.id, 'item_type', i.item_type, 'code', i.code, 'primary_text', i.primary_text,
    'asset_name', case when o.bucket_id = 'lesson-audio' then i.audio_asset_id else i.image_asset_id end,
    'bucket', o.bucket_id,
    'exists_in_storage', true
   ))
   from hanami_private.content_items i
   join storage.objects o on (
    (o.bucket_id = 'lesson-audio' and o.name = i.audio_asset_id)
    or (o.bucket_id = 'lesson-media' and o.name = i.image_asset_id)
   )
   where i.status <> 'archived'
     and (p_names is null or o.name = any(p_names))
  ), '[]'::jsonb),
  'orphans', coalesce((
   select jsonb_agg(jsonb_build_object(
    'bucket', o.bucket_id, 'name', o.name,
    'size', coalesce((o.metadata->>'size')::bigint, 0),
    'mimetype', coalesce(o.metadata->>'mimetype', 'application/octet-stream')
   ) order by o.bucket_id, o.name)
   from storage.objects o
   where o.bucket_id in ('lesson-audio', 'lesson-media')
     and not exists(
      select 1 from hanami_private.content_items i
      where (o.bucket_id='lesson-audio' and i.audio_asset_id=o.name)
         or (o.bucket_id='lesson-media' and i.image_asset_id=o.name)
     )
     and not exists(
      select 1 from public.lesson_revisions lr
      where (o.bucket_id='lesson-audio' and lr.body::text like '%"audio_asset_id": "' || o.name || '"%')
         or (o.bucket_id='lesson-media' and lr.body::text like '%"image_asset_id": "' || o.name || '"%')
     )
  ), '[]'::jsonb)
 );
end $$;

-- RPC 16: Link verified Storage assets to draft/reviewed content items.
create or replace function hanami_private.link_assets_to_content(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_staff();
 entry jsonb;
 v_item hanami_private.content_items;
 v_bucket text;
 v_name text;
 v_linked int := 0;
 v_errors jsonb := '[]'::jsonb;
begin
 for entry in select * from jsonb_array_elements(coalesce(payload->'links', '[]'::jsonb)) loop
  v_bucket := entry->>'bucket';
  v_name := trim(coalesce(entry->>'asset_name', ''));
  if not exists(select 1 from storage.objects where bucket_id = v_bucket and name = v_name and coalesce((metadata->>'size')::bigint, 0) > 0) then
   v_errors := v_errors || jsonb_build_object('asset_name', v_name, 'reason_vi', 'Tệp chưa tồn tại trên Supabase Storage.');
   continue;
  end if;
  select * into v_item from hanami_private.content_items where id = (entry->>'item_id')::uuid for update;
  if v_item.id is null or v_item.status in ('published','archived') then
   v_errors := v_errors || jsonb_build_object('asset_name', v_name, 'reason_vi', 'Không thể gắn tệp vào mục đã xuất bản hoặc lưu trữ.');
   continue;
  end if;
  if v_bucket = 'lesson-audio' then
   update hanami_private.content_items set audio_asset_id = v_name, version = version + 1, updated_by = me, updated_at = now() where id = v_item.id returning * into v_item;
  elsif v_bucket = 'lesson-media' then
   update hanami_private.content_items set image_asset_id = v_name, version = version + 1, updated_by = me, updated_at = now() where id = v_item.id returning * into v_item;
  else
   continue;
  end if;
  insert into hanami_private.content_item_revisions(item_id, version, action, snapshot, actor_id, reason)
  values (v_item.id, v_item.version, 'update', hanami_private.content_item_snapshot(v_item), me, 'Gắn tài nguyên ' || v_name);
  insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
  values ('content_item', v_item.id, 'link_asset', v_bucket || '/' || v_name, me);
  v_linked := v_linked + 1;
 end loop;
 return jsonb_build_object('linked', v_linked, 'errors', v_errors);
end $$;

-- Public SECURITY INVOKER wrappers (restricted strictly to anon per Firebase-session pattern).
create or replace function public.content_library_overview() returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.content_library_overview() $$;
create or replace function public.list_content_items(filters jsonb default '{}'::jsonb) returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.list_content_items(filters) $$;
create or replace function public.get_content_item(p_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.get_content_item(p_id) $$;
create or replace function public.upsert_content_item(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.upsert_content_item(payload) $$;
create or replace function public.archive_content_items(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.archive_content_items(payload) $$;
create or replace function public.detect_content_duplicates(payload jsonb) returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.detect_content_duplicates(payload) $$;
create or replace function public.commit_content_import(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.commit_content_import(payload) $$;
create or replace function public.list_import_batches(filters jsonb default '{}'::jsonb) returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.list_import_batches(filters) $$;
create or replace function public.get_import_batch(p_batch_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.get_import_batch(p_batch_id) $$;
create or replace function public.preview_undo_import_batch(p_batch_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.preview_undo_import_batch(p_batch_id) $$;
create or replace function public.undo_import_batch(p_batch_id uuid, p_reason text) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.undo_import_batch(p_batch_id, p_reason) $$;
create or replace function public.sync_lesson_content_links(p_revision_id uuid, p_links jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.sync_lesson_content_links(p_revision_id, p_links) $$;
create or replace function public.list_mapping_presets(p_entity_type text) returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.list_mapping_presets(p_entity_type) $$;
create or replace function public.save_mapping_preset(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.save_mapping_preset(payload) $$;
create or replace function public.match_unlinked_assets(p_names text[] default null) returns jsonb
language sql stable security invoker set search_path = '' as $$ select hanami_private.match_unlinked_assets(p_names) $$;
create or replace function public.link_assets_to_content(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.link_assets_to_content(payload) $$;

revoke all on function
 hanami_private.content_item_snapshot(hanami_private.content_items),
 hanami_private.require_staff(),
 hanami_private.require_admin(),
 hanami_private.content_library_overview(),
 hanami_private.list_content_items(jsonb),
 hanami_private.get_content_item(uuid),
 hanami_private.upsert_content_item(jsonb),
 hanami_private.archive_content_items(jsonb),
 hanami_private.detect_content_duplicates(jsonb),
 hanami_private.commit_content_import(jsonb),
 hanami_private.list_import_batches(jsonb),
 hanami_private.get_import_batch(uuid),
 hanami_private.preview_undo_import_batch(uuid),
 hanami_private.undo_import_batch(uuid, text),
 hanami_private.sync_lesson_content_links(uuid, jsonb),
 hanami_private.list_mapping_presets(text),
 hanami_private.save_mapping_preset(jsonb),
 hanami_private.match_unlinked_assets(text[]),
 hanami_private.link_assets_to_content(jsonb),
 public.content_library_overview(),
 public.list_content_items(jsonb),
 public.get_content_item(uuid),
 public.upsert_content_item(jsonb),
 public.archive_content_items(jsonb),
 public.detect_content_duplicates(jsonb),
 public.commit_content_import(jsonb),
 public.list_import_batches(jsonb),
 public.get_import_batch(uuid),
 public.preview_undo_import_batch(uuid),
 public.undo_import_batch(uuid, text),
 public.sync_lesson_content_links(uuid, jsonb),
 public.list_mapping_presets(text),
 public.save_mapping_preset(jsonb),
 public.match_unlinked_assets(text[]),
 public.link_assets_to_content(jsonb)
from public, anon, authenticated;

grant execute on function
 public.content_library_overview(),
 public.list_content_items(jsonb),
 public.get_content_item(uuid),
 public.upsert_content_item(jsonb),
 public.archive_content_items(jsonb),
 public.detect_content_duplicates(jsonb),
 public.commit_content_import(jsonb),
 public.list_import_batches(jsonb),
 public.get_import_batch(uuid),
 public.preview_undo_import_batch(uuid),
 public.undo_import_batch(uuid, text),
 public.sync_lesson_content_links(uuid, jsonb),
 public.list_mapping_presets(text),
 public.save_mapping_preset(jsonb),
 public.match_unlinked_assets(text[]),
 public.link_assets_to_content(jsonb),
 hanami_private.content_library_overview(),
 hanami_private.list_content_items(jsonb),
 hanami_private.get_content_item(uuid),
 hanami_private.upsert_content_item(jsonb),
 hanami_private.archive_content_items(jsonb),
 hanami_private.detect_content_duplicates(jsonb),
 hanami_private.commit_content_import(jsonb),
 hanami_private.list_import_batches(jsonb),
 hanami_private.get_import_batch(uuid),
 hanami_private.preview_undo_import_batch(uuid),
 hanami_private.undo_import_batch(uuid, text),
 hanami_private.sync_lesson_content_links(uuid, jsonb),
 hanami_private.list_mapping_presets(text),
 hanami_private.save_mapping_preset(jsonb),
 hanami_private.match_unlinked_assets(text[]),
 hanami_private.link_assets_to_content(jsonb)
to anon;
