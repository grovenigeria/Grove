-- Grove Migration 0007: Tree Top-Board Opt-in & Configurable Box Cap

-- 1. Add show_on_leaderboard toggle on trees (default true for new trees; existing trees keep default)
alter table public.trees
  add column if not exists show_on_leaderboard boolean not null default true;

-- 2. Remove hardcoded 1..100 check constraint on max_boxes_per_gift and raise default to 200
do $$
declare
  v_constraint record;
begin
  for v_constraint in
    select conname
    from pg_constraint
    where conrelid = 'public.trees'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%max_boxes_per_gift%'
  loop
    execute format('alter table public.trees drop constraint if exists %I', v_constraint.conname);
  end loop;
end $$;

alter table public.trees
  alter column max_boxes_per_gift set default 200;

alter table public.trees
  add constraint trees_max_boxes_per_gift_check check (max_boxes_per_gift >= 1);

-- 3. Public Top Trees RPC (boxes only, opted-in active non-frozen non-banned trees)
create or replace function public.get_top_trees(
  p_limit int default 10,
  p_offset int default 0
)
returns table (
  rank bigint,
  slug text,
  title text,
  boxes bigint
)
language sql
security definer
set search_path = public
as $$
  with agg as (
    select
      t.slug,
      t.title,
      coalesce(sum(g.quantity), 0)::bigint as total_boxes
    from public.trees t
    join public.gifts g on g.tree_id = t.id
    left join public.users u on u.id = t.owner_id
    where g.status = 'confirmed'
      and g.is_hidden = false
      and t.show_on_leaderboard = true
      and t.is_active = true
      and t.is_frozen = false
      and t.deleted_at is null
      and coalesce(u.is_banned, false) = false
    group by t.id, t.slug, t.title
    having coalesce(sum(g.quantity), 0) > 0
  )
  select
    row_number() over (order by total_boxes desc, title asc) as rank,
    slug,
    title,
    total_boxes as boxes
  from agg
  order by total_boxes desc, title asc
  limit least(50, greatest(1, p_limit))
  offset greatest(0, p_offset);
$$;

grant execute on function public.get_top_trees(int, int) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
