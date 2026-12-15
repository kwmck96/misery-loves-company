-- Fitness scoring, the 18+ gate, and protection for fields users must not set themselves.

create function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$ select exists (select 1 from public.app_admins where user_id = (select auth.uid())) $$;

-- True for admins, or inside the automatic report-hiding trigger.
create function public.moderation_allowed()
returns boolean
language sql stable
set search_path = ''
as $$ select public.is_admin() or coalesce(current_setting('app.moderation', true), '') = 'on' $$;

-- Current fitness, first source that exists:
--   1. most recent race log result under 3 months old
--   2. an estimate under 3 months old
--   3. a result 3-12 months old, if closer to today than the next goal race
--   4. the next goal race's score
-- Easy pace never changes the score. Null means "match on easy pace only".
create function public.compute_current_score(
  p_user uuid,
  p_estimate numeric,
  p_estimated_at timestamptz,
  out score numeric,
  out source public.score_source
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  recent record;
  older record;
  next_goal record;
begin
  select r.score, r.race_date into recent
  from public.race_results r
  where r.user_id = p_user
    and r.race_date <= current_date
    and r.race_date > current_date - interval '3 months'
  order by r.race_date desc
  limit 1;
  if found then
    score := recent.score; source := 'race_log'; return;
  end if;

  if p_estimate is not null and p_estimated_at > now() - interval '3 months' then
    score := p_estimate; source := 'estimate'; return;
  end if;

  select g.goal_score, g.race_date into next_goal
  from public.goals g
  where g.user_id = p_user and g.status = 'active' and g.race_date >= current_date
  order by g.race_date asc
  limit 1;

  select r.score, r.race_date into older
  from public.race_results r
  where r.user_id = p_user
    and r.race_date <= current_date - interval '3 months'
    and r.race_date > current_date - interval '12 months'
  order by r.race_date desc
  limit 1;
  if found and (next_goal.race_date is null
                or (current_date - older.race_date) < (next_goal.race_date - current_date)) then
    score := older.score; source := 'race_log'; return;
  end if;

  if next_goal.goal_score is not null then
    score := next_goal.goal_score; source := 'goal'; return;
  end if;

  score := null; source := null;
end;
$$;

create function public.profiles_before_write()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  s record;
begin
  -- The one place the 18+ rule lives; swap here if a stronger age check is needed.
  if new.birth_date > (current_date - interval '18 years') then
    raise exception 'You must be 18 or older to use this app' using errcode = '22023';
  end if;

  if tg_op = 'INSERT' then
    new.moderation_hidden := false;
  elsif new.moderation_hidden is distinct from old.moderation_hidden and not public.moderation_allowed() then
    new.moderation_hidden := old.moderation_hidden;
  end if;

  if tg_op = 'INSERT'
     or new.estimate_type is distinct from old.estimate_type
     or new.estimate_distance_km is distinct from old.estimate_distance_km
     or new.estimate_value_s is distinct from old.estimate_value_s then
    new.estimate_score := public.estimate_score(new.estimate_type, new.estimate_distance_km, new.estimate_value_s);
    new.estimated_at := case when new.estimate_type is null then null else now() end;
  else
    new.estimate_score := old.estimate_score;
    new.estimated_at := old.estimated_at;
  end if;

  select * into s from public.compute_current_score(new.id, new.estimate_score, new.estimated_at);
  new.current_score := s.score;
  new.score_source := s.source;
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_before_write
  before insert or update on public.profiles
  for each row execute function public.profiles_before_write();

create function public.goals_before_write()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.moderation_hidden := false;
  elsif new.moderation_hidden is distinct from old.moderation_hidden and not public.moderation_allowed() then
    new.moderation_hidden := old.moderation_hidden;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger goals_before_write
  before insert or update on public.goals
  for each row execute function public.goals_before_write();

create function public.training_schedules_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger training_schedules_before_write
  before insert or update on public.training_schedules
  for each row execute function public.training_schedules_before_write();

-- A race result or goal change re-runs the profile trigger, which recomputes the score.
create function public.touch_profile_score()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  uid uuid;
begin
  if tg_op = 'DELETE' then uid := old.user_id; else uid := new.user_id; end if;
  update public.profiles set updated_at = now() where id = uid;
  if tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then
    update public.profiles set updated_at = now() where id = old.user_id;
  end if;
  return null;
end;
$$;

create trigger race_results_rescore
  after insert or update or delete on public.race_results
  for each row execute function public.touch_profile_score();

create trigger goals_rescore
  after insert or update or delete on public.goals
  for each row execute function public.touch_profile_score();

-- Scores depend on today's date, so this runs daily (scheduled in a later migration).
create function public.rescore_all_profiles()
returns void
language sql security definer
set search_path = ''
as $$ update public.profiles set updated_at = now() $$;
