-- Board, matching, invites, connections, blocking and reporting.
-- Every read of another user's data goes through these functions, which decide
-- exactly which fields each viewer may see.

-- Helpers --------------------------------------------------------------------

create function public.age_bracket(p_birth date)
returns text
language sql stable
set search_path = ''
as $$
  select case
    when a < 25 then '18–24' when a < 30 then '25–29' when a < 35 then '30–34'
    when a < 40 then '35–39' when a < 45 then '40–44' when a < 50 then '45–49'
    when a < 55 then '50–54' when a < 60 then '55–59' when a < 65 then '60–64'
    when a < 70 then '65–69' else '70+' end
  from (select extract(year from age(current_date, p_birth))::integer as a) x
$$;

create function public.distance_mi(lat1 numeric, lng1 numeric, lat2 numeric, lng2 numeric)
returns numeric
language sql immutable
set search_path = ''
as $$
  select case when lat1 is null or lng1 is null or lat2 is null or lng2 is null then null else
    round((3958.8 * 2 * asin(least(1.0, sqrt(
      power(sin(radians((lat2 - lat1)::float8) / 2), 2)
      + cos(radians(lat1::float8)) * cos(radians(lat2::float8))
        * power(sin(radians((lng2 - lng1)::float8) / 2), 2)))))::numeric, 1)
  end
$$;

-- Exact distances let someone locate a person by checking from several points.
create function public.distance_band(mi numeric)
returns text
language sql immutable
set search_path = ''
as $$
  select case
    when mi is null then null
    when mi < 5 then 'under 5 mi' when mi < 10 then '5–10 mi' when mi < 25 then '10–25 mi'
    when mi < 50 then '25–50 mi' else '50+ mi' end
$$;

-- Typical easy pace (seconds per mile) for a score: 66.5% intensity, mid easy range.
create function public.typical_easy_pace(score numeric)
returns numeric
language sql immutable
set search_path = ''
as $$
  select case when score > 0 then round(
    1609.344 / ((-0.182258 + sqrt(0.182258 * 0.182258 + 4 * 0.000104 * (4.60 + 0.665 * score)))
                / (2 * 0.000104)) * 60, 0) end
$$;

create function public.schedule_json(p_user uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'weekly_mileage_mi', ts.weekly_mileage_mi,
    'easy_pace_min_s', ts.easy_pace_min_s,
    'easy_pace_max_s', ts.easy_pace_max_s,
    'run_windows', ts.run_windows,
    'workout_days', ts.workout_days,
    'long_run_day', ts.long_run_day)
  from public.training_schedules ts
  where ts.user_id = p_user
$$;

create function public.contacts_json(p_user uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('type', c.type, 'value', c.value) order by c.type), '[]'::jsonb)
  from public.contact_methods c
  where c.user_id = p_user and c.share_on_accept
$$;

-- Can this runner appear in results and receive invites?
create function public.is_matchable(p_user uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.training_schedules ts on ts.user_id = p.id
    where p.id = p_user
      and not p.moderation_hidden
      and not p.invites_paused
      and cardinality(p.accept_invites_from) > 0
      -- Inactive after 2 months without signing in.
      and u.last_sign_in_at > now() - interval '60 days'
      and exists (select 1 from public.contact_methods c where c.user_id = p.id and c.share_on_accept)
      and exists (
        select 1 from public.legal_acceptances l
        join public.app_settings s on s.key = 'legal_version' and s.value = l.version
        where l.user_id = p.id)
      and (
        -- Racing with no upcoming goal means the race passed without a response: hidden.
        (p.status = 'racing' and exists (
          select 1 from public.goals g
          where g.user_id = p.id and g.status = 'active' and g.race_date >= current_date
            and not g.moderation_hidden))
        or (p.status = 'just_training'
            and (p.current_score is not null or ts.easy_pace_min_s is not null))
      )
  )
$$;

-- No block either way, and each runner's gender is in the other's invite filter.
create function public.can_connect(a uuid, b uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select a <> b
    and not exists (
      select 1 from public.blocks
      where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
    and exists (
      select 1 from public.profiles pa, public.profiles pb
      where pa.id = a and pb.id = b
        and pa.gender = any (pb.accept_invites_from)
        and pb.gender = any (pa.accept_invites_from))
$$;

-- Local (inside both radii) or both open to virtual partners.
create function public.within_reach(a uuid, b uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
      public.distance_mi(pa.home_lat, pa.home_lng, pb.home_lat, pb.home_lng)
        <= least(pa.radius_mi, pb.radius_mi), false)
    or (pa.open_to_virtual and pb.open_to_virtual)
  from public.profiles pa, public.profiles pb
  where pa.id = a and pb.id = b
$$;

-- Resolves a runner from something the caller can legitimately see.
create function public.resolve_runner(p_goal uuid, p_invite uuid, p_runner uuid)
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    (select g.user_id from public.goals g where g.id = p_goal),
    (select case when i.from_user = (select auth.uid()) then i.to_user else i.from_user end
     from public.invites i
     where i.id = p_invite and (select auth.uid()) in (i.from_user, i.to_user)),
    (select p.id from public.profiles p where p.id = p_runner))
$$;

-- Boards ---------------------------------------------------------------------

-- Signed-out visitors: goal race and goal time only.
create function public.public_board()
returns table (race_name text, goal_time_s integer)
language sql stable security definer
set search_path = ''
as $$
  select g.race_name, g.goal_time_s
  from public.goals g
  where g.status = 'active'
    and g.race_date >= current_date
    and not g.moderation_hidden
    and public.is_matchable(g.user_id)
  order by g.race_date, g.race_name
  limit 500
$$;

-- Signed-in board. Never returns names, exact ages, exact distances or contact details.
create function public.board(p_local_first boolean default true, p_matches_only boolean default false)
returns table (
  target_goal_id uuid,
  target_runner_id uuid,
  race_name text,
  race_date date,
  distance_km numeric,
  goal_time_s integer,
  pace_s_per_mi numeric,
  fitness_score numeric,
  score_estimated boolean,
  age_bracket text,
  gender public.gender_option,
  distance_band text,
  is_local boolean,
  same_race boolean,
  fitness_gap numeric,
  easy_pace_overlap boolean,
  schedule jsonb
)
language sql stable security definer
set search_path = ''
as $$
  with me as (
    select p.id, p.home_lat, p.home_lng, p.radius_mi, p.open_to_virtual, p.current_score,
      coalesce(ts.easy_pace_min_s, public.typical_easy_pace(p.current_score) - 20) as easy_lo,
      coalesce(ts.easy_pace_max_s, public.typical_easy_pace(p.current_score) + 20) as easy_hi
    from public.profiles p
    left join public.training_schedules ts on ts.user_id = p.id
    where p.id = (select auth.uid())
  ),
  my_goals as (
    select g.race_name, g.race_date, g.distance_km, g.pace_s_per_mi
    from public.goals g
    join me on g.user_id = me.id
    where g.status = 'active' and g.race_date >= current_date
  ),
  others as (
    select o.id, o.birth_date, o.gender, o.status, o.current_score, o.score_source,
      coalesce(ts.easy_pace_min_s, public.typical_easy_pace(o.current_score) - 20) as easy_lo,
      coalesce(ts.easy_pace_max_s, public.typical_easy_pace(o.current_score) + 20) as easy_hi,
      case when ts.show_on_board then public.schedule_json(o.id) end as schedule,
      public.distance_mi(me.home_lat, me.home_lng, o.home_lat, o.home_lng) as dist,
      least(me.radius_mi, o.radius_mi) as max_local,
      (me.open_to_virtual and o.open_to_virtual) as both_virtual
    from me
    join public.profiles o on o.id <> me.id
    left join public.training_schedules ts on ts.user_id = o.id
    where public.is_matchable(o.id) and public.can_connect(me.id, o.id)
  ),
  entries as (
    select o.*, g.id as goal_id, g.race_name, g.race_date, g.distance_km, g.goal_time_s, g.pace_s_per_mi
    from others o
    join public.goals g on g.user_id = o.id
    where o.status = 'racing' and g.status = 'active' and g.race_date >= current_date
      and not g.moderation_hidden
    union all
    select o.*, null::uuid, null::text, null::date, null::numeric, null::integer, null::numeric
    from others o
    where o.status = 'just_training'
  ),
  scored as (
    select e.*,
      coalesce(e.dist <= e.max_local, false) as local,
      exists (
        select 1 from my_goals mg
        where lower(mg.race_name) = lower(e.race_name) and mg.race_date = e.race_date) as same_race_flag,
      abs(e.current_score - me.current_score) as gap,
      coalesce(e.easy_lo <= me.easy_hi and me.easy_lo <= e.easy_hi, false) as easy_overlap,
      exists (
        select 1 from my_goals mg
        where mg.distance_km = e.distance_km
          and abs(mg.pace_s_per_mi - e.pace_s_per_mi) <= mg.pace_s_per_mi * 0.05
          and abs(mg.race_date - e.race_date) <= 42) as pace_match
    from entries e, me
  )
  select s.goal_id,
    case when s.goal_id is null then s.id end,
    s.race_name, s.race_date, s.distance_km, s.goal_time_s, s.pace_s_per_mi,
    s.current_score, s.score_source = 'estimate',
    public.age_bracket(s.birth_date), s.gender, public.distance_band(s.dist),
    s.local, s.same_race_flag, s.gap, s.easy_overlap, s.schedule
  from scored s, me
  where (s.local or s.both_virtual)
    and (not p_matches_only
         or s.same_race_flag
         or s.gap <= 2
         or s.pace_match
         or ((s.current_score is null or me.current_score is null) and s.easy_overlap))
  order by
    case when p_local_first then s.local else true end desc,
    s.same_race_flag desc,
    s.gap asc nulls last,
    s.race_date asc nulls last
  limit 200
$$;

-- Invites --------------------------------------------------------------------

create function public.send_invite(
  p_target_goal uuid default null,
  p_target_runner uuid default null,
  p_from_goal uuid default null,
  p_message text default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  target uuid;
  kind public.invite_target;
  new_id uuid;
begin
  if me is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if (p_target_goal is null) = (p_target_runner is null) then
    raise exception 'Invite either one goal or one runner' using errcode = '22023';
  end if;

  if p_target_goal is not null then
    kind := 'goal';
    select g.user_id into target from public.goals g
    where g.id = p_target_goal and g.status = 'active' and g.race_date >= current_date
      and not g.moderation_hidden;
  else
    kind := 'runner';
    select p.id into target from public.profiles p
    where p.id = p_target_runner and p.status = 'just_training';
  end if;

  if not public.is_matchable(me) then
    raise exception 'Finish your profile before sending invites' using errcode = '22023';
  end if;

  -- One message for every refusal, so filters and blocks are not revealed.
  if target is null
     or not public.is_matchable(target)
     or not public.can_connect(me, target)
     or not public.within_reach(me, target) then
    raise exception 'That runner is not available' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.invites i
    where i.status = 'accepted'
      and ((i.from_user = me and i.to_user = target) or (i.from_user = target and i.to_user = me))) then
    raise exception 'You are already connected with this runner' using errcode = '22023';
  end if;

  if p_from_goal is not null
     and not exists (select 1 from public.goals g where g.id = p_from_goal and g.user_id = me) then
    raise exception 'Attach one of your own goals' using errcode = '22023';
  end if;

  if char_length(coalesce(p_message, '')) > 300 then
    raise exception 'Notes are limited to 300 characters' using errcode = '22023';
  end if;

  if (select count(*) from public.invites i
      where i.from_user = me and i.status = 'pending'
        and i.created_at > now() - interval '14 days') >= 5 then
    raise exception 'You can have at most 5 pending invites' using errcode = '22023';
  end if;

  begin
    insert into public.invites (from_user, to_user, target_kind, to_goal, from_goal, message)
    values (me, target, kind, p_target_goal, p_from_goal, nullif(trim(p_message), ''))
    returning id into new_id;
  exception when unique_violation then
    raise exception 'You have already invited this runner' using errcode = '22023';
  end;

  return new_id;
end;
$$;

-- A decline in the first 48 hours drops off the sender's list at 48 hours;
-- a later decline drops off at the next daily boundary (midnight Central).
create function public.respond_to_invite(p_invite uuid, p_accept boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.invites i set
    status = case when p_accept then 'accepted'::public.invite_status
                  else 'declined'::public.invite_status end,
    responded_at = now(),
    visible_until = case
      when p_accept then i.visible_until
      when now() < i.created_at + interval '48 hours' then i.created_at + interval '48 hours'
      else (date_trunc('day', now() at time zone 'America/Chicago') + interval '1 day')
           at time zone 'America/Chicago'
    end
  where i.id = p_invite
    and i.to_user = (select auth.uid())
    and i.status = 'pending'
    and i.created_at > now() - interval '14 days'
    and public.can_connect(i.from_user, i.to_user);
  if not found then
    raise exception 'This invite is no longer open' using errcode = '22023';
  end if;
end;
$$;

create function public.received_invites()
returns table (
  invite_id uuid,
  sent_at timestamptz,
  first_name text,
  age_bracket text,
  gender public.gender_option,
  fitness_score numeric,
  score_estimated boolean,
  their_goal jsonb,
  your_goal jsonb,
  message text,
  schedule jsonb
)
language sql stable security definer
set search_path = ''
as $$
  select i.id, i.created_at, p.first_name, public.age_bracket(p.birth_date), p.gender,
    p.current_score, p.score_source = 'estimate',
    case when fg.id is not null then jsonb_build_object(
      'race_name', fg.race_name, 'race_date', fg.race_date,
      'distance_km', fg.distance_km, 'goal_time_s', fg.goal_time_s) end,
    case when tg.id is not null then jsonb_build_object(
      'race_name', tg.race_name, 'race_date', tg.race_date) end,
    i.message,
    public.schedule_json(p.id)
  from public.invites i
  join public.profiles p on p.id = i.from_user
  left join public.goals fg on fg.id = i.from_goal
  left join public.goals tg on tg.id = i.to_goal
  where i.to_user = (select auth.uid())
    and i.status = 'pending'
    and i.created_at > now() - interval '14 days'
    and public.can_connect(i.from_user, i.to_user)
  order by i.created_at desc
$$;

-- The sender sees only pending and accepted. A decline shows as pending until
-- visible_until, then drops off; nothing about the recipient shows until acceptance.
create function public.sent_invites()
returns table (
  invite_id uuid,
  sent_at timestamptz,
  status text,
  target jsonb,
  first_name text,
  contacts jsonb
)
language sql stable security definer
set search_path = ''
as $$
  select i.id, i.created_at,
    case when i.status = 'accepted' then 'accepted' else 'pending' end,
    case when i.target_kind = 'goal' then jsonb_build_object(
        'race_name', tg.race_name, 'race_date', tg.race_date,
        'distance_km', tg.distance_km, 'goal_time_s', tg.goal_time_s)
      else jsonb_build_object('just_training', true) end,
    case when i.status = 'accepted' then p.first_name end,
    case when i.status = 'accepted' then public.contacts_json(i.to_user) end
  from public.invites i
  join public.profiles p on p.id = i.to_user
  left join public.goals tg on tg.id = i.to_goal
  where i.from_user = (select auth.uid())
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = i.from_user and b.blocked_id = i.to_user)
         or (b.blocker_id = i.to_user and b.blocked_id = i.from_user))
    and (i.status = 'accepted'
         or (i.status = 'pending' and i.created_at > now() - interval '14 days')
         or (i.status = 'declined' and now() < i.visible_until))
  order by i.created_at desc
$$;

create function public.connections()
returns table (
  connection_id uuid,
  connected_at timestamptz,
  first_name text,
  age_bracket text,
  contacts jsonb
)
language sql stable security definer
set search_path = ''
as $$
  select i.id, i.responded_at, p.first_name, public.age_bracket(p.birth_date), public.contacts_json(p.id)
  from public.invites i
  join public.profiles p
    on p.id = case when i.from_user = (select auth.uid()) then i.to_user else i.from_user end
  where i.status = 'accepted'
    and (select auth.uid()) in (i.from_user, i.to_user)
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = i.from_user and b.blocked_id = i.to_user)
         or (b.blocker_id = i.to_user and b.blocked_id = i.from_user))
  order by i.responded_at desc
$$;

-- Safety ---------------------------------------------------------------------

create function public.block_runner(
  p_goal uuid default null,
  p_invite uuid default null,
  p_runner uuid default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  target uuid := public.resolve_runner(p_goal, p_invite, p_runner);
begin
  if me is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if target is null or target = me then
    raise exception 'Runner not found' using errcode = '22023';
  end if;
  insert into public.blocks (blocker_id, blocked_id) values (me, target)
  on conflict do nothing;
end;
$$;

create function public.file_report(
  p_reason text,
  p_goal uuid default null,
  p_invite uuid default null,
  p_runner uuid default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  target uuid;
  kind public.report_target;
begin
  if me is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if p_goal is not null then
    kind := 'goal';
    select g.id into target from public.goals g where g.id = p_goal;
  else
    kind := 'user';
    target := public.resolve_runner(null, p_invite, p_runner);
  end if;
  if target is null then
    raise exception 'Nothing to report' using errcode = '22023';
  end if;
  insert into public.reports (reporter_id, target_type, target_id, reason)
  values (me, kind, target, p_reason)
  on conflict (reporter_id, target_type, target_id) do nothing;
end;
$$;

-- Two open reports from different people hide the target until reviewed.
create function public.reports_after_insert()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  n integer;
begin
  select count(distinct r.reporter_id) into n
  from public.reports r
  where r.target_type = new.target_type and r.target_id = new.target_id and r.status = 'open';
  if n >= 2 then
    perform set_config('app.moderation', 'on', true);
    if new.target_type = 'goal' then
      update public.goals set moderation_hidden = true where id = new.target_id;
    else
      update public.profiles set moderation_hidden = true where id = new.target_id;
    end if;
    perform set_config('app.moderation', '', true);
  end if;
  return null;
end;
$$;

create trigger reports_after_insert
  after insert on public.reports
  for each row execute function public.reports_after_insert();

-- Function access ------------------------------------------------------------
-- Close everything, then open only the API the app calls. Score math stays open
-- because generated columns call it on insert.

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.vo2_at_speed(numeric) to anon, authenticated;
grant execute on function public.fitness_score(numeric, numeric) to anon, authenticated;
grant execute on function public.threshold_score(numeric) to anon, authenticated;

grant execute on function public.public_board() to anon, authenticated;
grant execute on function public.board(boolean, boolean) to authenticated;
grant execute on function public.send_invite(uuid, uuid, uuid, text) to authenticated;
grant execute on function public.respond_to_invite(uuid, boolean) to authenticated;
grant execute on function public.received_invites() to authenticated;
grant execute on function public.sent_invites() to authenticated;
grant execute on function public.connections() to authenticated;
grant execute on function public.block_runner(uuid, uuid, uuid) to authenticated;
grant execute on function public.file_report(text, uuid, uuid, uuid) to authenticated;
