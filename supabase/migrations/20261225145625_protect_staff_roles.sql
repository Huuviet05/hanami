-- Staff is managed only by the database owner. No client role has a policy or a direct grant.
alter table hanami_private.staff enable row level security;
