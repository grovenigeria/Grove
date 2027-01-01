-- Phase 1 Share-card template system (idempotent)
alter table public.trees
  add column if not exists card_template text not null default 'blocks',
  add column if not exists card_accent text not null default 'forest',
  add column if not exists card_caption text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'trees_card_template_check'
  ) then
    alter table public.trees
      add constraint trees_card_template_check
      check (card_template in ('blocks', 'photo'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'trees_card_accent_check'
  ) then
    alter table public.trees
      add constraint trees_card_accent_check
      check (card_accent in ('forest', 'tangerine', 'plum', 'ocean', 'charcoal'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'trees_card_caption_len_check'
  ) then
    alter table public.trees
      add constraint trees_card_caption_len_check
      check (card_caption is null or char_length(card_caption) <= 60);
  end if;
end $$;
