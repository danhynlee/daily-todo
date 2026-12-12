-- Signed-in users need table privileges for load_state() and apply_changes(), which run with
-- the caller's rights. The local stack grants these to new tables by default, but hosted
-- projects may not, so grant them explicitly. Row-level security still limits every row
-- to its owner.
grant select, insert, update, delete on public.topics, public.entries, public.goals to authenticated;
