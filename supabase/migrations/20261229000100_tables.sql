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
