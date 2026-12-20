-- Grove Migration 0003: P0 Financial Ledger, Security/Audit/Reconciliation, Boxes Mode, Telemetry
-- Run after 0001_init.sql and 0002_complete.sql in Supabase SQL Editor.

-- 1. Profiles & Roles (admin / support / user)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role text not null default 'user' check (role in ('user', 'support', 'admin')),
  is_banned boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);

-- 2. Extend users with bank cooldown & account age tracking
alter table public.users
  add column if not exists display_name text,
  add column if not exists bank_updated_at timestamptz,
  add column if not exists payout_cooldown_until timestamptz,
  add column if not exists is_banned boolean not null default false;

-- 3. Extend trees with Boxes mode, freeze, soft delete
alter table public.trees
  add column if not exists mode text not null default 'boxes' check (mode in ('boxes', 'tiers')),
  add column if not exists box_price_kobo bigint not null default 100000 check (box_price_kobo >= 50000 and box_price_kobo <= 5000000),
  add column if not exists max_boxes_per_gift int not null default 50 check (max_boxes_per_gift between 1 and 100),
  add column if not exists is_frozen boolean not null default false,
  add column if not exists deleted_at timestamptz;

create index if not exists idx_trees_created_at on public.trees(created_at desc);

-- 4. Extend gifts with quantity, unit_amount_kobo, currency, ip_hash & constraints
alter table public.gifts
  add column if not exists quantity int not null default 1 check (quantity between 1 and 100),
  add column if not exists unit_amount_kobo bigint,
  add column if not exists currency text not null default 'NGN' check (currency = 'NGN'),
  add column if not exists ip_hash text;

create index if not exists idx_gifts_tree_status on public.gifts(tree_id, status);
create index if not exists idx_gifts_created_at on public.gifts(created_at desc);

-- 5. Double-entry Ledger Entries (immutable financial source of truth)
create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete restrict,
  gift_id uuid references public.gifts(id) on delete restrict,
  payout_id uuid references public.payouts(id) on delete restrict,
  entry_type text not null check (entry_type in ('gift_in', 'platform_fee', 'owner_balance_credit', 'payout_debit', 'refund')),
  amount_kobo bigint not null,
  currency text not null default 'NGN' check (currency = 'NGN'),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists idx_ledger_tree_id on public.ledger_entries(tree_id);
create index if not exists idx_ledger_created_at on public.ledger_entries(created_at desc);
alter table public.ledger_entries enable row level security;
-- Default deny: no public/authenticated direct access; service_role bypasses RLS.

-- 6. Security Events, Audit Logs, Reconciliation Issues, Reports, Webhook Logs
create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  severity text not null default 'medium' check (severity in ('low', 'medium', 'high', 'critical')),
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
  issue_type text not null,
  expected_kobo bigint,
  actual_kobo bigint,
  detail text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.reconciliation_issues enable row level security;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete cascade,
  reason text not null,
  details text,
  ip_hash text,
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists idx_reports_status on public.reports(status);
alter table public.reports enable row level security;

create table if not exists public.webhook_logs (
  id uuid primary key default gen_random_uuid(),
  payment_ref text,
  event_type text not null,
  status text not null check (status in ('received', 'verified', 'processed', 'failed')),
  error_message text,
  created_at timestamptz not null default now()
);
create index if not exists idx_webhook_logs_created_at on public.webhook_logs(created_at desc);
alter table public.webhook_logs enable row level security;

-- 7. Privacy-respecting Telemetry & Analytics
create table if not exists public.presence_events (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  path text not null,
  is_gift_link boolean not null default false,
  seen_at timestamptz not null default now()
);
create index if not exists idx_presence_seen_at on public.presence_events(seen_at desc);
alter table public.presence_events enable row level security;

create table if not exists public.presence_minute_buckets (
  bucket_minute timestamptz primary key,
  concurrent_visitors int not null default 0,
  gift_link_visitors int not null default 0,
  marketing_visitors int not null default 0
);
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

-- 8. Atomic gift confirmation + slot assignment + double-entry ledger write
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

  perform 1 from public.trees where id = v_gift.tree_id for update;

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

  -- Immutable double-entry ledger rows
  insert into public.ledger_entries (tree_id, gift_id, entry_type, amount_kobo, currency, note)
  values
    (v_gift.tree_id, v_gift.id, 'gift_in', coalesce(v_gift.charge_kobo, v_gift.amount_kobo), 'NGN', 'Confirmed gift payment'),
    (v_gift.tree_id, v_gift.id, 'platform_fee', v_gift.fee_kobo, 'NGN', 'Platform fee'),
    (v_gift.tree_id, v_gift.id, 'owner_balance_credit', v_gift.amount_kobo, 'NGN', 'Owner balance credit');

  return v_gift;
end;
$$;

-- 9. Atomic payout request computed from ledger_entries (prevents negative balance)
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
  v_balance bigint;
  v_open_count int;
  v_payout public.payouts;
begin
  perform 1 from public.trees where id = p_tree_id for update;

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

  insert into public.payouts (tree_id, amount_kobo, status)
  values (p_tree_id, v_balance, 'pending')
  returning * into v_payout;

  insert into public.ledger_entries (tree_id, payout_id, entry_type, amount_kobo, currency, note)
  values (p_tree_id, v_payout.id, 'payout_debit', v_balance, 'NGN', 'Payout requested');

  return v_payout;
end;
$$;
