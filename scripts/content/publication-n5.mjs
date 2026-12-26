import { reviewedN5 } from "./review-n5.mjs";

// Compute PostgreSQL's jsonb representation in an isolated cluster. Only digests travel
// with the publication check. The caller supplies an authenticated CMS admin context.
export async function publicationBlock(sandboxDb) {
  const { approved } = reviewedN5();
  const hex = Buffer.from(JSON.stringify(approved)).toString("hex");
  const expected = await sandboxDb.sql(`select jsonb_object_agg(d->>'id',
    encode(sha256(convert_to(d::text,'UTF8')),'hex'))
    from jsonb_array_elements(convert_from(decode('${hex}','hex'),'UTF8')::jsonb) d;`);
  const index = JSON.parse(expected);
  if (Object.keys(index).length !== 10 || !approved.every(doc => /^[a-f0-9]{64}$/.test(index[doc.id])))
    throw Error("Không thể đối chiếu gói N5.");

  // A single PL/pgSQL block so a late failure rolls back earlier publications too.
  return `declare
    expected constant jsonb := '${JSON.stringify(index)}'::jsonb;
    code text;
    item public.lesson_revisions%rowtype;
    actor uuid := hanami_private.account_id();
  begin
    if actor is null or hanami_private.member_role() is distinct from 'admin' then
      raise insufficient_privilege;
    end if;
    perform pg_advisory_xact_lock(71609, hashtext('lesson'));
    for code in select jsonb_object_keys(expected) order by 1 loop
      select * into strict item from public.lesson_revisions where lesson_id = code for update;
      if item.revision <> 1 or item.edit_version <> 2 or item.published_at is not null
         or item.withdrawn_at is not null or item.approved_by is not null
         or encode(sha256(convert_to(item.body::text,'UTF8')),'hex') is distinct from expected->>code
         or exists (select from hanami_private.content_reports where lesson_revision_id=item.id
                     and status in ('open','triaged')) then
        raise exception 'N5_REVIEW_MISMATCH %',code;
      end if;
      perform public.publish_lesson(item.id);
      if not exists (select from hanami_private.current_lessons where id=item.id and approved_by=actor)
         or (select count(*) from hanami_private.current_questions where lesson_revision_id=item.id) <> 5
         or not exists (select from hanami_private.content_audit_log
                        where target_id=item.id and action='publish' and actor_id=actor) then
        raise exception 'N5_PUBLICATION_INCOMPLETE %',code;
      end if;
    end loop;
  end;`;
}
