-- Made by scripts/join-sql.sh from supabase/migrations. Run it ONCE in a new Supabase project.
begin;
-- SetBolo tables. Run the migration files in order (see README).
-- Every child row also stores user_id and points at its parent with BOTH columns,
-- so a row can never be attached to somebody else's workout, meal or routine.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  trainer_name text not null default '' check (char_length(trainer_name) <= 60),
  protein_goal integer check (protein_goal between 1 and 500),
  calorie_goal integer check (calorie_goal between 1 and 10000),
  supplements_on boolean not null default false,
  time_zone text not null default 'Asia/Kolkata' check (char_length(time_zone) <= 64),
  setup_done boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.exercises (
  id text primary key default ('own_' || gen_random_uuid()),
  name text not null check (char_length(name) between 1 and 60),
  other_names text[] not null default '{}',
  body_part text not null default 'Other',
  bodyweight boolean not null default false,
  owner uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (owner is null or id like 'own_%')
);
create unique index exercises_owner_name on public.exercises (owner, lower(name));

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index routines_user on public.routines (user_id);

create table public.routine_exercises (
  routine_id uuid not null,
  user_id uuid not null default auth.uid(),
  position integer not null check (position between 0 and 49),
  exercise_id text not null references public.exercises (id) deferrable initially deferred,
  primary key (routine_id, position),
  foreign key (routine_id, user_id) references public.routines (id, user_id) on delete cascade
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_id uuid,
  title text not null default 'Workout' check (char_length(title) between 1 and 60),
  started_at timestamptz not null,
  finished_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (finished_at >= started_at),
  unique (id, user_id),
  foreign key (routine_id, user_id) references public.routines (id, user_id) on delete set null (routine_id)
);
create index workouts_user_time on public.workouts (user_id, finished_at desc);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null,
  user_id uuid not null default auth.uid(),
  exercise_id text not null references public.exercises (id) deferrable initially deferred,
  exercise_order integer not null check (exercise_order between 0 and 99),
  set_order integer not null check (set_order between 0 and 99),
  reps integer not null check (reps between 1 and 1000),
  weight numeric(6, 2) check (weight between 0 and 2000),
  unit text not null default 'kg' check (unit in ('kg', 'lb')),
  bodyweight boolean not null default false,
  check (bodyweight or weight is not null),
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);
create index workout_sets_workout on public.workout_sets (workout_id);
create index workout_sets_user_exercise on public.workout_sets (user_id, exercise_id);

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_at timestamptz not null,
  kind text not null check (kind in ('breakfast', 'lunch', 'snack', 'dinner')),
  photo_path text,
  note text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  -- A photo must live in the owner's own folder. The trainer page relies on this.
  check (photo_path is null or photo_path like user_id::text || '/%'),
  check (photo_path not like '%..%'),
  unique (id, user_id)
);
create index meals_user_time on public.meals (user_id, eaten_at desc);

create table public.meal_items (
  id uuid primary key default gen_random_uuid(),
  meal_id uuid not null,
  user_id uuid not null default auth.uid(),
  position integer not null check (position between 0 and 49),
  name text not null check (char_length(name) between 1 and 80),
  amount numeric(8, 2) check (amount > 0),
  unit text not null default '' check (char_length(unit) <= 20),
  grams numeric(8, 1) check (grams >= 0),
  protein_g numeric(6, 1) check (protein_g between 0 and 1000),
  calories numeric(7, 1) check (calories between 0 and 20000),
  source text not null default 'estimated' check (source in ('estimated', 'corrected')),
  assumed boolean not null default false,
  foreign key (meal_id, user_id) references public.meals (id, user_id) on delete cascade
);
create index meal_items_meal on public.meal_items (meal_id);

-- The user's own corrected values, stored for ONE unit (1 katori, 1 roti, 1 gram).
create table public.food_memory (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  food_key text not null check (char_length(food_key) between 1 and 80),
  unit text not null default '' check (char_length(unit) <= 20),
  name text not null check (char_length(name) between 1 and 80),
  grams double precision,
  protein_g double precision,
  calories double precision,
  updated_at timestamptz not null default now(),
  primary key (user_id, food_key, unit)
);

create table public.supplements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  at_time time not null,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.supplement_logs (
  supplement_id uuid not null,
  user_id uuid not null default auth.uid(),
  day date not null,
  taken_at timestamptz not null default now(),
  primary key (supplement_id, day),
  foreign key (supplement_id, user_id) references public.supplements (id, user_id) on delete cascade
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  code text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null unique references auth.users (id) on delete cascade, -- one group each
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- Friends see only: name, routine title and time.
create table public.group_events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_id uuid not null references public.workouts (id) on delete cascade,
  member_name text not null,
  routine_title text not null,
  happened_at timestamptz not null,
  unique (group_id, workout_id)
);
create index group_events_time on public.group_events (group_id, happened_at desc);

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  code_hash text not null unique, -- the real code is never stored
  expires_at timestamptz not null,
  stopped_at timestamptz,
  created_at timestamptz not null default now()
);
create index share_links_user on public.share_links (user_id);

create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  kind text not null,
  created_at timestamptz not null default now(),
  ok boolean
);
create index ai_usage_time on public.ai_usage (created_at);
create index ai_usage_user_time on public.ai_usage (user_id, created_at);

-- Every new account gets an empty profile.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
-- Row-level security: people can only read and change their own rows.
-- Visitors who are not signed in ("anon") can reach nothing at all.

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','exercises','routines','routine_exercises','workouts','workout_sets','meals','meal_items',
    'food_memory','supplements','supplement_logs','groups','group_members','group_events','share_links','ai_usage'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

grant usage on schema public to authenticated, service_role;

-- Tables that simply belong to one person.
do $$
declare t text;
begin
  foreach t in array array[
    'routines','routine_exercises','workouts','workout_sets','meals','meal_items',
    'food_memory','supplements','supplement_logs'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy own_rows on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

grant select, update on public.profiles to authenticated;
create policy own_profile_read on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_profile_change on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Built-in exercises have no owner and are read-only. People can add and change their own.
grant select, insert, update on public.exercises to authenticated;
create policy read_exercises on public.exercises for select to authenticated
  using (owner is null or owner = (select auth.uid()));
create policy add_own_exercises on public.exercises for insert to authenticated
  with check (owner = (select auth.uid()));
create policy change_own_exercises on public.exercises for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

-- Share links: people can make, see and stop their own. They are checked by the server only.
grant select, insert, update on public.share_links to authenticated;
create policy own_links on public.share_links for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- AI usage is written by the server only, so nobody can reset their own daily limit.
grant select on public.ai_usage to authenticated;
create policy own_usage on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

-- Groups. Joining, creating and leaving go through functions in the next file.
create function public.my_group_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select group_id from public.group_members where user_id = (select auth.uid())
$$;

grant select (id, name, code) on public.groups to authenticated;
create policy my_group on public.groups for select to authenticated using (id = (select public.my_group_id()));

grant select on public.group_members to authenticated;
create policy my_membership on public.group_members for select to authenticated using (user_id = (select auth.uid()));

-- Only these columns: a member can never see who_id, workout id, weights, meals or photos.
grant select (id, group_id, member_name, routine_title, happened_at) on public.group_events to authenticated;
create policy my_group_events on public.group_events for select to authenticated
  using (group_id = (select public.my_group_id()));
-- Each save is one function call, so it either fully works or changes nothing.
-- The phone chooses the id. Sending the same save twice (double tap, bad network) creates only one entry.

create function public.save_workout(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := (p ->> 'id')::uuid;
begin
  if jsonb_array_length(p -> 'sets') = 0 then raise exception 'empty_workout'; end if;
  if jsonb_array_length(p -> 'sets') > 300 then raise exception 'too_many_sets'; end if;

  insert into public.workouts (id, user_id, routine_id, title, started_at, finished_at)
  values (
    v_id, auth.uid(),
    (select r.id from public.routines r where r.id = (p ->> 'routine_id')::uuid and r.user_id = auth.uid()),
    p ->> 'title', (p ->> 'started_at')::timestamptz, (p ->> 'finished_at')::timestamptz)
  -- Saved before (double tap, or the answer got lost)? Then the newest version wins. Never a second workout.
  on conflict (id) do update set title = excluded.title where public.workouts.user_id = auth.uid();
  if not found then raise exception 'not_yours'; end if;

  delete from public.workout_sets where workout_id = v_id and user_id = auth.uid();
  insert into public.workout_sets
    (workout_id, user_id, exercise_id, exercise_order, set_order, reps, weight, unit, bodyweight)
  select v_id, auth.uid(), s.exercise_id, s.exercise_order, s.set_order, s.reps, s.weight, s.unit, s.bodyweight
  from jsonb_to_recordset(p -> 'sets') as s (
    exercise_id text, exercise_order int, set_order int, reps int, weight numeric, unit text, bodyweight boolean);
  return v_id;
end $$;

create function public.save_meal(p jsonb) returns uuid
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
  insert into public.meal_items (meal_id, user_id, position, name, amount, unit, grams, protein_g, calories, source, assumed)
  select v_id, auth.uid(), i.position, i.name, i.amount, i.unit, i.grams, i.protein_g, i.calories, i.source, i.assumed
  from jsonb_to_recordset(p -> 'items') as i (
    position int, name text, amount numeric, unit text, grams numeric, protein_g numeric, calories numeric,
    source text, assumed boolean);

  -- Remember corrected foods, so next time the AI's numbers are not used for them.
  insert into public.food_memory (user_id, food_key, unit, name, grams, protein_g, calories, updated_at)
  select distinct on (m.food_key, m.unit) auth.uid(), m.food_key, m.unit, m.name, m.grams, m.protein_g, m.calories, now()
  from jsonb_to_recordset(coalesce(p -> 'remember', '[]')) as m (
    food_key text, unit text, name text, grams double precision, protein_g double precision, calories double precision)
  on conflict (user_id, food_key, unit) do update
    set name = excluded.name, grams = excluded.grams, protein_g = excluded.protein_g,
        calories = excluded.calories, updated_at = now();
  return v_id;
end $$;

create function public.save_routine(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := (p ->> 'id')::uuid;
begin
  insert into public.routines (id, user_id, name) values (v_id, auth.uid(), p ->> 'name')
  on conflict (id) do update set name = excluded.name where public.routines.user_id = auth.uid();
  if not found then raise exception 'not_yours'; end if;
  delete from public.routine_exercises where routine_id = v_id and user_id = auth.uid();
  insert into public.routine_exercises (routine_id, user_id, position, exercise_id)
  select v_id, auth.uid(), (e.ord - 1)::int, e.id
  from jsonb_array_elements_text(p -> 'exercise_ids') with ordinality as e (id, ord);
  return v_id;
end $$;

-- For every exercise this person has done: when they last did it, and the sets from that workout.
create function public.last_sets() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with latest as (
    select distinct on (s.exercise_id) s.exercise_id, w.id as workout_id, w.finished_at
    from public.workout_sets s join public.workouts w on w.id = s.workout_id
    where s.user_id = auth.uid()
    order by s.exercise_id, w.finished_at desc, w.id
  )
  select coalesce(jsonb_object_agg(l.exercise_id, jsonb_build_object(
    'finished_at', l.finished_at,
    'sets', (select jsonb_agg(jsonb_build_object('reps', s.reps, 'weight', s.weight, 'unit', s.unit, 'bodyweight', s.bodyweight)
                    order by s.exercise_order, s.set_order)
             from public.workout_sets s where s.workout_id = l.workout_id and s.exercise_id = l.exercise_id)
  )), '{}'::jsonb) from latest l
$$;

-- Tell the group, using only name, routine title and time.
create function public.tell_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.group_events (group_id, user_id, workout_id, member_name, routine_title, happened_at)
  select m.group_id, new.user_id, new.id, coalesce(nullif(p.name, ''), 'A friend'), new.title, new.finished_at
  from public.group_members m join public.profiles p on p.id = m.user_id
  where m.user_id = new.user_id
  on conflict do nothing;
  return new;
end $$;
create trigger on_workout_saved after insert on public.workouts
for each row execute function public.tell_group();

create function public.create_group(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_letters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code text; v_group public.groups;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.group_members where user_id = auth.uid()) then raise exception 'already_in_group'; end if;
  loop
    -- gen_random_uuid() is cryptographically random; md5 of two of them gives plenty of random bytes.
    select string_agg(substr(v_letters, 1 + (get_byte(b, i) % 31), 1), '')
      into v_code
      from (select decode(md5(gen_random_uuid()::text || gen_random_uuid()::text), 'hex') as b) x, generate_series(0, 7) i;
    exit when not exists (select 1 from public.groups where code = v_code);
  end loop;
  insert into public.groups (name, code, created_by) values (trim(p_name), v_code, auth.uid()) returning * into v_group;
  insert into public.group_members (group_id, user_id) values (v_group.id, auth.uid());
  return jsonb_build_object('id', v_group.id, 'name', v_group.name, 'code', v_group.code);
end $$;

create function public.join_group(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_group public.groups;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.group_members where user_id = auth.uid()) then raise exception 'already_in_group'; end if;
  select * into v_group from public.groups where code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'));
  if v_group.id is null then raise exception 'group_not_found'; end if;
  insert into public.group_members (group_id, user_id) values (v_group.id, auth.uid());
  return jsonb_build_object('id', v_group.id, 'name', v_group.name, 'code', v_group.code);
end $$;

create function public.leave_group() returns void
language plpgsql security definer set search_path = '' as $$
declare v_group uuid;
begin
  delete from public.group_members where user_id = auth.uid() returning group_id into v_group;
  delete from public.group_events where user_id = auth.uid();
  delete from public.groups g where g.id = v_group
    and not exists (select 1 from public.group_members m where m.group_id = g.id);
end $$;

-- Daily AI limits. Counting and recording happen together under a lock, so quick taps cannot slip past.
create function public.claim_ai_call(p_user uuid, p_kind text, p_since timestamptz, p_user_limit int, p_app_limit int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform pg_advisory_xact_lock(727274);
  if (select count(*) from public.ai_usage where created_at >= p_since) >= p_app_limit then
    return jsonb_build_object('blocked', 'app');
  end if;
  if (select count(*) from public.ai_usage where user_id = p_user and created_at >= p_since) >= p_user_limit then
    return jsonb_build_object('blocked', 'user');
  end if;
  insert into public.ai_usage (user_id, kind) values (p_user, p_kind) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

create function public.finish_ai_call(p_id uuid, p_ok boolean) returns void
language sql security definer set search_path = '' as $$
  update public.ai_usage set ok = p_ok where id = p_id
$$;

-- By default Postgres lets everyone run new functions. Close that, then open only what is needed.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.save_workout(jsonb), public.save_meal(jsonb), public.save_routine(jsonb), public.last_sets(),
  public.my_group_id(), public.create_group(text), public.join_group(text), public.leave_group()
to authenticated;
grant execute on all functions in schema public to service_role;
-- Two private buckets. Files are only ever shown through short-lived links made by the server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('meal-photos', 'meal-photos', false, 1048576, array['image/jpeg', 'image/png', 'image/webp']),
  ('summary-audio', 'summary-audio', false, 5242880, array['audio/mpeg', 'audio/wav'])
on conflict (id) do nothing;

-- Each person can only touch files inside the folder named after their own id.
create policy setbolo_own_files_read on storage.objects for select to authenticated
  using (bucket_id in ('meal-photos', 'summary-audio') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy setbolo_own_files_add on storage.objects for insert to authenticated
  with check (bucket_id in ('meal-photos', 'summary-audio') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy setbolo_own_files_change on storage.objects for update to authenticated
  using (bucket_id in ('meal-photos', 'summary-audio') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('meal-photos', 'summary-audio') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy setbolo_own_files_delete on storage.objects for delete to authenticated
  using (bucket_id in ('meal-photos', 'summary-audio') and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Built-in exercises (no owner). body_part groups them in the picker.
insert into public.exercises (id, name, other_names, body_part, bodyweight) values
  ('leg_press', 'Leg press', '{"leg press machine"}', 'Legs', false),
  ('leg_extension', 'Leg extension', '{"leg extensions","quad extension"}', 'Legs', false),
  ('leg_curl', 'Leg curl', '{"hamstring curl","lying leg curl","seated leg curl"}', 'Legs', false),
  ('barbell_squat', 'Barbell squat', '{"squat","back squat"}', 'Legs', false),
  ('bodyweight_squat', 'Bodyweight squat', '{"free squat","air squat","uthak baithak"}', 'Legs', true),
  ('goblet_squat', 'Goblet squat', '{"dumbbell squat"}', 'Legs', false),
  ('romanian_deadlift', 'Romanian deadlift', '{"RDL"}', 'Legs', false),
  ('walking_lunge', 'Lunge', '{"lunges","walking lunge"}', 'Legs', true),
  ('hip_thrust', 'Hip thrust', '{"barbell hip thrust"}', 'Legs', false),
  ('glute_bridge', 'Glute bridge', '{}', 'Legs', true),
  ('calf_raise', 'Calf raise', '{"calf raises","standing calf raise"}', 'Legs', false),
  ('step_up', 'Step-up', '{"step ups"}', 'Legs', true),
  ('bench_press', 'Bench press', '{"flat bench press","barbell bench press"}', 'Chest', false),
  ('incline_bench_press', 'Incline bench press', '{"incline press"}', 'Chest', false),
  ('dumbbell_press', 'Dumbbell bench press', '{"dumbbell chest press","flat dumbbell press"}', 'Chest', false),
  ('incline_dumbbell_press', 'Incline dumbbell press', '{}', 'Chest', false),
  ('chest_press_machine', 'Chest press machine', '{"machine chest press"}', 'Chest', false),
  ('pec_fly', 'Chest fly', '{"pec deck","butterfly","cable fly","dumbbell fly"}', 'Chest', false),
  ('push_up', 'Push-up', '{"push ups","pushups","dand"}', 'Chest', true),
  ('dips', 'Dips', '{"chest dips","tricep dips","bench dips"}', 'Chest', true),
  ('lat_pulldown', 'Lat pulldown', '{"lat pull down"}', 'Back', false),
  ('pull_up', 'Pull-up', '{"pull ups","chin up","chin ups"}', 'Back', true),
  ('seated_row', 'Seated cable row', '{"seated row","cable row"}', 'Back', false),
  ('barbell_row', 'Barbell row', '{"bent over row"}', 'Back', false),
  ('dumbbell_row', 'One-arm dumbbell row', '{"dumbbell row","single arm row"}', 'Back', false),
  ('deadlift', 'Deadlift', '{"conventional deadlift"}', 'Back', false),
  ('back_extension', 'Back extension', '{"hyperextension","superman"}', 'Back', true),
  ('shoulder_press', 'Shoulder press', '{"dumbbell shoulder press","overhead press","military press"}', 'Shoulders', false),
  ('lateral_raise', 'Lateral raise', '{"side raise","side lateral raise"}', 'Shoulders', false),
  ('front_raise', 'Front raise', '{}', 'Shoulders', false),
  ('rear_delt_fly', 'Rear delt fly', '{"reverse fly"}', 'Shoulders', false),
  ('face_pull', 'Face pull', '{}', 'Shoulders', false),
  ('shrug', 'Shrug', '{"dumbbell shrug","barbell shrug"}', 'Shoulders', false),
  ('dumbbell_curl', 'Dumbbell curl', '{"bicep curl","biceps curl"}', 'Arms', false),
  ('barbell_curl', 'Barbell curl', '{"ez bar curl"}', 'Arms', false),
  ('hammer_curl', 'Hammer curl', '{}', 'Arms', false),
  ('triceps_pushdown', 'Triceps pushdown', '{"tricep pushdown","rope pushdown"}', 'Arms', false),
  ('overhead_triceps_extension', 'Overhead triceps extension', '{"tricep extension","skull crusher"}', 'Arms', false),
  ('crunch', 'Crunch', '{"crunches"}', 'Core', true),
  ('sit_up', 'Sit-up', '{"sit ups"}', 'Core', true),
  ('leg_raise', 'Leg raise', '{"lying leg raise","hanging leg raise"}', 'Core', true),
  ('mountain_climber', 'Mountain climber', '{"mountain climbers"}', 'Core', true),
  ('burpee', 'Burpee', '{"burpees"}', 'Full body', true)
on conflict (id) do nothing;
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
commit;
