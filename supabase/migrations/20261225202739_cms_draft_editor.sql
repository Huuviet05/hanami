-- CMS Draft Editor, Catalog Summary & Asset Listing (Migration #10).
-- Never edit prior migrations. Keeps full compatibility with P0/A-E RPCs and Firebase-session RLS.
-- Published and withdrawn lesson_revisions remain strictly immutable; edits create a correction draft.

alter table public.lesson_revisions
 add column if not exists edit_version integer not null default 1 check(edit_version >= 1),
 add column if not exists updated_at timestamptz not null default now();

-- 1. Create a brand-new draft lesson revision (editor/admin only).
create or replace function hanami_private.create_lesson_draft(doc jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 me uuid := hanami_private.account_id();
 inserted public.lesson_revisions;
begin
 if coalesce(hanami_private.member_role(), '') not in ('editor', 'admin') then
  raise insufficient_privilege;
 end if;
 perform hanami_private.validate_package(doc);
 insert into public.lesson_revisions(lesson_id, revision, body, author_id, edit_version, updated_at)
 values (doc->>'id', (doc->>'revision')::integer, doc, me, 1, now())
 on conflict (lesson_id, revision) do nothing
 returning * into inserted;
 if inserted.id is null then
  raise exception 'DUPLICATE_LESSON 1 %', doc->>'id';
 end if;
 return jsonb_build_object(
  'id', inserted.id,
  'lesson_id', inserted.lesson_id,
  'revision', inserted.revision,
  'edit_version', inserted.edit_version,
  'updated_at', inserted.updated_at,
  'issues', to_jsonb(hanami_private.blockers(inserted.body))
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
 perform hanami_private.validate_package(doc);
 next_ver := r.edit_version + 1;
 update public.lesson_revisions
 set body = doc, edit_version = next_ver, updated_at = now()
 where id = draft_id
 returning * into r;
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

-- 3. Single-query CMS catalog summary (avoids N+1 queries on /quan-tri/hoc-lieu).
create or replace function hanami_private.list_cms_revisions() returns jsonb
language sql stable security definer set search_path = '' as $$
 select case
  when coalesce(hanami_private.member_role(), '') not in ('editor', 'admin') then '[]'::jsonb
  else coalesce(jsonb_agg(item order by item->>'updated_at' desc, item->>'submitted_at' desc), '[]'::jsonb)
 end
 from (
  select jsonb_build_object(
   'id', r.id,
   'lesson_id', r.lesson_id,
   'revision', r.revision,
   'title_vi', coalesce(r.body->>'title_vi', r.lesson_id),
   'level', coalesce(r.body->>'level', 'N5'),
   'topic', coalesce(r.body->>'topic', 'Giao tiếp'),
   'rights_status', coalesce(r.body->>'rights_status', 'pending_editor_review'),
   'submitted_at', r.submitted_at,
   'updated_at', r.updated_at,
   'edit_version', r.edit_version,
   'published_at', r.published_at,
   'withdrawn_at', r.withdrawn_at,
   'withdrawal_mode', r.withdrawal_mode,
   'dialogue_count', jsonb_array_length(coalesce(r.body->'dialogue', '[]'::jsonb)),
   'vocabulary_count', jsonb_array_length(coalesce(r.body->'vocabulary', '[]'::jsonb)),
   'grammar_count', jsonb_array_length(coalesce(r.body->'grammar', '[]'::jsonb)),
   'question_count', jsonb_array_length(coalesce(r.body#>'{quiz,questions}', '[]'::jsonb)),
   'missing_audio_count', (
    select count(*)::integer
    from jsonb_array_elements(coalesce(r.body->'dialogue', '[]'::jsonb)) d
    where d->>'audio_asset_id' is null
      or not exists(
       select 1 from storage.objects o
       where o.bucket_id = 'lesson-audio'
         and o.name = d->>'audio_asset_id'
         and o.metadata->>'mimetype' in ('audio/mpeg', 'audio/wav')
         and coalesce((o.metadata->>'size')::bigint, 0) > 0
      )
   ),
   'missing_media_count', (
    select count(*)::integer
    from jsonb_array_elements(coalesce(r.body#>'{quiz,questions}', '[]'::jsonb)) q
    where (q->>'audio_asset_id' is not null and not exists(
       select 1 from storage.objects o
       where o.bucket_id = 'lesson-audio'
         and o.name = q->>'audio_asset_id'
         and o.metadata->>'mimetype' in ('audio/mpeg', 'audio/wav')
         and coalesce((o.metadata->>'size')::bigint, 0) > 0
      ))
      or (q->>'image_asset_id' is not null and not exists(
       select 1 from storage.objects o
       where o.bucket_id = 'lesson-media'
         and o.name = q->>'image_asset_id'
         and o.metadata->>'mimetype' in ('image/png', 'image/webp', 'image/jpeg')
         and coalesce((o.metadata->>'size')::bigint, 0) > 0
      ))
   ),
   'issues', to_jsonb(case when r.published_at is null and r.withdrawn_at is null then hanami_private.blockers(r.body) else '{}'::text[] end),
   'report_count', (
    select count(*)::integer from hanami_private.content_reports cr
    where cr.lesson_revision_id = r.id and cr.status in ('open', 'triaged')
   )
  ) as item
  from public.lesson_revisions r
 ) sub
$$;

-- 4. List private lesson assets (editor/admin only, works both on live Supabase and Docker sandbox).
create or replace function hanami_private.list_cms_assets() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
 if coalesce(hanami_private.member_role(), '') not in ('editor', 'admin') then
  raise insufficient_privilege;
 end if;
 return coalesce((
  select jsonb_agg(
   jsonb_build_object(
    'bucket', o.bucket_id,
    'name', o.name,
    'mimetype', coalesce(o.metadata->>'mimetype', 'application/octet-stream'),
    'size', coalesce((o.metadata->>'size')::bigint, 0),
    'created_at', to_jsonb(o)->>'created_at'
   )
   order by (to_jsonb(o)->>'created_at') desc nulls last, o.bucket_id, o.name
  )
  from (
   select o.* from storage.objects o
   where o.bucket_id in ('lesson-audio', 'lesson-media')
   order by (to_jsonb(o)->>'created_at') desc nulls last, o.bucket_id, o.name
   limit 500
  ) o
 ), '[]'::jsonb);
end $$;

-- 5. Public SECURITY INVOKER wrappers (restricted strictly to anon per Firebase-session pattern).
create or replace function public.create_lesson_draft(doc jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
 select hanami_private.create_lesson_draft(doc)
$$;

create or replace function public.update_lesson_draft(
 draft_id uuid,
 expected_edit_version integer,
 doc jsonb
) returns jsonb
language sql security invoker set search_path = '' as $$
 select hanami_private.update_lesson_draft(draft_id, expected_edit_version, doc)
$$;

create or replace function public.list_cms_revisions() returns jsonb
language sql stable security invoker set search_path = '' as $$
 select hanami_private.list_cms_revisions()
$$;

create or replace function public.list_cms_assets() returns jsonb
language sql stable security invoker set search_path = '' as $$
 select hanami_private.list_cms_assets()
$$;

revoke all on function
 hanami_private.create_lesson_draft(jsonb),
 hanami_private.update_lesson_draft(uuid, integer, jsonb),
 hanami_private.list_cms_revisions(),
 hanami_private.list_cms_assets(),
 public.create_lesson_draft(jsonb),
 public.update_lesson_draft(uuid, integer, jsonb),
 public.list_cms_revisions(),
 public.list_cms_assets()
from public, anon, authenticated;

grant execute on function
 public.create_lesson_draft(jsonb),
 hanami_private.create_lesson_draft(jsonb),
 public.update_lesson_draft(uuid, integer, jsonb),
 hanami_private.update_lesson_draft(uuid, integer, jsonb),
 public.list_cms_revisions(),
 hanami_private.list_cms_revisions(),
 public.list_cms_assets(),
 hanami_private.list_cms_assets()
to anon;
