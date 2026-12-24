-- Grove Migration 0010: Auto-resolve confirmed gifts' reconciliation rows and dedupe open issues

-- 1. Resolve any open reconciliation_issues whose linked gift is already confirmed
update public.reconciliation_issues ri
set resolved = true,
    resolution = coalesce(ri.resolution, 'auto_confirmed'),
    resolved_at = coalesce(ri.resolved_at, now())
from public.gifts g
where ri.resolved = false
  and (
    (ri.gift_id is not null and ri.gift_id = g.id)
    or (ri.payment_ref is not null and ri.payment_ref = g.payment_ref)
  )
  and g.status = 'confirmed';

-- 2. Dedupe remaining open reconciliation_issues per (coalesce(gift_id::text, payment_ref), issue_type), keeping newest
with ranked as (
  select
    id,
    row_number() over (
      partition by coalesce(gift_id::text, payment_ref), issue_type
      order by created_at desc, id desc
    ) as rn
  from public.reconciliation_issues
  where resolved = false
)
delete from public.reconciliation_issues
where id in (select id from ranked where rn > 1);

-- 3. Prevent duplicate open rows per gift+issue_type going forward
create unique index if not exists idx_reconciliation_open_gift_type
  on public.reconciliation_issues (gift_id, issue_type)
  where resolved = false and gift_id is not null;

notify pgrst, 'reload schema';
