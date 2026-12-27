-- Add Mimikara N2/N1 to the existing progress table. Keep the account
-- cursor (@), all previous card IDs, revisions and schedules unchanged.
set local lock_timeout = '3s';
alter table hanami_private.course_progress
  drop constraint course_progress_term_id_check,
  add constraint course_progress_term_id_check check (
    term_id = '@' or term_id ~ '^(mimi-n[123]|minna-n[45])-u[0-9]{2}-[0-9]{3}$'
  );
