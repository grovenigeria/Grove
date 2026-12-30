-- Phase B: Generalize Grove for gifts, support/donations, and fundraisers
-- Idempotent migration: safe to run multiple times.

-- 1. Extend trees table with purpose kind, story, media, item config, and privacy flags
alter table public.trees add column if not exists kind text not null default 'gift';
alter table public.trees add column if not exists description text;
alter table public.trees add column if not exists cover_image_url text;
alter table public.trees add column if not exists avatar_url text;
alter table public.trees add column if not exists item_name text not null default 'Gift box';
alter table public.trees add column if not exists item_icon text not null default 'gift';
alter table public.trees add column if not exists quick_picks integer[] not null default array[1, 3, 5, 10];
alter table public.trees add column if not exists allow_custom_amount boolean not null default false;
alter table public.trees add column if not exists deadline_at timestamptz;
alter table public.trees add column if not exists cta_label text;
alter table public.trees add column if not exists thank_you_message text;
alter table public.trees add column if not exists ask_contributor_name text not null default 'optional';
alter table public.trees add column if not exists show_public_wall boolean not null default false;
alter table public.trees add column if not exists show_goal_progress boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'trees_kind_check'
  ) then
    alter table public.trees
      add constraint trees_kind_check check (kind in ('gift', 'support', 'fundraiser'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'trees_ask_contributor_name_check'
  ) then
    alter table public.trees
      add constraint trees_ask_contributor_name_check check (ask_contributor_name in ('optional', 'required'));
  end if;
end $$;

-- 2. Extend gifts table with custom amount and public supporter wall approval
alter table public.gifts add column if not exists custom_amount_kobo bigint;
alter table public.gifts add column if not exists is_public_supporter boolean not null default false;
alter table public.gifts add column if not exists wall_approved boolean not null default false;

-- 3. Create public storage bucket for tree cover & avatar images (idempotent)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tree-media',
  'tree-media',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public_read_tree_media" on storage.objects;
create policy "public_read_tree_media"
  on storage.objects
  for select
  to public
  using (bucket_id = 'tree-media');

notify pgrst, 'reload schema';
