-- Grove Migration 0003_fix_schema.sql
-- Idempotent catch-up migration aligning Supabase DB with all application code.
-- Safe to run on top of 0001_init.sql / 0002_complete.sql / partial 0003.

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. USERS & PROFILES
-- ============================================================================
alter table public.users
  add column if not exists display_name text,
  add column if not exists bank_name text,
  add column if not exists account_name text,
  add column if not exists bank_updated_at timestamptz,
  add column if not exists payout_cooldown_until timestamptz,
  add column if not exists is_banned boolean not null default false;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role text not null default 'user' check (role in ('user', 'support', 'admin')),
  is_banned boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);

-- ============================================================================
-- 2. TREES
-- ============================================================================
alter table public.trees
  add column if not exists purpose text not null default 'thank',
  add column if not exists goal_amount_kobo bigint,
  add column if not exists is_active boolean not null default true,
  add column if not exists is_banned boolean not null default false,
  add column if not exists is_frozen boolean not null default false,
  add column if not exists mode text not null default 'boxes',
  add column if not exists box_price_kobo bigint not null default 100000,
  add column if not exists max_boxes_per_gift int not null default 50,
  add column if not exists deleted_at timestamptz;

alter table public.trees drop constraint if exists trees_theme_check;
alter table public.trees
  add constraint trees_theme_check
  check (theme in ('pop', 'calm', 'festive', 'grove-classic', 'sunset-pop', 'berry-electric'));

alter table public.trees drop constraint if exists trees_mode_check;
alter table public.trees
  add constraint trees_mode_check
  check (mode in ('boxes', 'tiers'));

create index if not exists idx_trees_created_at on public.trees(created_at desc);
create index if not exists idx_trees_slug_active on public.trees(slug) where deleted_at is null;

-- ============================================================================
-- 3. GIFTS
-- ============================================================================
alter table public.gifts
  add column if not exists ornament_type text not null default 'leaf',
  add column if not exists quantity int not null default 1,
  add column if not exists unit_amount_kobo bigint,
  add column if not exists currency text not null default 'NGN',
  add column if not exists charge_kobo bigint,
  add column if not exists cover_fee boolean not null default false,
  add column if not exists ip_hash text;

alter table public.gifts drop constraint if exists gifts_status_check;
alter table public.gifts
  add constraint gifts_status_check
  check (status in ('pending', 'confirmed', 'failed'));

alter table public.gifts drop constraint if exists gifts_ornament_type_check;
alter table public.gifts
  add constraint gifts_ornament_type_check
  check (ornament_type in ('leaf', 'lantern', 'fruit', 'heart'));

create index if not exists idx_gifts_tree_status on public.gifts(tree_id, status);
create index if not exists idx_gifts_created_at on public.gifts(created_at desc);

-- ============================================================================
-- 4. PAYOUTS
-- ============================================================================
alter table public.payouts
  add column if not exists owner_id uuid references public.users(id) on delete set null,
  add column if not exists bank_name text,
  add column if not exists account_number text,
  add column if not exists account_name text,
  add column if not exists rejection_reason text,
  add column if not exists admin_note text,
  add column if not exists paid_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table public.payouts drop constraint if exists payouts_status_check;
alter table public.payouts
  add constraint payouts_status_check
  check (status in ('pending', 'processing', 'paid', 'failed', 'rejected'));

create index if not exists idx_payouts_owner_id on public.payouts(owner_id);

-- ============================================================================
-- 5. LEDGER, SECURITY, AUDIT, RECONCILIATION, REPORTS, WEBHOOKS
-- ============================================================================
create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete restrict,
  owner_id uuid references public.users(id) on delete set null,
  gift_id uuid references public.gifts(id) on delete restrict,
  payout_id uuid references public.payouts(id) on delete restrict,
  entry_type text not null check (entry_type in ('gift_in', 'platform_fee', 'owner_balance_credit', 'payout_debit', 'refund')),
  amount_kobo bigint not null,
  currency text not null default 'NGN',
  note text,
  created_at timestamptz not null default now()
);
alter table public.ledger_entries
  add column if not exists owner_id uuid references public.users(id) on delete set null;
create index if not exists idx_ledger_tree_id on public.ledger_entries(tree_id);
create index if not exists idx_ledger_created_at on public.ledger_entries(created_at desc);
alter table public.ledger_entries enable row level security;

create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  severity text not null default 'medium',
  ip_hash text,
  path text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_security_events_created_at on public.security_events(created_at desc);
alter table public.security_events enable row level security;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_email text,
  actor_role text,
  action text not null,
  target_type text,
  target_id text,
  ip_hash text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);
alter table public.audit_logs enable row level security;

create table if not exists public.reconciliation_issues (
  id uuid primary key default gen_random_uuid(),
  payment_ref text not null,
  tree_id uuid references public.trees(id) on delete set null,
  gift_id uuid references public.gifts(id) on delete set null,
  issue_type text not null,
  expected_kobo bigint,
  actual_kobo bigint,
  detail text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.reconciliation_issues
  add column if not exists gift_id uuid references public.gifts(id) on delete set null;
alter table public.reconciliation_issues enable row level security;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete cascade,
  reason text not null,
  details text,
  ip_hash text,
  reporter_ip_hash text,
  status text not null default 'open',
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.reports
  add column if not exists reporter_ip_hash text,
  add column if not exists resolved_by uuid,
  add column if not exists resolved_at timestamptz;
alter table public.reports drop constraint if exists reports_status_check;
alter table public.reports
  add constraint reports_status_check
  check (status in ('open', 'reviewed', 'resolved', 'dismissed'));
create index if not exists idx_reports_status on public.reports(status);
alter table public.reports enable row level security;

create table if not exists public.webhook_logs (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'paystack',
  payment_ref text,
  event_type text not null,
  status text not null default 'received',
  payload jsonb not null default '{}'::jsonb,
  error_message text,
  created_at timestamptz not null default now()
);
alter table public.webhook_logs
  add column if not exists provider text not null default 'paystack',
  add column if not exists payload jsonb not null default '{}'::jsonb;
alter table public.webhook_logs drop constraint if exists webhook_logs_status_check;
alter table public.webhook_logs
  add constraint webhook_logs_status_check
  check (status in ('received', 'verified', 'processed', 'ignored', 'failed'));
create index if not exists idx_webhook_logs_created_at on public.webhook_logs(created_at desc);
alter table public.webhook_logs enable row level security;

-- ============================================================================
-- 6. TELEMETRY & NEWSLETTER DOUBLE OPT-IN
-- ============================================================================
create table if not exists public.presence_events (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  path text not null,
  surface text not null default 'marketing',
  is_gift_link boolean not null default false,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
alter table public.presence_events
  add column if not exists surface text not null default 'marketing',
  add column if not exists created_at timestamptz not null default now();
create index if not exists idx_presence_created_at on public.presence_events(created_at desc);
alter table public.presence_events enable row level security;

create table if not exists public.presence_minute_buckets (
  bucket_minute timestamptz primary key,
  concurrent_sessions int not null default 0,
  gift_link_sessions int not null default 0,
  marketing_sessions int not null default 0,
  concurrent_visitors int not null default 0,
  gift_link_visitors int not null default 0,
  marketing_visitors int not null default 0
);
alter table public.presence_minute_buckets
  add column if not exists concurrent_sessions int not null default 0,
  add column if not exists gift_link_sessions int not null default 0,
  add column if not exists marketing_sessions int not null default 0;
alter table public.presence_minute_buckets enable row level security;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null,
  session_id text,
  path text,
  referrer text,
  device_type text,
  country text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_events_name_created on public.events(event_name, created_at desc);
alter table public.events enable row level security;

alter table public.newsletter_subscribers
  add column if not exists confirmed boolean not null default false,
  add column if not exists confirm_token text,
  add column if not exists confirmed_at timestamptz;
create index if not exists newsletter_subscribers_token_idx
  on public.newsletter_subscribers (confirm_token)
  where confirm_token is not null;

-- ============================================================================
-- 7. UPDATED RPCS (Atomic gift confirmation & ledger payout request)
-- ============================================================================
create or replace function public.confirm_gift_and_assign_slot(
  p_payment_ref text,
  p_paid_amount_kobo bigint default null,
  p_currency text default 'NGN'
)
returns public.gifts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gift public.gifts;
  v_owner_id uuid;
  v_next_slot int;
begin
  if upper(coalesce(p_currency, 'NGN')) <> 'NGN' then
    raise exception 'Unsupported currency: %', p_currency;
  end if;

  select * into v_gift
  from public.gifts
  where payment_ref = p_payment_ref
  for update;

  if not found then
    raise exception 'Unknown payment_ref: %', p_payment_ref;
  end if;

  if v_gift.status = 'confirmed' then
    return v_gift;
  end if;

  if v_gift.created_at < now() - interval '24 hours' then
    raise exception 'Pending gift expired (>24h): %', p_payment_ref;
  end if;

  if p_paid_amount_kobo is not null then
    if p_paid_amount_kobo < coalesce(v_gift.charge_kobo, v_gift.amount_kobo) then
      raise exception 'Paid amount % is less than expected %',
        p_paid_amount_kobo, coalesce(v_gift.charge_kobo, v_gift.amount_kobo);
    end if;
  end if;

  select owner_id into v_owner_id from public.trees where id = v_gift.tree_id for update;

  select coalesce(max(slot_index), -1) + 1
  into v_next_slot
  from public.gifts
  where tree_id = v_gift.tree_id
    and status = 'confirmed';

  update public.gifts
  set status = 'confirmed',
      slot_index = v_next_slot
  where id = v_gift.id
  returning * into v_gift;

  insert into public.ledger_entries (tree_id, owner_id, gift_id, entry_type, amount_kobo, currency, note)
  values
    (v_gift.tree_id, v_owner_id, v_gift.id, 'gift_in', coalesce(v_gift.charge_kobo, v_gift.amount_kobo), 'NGN', 'Confirmed gift payment'),
    (v_gift.tree_id, v_owner_id, v_gift.id, 'platform_fee', v_gift.fee_kobo, 'NGN', 'Platform fee'),
    (v_gift.tree_id, v_owner_id, v_gift.id, 'owner_balance_credit', v_gift.amount_kobo, 'NGN', 'Owner balance credit');

  return v_gift;
end;
$$;

create or replace function public.request_tree_payout(
  p_tree_id uuid,
  p_min_kobo bigint default 100000
)
returns public.payouts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_bank_name text;
  v_account_number text;
  v_account_name text;
  v_balance bigint;
  v_open_count int;
  v_payout public.payouts;
begin
  select owner_id into v_owner_id from public.trees where id = p_tree_id for update;
  if v_owner_id is null then
    raise exception 'Tree not found';
  end if;

  select bank_name, account_number, account_name
  into v_bank_name, v_account_number, v_account_name
  from public.users
  where id = v_owner_id;

  select count(*) into v_open_count
  from public.payouts
  where tree_id = p_tree_id
    and status in ('pending', 'processing');

  if v_open_count > 0 then
    raise exception 'Pending payout already exists for this tree';
  end if;

  select coalesce(sum(
    case
      when entry_type = 'owner_balance_credit' then amount_kobo
      when entry_type in ('payout_debit', 'refund') then -amount_kobo
      else 0
    end
  ), 0)
  into v_balance
  from public.ledger_entries
  where tree_id = p_tree_id;

  if v_balance < p_min_kobo then
    raise exception 'Available balance % is below minimum %', v_balance, p_min_kobo;
  end if;

  insert into public.payouts (tree_id, owner_id, amount_kobo, bank_name, account_number, account_name, status)
  values (p_tree_id, v_owner_id, v_balance, v_bank_name, v_account_number, v_account_name, 'pending')
  returning * into v_payout;

  insert into public.ledger_entries (tree_id, owner_id, payout_id, entry_type, amount_kobo, currency, note)
  values (p_tree_id, v_owner_id, v_payout.id, 'payout_debit', v_balance, 'NGN', 'Payout requested');

  return v_payout;
end;
$$;

-- Helper for `npm run check:schema` to inspect public columns via service role
create or replace function public.get_schema_columns()
returns table (table_name text, column_name text, data_type text)
language sql
security definer
set search_path = public, information_schema
as $$
  select table_name::text, column_name::text, data_type::text
  from information_schema.columns
  where table_schema = 'public';
$$;

-- Ensure schema/table privileges for service_role, authenticated, and anon
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all routines in schema public to service_role;

grant select on public.trees, public.gift_tiers to anon;
grant select, insert, update, delete on public.trees, public.gift_tiers, public.users, public.profiles to authenticated;

notify pgrst, 'reload schema';
