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
