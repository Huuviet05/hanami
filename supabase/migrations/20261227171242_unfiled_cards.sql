-- Unfiled cards keep their owner, preset and quick-save destination outside the named deck tree.
set lock_timeout='5s';
alter table hanami_private.decks
  add column is_inbox boolean not null default false,
  add constraint inbox_is_default check (not is_inbox or is_default);
reset lock_timeout;
