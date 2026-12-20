-- Double opt-in support for newsletter_subscribers
alter table public.newsletter_subscribers
  add column if not exists confirmed boolean not null default false,
  add column if not exists confirm_token text,
  add column if not exists confirmed_at timestamptz;

create index if not exists newsletter_subscribers_token_idx
  on public.newsletter_subscribers (confirm_token)
  where confirm_token is not null;
