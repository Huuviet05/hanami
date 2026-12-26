-- Additional practice attaches to an immutable published revision. Final tests still
-- use the five IDs in body.quiz.questions. The digest pins the reviewed input,
-- including choices, answer keys and media, without embedding it in the function.
create function hanami_private.publish_n3_practice(batch text)
returns integer language plpgsql security definer set search_path='' as $$
declare
 actor uuid := hanami_private.account_id();
 entry jsonb;
 lesson public.lesson_revisions%rowtype;
 q jsonb;
 previous hanami_private.question_revisions%rowtype;
 new_id uuid;
 inserted integer := 0;
begin
 if actor is null or hanami_private.member_role() is distinct from 'admin' then
   raise insufficient_privilege;
 end if;
 if encode(sha256(convert_to(batch,'UTF8')),'hex') is distinct from
    'a5a88856c539f55ec324c512a8fa8099fb7070fd58340fa284edbc5241f645c4' then
   raise exception 'UNREVIEWED_BATCH';
 end if;
 perform pg_advisory_xact_lock(71609,hashtext('n3-practice-v1'));
 for entry in select value from jsonb_array_elements(batch::jsonb) loop
   perform pg_advisory_xact_lock(hashtextextended(entry->>'code',0));
   select r.* into strict lesson from public.lesson_revisions r
   join hanami_private.current_lessons l on l.id=r.id
   where r.lesson_id=entry->>'code' and r.revision=(entry->>'revision')::int
    and r.published_at is not null and r.withdrawn_at is null and r.approved_by is not null
    and r.body->>'level'='N3' and r.body->>'rights_status'='approved' for update of r;
   if cardinality(hanami_private.blockers(lesson.body))>0 then raise exception 'BLOCKED'; end if;
   for q in select value from jsonb_array_elements(entry->'questions') loop
     if q ? 'audio_asset_id' and not (lesson.body->'dialogue' @>
        jsonb_build_array(jsonb_build_object('audio_asset_id',q->>'audio_asset_id'))) then
       raise exception 'UNLINKED_AUDIO';
     end if;
     select * into previous from hanami_private.question_revisions
      where lesson_revision_id=lesson.id and question_id=q->>'id' for update;
     if found then
       if previous.withdrawn_at is not null or previous.cancelled_at is not null or not exists(
         select 1 from hanami_private.content_audit_log
          where target_id=previous.id and action='publish' and reason='Hanami N3 · practice-v1'
       ) then raise exception 'REVISION_CONFLICT'; end if;
       continue;
     end if;
     insert into hanami_private.question_revisions(
       source_kind,lesson_revision_id,lesson_id,lesson_title,question_id,revision,level,topic,
       skill,jlpt_group,prompt,prompt_ja,audio_asset_id,choices,correct_option_id,explanation_vi
     ) values (
       'lesson',lesson.id,lesson.lesson_id,lesson.body->>'title_vi',q->>'id',lesson.revision,
       'N3',lesson.body->>'topic',q->>'skill',q->>'jlpt_group',q->>'prompt',q->>'prompt_ja',
       q->>'audio_asset_id',q->'choices',q->>'correct_option_id',q->>'explanation_vi'
     ) returning id into new_id;
     insert into hanami_private.content_audit_log(target_type,target_id,lesson_id,revision,action,reason,actor_id)
       values('question_revision',new_id,lesson.lesson_id,lesson.revision,'publish','Hanami N3 · practice-v1',actor);
     inserted := inserted+1;
   end loop;
 end loop;
 if inserted not in (0,50) then raise exception 'PARTIAL_BATCH'; end if;
 return inserted;
end $$;

create function public.publish_n3_practice(batch text)
returns integer language sql security invoker set search_path='' as $$
 select hanami_private.publish_n3_practice(batch)
$$;
revoke all on function public.publish_n3_practice(text),hanami_private.publish_n3_practice(text)
 from public,anon,authenticated;
grant execute on function public.publish_n3_practice(text),hanami_private.publish_n3_practice(text) to anon;
