-- Grove Migration 0002: Complete Schema, Admin, Payout Bank Details, Contact, Newsletter & 24h Pending Guard
-- Run after 0001_init.sql in Supabase SQL Editor.

-- 1. Extend users with bank account details for payouts
alter table public.users
  add column if not exists bank_name text,
  add column if not exists account_name text;

-- 2. Extend trees with purpose & admin moderation flag
alter table public.trees
  add column if not exists purpose text default 'thank-someone',
  add column if not exists is_banned boolean not null default false;

-- 3. Extend gift_tiers ornament_type check to use heart instead of star
alter table public.gift_tiers drop constraint if exists gift_tiers_ornament_type_check;
alter table public.gift_tiers
  add constraint gift_tiers_ornament_type_check
  check (ornament_type in ('leaf', 'lantern', 'fruit', 'heart'));

-- 4. Extend gifts with exact charge_kobo (amount + fee if covered) for webhook verification
alter table public.gifts
  add column if not exists charge_kobo bigint;

-- 5. Extend payouts with admin moderation note
alter table public.payouts
  add column if not exists admin_note text,
  add column if not exists updated_at timestamptz not null default now();

-- 6. Contact messages table
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

create policy "contact_insert_public"
  on public.contact_messages for insert
  with check (true);

-- 7. Newsletter subscribers table
create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.newsletter_subscribers enable row level security;

create policy "newsletter_insert_public"
  on public.newsletter_subscribers for insert
  with check (true);

-- 8. Replace confirm_gift_and_assign_slot with amount check + 24h pending expiration guard
create or replace function public.confirm_gift_and_assign_slot(
  p_payment_ref text,
  p_paid_amount_kobo bigint default null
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
  select * into v_gift
  from public.gifts
  where payment_ref = p_payment_ref
  for update;

  if not found then
    raise exception 'Unknown payment_ref: %', p_payment_ref;
  end if;

  -- Idempotent return if already confirmed
  if v_gift.status = 'confirmed' then
    return v_gift;
  end if;

  -- Ignore pending gifts older than 24 hours
  if v_gift.created_at < now() - interval '24 hours' then
    raise exception 'Pending gift expired (>24h): %', p_payment_ref;
  end if;

  -- Verify paid amount matches expected charge_kobo (or amount_kobo)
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

  return v_gift;
end;
$$;
