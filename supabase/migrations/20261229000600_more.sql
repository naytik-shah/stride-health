-- Adds carbs and fat to meals. Only adds: old rows keep working and show "not recorded".
alter table public.meal_items
  add column carbs_g numeric(6, 1) check (carbs_g between 0 and 2000),
  add column fat_g numeric(6, 1) check (fat_g between 0 and 2000),
  add column from_table boolean not null default false;
alter table public.food_memory
  add column carbs_g double precision,
  add column fat_g double precision;

create or replace function public.save_meal(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := (p ->> 'id')::uuid;
begin
  if jsonb_array_length(p -> 'items') > 50 then raise exception 'too_many_items'; end if;

  insert into public.meals (id, user_id, eaten_at, kind, photo_path, note)
  values (v_id, auth.uid(), (p ->> 'eaten_at')::timestamptz, p ->> 'kind', p ->> 'photo_path', coalesce(p ->> 'note', ''))
  on conflict (id) do update
    set eaten_at = excluded.eaten_at, kind = excluded.kind, photo_path = excluded.photo_path, note = excluded.note
    where public.meals.user_id = auth.uid();
  if not found then raise exception 'not_yours'; end if;

  delete from public.meal_items where meal_id = v_id and user_id = auth.uid();
  insert into public.meal_items (meal_id, user_id, position, name, amount, unit, grams, protein_g, carbs_g, fat_g, calories, source, assumed, from_table)
  select v_id, auth.uid(), i.position, i.name, i.amount, i.unit, i.grams, i.protein_g, i.carbs_g, i.fat_g, i.calories, i.source, i.assumed, coalesce(i.from_table, false)
  from jsonb_to_recordset(p -> 'items') as i (
    position int, name text, amount numeric, unit text, grams numeric, protein_g numeric, carbs_g numeric, fat_g numeric, calories numeric,
    source text, assumed boolean, from_table boolean);

  -- Remember corrected foods, so next time the user's own numbers are used for them.
  insert into public.food_memory (user_id, food_key, unit, name, grams, protein_g, carbs_g, fat_g, calories, updated_at)
  select distinct on (m.food_key, m.unit) auth.uid(), m.food_key, m.unit, m.name, m.grams, m.protein_g, m.carbs_g, m.fat_g, m.calories, now()
  from jsonb_to_recordset(coalesce(p -> 'remember', '[]')) as m (
    food_key text, unit text, name text, grams double precision, protein_g double precision, carbs_g double precision, fat_g double precision, calories double precision)
  on conflict (user_id, food_key, unit) do update
    set name = excluded.name, grams = excluded.grams, protein_g = excluded.protein_g, carbs_g = excluded.carbs_g, fat_g = excluded.fat_g,
        calories = excluded.calories, updated_at = now();
  return v_id;
end $$;

-- Friends board: for my own group only. Gives names and the times of finished workouts, nothing else.
create function public.group_board() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'name', coalesce(nullif(p.name, ''), 'A friend'),
    'me', m.user_id = auth.uid(),
    'times', (select coalesce(jsonb_agg(e.happened_at order by e.happened_at), '[]'::jsonb)
              from public.group_events e
              where e.group_id = m.group_id and e.user_id = m.user_id and e.happened_at > now() - interval '1 year')
  ) order by m.joined_at, m.user_id), '[]'::jsonb)
  from public.group_members m join public.profiles p on p.id = m.user_id
  where m.group_id = (select mine.group_id from public.group_members mine where mine.user_id = auth.uid())
$$;
revoke execute on function public.group_board() from public, anon;
grant execute on function public.group_board() to authenticated;

-- More built-in exercises. The 43 old ones are not changed.
insert into public.exercises (id, name, other_names, body_part, bodyweight) values
  ('hack_squat', 'Hack squat machine', '{"hack squat"}', 'Legs', false),
  ('seated_leg_curl', 'Seated leg curl machine', '{"sitting leg curl"}', 'Legs', false),
  ('hip_abduction', 'Hip abductor machine', '{"outer thigh machine","abductor","hip abduction"}', 'Legs', false),
  ('hip_adduction', 'Hip adductor machine', '{"inner thigh machine","adductor","hip adduction"}', 'Legs', false),
  ('seated_calf_raise', 'Seated calf raise', '{"seated calf machine"}', 'Legs', false),
  ('leg_press_calf_raise', 'Leg press calf raise', '{"calf press"}', 'Legs', false),
  ('smith_squat', 'Smith machine squat', '{"smith squat"}', 'Legs', false),
  ('front_squat', 'Front squat', '{"front barbell squat"}', 'Legs', false),
  ('sumo_deadlift', 'Sumo deadlift', '{}', 'Legs', false),
  ('stiff_leg_deadlift', 'Stiff-leg deadlift', '{"straight leg deadlift"}', 'Legs', false),
  ('dumbbell_rdl', 'Dumbbell stiff-leg deadlift', '{"dumbbell deadlift","dumbbell RDL"}', 'Legs', false),
  ('dumbbell_lunge', 'Dumbbell lunge', '{"weighted lunge"}', 'Legs', false),
  ('barbell_lunge', 'Barbell lunge', '{}', 'Legs', false),
  ('dumbbell_step_up', 'Dumbbell step-up', '{"weighted step up"}', 'Legs', false),
  ('split_squat', 'Dumbbell split squat', '{"bulgarian split squat"}', 'Legs', false),
  ('good_morning', 'Good morning', '{}', 'Legs', false),
  ('cable_pull_through', 'Cable pull-through', '{"pull through"}', 'Legs', false),
  ('cable_kickback', 'Cable glute kickback', '{"glute kickback","cable kickback"}', 'Legs', false),
  ('single_leg_bridge', 'Single-leg glute bridge', '{"one leg bridge"}', 'Legs', true),
  ('dumbbell_calf_raise', 'Dumbbell calf raise', '{}', 'Legs', false),
  ('decline_bench_press', 'Decline bench press', '{"decline press"}', 'Chest', false),
  ('decline_dumbbell_press', 'Decline dumbbell press', '{}', 'Chest', false),
  ('incline_chest_machine', 'Incline chest press machine', '{"upper chest machine","hammer strength incline"}', 'Chest', false),
  ('smith_bench_press', 'Smith machine bench press', '{"smith bench"}', 'Chest', false),
  ('smith_incline_press', 'Smith machine incline press', '{"smith incline"}', 'Chest', false),
  ('cable_crossover', 'Cable crossover', '{"cable cross"}', 'Chest', false),
  ('low_cable_crossover', 'Low cable crossover', '{"low to high cable fly"}', 'Chest', false),
  ('dumbbell_flyes', 'Dumbbell flyes', '{"flat dumbbell flyes"}', 'Chest', false),
  ('incline_dumbbell_flyes', 'Incline dumbbell flyes', '{"incline fly"}', 'Chest', false),
  ('dumbbell_pullover', 'Dumbbell pullover', '{"pullover"}', 'Chest', false),
  ('incline_push_up', 'Incline push-up', '{"bench push up"}', 'Chest', true),
  ('decline_push_up', 'Decline push-up', '{"feet up push up"}', 'Chest', true),
  ('wide_push_up', 'Wide push-up', '{}', 'Chest', true),
  ('close_pulldown', 'Close-grip lat pulldown', '{"close grip pulldown"}', 'Back', false),
  ('v_bar_pulldown', 'V-bar pulldown', '{"v grip pulldown"}', 'Back', false),
  ('reverse_pulldown', 'Underhand lat pulldown', '{"reverse grip pulldown"}', 'Back', false),
  ('straight_arm_pulldown', 'Straight-arm pulldown', '{}', 'Back', false),
  ('chin_up', 'Chin-up (palms facing you)', '{"underhand pull up"}', 'Back', true),
  ('high_row_machine', 'High row machine', '{"hammer strength high row"}', 'Back', false),
  ('row_machine', 'Row machine', '{"seated row machine","hammer strength row"}', 'Back', false),
  ('t_bar_row', 'T-bar row', '{"t bar"}', 'Back', false),
  ('one_arm_cable_row', 'One-arm cable row', '{"single arm cable row"}', 'Back', false),
  ('two_dumbbell_row', 'Two-arm dumbbell row', '{"bent over dumbbell row"}', 'Back', false),
  ('smith_row', 'Smith machine row', '{}', 'Back', false),
  ('inverted_row', 'Inverted row', '{"australian pull up","body row"}', 'Back', true),
  ('rack_pull', 'Rack pull', '{"rack pulls"}', 'Back', false),
  ('barbell_shoulder_press', 'Barbell shoulder press', '{"seated barbell press"}', 'Shoulders', false),
  ('standing_press', 'Standing barbell press', '{"standing military press","OHP"}', 'Shoulders', false),
  ('shoulder_press_machine', 'Shoulder press machine', '{"machine shoulder press"}', 'Shoulders', false),
  ('smith_shoulder_press', 'Smith machine shoulder press', '{"smith overhead press"}', 'Shoulders', false),
  ('arnold_press', 'Arnold press', '{}', 'Shoulders', false),
  ('cable_lateral_raise', 'Cable lateral raise', '{"cable side raise"}', 'Shoulders', false),
  ('seated_lateral_raise', 'Seated lateral raise', '{"seated side raise"}', 'Shoulders', false),
  ('cable_front_raise', 'Cable front raise', '{}', 'Shoulders', false),
  ('plate_front_raise', 'Plate front raise', '{"plate raise"}', 'Shoulders', false),
  ('rear_delt_machine', 'Rear delt machine', '{"reverse pec deck","reverse machine fly"}', 'Shoulders', false),
  ('cable_rear_delt_fly', 'Cable rear delt fly', '{}', 'Shoulders', false),
  ('upright_row', 'Upright row', '{"barbell upright row"}', 'Shoulders', false),
  ('barbell_shrug', 'Barbell shrugs', '{"bar shrug"}', 'Shoulders', false),
  ('ez_bar_curl', 'EZ-bar curl', '{"ez curl","zigzag bar curl"}', 'Arms', false),
  ('preacher_curl', 'Preacher curl', '{"scott curl"}', 'Arms', false),
  ('preacher_curl_machine', 'Preacher curl machine', '{"biceps machine","bicep curl machine"}', 'Arms', false),
  ('cable_curl', 'Cable curl', '{"cable bicep curl"}', 'Arms', false),
  ('rope_hammer_curl', 'Rope hammer curl', '{"cable hammer curl","rope curl"}', 'Arms', false),
  ('concentration_curl', 'Concentration curl', '{}', 'Arms', false),
  ('incline_curl', 'Incline dumbbell curl', '{"incline curl"}', 'Arms', false),
  ('alternate_curl', 'Alternate dumbbell curl', '{"alternating curl"}', 'Arms', false),
  ('reverse_curl', 'Reverse curl', '{"reverse barbell curl"}', 'Arms', false),
  ('rope_pushdown', 'Rope triceps pushdown', '{"tricep rope"}', 'Arms', false),
  ('rope_overhead_extension', 'Rope overhead extension', '{"cable overhead extension"}', 'Arms', false),
  ('skull_crusher', 'EZ-bar skull crusher', '{"lying triceps extension","skullcrusher"}', 'Arms', false),
  ('triceps_kickback', 'Triceps kickback', '{"dumbbell kickback"}', 'Arms', false),
  ('bench_dip', 'Bench dip', '{"chair dips","triceps bench dip"}', 'Arms', true),
  ('dip_machine', 'Dip machine', '{"seated dip machine"}', 'Arms', false),
  ('close_grip_bench', 'Close-grip bench press', '{}', 'Arms', false),
  ('close_push_up', 'Close-grip push-up', '{"diamond push up","triceps push up"}', 'Arms', true),
  ('triceps_machine', 'Triceps extension machine', '{"triceps machine"}', 'Arms', false),
  ('wrist_curl', 'Wrist curl', '{"forearm curl"}', 'Arms', false),
  ('ab_crunch_machine', 'Ab crunch machine', '{"abs machine","stomach machine"}', 'Core', false),
  ('cable_crunch', 'Cable crunch', '{"kneeling cable crunch"}', 'Core', false),
  ('hanging_knee_raise', 'Captain''s chair knee raise', '{"knee raise","knee raises"}', 'Core', true),
  ('reverse_crunch', 'Reverse crunch', '{}', 'Core', true),
  ('russian_twist', 'Russian twist', '{}', 'Core', true),
  ('air_bike', 'Bicycle crunch', '{"air bike crunch","cycling crunch"}', 'Core', true),
  ('dead_bug', 'Dead bug', '{}', 'Core', true),
  ('ab_wheel', 'Ab wheel', '{"ab roller","ab wheel rollout"}', 'Core', false),
  ('dumbbell_side_bend', 'Dumbbell side bend', '{"side bend"}', 'Core', false),
  ('wood_chop', 'Cable wood chop', '{"wood chopper"}', 'Core', false)
on conflict (id) do nothing;
