-- Phase B Hardening: column-level/table-level protection on trees + sane bounds + server-only media writes
-- Idempotent migration: safe to run multiple times.

-- 1. Ensure owners cannot bypass server validation via direct PostgREST UPDATE/INSERT on trees
revoke insert, update, delete on table public.trees from anon, authenticated;

-- 2. Add sane DB CHECK constraints for pricing & unit limits
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'trees_box_price_kobo_bounds'
  ) then
    alter table public.trees
      add constraint trees_box_price_kobo_bounds
      check (box_price_kobo >= 10000 and box_price_kobo <= 1000000000);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'trees_max_boxes_bounds'
  ) then
    alter table public.trees
      add constraint trees_max_boxes_bounds
      check (max_boxes_per_gift >= 1 and max_boxes_per_gift <= 100000);
  end if;
end $$;

-- 3. Ensure tree-media storage bucket allows public read only (writes are server-side via service_role)
drop policy if exists "authenticated_insert_tree_media" on storage.objects;
drop policy if exists "authenticated_update_tree_media" on storage.objects;
drop policy if exists "authenticated_delete_tree_media" on storage.objects;
drop policy if exists "public_read_tree_media" on storage.objects;

create policy "public_read_tree_media"
  on storage.objects
  for select
  to public
  using (bucket_id = 'tree-media');

notify pgrst, 'reload schema';
