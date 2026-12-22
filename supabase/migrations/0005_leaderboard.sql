-- Grove Migration 0005: Privacy-first Box Leaderboards
alter table public.gifts
  add column if not exists show_on_leaderboard boolean not null default false,
  add column if not exists leaderboard_name text,
  add column if not exists leaderboard_hidden boolean not null default false;

create index if not exists idx_gifts_leaderboard
  on public.gifts (tree_id, status, show_on_leaderboard, created_at desc);

-- Per-tree top gifters (ranked by boxes, never naira; never exposes emails/amounts)
create or replace function public.get_tree_top_gifters(
  p_tree_id uuid,
  p_limit int default 10,
  p_offset int default 0
)
returns table (
  rank bigint,
  display_name text,
  boxes bigint
)
language sql
security definer
set search_path = public
as $$
  with agg as (
    select
      coalesce(nullif(trim(g.leaderboard_name), ''), g.giver_name) as dname,
      sum(g.quantity)::bigint as total_boxes
    from public.gifts g
    join public.trees t on t.id = g.tree_id
    where g.tree_id = p_tree_id
      and g.status = 'confirmed'
      and g.is_hidden = false
      and g.show_on_leaderboard = true
      and g.leaderboard_hidden = false
      and t.is_active = true
      and t.is_frozen = false
      and t.deleted_at is null
    group by 1
  )
  select
    row_number() over (order by total_boxes desc, dname asc) as rank,
    dname as display_name,
    total_boxes as boxes
  from agg
  order by total_boxes desc, dname asc
  limit least(50, greatest(1, p_limit))
  offset greatest(0, p_offset);
$$;

-- Global top gifters (period: 'month' | 'all')
create or replace function public.get_global_top_gifters(
  p_period text default 'all',
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  rank bigint,
  display_name text,
  boxes bigint
)
language sql
security definer
set search_path = public
as $$
  with agg as (
    select
      coalesce(nullif(trim(g.leaderboard_name), ''), g.giver_name) as dname,
      sum(g.quantity)::bigint as total_boxes
    from public.gifts g
    join public.trees t on t.id = g.tree_id
    left join public.users u on u.id = t.owner_id
    where g.status = 'confirmed'
      and g.is_hidden = false
      and g.show_on_leaderboard = true
      and g.leaderboard_hidden = false
      and t.is_active = true
      and t.is_frozen = false
      and t.deleted_at is null
      and coalesce(u.is_banned, false) = false
      and (
        p_period <> 'month'
        or g.created_at >= date_trunc('month', now())
      )
    group by 1
  )
  select
    row_number() over (order by total_boxes desc, dname asc) as rank,
    dname as display_name,
    total_boxes as boxes
  from agg
  order by total_boxes desc, dname asc
  limit least(50, greatest(1, p_limit))
  offset greatest(0, p_offset);
$$;

-- Fastest-growing trees (boxes gained in last 7 days)
create or replace function public.get_fastest_growing_trees(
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
      sum(g.quantity)::bigint as total_boxes
    from public.gifts g
    join public.trees t on t.id = g.tree_id
    left join public.users u on u.id = t.owner_id
    where g.status = 'confirmed'
      and g.is_hidden = false
      and t.is_active = true
      and t.is_frozen = false
      and t.deleted_at is null
      and coalesce(u.is_banned, false) = false
      and g.created_at >= now() - interval '7 days'
    group by t.id, t.slug, t.title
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

grant execute on function public.get_tree_top_gifters(uuid, int, int) to anon, authenticated, service_role;
grant execute on function public.get_global_top_gifters(text, int, int) to anon, authenticated, service_role;
grant execute on function public.get_fastest_growing_trees(int, int) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
