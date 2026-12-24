-- Grove Migration 0011: Credit owner_balance_credit from (charge_kobo - fee_kobo)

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
  v_paid_kobo bigint;
  v_owner_credit bigint;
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

  v_paid_kobo := coalesce(v_gift.charge_kobo, v_gift.amount_kobo);
  if p_paid_amount_kobo is not null then
    if p_paid_amount_kobo < v_paid_kobo then
      raise exception 'Paid amount % is less than expected %',
        p_paid_amount_kobo, v_paid_kobo;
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

  v_owner_credit := greatest(0, v_paid_kobo - coalesce(v_gift.fee_kobo, 0));

  -- Immutable double-entry ledger rows
  insert into public.ledger_entries (tree_id, gift_id, entry_type, amount_kobo, currency, note)
  values
    (v_gift.tree_id, v_gift.id, 'gift_in', v_paid_kobo, 'NGN', 'Confirmed gift payment'),
    (v_gift.tree_id, v_gift.id, 'platform_fee', coalesce(v_gift.fee_kobo, 0), 'NGN', 'Platform fee'),
    (v_gift.tree_id, v_gift.id, 'owner_balance_credit', v_owner_credit, 'NGN', 'Owner balance credit');

  return v_gift;
end;
$$;

-- Backfill any existing owner_balance_credit rows so they equal (charge_kobo - fee_kobo)
update public.ledger_entries le
set amount_kobo = greatest(0, coalesce(g.charge_kobo, g.amount_kobo) - coalesce(g.fee_kobo, 0))
from public.gifts g
where le.gift_id = g.id
  and le.entry_type = 'owner_balance_credit'
  and le.amount_kobo <> greatest(0, coalesce(g.charge_kobo, g.amount_kobo) - coalesce(g.fee_kobo, 0));

notify pgrst, 'reload schema';
