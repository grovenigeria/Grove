-- Grove MVP Database Schema & RLS Policies
-- Run this in your Supabase SQL Editor or via `supabase db push`

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  bank_code text,
  account_number text,
  recipient_code text,
  created_at timestamptz not null default now()
);

create table if not exists public.trees (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.users(id) on delete cascade,
  slug text not null unique,
  title text not null,
  theme text not null default 'grove-classic' check (theme in ('grove-classic', 'sunset-pop', 'berry-electric')),
  goal_amount bigint check (goal_amount is null or goal_amount > 0),
  is_amounts_public boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_trees_owner_id on public.trees(owner_id);
create index if not exists idx_trees_slug on public.trees(slug);

create table if not exists public.gift_tiers (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete cascade,
  label text not null,
  amount_kobo bigint not null check (amount_kobo > 0),
  ornament_type text not null check (ornament_type in ('leaf', 'lantern', 'fruit', 'heart')),
  sort_order int not null default 0
);

create index if not exists idx_gift_tiers_tree_id on public.gift_tiers(tree_id);

create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete cascade,
  tier_id uuid references public.gift_tiers(id) on delete set null,
  giver_name text not null,
  is_anonymous boolean not null default false,
  message text,
  amount_kobo bigint not null check (amount_kobo > 0),
  fee_kobo bigint not null default 0 check (fee_kobo >= 0),
  payment_ref text not null unique,
  status text not null default 'pending' check (status in ('pending', 'confirmed')),
  is_hidden boolean not null default false,
  slot_index int,
  created_at timestamptz not null default now()
);

create index if not exists idx_gifts_tree_status on public.gifts(tree_id, status);
create index if not exists idx_gifts_payment_ref on public.gifts(payment_ref);

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete cascade,
  amount_kobo bigint not null check (amount_kobo > 0),
  status text not null default 'pending' check (status in ('pending', 'processing', 'paid', 'failed')),
  transfer_ref text,
  created_at timestamptz not null default now()
);

create index if not exists idx_payouts_tree_id on public.payouts(tree_id);

-- ============================================================================
-- 2. AUTH TRIGGER (Sync auth.users -> public.users)
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- 3. ATOMIC SLOT ASSIGNMENT RPC (Called by Paystack webhook)
-- ============================================================================

create or replace function public.confirm_gift_and_assign_slot(p_payment_ref text)
returns table (
  gift_id uuid,
  tree_id uuid,
  slot_index int,
  already_confirmed boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gift public.gifts%rowtype;
  v_next_slot int;
begin
  select * into v_gift
  from public.gifts
  where payment_ref = p_payment_ref
  for update;

  if not found then
    raise exception 'Gift with payment_ref % not found', p_payment_ref;
  end if;

  -- Idempotent return if already confirmed
  if v_gift.status = 'confirmed' then
    return query select v_gift.id, v_gift.tree_id, v_gift.slot_index, true;
    return;
  end if;

  -- Lock parent tree row to serialize slot assignment per tree
  perform 1 from public.trees where id = v_gift.tree_id for update;

  select coalesce(max(g.slot_index), -1) + 1
  into v_next_slot
  from public.gifts g
  where g.tree_id = v_gift.tree_id
    and g.status = 'confirmed'
    and g.slot_index is not null;

  update public.gifts
  set status = 'confirmed',
      slot_index = v_next_slot
  where id = v_gift.id;

  return query select v_gift.id, v_gift.tree_id, v_next_slot, false;
end;
$$;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) & COLUMN PROTECTION
-- ============================================================================

alter table public.users enable row level security;
alter table public.trees enable row level security;
alter table public.gift_tiers enable row level security;
alter table public.gifts enable row level security;
alter table public.payouts enable row level security;

-- Users: only read/update own profile
create policy "Users can view own profile"
  on public.users for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.users for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Trees: public read; owner write
create policy "Anyone can view trees"
  on public.trees for select
  using (true);

create policy "Authenticated users can create own trees"
  on public.trees for insert
  with check (auth.uid() = owner_id);

create policy "Owners can update own trees"
  on public.trees for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Owners can delete own trees"
  on public.trees for delete
  using (auth.uid() = owner_id);

-- Gift tiers: public read; tree owner write
create policy "Anyone can view gift tiers"
  on public.gift_tiers for select
  using (true);

create policy "Tree owners can manage gift tiers"
  on public.gift_tiers for all
  using (
    exists (
      select 1 from public.trees t
      where t.id = gift_tiers.tree_id and t.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.trees t
      where t.id = gift_tiers.tree_id and t.owner_id = auth.uid()
    )
  );

-- Gifts:
-- Public can read confirmed, non-hidden gifts (for Realtime & public view).
-- Sensitive columns (amount_kobo, fee_kobo, payment_ref) are revoked from anon/authenticated
-- so public clients can NEVER read gift amounts directly via PostgREST.
-- Server routes (using service_role) enforce is_amounts_public and owner access.
create policy "Public can view confirmed non-hidden gifts"
  on public.gifts for select
  using (
    (status = 'confirmed' and is_hidden = false)
    or exists (
      select 1 from public.trees t
      where t.id = gifts.tree_id and t.owner_id = auth.uid()
    )
  );

create policy "Tree owners can update gift visibility"
  on public.gifts for update
  using (
    exists (
      select 1 from public.trees t
      where t.id = gifts.tree_id and t.owner_id = auth.uid()
    )
  );

revoke select on public.gifts from anon, authenticated;
grant select (id, tree_id, tier_id, giver_name, is_anonymous, message, status, is_hidden, slot_index, created_at)
  on public.gifts to anon, authenticated;

-- Payouts: only tree owners can view/insert payouts for their own trees
create policy "Tree owners can view own payouts"
  on public.payouts for select
  using (
    exists (
      select 1 from public.trees t
      where t.id = payouts.tree_id and t.owner_id = auth.uid()
    )
  );

create policy "Tree owners can request payouts"
  on public.payouts for insert
  with check (
    exists (
      select 1 from public.trees t
      where t.id = payouts.tree_id and t.owner_id = auth.uid()
    )
  );

-- Enable Supabase Realtime on gifts
alter publication supabase_realtime add table public.gifts;

-- ============================================================================
-- 5. SEED DEMO TREE (/demo)
-- ============================================================================

insert into public.trees (id, owner_id, slug, title, theme, goal_amount, is_amounts_public)
values (
  '00000000-0000-4000-8000-000000000001',
  null,
  'demo',
  'Zara''s 25th Birthday Grove',
  'grove-classic',
  5000000, -- ₦50,000 in kobo
  false
)
on conflict (slug) do nothing;

insert into public.gift_tiers (id, tree_id, label, amount_kobo, ornament_type, sort_order)
values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000001', 'Leaf', 50000, 'leaf', 0),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000001', 'Lantern', 100000, 'lantern', 1),
  ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000001', 'Fruit', 200000, 'fruit', 2),
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000001', 'Heart', 500000, 'heart', 3)
on conflict (id) do nothing;

insert into public.gifts (tree_id, tier_id, giver_name, is_anonymous, message, amount_kobo, fee_kobo, payment_ref, status, is_hidden, slot_index)
values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000104', 'Tunde & Amaka', false, 'Happy 25th Zara!! May this year bring you endless joy and loud laughs.', 500000, 20000, 'demo_ref_001', 'confirmed', false, 0),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000102', 'Chidi O.', false, 'Go celebrate big! Drinks on me this weekend.', 100000, 4000, 'demo_ref_002', 'confirmed', false, 1),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000103', 'Kemi', false, 'Quarter century club! Wishing you the softest life.', 200000, 8000, 'demo_ref_003', 'confirmed', false, 2),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Anonymous', true, 'Big love always. Keep winning!', 50000, 2000, 'demo_ref_004', 'confirmed', false, 3),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000102', 'Dami', false, 'Happy birthday queen! More life!', 100000, 4000, 'demo_ref_005', 'confirmed', false, 4),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000103', 'Seyi', false, 'To more late night suya runs and big wins.', 200000, 8000, 'demo_ref_006', 'confirmed', false, 5)
on conflict (payment_ref) do nothing;
