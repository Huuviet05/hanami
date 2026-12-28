-- The same authored quiz must fit drafts, self-paced rooms and 30-player reports.
-- Replacing checks in one transaction preserves existing rows, grants and RLS.
set lock_timeout='5s';
alter table hanami_private.quiz_sets
  drop constraint quiz_sets_draft_check,
  add constraint quiz_sets_draft_check check (
    jsonb_typeof(draft)='object' and octet_length(draft::text)<=2097152
    and draft ? 'questions' and jsonb_array_length(draft->'questions') between 1 and 500);
alter table hanami_private.quiz_assignments
  drop constraint quiz_assignments_quiz_check,
  add constraint quiz_assignments_quiz_check check (
    jsonb_typeof(quiz)='object' and octet_length(quiz::text)<=2097152
    and quiz ? 'cards' and jsonb_array_length(quiz->'cards') between 1 and 500);
alter table hanami_private.live_rooms
  drop constraint live_rooms_game_check,
  add constraint live_rooms_game_check check (
    jsonb_typeof(game)='object' and octet_length(game::text)<=4194304);
alter table hanami_private.quiz_reports
  drop constraint quiz_reports_snapshot_check,
  add constraint quiz_reports_snapshot_check check (
    jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=4194304);
reset lock_timeout;
