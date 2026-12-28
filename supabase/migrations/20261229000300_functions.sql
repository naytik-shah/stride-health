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
