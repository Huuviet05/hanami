-- JLPT practice catalogue, Hanami edition 2026.1. No lesson or past attempt is rewritten.
set lock_timeout='5s';
-- Review map pinned to the immutable lesson AND question revision. A new revision needs review.
create function hanami_private.jlpt_units_v1()
returns table(level text, skill text, form text, topic text, ids uuid[], issue text)
language sql stable set search_path='' as $$
 with classified as (
   select q.*, l.body->>'rights_status' rights,l.approved_by,
     case when q.revision=1 and l.revision=1 and q.level=l.body->>'level' and q.lesson_id=l.lesson_id
       then $map${
 "LES-N5-001": {
  "q-01": "kanji",
  "q-02": "particle",
  "q-03": "short",
  "q-04": "expression",
  "q-05": "pattern"
 },
 "LES-N5-002": {
  "chao-q1": "expression",
  "chao-q2": "kanji",
  "chao-q3": "particle",
  "chao-q4": "short",
  "chao-q5": "expression"
 },
 "LES-N5-003": {
  "gt-q1": "particle",
  "gt-q2": "kanji",
  "gt-q3": "short",
  "gt-q4": "pattern",
  "gt-q5": "expression"
 },
 "LES-N5-004": {
  "duong-q1": "kanji",
  "duong-q2": "particle",
  "duong-q3": "short",
  "duong-q4": "meaning",
  "duong-q5": "pattern"
 },
 "LES-N5-005": {
  "ms-q1": "expression",
  "ms-q2": "particle",
  "ms-q3": "short",
  "ms-q4": "meaning",
  "ms-q5": "pattern"
 },
 "LES-N5-006": {
  "gio-q1": "kanji",
  "gio-q2": "particle",
  "gio-q3": "short",
  "gio-q4": "meaning",
  "gio-q5": "pattern"
 },
 "LES-N5-007": {
  "tau-q1": "particle",
  "tau-q2": "kanji",
  "tau-q3": "short",
  "tau-q4": "meaning",
  "tau-q5": "short"
 },
 "LES-N5-008": {
  "sh-q1": "particle",
  "sh-q2": "kanji",
  "sh-q3": "pattern",
  "sh-q4": "short",
  "sh-q5": "meaning"
 },
 "LES-N5-009": {
  "st-q1": "kanji",
  "st-q2": "particle",
  "st-q3": "short",
  "st-q4": "context",
  "st-q5": "pattern"
 },
 "LES-N5-010": {
  "hen-q1": "particle",
  "hen-q2": "pattern",
  "hen-q3": "kanji",
  "hen-q4": "short",
  "hen-q5": "expression"
 },
 "LES-N3-001": {
  "n3-001-q1": "kanji",
  "n3-001-q2": "particle",
  "n3-001-q3": "pattern",
  "n3-001-q4": "notice",
  "n3-001-q5": "action",
  "n3-001-p1": "context",
  "n3-001-p2": "pattern",
  "n3-001-p3": "notice",
  "n3-001-p4": "detail",
  "n3-001-p5": "detail"
 },
 "LES-N3-002": {
  "n3-002-q1": "kanji",
  "n3-002-q2": "particle",
  "n3-002-q3": "pattern",
  "n3-002-q4": "notice",
  "n3-002-q5": "detail",
  "n3-002-p1": "context",
  "n3-002-p2": "pattern",
  "n3-002-p3": "notice",
  "n3-002-p4": "action",
  "n3-002-p5": "action"
 },
 "LES-N3-003": {
  "n3-003-q1": "kanji",
  "n3-003-q2": "particle",
  "n3-003-q3": "pattern",
  "n3-003-q4": "notice",
  "n3-003-q5": "detail",
  "n3-003-p1": "context",
  "n3-003-p2": "pattern",
  "n3-003-p3": "notice",
  "n3-003-p4": "detail",
  "n3-003-p5": "action"
 },
 "LES-N3-004": {
  "n3-004-q1": "kanji",
  "n3-004-q2": "particle",
  "n3-004-q3": "pattern",
  "n3-004-q4": "notice",
  "n3-004-q5": "detail",
  "n3-004-p1": "context",
  "n3-004-p2": "pattern",
  "n3-004-p3": "notice",
  "n3-004-p4": "detail",
  "n3-004-p5": "action"
 },
 "LES-N3-005": {
  "n3-005-q1": "kanji",
  "n3-005-q2": "particle",
  "n3-005-q3": "pattern",
  "n3-005-q4": "notice",
  "n3-005-q5": "action",
  "n3-005-p1": "context",
  "n3-005-p2": "pattern",
  "n3-005-p3": "notice",
  "n3-005-p4": "detail",
  "n3-005-p5": "detail"
 },
 "LES-N3-006": {
  "n3-006-q1": "kanji",
  "n3-006-q2": "particle",
  "n3-006-q3": "pattern",
  "n3-006-q4": "short",
  "n3-006-q5": "detail",
  "n3-006-p1": "context",
  "n3-006-p2": "pattern",
  "n3-006-p3": "notice",
  "n3-006-p4": "detail",
  "n3-006-p5": "detail"
 },
 "LES-N3-007": {
  "n3-007-q1": "kanji",
  "n3-007-q2": "particle",
  "n3-007-q3": "pattern",
  "n3-007-q4": "short",
  "n3-007-q5": "detail",
  "n3-007-p1": "context",
  "n3-007-p2": "pattern",
  "n3-007-p3": "short",
  "n3-007-p4": "detail",
  "n3-007-p5": "detail"
 },
 "LES-N3-008": {
  "n3-008-q1": "kanji",
  "n3-008-q2": "particle",
  "n3-008-q3": "pattern",
  "n3-008-q4": "notice",
  "n3-008-q5": "detail",
  "n3-008-p1": "context",
  "n3-008-p2": "pattern",
  "n3-008-p3": "notice",
  "n3-008-p4": "detail",
  "n3-008-p5": "detail"
 },
 "LES-N3-009": {
  "n3-009-q1": "kanji",
  "n3-009-q2": "particle",
  "n3-009-q3": "pattern",
  "n3-009-q4": "notice",
  "n3-009-q5": "detail",
  "n3-009-p1": "context",
  "n3-009-p2": "pattern",
  "n3-009-p3": "short",
  "n3-009-p4": "detail",
  "n3-009-p5": "action"
 },
 "LES-N3-010": {
  "n3-010-q1": "kanji",
  "n3-010-q2": "particle",
  "n3-010-q3": "pattern",
  "n3-010-q4": "notice",
  "n3-010-q5": "detail",
  "n3-010-p1": "context",
  "n3-010-p2": "pattern",
  "n3-010-p3": "notice",
  "n3-010-p4": "detail",
  "n3-010-p5": "action"
 }
}$map$::jsonb -> q.lesson_id ->> q.question_id end as tag
   from hanami_private.question_revisions q
   join hanami_private.current_lessons l on l.id=q.lesson_revision_id
   where q.source_kind='lesson'
 ), checked as (
   select c.*,
     case when withdrawn_at is not null or cancelled_at is not null then 'withdrawn'
       when approved_by is null or rights is distinct from 'approved' then 'rights'
       when tag is null or ($skills${"kanji":"vocab","meaning":"vocab","context":"vocab","expression":"vocab","particle":"grammar","pattern":"grammar","short":"reading","notice":"reading","detail":"listening","action":"listening"}$skills$::jsonb ->> tag) is distinct from jlpt_group then 'unclassified'
       when nullif(trim(prompt),'') is null or nullif(trim(explanation_vi),'') is null or not choices ? correct_option_id
          or (select count(*) from jsonb_object_keys(choices))<2 then 'incomplete'
       when jlpt_group='reading' and nullif(trim(prompt_ja),'') is null then 'passage'
       when jlpt_group='listening' and audio_asset_id is null then 'audio'
       when audio_asset_id is not null and (not hanami_private.audio_visible(audio_asset_id) or not exists(
          select from storage.objects s where s.bucket_id='lesson-audio' and s.name=c.audio_asset_id
            and s.metadata->>'size' ~ '^[1-9][0-9]*$')) then 'audio'
       when image_asset_id is not null and (not hanami_private.media_visible(image_asset_id) or not exists(
          select from storage.objects s where s.bucket_id='lesson-media' and s.name=c.image_asset_id
            and s.metadata->>'size' ~ '^[1-9][0-9]*$')) then 'image'
     end problem,
     case when jlpt_group='reading' then coalesce(nullif(trim(prompt_ja),''),id::text)
          when jlpt_group='listening' then coalesce(audio_asset_id,id::text)
          else id::text end as stimulus
   from classified c
 )
 select level,jlpt_group,min(tag),topic,array_agg(id order by question_id collate "C"),
   case when count(distinct tag)>1 or count(*)>20 then 'block' else min(problem) end
 from checked group by lesson_revision_id,level,jlpt_group,topic,stimulus
$$;
revoke all on function hanami_private.jlpt_units_v1() from public,anon,authenticated;

-- Return counts only. Even staff never get question IDs, audio paths or keys from this call.
create function hanami_private.jlpt_inventory_v1(payload jsonb)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare staff boolean := hanami_private.member_role() in ('editor','admin'); inventory jsonb;
begin
  if hanami_private.account_id() is null or hanami_private.member_role() is null then raise insufficient_privilege; end if;
  if payload->>'bank_version' is distinct from '1' then raise invalid_parameter_value; end if;
  with blocks as materialized (select * from hanami_private.jlpt_units_v1()),
  ready as (
    select level,skill,form,topic,cardinality(ids) as size,count(*) units from blocks
    where issue is null group by 1,2,3,4,5
  ), issues as (
    select level,skill,form,issue,sum(cardinality(ids)) as total from blocks
    where staff and issue is not null group by 1,2,3,4
  )
  select jsonb_build_object('mode','jlpt','bank_version',1,
     'available',coalesce((select sum(size*units) from ready
       where level=coalesce(nullif(payload->>'level',''),'N5')
       and (payload->>'jlpt_group' is null or skill=payload->>'jlpt_group')
       and (payload->>'form' is null or form=payload->>'form')
       and (payload->>'topic' is null or topic=payload->>'topic')),0),
     'level',coalesce(payload->>'level','N5'),'topic',payload->>'topic','jlpt_group',payload->>'jlpt_group',
     'facets',coalesce((select jsonb_agg(to_jsonb(r) order by level,skill,form,topic,size) from ready r),'[]'::jsonb)
  ) || case when staff then jsonb_build_object(
    'issues',coalesce((select jsonb_agg(to_jsonb(i)) from issues i),'[]'::jsonb),
    'reported',coalesce((select jsonb_agg(to_jsonb(reported)) from (
      select q.level,q.jlpt_group skill,count(distinct q.id) as total
      from hanami_private.current_questions q join hanami_private.content_reports r on r.question_revision_id=q.id
      where r.status in ('open','triaged') group by 1,2
    ) reported),'[]'::jsonb),
    'drafts',coalesce((select jsonb_agg(to_jsonb(d)) from (
      select body->>'level' level,sum(jsonb_array_length(body#>'{quiz,questions}')) as total
      from public.lesson_revisions where published_at is null and withdrawn_at is null
        and jsonb_typeof(body#>'{quiz,questions}')='array' group by 1
    ) d),'[]'::jsonb)) else '{}'::jsonb end into inventory;
  return inventory;
end $$;

-- 0/1 knapsack on entire passages. Descending sums ensure no block can be reused.
create function hanami_private.jlpt_start_v1(payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=hanami_private.account_id();
 req text:=nullif(trim(payload->>'request_id'),'');
 n int:=(payload->>'count')::int;
 lvl text:=coalesce(payload->>'level','N5');
 grp text:=payload->>'jlpt_group';
 kind text:=payload->>'form';
 subject text:=payload->>'topic';
 attempt uuid;
 b record;
 filled int:=0;
 width int;
 slots jsonb[]:=array_fill(null::jsonb,array[21],array[0]);
 spec jsonb;
begin
 if me is null or hanami_private.member_role() is null then raise insufficient_privilege; end if;
 if payload->>'bank_version' is distinct from '1' or lvl not in ('N5','N4','N3','N2','N1') or
    n is null or n not between 1 and 20 or length(req)>100 or length(subject)>120 or
    grp not in ('vocab','reading','grammar','listening') or
    (kind is not null and (grp is null or ($skills${"kanji":"vocab","meaning":"vocab","context":"vocab","expression":"vocab","particle":"grammar","pattern":"grammar","short":"reading","notice":"reading","detail":"listening","action":"listening"}$skills$::jsonb ->> kind) is distinct from grp)) then
    raise invalid_parameter_value;
 end if;
 spec:=jsonb_build_object('level',lvl,'jlpt_group',grp,'form',kind,'topic',subject,'bank_version',1,
   'bank_year',2026,'form_code',lvl||'.'||kind||'.v1','requested',n);
 if req is not null then
   perform pg_advisory_xact_lock(hashtextextended(me::text||':'||req,0));
   select id into attempt from public.attempts where owner_id=me and create_request_id=req and mode='jlpt' and config @> spec;
   if found then return jsonb_build_object('attempt_id',attempt,'replayed',true);end if;
   if exists(select from public.attempts where owner_id=me and create_request_id=req) then raise invalid_parameter_value;end if;
 end if;
 slots[0]:='[]'::jsonb;
 for b in select ids from hanami_private.jlpt_units_v1() u where issue is null and level=lvl
     and (grp is null or skill=grp) and (kind is null or form=kind) and (subject is null or topic=subject)
     order by random() loop
   width:=cardinality(b.ids);
   for i in reverse n..width loop
     if slots[i] is null and slots[i-width] is not null then
       slots[i]:=slots[i-width]||to_jsonb(b.ids);
       filled:=greatest(filled,i);
     end if;
   end loop;
   exit when filled=n;
 end loop;
 if filled=0 or (filled<n and not coalesce((payload->>'allow_fewer')::boolean,false)) then
   return jsonb_build_object('error',case when filled=0 then 'NO_QUESTIONS' else 'INSUFFICIENT_QUESTIONS' end,
     'available',filled,'requested',n);
 end if;
 insert into public.attempts(owner_id,mode,config,create_request_id,is_retry)
   values(me,'jlpt',spec||jsonb_build_object('actual',filled),req,false) returning id into attempt;
 insert into hanami_private.attempt_items(attempt_id,owner_id,position,question_revision_id,question_code,choices,option_order,correct_option_id)
 select attempt,me,(o.pos-1)::smallint,q.id,q.question_id,q.choices,
   array(select k from jsonb_object_keys(q.choices) k order by random()),q.correct_option_id
 from jsonb_array_elements_text(slots[filled]) with ordinality o(id,pos)
 join hanami_private.current_questions q on q.id=o.id::uuid;
 if (select count(*) from hanami_private.attempt_items where attempt_id=attempt)<>filled then raise serialization_failure;end if;
 return jsonb_build_object('attempt_id',attempt,'replayed',false,'total',filled);
end $$;
revoke all on function hanami_private.jlpt_inventory_v1(jsonb),hanami_private.jlpt_start_v1(jsonb) from public,anon,authenticated;
grant execute on function hanami_private.jlpt_inventory_v1(jsonb),hanami_private.jlpt_start_v1(jsonb) to anon;

-- Legacy N5 clients and quick drills keep their original contracts.
create or replace function public.question_bank_count(payload jsonb) returns jsonb language sql stable security invoker set search_path='' as $$
 select case when payload->>'mode'='jlpt' and (payload ? 'bank_version' or payload ? 'form' or coalesce(payload->>'level','N5')<>'N5')
 then hanami_private.jlpt_inventory_v1(payload) else hanami_private.question_bank_count(payload) end
$$;
create or replace function public.create_quiz_attempt(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select case when payload->>'mode'='jlpt' and (payload ? 'bank_version' or payload ? 'form' or coalesce(payload->>'level','N5')<>'N5')
 then hanami_private.jlpt_start_v1(payload) else hanami_private.create_quiz_attempt(payload) end
$$;

create or replace function hanami_private.mode_source_label(p_mode text,p_config jsonb,p_lesson_title text)
returns text language sql immutable set search_path='' as $$
 select case p_mode
  when 'lesson' then coalesce(p_lesson_title,'Bài học')
  when 'quick' then 'Luyện nhanh'
  when 'kana' then case when p_config->>'script'='katakana' then 'Luyện Katakana' else 'Luyện Hiragana' end
  when 'particle' then 'Bài tập trợ từ'
  when 'jlpt' then 'JLPT '||coalesce(p_config->>'level','N5')||' rút gọn'
  when 'mistake' then 'Luyện lại câu sai'
  else 'Luyện tập'
 end
$$;
reset lock_timeout;
