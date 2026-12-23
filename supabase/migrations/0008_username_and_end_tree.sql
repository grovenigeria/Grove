-- Grove Migration 0008: Allow reusing slug after tree ends & clean username uniqueness

-- 1. Drop global unique constraint on trees(slug) so ended trees do not block
--    an owner from planting a new tree with their username.
alter table public.trees
  drop constraint if exists trees_slug_key;

-- 2. Enforce case-insensitive slug uniqueness only among active, non-deleted trees
drop index if exists idx_trees_slug_ci;
create unique index if not exists idx_trees_slug_ci
  on public.trees (lower(slug))
  where deleted_at is null and is_active = true;

notify pgrst, 'reload schema';
