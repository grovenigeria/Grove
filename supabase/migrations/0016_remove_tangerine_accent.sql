-- Remove 'tangerine' from share card accent colours (idempotent)
update public.trees
set card_accent = 'forest'
where card_accent = 'tangerine';

alter table public.trees
  drop constraint if exists trees_card_accent_check;

alter table public.trees
  add constraint trees_card_accent_check
  check (card_accent in ('forest', 'plum', 'ocean', 'charcoal'));
