-- MiseryLovesCompany: core schema for Phase 1 (1:1 matching).
-- Privacy rules are enforced here with row-level security. Other users' data is
-- reached only through the functions added in 0003, never by reading tables directly.

-- Types ---------------------------------------------------------------------

create type public.gender_option as enum ('female', 'male', 'non_binary', 'undisclosed');
create type public.runner_status as enum ('racing', 'just_training', 'on_break');
create type public.alert_frequency as enum ('instant', 'weekly', 'off');
create type public.run_window as enum ('early_morning', 'morning', 'afternoon', 'evening', 'late_evening');
create type public.weekday as enum ('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');
create type public.contact_type as enum ('email', 'phone', 'whatsapp', 'strava', 'instagram', 'facebook', 'snapchat');
create type public.goal_status as enum ('active', 'paused');
create type public.invite_status as enum ('pending', 'accepted', 'declined', 'expired');
create type public.invite_target as enum ('goal', 'runner');
create type public.estimate_type as enum ('race_time', 'threshold_pace');
create type public.score_source as enum ('race_log', 'estimate', 'goal');
create type public.report_target as enum ('user', 'goal');
create type public.report_status as enum ('open', 'actioned', 'dismissed');

-- Fitness score --------------------------------------------------------------
-- Published Daniels-Gilbert equations. The UI calls the result "fitness score".
-- v = speed in meters per minute, t = time in minutes.

create function public.vo2_at_speed(v numeric)
returns numeric
language sql immutable strict
set search_path = ''
as $$ select -4.60 + 0.182258 * v + 0.000104 * v * v $$;

create function public.fitness_score(distance_m numeric, time_s numeric)
returns numeric
language sql immutable strict
set search_path = ''
as $$
  select case when distance_m > 0 and time_s > 0 then round(
    public.vo2_at_speed(distance_m / (time_s / 60.0))
    / (0.8 + 0.1894393 * exp(-0.012778 * (time_s / 60.0))
           + 0.2989558 * exp(-0.1932605 * (time_s / 60.0))),
    1) end
$$;

-- Threshold pace is run at 88% of the score.
create function public.threshold_score(pace_s_per_mi numeric)
returns numeric
language sql immutable strict
set search_path = ''
as $$
  select case when pace_s_per_mi > 0 then round(
    public.vo2_at_speed(1609.344 / (pace_s_per_mi / 60.0)) / 0.88, 1) end
$$;

create function public.estimate_score(kind public.estimate_type, distance_km numeric, value_s numeric)
returns numeric
language sql stable
set search_path = ''
as $$
  select case kind
    when 'race_time' then public.fitness_score(distance_km * 1000, value_s)
    when 'threshold_pace' then public.threshold_score(value_s)
  end
$$;

-- Settings and admins --------------------------------------------------------

create table public.app_settings (
  key text primary key,
  value text not null
);

-- Bump this when the legal documents change; users re-accept at next sign-in.
insert into public.app_settings (key, value) values ('legal_version', '2026-12-draft');

create table public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Profiles -------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 50),
  birth_date date not null,
  gender public.gender_option not null,
  home_zip text check (home_zip ~ '^[0-9]{5}$'),
  -- Rounded to 0.01 degree (about 0.7 mi); filled from the ZIP code.
  home_lat numeric(5, 2),
  home_lng numeric(5, 2),
  radius_mi integer not null default 25 check (radius_mi between 1 and 250),
  open_to_virtual boolean not null default false,
  accept_invites_from public.gender_option[] not null default '{}',
  invites_paused boolean not null default false,
  alert_frequency public.alert_frequency not null default 'weekly',
  status public.runner_status not null default 'racing',
  break_until date,
  last_reviewed_at timestamptz,
  estimate_type public.estimate_type,
  estimate_distance_km numeric(7, 3),
  estimate_value_s integer check (estimate_value_s > 0),
  -- Set by trigger only.
  estimated_at timestamptz,
  estimate_score numeric(4, 1),
  current_score numeric(4, 1),
  score_source public.score_source,
  moderation_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint estimate_complete check (
    estimate_type is null
    or (estimate_value_s is not null
        and (estimate_type = 'threshold_pace' or estimate_distance_km > 0))
  )
);

create table public.training_schedules (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  weekly_mileage_mi integer check (weekly_mileage_mi between 0 and 250),
  -- Easy pace range in seconds per mile; min is the faster end.
  easy_pace_min_s integer,
  easy_pace_max_s integer,
  run_windows public.run_window[] not null default '{}',
  workout_days public.weekday[] not null default '{}',
  long_run_day public.weekday,
  show_on_board boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint easy_pace_range check (
    (easy_pace_min_s is null and easy_pace_max_s is null)
    or (easy_pace_min_s between 240 and 1200
        and easy_pace_max_s between 240 and 1200
        and easy_pace_min_s <= easy_pace_max_s)
  )
);

-- Private to its owner: race names, dates and times can be looked up in public results.
create table public.race_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  race_name text not null check (char_length(race_name) between 1 and 120),
  race_date date not null,
  distance_km numeric(7, 3) not null check (distance_km > 0),
  finish_time_s integer not null check (finish_time_s > 0),
  score numeric(4, 1) generated always as (public.fitness_score(distance_km * 1000, finish_time_s)) stored,
  created_at timestamptz not null default now()
);
create index race_results_user_date on public.race_results (user_id, race_date desc);

create table public.contact_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.contact_type not null,
  value text not null check (char_length(value) between 1 and 200),
  share_on_accept boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, type, value)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  race_name text not null check (char_length(race_name) between 1 and 120),
  race_date date not null,
  distance_km numeric(7, 3) not null check (distance_km > 0),
  goal_time_s integer not null check (goal_time_s > 0),
  pace_s_per_mi numeric(6, 1) generated always as (round(goal_time_s / (distance_km / 1.609344), 1)) stored,
  goal_score numeric(4, 1) generated always as (public.fitness_score(distance_km * 1000, goal_time_s)) stored,
  status public.goal_status not null default 'active',
  moderation_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index goals_user on public.goals (user_id);
create index goals_race_date on public.goals (race_date);

-- Invites --------------------------------------------------------------------
-- No direct access for anyone: the sender must never see a decline, so all
-- reads and writes go through functions.

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  target_kind public.invite_target not null,
  to_goal uuid references public.goals (id) on delete set null,
  from_goal uuid references public.goals (id) on delete set null,
  message text check (char_length(message) <= 300),
  status public.invite_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  -- When a declined invite drops off the sender's list.
  visible_until timestamptz not null default now() + interval '48 hours',
  check (from_user <> to_user)
);
-- No re-inviting the same goal (or the same just-training runner).
create unique index invites_once_per_goal on public.invites (from_user, to_goal) where target_kind = 'goal';
create unique index invites_once_per_runner on public.invites (from_user, to_user) where target_kind = 'runner';
create index invites_to_user on public.invites (to_user, status);
create index invites_from_user on public.invites (from_user, status);

-- Safety ---------------------------------------------------------------------

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  target_type public.report_target not null,
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 1000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (reporter_id, target_type, target_id)
);

create table public.legal_acceptances (
  user_id uuid not null references auth.users (id) on delete cascade,
  version text not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);

-- Row-level security ---------------------------------------------------------

alter table public.app_settings enable row level security;
alter table public.app_admins enable row level security;
alter table public.profiles enable row level security;
alter table public.training_schedules enable row level security;
alter table public.race_results enable row level security;
alter table public.contact_methods enable row level security;
alter table public.goals enable row level security;
alter table public.invites enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.legal_acceptances enable row level security;

-- Signed-out visitors read nothing from tables directly; the public board is a function.
revoke all on all tables in schema public from anon;
grant select on public.app_settings to anon;

create policy "Anyone can read app settings"
  on public.app_settings for select to anon, authenticated using (true);

create policy "Users manage their own profile"
  on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Users manage their own training schedule"
  on public.training_schedules for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Users manage their own race log"
  on public.race_results for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Users manage their own contact methods"
  on public.contact_methods for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Users manage their own goals"
  on public.goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Users manage their own blocks"
  on public.blocks for all to authenticated
  using (blocker_id = (select auth.uid())) with check (blocker_id = (select auth.uid()));

create policy "Users read their own reports"
  on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()));

create policy "Users read their own legal acceptances"
  on public.legal_acceptances for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users record their own legal acceptance"
  on public.legal_acceptances for insert to authenticated
  with check (user_id = (select auth.uid()));

-- app_admins and invites have no policies: functions only.
