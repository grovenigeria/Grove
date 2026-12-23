-- Grove Migration 0009: VelvPay dynamic virtual accounts + Needs Review fields

alter table public.gifts
  add column if not exists velv_reference text,
  add column if not exists velv_transaction_id text,
  add column if not exists va_account_number text,
  add column if not exists va_bank_name text,
  add column if not exists va_expires_at timestamptz;

create index if not exists idx_gifts_velv_reference
  on public.gifts (velv_reference)
  where velv_reference is not null;

create index if not exists idx_gifts_velv_tx_id
  on public.gifts (velv_transaction_id)
  where velv_transaction_id is not null;

create index if not exists idx_gifts_va_pending_expiry
  on public.gifts (status, va_expires_at)
  where status = 'pending' and va_expires_at is not null;

alter table public.reconciliation_issues
  add column if not exists velv_reference text,
  add column if not exists velv_transaction_id text,
  add column if not exists resolved boolean not null default false,
  add column if not exists resolution text,
  add column if not exists resolved_at timestamptz;

notify pgrst, 'reload schema';
