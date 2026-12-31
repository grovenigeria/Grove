-- Idempotent RPC for atomically restoring an ended tree (and optionally ending
-- the owner's other active tree in the same transaction so the one-active-tree
-- partial unique index is never violated).

create or replace function public.admin_restore_ended_tree(
  p_tree_id uuid,
  p_end_other boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target public.trees%rowtype;
  v_conflict public.trees%rowtype;
begin
  select *
    into v_target
    from public.trees
   where id = p_tree_id
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'tree_not_found');
  end if;

  select *
    into v_conflict
    from public.trees
   where owner_id = v_target.owner_id
     and id <> v_target.id
     and is_active = true
     and deleted_at is null
   limit 1
   for update;

  if found and not p_end_other then
    return jsonb_build_object(
      'ok', false,
      'conflict', true,
      'conflict_tree_id', v_conflict.id,
      'conflict_tree_title', v_conflict.title,
      'conflict_tree_slug', v_conflict.slug
    );
  end if;

  if found and p_end_other then
    update public.trees
       set is_active = false,
           deleted_at = now()
     where id = v_conflict.id;
  end if;

  update public.trees
     set deleted_at = null,
         is_active = true
   where id = v_target.id;

  return jsonb_build_object(
    'ok', true,
    'restored_tree_id', v_target.id,
    'owner_id', v_target.owner_id,
    'slug', v_target.slug,
    'title', v_target.title,
    'ended_tree_id', case when v_conflict.id is not null and p_end_other then v_conflict.id else null end,
    'ended_tree_title', case when v_conflict.id is not null and p_end_other then v_conflict.title else null end
  );
end;
$$;

revoke all on function public.admin_restore_ended_tree(uuid, boolean) from public;
revoke all on function public.admin_restore_ended_tree(uuid, boolean) from anon;
revoke all on function public.admin_restore_ended_tree(uuid, boolean) from authenticated;
grant execute on function public.admin_restore_ended_tree(uuid, boolean) to service_role;
