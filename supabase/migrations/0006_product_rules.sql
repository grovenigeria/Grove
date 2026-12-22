-- Grove Migration 0006: Product rules (fixed box price, unique username, one active tree per user, share card wishes)
-- Non-destructive & idempotent: preserves all existing columns and data.

-- 1. Share card opt-in wishes toggle (default off)
alter table public.trees
  add column if not exists include_wishes_on_share boolean not null default false;

-- 2. Unique case-insensitive username on users
alter table public.users
  add column if not exists username text;

create unique index if not exists idx_users_username_ci
  on public.users (lower(username))
  where username is not null;

-- 3. Case-insensitive uniqueness on active tree slugs
create unique index if not exists idx_trees_slug_ci
  on public.trees (lower(slug))
  where deleted_at is null;

-- 4. One active tree per user (non-destructive: keeps existing trees;
-- if a dev/test account has >1 active tree, archive older ones before enforcing)
create unique index if not exists idx_trees_one_active_per_owner
  on public.trees (owner_id)
  where deleted_at is null and is_active = true;

notify pgrst, 'reload schema';
