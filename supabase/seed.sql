-- Standalone seed.sql for Grove demo tree & sample gifts
insert into public.trees (id, owner_id, slug, title, theme, goal_amount, is_amounts_public, purpose)
values (
  '00000000-0000-4000-8000-000000000001',
  null,
  'demo',
  'Thank You, Mrs. Adeyemi',
  'grove-classic',
  5000000,
  false,
  'thank-someone'
)
on conflict (slug) do update set
  title = excluded.title,
  theme = excluded.theme,
  goal_amount = excluded.goal_amount;

insert into public.gift_tiers (id, tree_id, label, amount_kobo, ornament_type, sort_order)
values
  ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000001', 'Leaf', 50000, 'leaf', 0),
  ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000001', 'Lantern', 100000, 'lantern', 1),
  ('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000001', 'Fruit', 200000, 'fruit', 2),
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000001', 'Heart', 500000, 'heart', 3)
on conflict (id) do update set
  label = excluded.label,
  ornament_type = excluded.ornament_type;

insert into public.gifts (tree_id, tier_id, giver_name, is_anonymous, message, amount_kobo, fee_kobo, charge_kobo, payment_ref, status, is_hidden, slot_index)
values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000104', 'Tunde', false, 'Happy Christmas, Mama. You carried us.', 500000, 20000, 520000, 'demo_ref_001', 'confirmed', false, 0),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000102', 'Amaka', false, 'Thank you for believing in my code.', 100000, 4000, 104000, 'demo_ref_002', 'confirmed', false, 1),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000103', 'Block C', false, 'From all of us at Block C.', 200000, 8000, 208000, 'demo_ref_003', 'confirmed', false, 2),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000101', 'Anonymous', true, 'Best teacher in the whole school. Thank you!', 50000, 2000, 52000, 'demo_ref_004', 'confirmed', false, 3),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000102', 'Dami', false, 'You made every morning class worth waking up for.', 100000, 4000, 104000, 'demo_ref_005', 'confirmed', false, 4),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000103', 'Seyi', false, 'Thank you for never giving up on us this term.', 200000, 8000, 208000, 'demo_ref_006', 'confirmed', false, 5)
on conflict (payment_ref) do nothing;
