-- No historical rows are rewritten. Older chunks without a payload digest cannot be replayed.
create index if not exists import_batch_mutations_idx
 on hanami_private.import_batch_items(batch_id,target_item_id) where action in ('created','updated');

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
 v_suffix int;
begin
 if length(p_key) < 8 then raise invalid_parameter_value; end if;
 if p_type not in ('vocabulary','kanji','grammar','question','dialogue') then raise invalid_parameter_value; end if;
 if p_strategy not in ('skip','update_draft','create_new','correction_draft') then raise invalid_parameter_value; end if;
 if jsonb_array_length(p_rows) not between 1 and 500 or p_total not between 1 and 20000
    or p_chunk_index < 0 then raise exception 'INVALID_CHUNK'; end if;
 -- Serialize imports of one entity type, including absent codes and equal hashes.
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
   jsonb_build_object('chunks', '[]'::jsonb)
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
    'skipped_count', b.skipped_count, 'error_count', b.error_count, 'duration_ms', b.duration_ms
   );
  end if;
  if b.status <> 'processing' then raise exception 'BATCH_CLOSED'; end if;
 end if;
 v_received := b.created_count + b.updated_count + b.skipped_count + b.error_count + jsonb_array_length(p_rows);
 if p_chunk_index <> jsonb_array_length(b.summary->'chunks') or v_received > p_total
    or p_final <> (v_received = p_total) then raise exception 'INVALID_CHUNK'; end if;

 -- Take all existing row locks in the same order as undo and lesson sync.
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

 v_chunks := coalesce(b.summary->'chunks', '[]'::jsonb) || to_jsonb(v_digest);
 update hanami_private.import_batches set
  created_count = created_count + c_created,
  updated_count = updated_count + c_updated,
  skipped_count = skipped_count + c_skipped,
  error_count = error_count + c_errors,
  duration_ms = greatest(duration_ms,p_duration),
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
  if ci.status = 'published' then
   blockers := blockers || jsonb_build_object('code', ci.code, 'reason_vi', 'Học liệu đã được xuất bản, không thể hoàn tác.');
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
 -- Wait for overlapping edits before taking a fresh snapshot for ALL checks.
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

-- An interrupted job must be closed explicitly before undo. Keep already committed rows.
create function hanami_private.stop_content_import(p_batch_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_admin();
 b hanami_private.import_batches;
begin
 select * into strict b from hanami_private.import_batches where id=p_batch_id for update;
 if b.status <> 'processing' or b.undone_at is not null then raise exception 'BATCH_CLOSED'; end if;
 update hanami_private.import_batches set
  status=case when created_count+updated_count>0 then 'partial' else 'failed' end,
  completed_at=now(), summary=summary||jsonb_build_object('stopped',true)
  where id=b.id returning * into b;
 insert into hanami_private.content_audit_log(target_type,target_id,action,reason,actor_id)
 values ('import_batch',b.id,'bulk_import','Dừng nhận thêm dữ liệu cho đợt nhập dở '||b.batch_code,me);
 return jsonb_build_object('status',b.status);
end $$;

create function public.stop_content_import(p_batch_id uuid) returns jsonb
language sql security invoker set search_path='' as $$
 select hanami_private.stop_content_import(p_batch_id)
$$;
revoke all on function public.stop_content_import(uuid), hanami_private.stop_content_import(uuid) from public, anon, authenticated;
grant execute on function public.stop_content_import(uuid), hanami_private.stop_content_import(uuid) to anon;

-- The draft transaction owns the revision lock. Picked items are additions, never a replacement list.
-- Existing links are read from PostgreSQL, so reopening a draft needs no client-side link cache.
create function hanami_private.reconcile_draft_links(rev uuid, doc jsonb, picked jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
 me uuid := hanami_private.require_staff();
 added int;
begin
 perform i.id from hanami_private.content_items i
 where i.id in (select item_id from hanami_private.lesson_content_links where lesson_revision_id=rev
                union select (p->>'item_id')::uuid from jsonb_array_elements(picked) p)
 order by i.id for update;

 -- A link remains as long as its (type, code) still occurs in the snapshot.
 with blocks as (
  select 'vocabulary' kind, v->>'sense_id' code from jsonb_array_elements(doc->'vocabulary') v
  union all select 'grammar',g->>'id' from jsonb_array_elements(doc->'grammar') g
  union all select 'dialogue',d->>'id' from jsonb_array_elements(doc->'dialogue') d
  union all select 'question',q->>'id' from jsonb_array_elements(doc#>'{quiz,questions}') q
 ), proposed as (
  select i.id, i.item_type, i.version, (row_number() over(order by i.id))::int ordinal,
   p.item_id is not null fresh
  from hanami_private.content_items i
  join blocks b on b.kind=i.item_type and b.code=i.code
  left join hanami_private.lesson_content_links old on old.lesson_revision_id=rev and old.item_id=i.id
  left join jsonb_to_recordset(picked) as p(item_id uuid, version int) on p.item_id=i.id
  where (old.item_id is not null or p.item_id is not null) and i.status <> 'archived'
    and (p.item_id is null or p.version=i.version)
 ), removed as (
  delete from hanami_private.lesson_content_links l where l.lesson_revision_id=rev
  and not exists (select 1 from proposed p where p.id=l.item_id)
 ), saved as (
  insert into hanami_private.lesson_content_links(lesson_revision_id,item_id,item_type,sort_order,linked_version,created_by)
  select rev,id,item_type,ordinal-1,version,me from proposed where fresh
  on conflict(lesson_revision_id,item_id) do update set linked_version=excluded.linked_version
  returning 1
 )
 select count(*) into added from saved;
 if added <> jsonb_array_length(picked) then raise exception 'LINK_CONFLICT'; end if;
end $$;
revoke all on function hanami_private.reconcile_draft_links(uuid,jsonb,jsonb) from public,anon,authenticated;

-- Retire the independent list-replacement operation for application clients.
revoke execute on function public.sync_lesson_content_links(uuid,jsonb),
 hanami_private.sync_lesson_content_links(uuid,jsonb) from public,anon,authenticated;

create or replace function hanami_private.create_lesson_draft(doc jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 picked jsonb := coalesce(doc->'_picked_items','[]'::jsonb);
 me uuid := hanami_private.account_id();
 inserted public.lesson_revisions;
begin
 if coalesce(hanami_private.member_role(), '') not in ('editor', 'admin') then
  raise insufficient_privilege;
 end if;
 doc := doc - '_picked_items';
 perform hanami_private.validate_package(doc);
 insert into public.lesson_revisions(lesson_id, revision, body, author_id, edit_version, updated_at)
 values (doc->>'id', (doc->>'revision')::integer, doc, me, 1, now())
 on conflict (lesson_id, revision) do nothing
 returning * into inserted;
 if inserted.id is null then
  raise exception 'DUPLICATE_LESSON 1 %', doc->>'id';
 end if;
 perform hanami_private.reconcile_draft_links(inserted.id,doc,picked);
 return jsonb_build_object(
  'id', inserted.id,
  'lesson_id', inserted.lesson_id,
  'revision', inserted.revision,
  'edit_version', inserted.edit_version,
  'updated_at', inserted.updated_at,
  'issues', to_jsonb(hanami_private.blockers(inserted.body))
 );
end $$;

-- Keep each imported revision traceable and reject a changed package on retry.
create or replace function hanami_private.commit_lesson_import_batch(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.require_staff();
 p_key text := trim(coalesce(payload->>'idempotency_key', ''));
 p_format text := coalesce(payload->>'source_format', 'xlsx');
 p_file text := left(coalesce(nullif(payload->>'file_name',''), 'lesson-import'), 255);
 p_duration int := greatest(0, coalesce((payload->>'duration_ms')::int, 0));
 p_lessons jsonb := coalesce(payload->'lessons', '[]'::jsonb);
 b hanami_private.import_batches;
 doc jsonb;
 line_number int := 0;
 revision_id uuid;
 fingerprint text := encode(sha256(convert_to(jsonb_build_array(p_file,p_format,p_lessons)::text,'UTF8')), 'hex');
 v_count int := 0;
 v_total int := jsonb_array_length(p_lessons);
begin
 if length(p_key) < 8 then raise invalid_parameter_value; end if;
 if v_total = 0 or v_total > 25 then raise invalid_parameter_value; end if;

 perform pg_advisory_xact_lock(71609, hashtext('lesson'));
 select * into b from hanami_private.import_batches where actor_id = me and idempotency_key = p_key for update;
 if b.id is not null then
  if b.entity_type <> 'lesson' or b.summary->>'digest' is distinct from fingerprint then
   raise exception 'IDEMPOTENCY_MISMATCH';
  end if;
  return jsonb_build_object(
   'replayed', true, 'batch_id', b.id, 'batch_code', b.batch_code, 'status', b.status,
   'total_rows', b.total_rows, 'created_count', b.created_count, 'updated_count', b.updated_count,
   'skipped_count', b.skipped_count, 'error_count', b.error_count, 'duration_ms', b.duration_ms
  );
 end if;

 v_count := hanami_private.import_lessons(p_lessons);

 insert into hanami_private.import_batches(
  batch_code, idempotency_key, actor_id, entity_type, source_format, file_name,
  duplicate_strategy, status, total_rows, created_count, updated_count, skipped_count, error_count,
  duration_ms, mapping_snapshot, summary, completed_at
 ) values (
  'IMP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  p_key, me, 'lesson', p_format, p_file,
  'skip', 'completed', v_total, v_count, 0, 0, 0,
  p_duration, '{}'::jsonb, jsonb_build_object('lesson_count', v_count, 'digest',fingerprint), now()
 ) returning * into b;

 for doc in select * from jsonb_array_elements(p_lessons) loop
  line_number := line_number+1;
  select id into strict revision_id from public.lesson_revisions
    where lesson_id=doc->>'id' and revision=(doc->>'revision')::int;
  insert into hanami_private.import_batch_items(
   batch_id, row_number, item_code, action, resulting_version, target_lesson_revision_id
  ) values (
   b.id, line_number, left(coalesce(doc->>'id', 'lesson'), 120), 'created', (doc->>'revision')::int, revision_id
  );
 end loop;

 insert into hanami_private.content_audit_log(target_type, target_id, action, reason, actor_id)
 values ('import_batch', b.id, 'bulk_import', format('Nhập gói %s bài học (draft)', v_count), me);

 return jsonb_build_object(
  'replayed', false, 'batch_id', b.id, 'batch_code', b.batch_code, 'status', b.status,
  'total_rows', b.total_rows, 'created_count', b.created_count, 'updated_count', 0,
  'skipped_count', 0, 'error_count', 0, 'duration_ms', b.duration_ms
 );
end $$;

-- 2. Update an unpublished, non-withdrawn draft with optimistic concurrency control.
create or replace function hanami_private.update_lesson_draft(
 draft_id uuid,
 expected_edit_version integer,
 doc jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 picked jsonb := coalesce(doc->'_picked_items','[]'::jsonb);
 r public.lesson_revisions;
 next_ver integer;
begin
 if coalesce(hanami_private.member_role(), '') not in ('editor', 'admin') then
  raise insufficient_privilege;
 end if;
 if expected_edit_version is null or expected_edit_version < 1 then
  raise invalid_parameter_value;
 end if;
 select * into strict r from public.lesson_revisions where id = draft_id for update;
 if r.published_at is not null then
  raise exception 'PUBLISHED_IMMUTABLE';
 end if;
 if r.withdrawn_at is not null then
  raise exception 'WITHDRAWN_IMMUTABLE';
 end if;
 if r.edit_version <> expected_edit_version then
  return jsonb_build_object(
   'conflict', true,
   'id', r.id,
   'current_edit_version', r.edit_version,
   'updated_at', r.updated_at
  );
 end if;
 if doc->>'id' is distinct from r.lesson_id
    or (doc->>'revision')::integer is distinct from r.revision
    or doc->>'status' is distinct from 'draft' then
  raise exception 'INVALID_IDENTITY';
 end if;
 doc := doc - '_picked_items';
 perform hanami_private.validate_package(doc);
 next_ver := r.edit_version + 1;
 update public.lesson_revisions
 set body = doc, edit_version = next_ver, updated_at = now()
 where id = draft_id
 returning * into r;
 perform hanami_private.reconcile_draft_links(r.id,doc,picked);
 return jsonb_build_object(
  'conflict', false,
  'id', r.id,
  'lesson_id', r.lesson_id,
  'revision', r.revision,
  'edit_version', r.edit_version,
  'updated_at', r.updated_at,
  'issues', to_jsonb(hanami_private.blockers(r.body))
 );
end $$;

-- Only exports pay for a snapshot of the sorted membership and item versions.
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
  end into v_total,v_snapshot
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
