-- Migration #14: Atomic Lesson package import batch recording + filename-stem asset suggestions.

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
 v_count int := 0;
 v_total int := jsonb_array_length(p_lessons);
begin
 if length(p_key) < 8 then raise invalid_parameter_value; end if;
 if v_total = 0 or v_total > 25 then raise invalid_parameter_value; end if;

 select * into b from hanami_private.import_batches where actor_id = me and idempotency_key = p_key for update;
 if b.id is not null then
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
  p_duration, '{}'::jsonb, jsonb_build_object('lesson_count', v_count), now()
 ) returning * into b;

 for doc in select * from jsonb_array_elements(p_lessons) loop
  insert into hanami_private.import_batch_items(
   batch_id, row_number, item_code, action, resulting_version
  ) values (
   b.id, 1, left(coalesce(doc->>'id', 'lesson'), 120), 'created', coalesce((doc->>'revision')::int, 1)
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
    'exists_in_storage', true,
    'match_kind', 'declared'
   ))
   from hanami_private.content_items i
   join storage.objects o on (
    (o.bucket_id = 'lesson-audio' and o.name = i.audio_asset_id)
    or (o.bucket_id = 'lesson-media' and o.name = i.image_asset_id)
   )
   where i.status <> 'archived'
     and (p_names is null or o.name = any(p_names))
  ), '[]'::jsonb),
  'suggestions', coalesce((
   select jsonb_agg(jsonb_build_object(
    'item_id', i.id, 'item_type', i.item_type, 'code', i.code, 'primary_text', i.primary_text,
    'asset_name', o.name,
    'bucket', o.bucket_id,
    'exists_in_storage', true,
    'match_kind', 'code_stem'
   ))
   from storage.objects o
   join hanami_private.content_items i on (
    lower(regexp_replace(o.name, '\.[^.]+$', '')) = lower(i.code)
    and i.status not in ('published', 'archived')
    and (
     (o.bucket_id = 'lesson-audio' and i.audio_asset_id is distinct from o.name)
     or (o.bucket_id = 'lesson-media' and i.image_asset_id is distinct from o.name)
    )
   )
   where o.bucket_id in ('lesson-audio', 'lesson-media')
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

create or replace function public.commit_lesson_import_batch(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select hanami_private.commit_lesson_import_batch(payload) $$;

revoke all on function
 hanami_private.commit_lesson_import_batch(jsonb),
 public.commit_lesson_import_batch(jsonb)
from public, anon, authenticated;

grant execute on function
 hanami_private.commit_lesson_import_batch(jsonb),
 public.commit_lesson_import_batch(jsonb)
to anon;
