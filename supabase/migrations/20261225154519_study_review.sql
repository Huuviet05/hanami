-- Require a reviewed example for each grammar point before publication.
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
 return errors;
end $$;
-- Editors need to know the broken recording, never the learner or the attempt.
revoke select(attempt_id,line_id,reported_at) on public.audio_reports from anon;
drop policy review_reports on public.audio_reports;
create function hanami_private.report_summary() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('revision',revision_id,'line',line_id,'total',total)),'[]'::jsonb)
 from (select a.revision_id,r.line_id,count(*) total from public.audio_reports r
 join public.attempts a on r.attempt_id=a.id
 where (select hanami_private.member_role()) in ('editor','admin')
 group by a.revision_id,r.line_id) grouped
$$;
create function public.report_summary() returns jsonb language sql stable security invoker set search_path='' as $$
 select hanami_private.report_summary()
$$;
revoke all on function public.report_summary(),hanami_private.report_summary() from public,anon,authenticated;
grant execute on function public.report_summary(),hanami_private.report_summary() to anon;
