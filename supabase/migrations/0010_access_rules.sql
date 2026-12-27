-- Access rules, written again from scratch.
--
-- Members can change their name, but not their gym or role.
-- Members can read and change only their own workouts, exercises, sets and AI reports.
-- The leaderboard is the only place where members see each other, and only within their own gym.

-- Rules add up in Postgres: one loose rule is enough to let someone in.
-- So remove every earlier rule on these tables, whatever its name.
do $$
declare
  rule record;
begin
  for rule in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('users', 'workouts', 'exercises', 'sets', 'ai_reports', 'leaderboard_snapshots')
  loop
    execute format('drop policy %I on public.%I', rule.policyname, rule.tablename);
  end loop;
end $$;

-- Users
create policy "read own profile" on public.users
  for select to authenticated using (id = (select auth.uid()));

create policy "update own profile" on public.users
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- A rule can't limit columns, so allow only the name to be changed.
-- Profiles are created by the sign-up trigger, not by the app.
revoke insert, update, delete on public.users from anon, authenticated;
grant update (full_name) on public.users to authenticated;

-- Workouts: your own, and always in your own gym
create policy "own workouts" on public.workouts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and gym_id = (select u.gym_id from public.users u where u.id = (select auth.uid()))
  );

-- Exercises and sets belong to whoever owns the workout
create policy "own exercises" on public.exercises
  for all to authenticated
  using (
    exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.workouts w
      where w.id = workout_id and w.user_id = (select auth.uid()) and w.gym_id = exercises.gym_id
    )
  );

create policy "own sets" on public.sets
  for all to authenticated
  using (
    exists (
      select 1 from public.exercises e
      join public.workouts w on w.id = e.workout_id
      where e.id = exercise_id and w.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.exercises e
      join public.workouts w on w.id = e.workout_id
      where e.id = exercise_id and w.user_id = (select auth.uid()) and w.gym_id = sets.gym_id
    )
  );

-- AI reports
create policy "read own ai reports" on public.ai_reports
  for select to authenticated using (user_id = (select auth.uid()));

create policy "add own ai reports" on public.ai_reports
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and gym_id = (select u.gym_id from public.users u where u.id = (select auth.uid()))
  );

-- Saved leaderboards
create policy "read own gym leaderboards" on public.leaderboard_snapshots
  for select to authenticated
  using (gym_id = (select u.gym_id from public.users u where u.id = (select auth.uid())));

-- The leaderboard: names and totals of the caller's own gym, never single workouts.
-- It takes no gym as input, so nobody can ask for another one.
create or replace function public.gym_leaderboard()
returns table (user_id uuid, full_name text, volume numeric, workouts_this_month bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id,
    m.full_name,
    (
      select sum(coalesce(s.weight_kg, 0) * coalesce(s.reps, 0))
      from public.workouts w
      join public.exercises e on e.workout_id = w.id
      join public.sets s on s.exercise_id = e.id
      where w.user_id = m.id and w.gym_id = m.gym_id and s.completed
    ),
    (
      select count(*)
      from public.workouts w
      where w.user_id = m.id and w.gym_id = m.gym_id
        and w.logged_at >= date_trunc('month', now())
    )
  from public.users me
  join public.users m on m.gym_id = me.gym_id and m.role = 'member'
  where me.id = (select auth.uid());
$$;

revoke execute on function public.gym_leaderboard() from public, anon;
grant execute on function public.gym_leaderboard() to authenticated;

-- The rules above look these up for every row
create index if not exists workouts_user_id_idx on public.workouts (user_id);
create index if not exists exercises_workout_id_idx on public.exercises (workout_id);
create index if not exists sets_exercise_id_idx on public.sets (exercise_id);
create index if not exists users_gym_id_idx on public.users (gym_id);
