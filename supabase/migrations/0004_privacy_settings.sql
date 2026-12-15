-- Per-user privacy settings, and one-way invite filters.
--
-- "Receive invites from" (accept_invites_from) now decides only who can see and invite
-- this runner. Who a runner sees on their own board is a separate, viewer-side filter
-- passed to board(p_genders).

create type public.name_format as enum ('first_last_initial', 'initials');

alter table public.profiles
  add column last_initial text check (last_initial ~ '^[A-Za-z]$'),
  -- Public (signed-out) board shows race date and goal time only, never the race name.
  add column show_on_public_board boolean not null default true,
  -- How the sender's name appears on a pending invite.
  add column invite_name_format public.name_format not null default 'first_last_initial',
  add column share_schedule_with_invites boolean not null default true,
  -- What connections (accepted invites) and crew members can see.
  add column share_age_with_connections boolean not null default true,
  add column share_schedule_with_connections boolean not null default true;

create function public.display_name(p_first text, p_last_initial text, p_format public.name_format)
returns text
language sql immutable
set search_path = ''
as $$
  select case
    when p_format = 'initials'
      then upper(left(p_first, 1)) || '.' || coalesce(' ' || upper(p_last_initial) || '.', '')
    else p_first || coalesce(' ' || upper(p_last_initial) || '.', '')
  end
$$;

-- Can the viewer see this runner and invite them? Only the target's "receive invites
-- from" setting and blocks (either way) decide. The viewer's own setting does not.
create function public.can_invite(viewer uuid, target uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select viewer <> target
    and not exists (
      select 1 from public.blocks
      where (blocker_id = viewer and blocked_id = target)
         or (blocker_id = target and blocked_id = viewer))
    and exists (
      select 1 from public.profiles pv, public.profiles pt
      where pv.id = viewer and pt.id = target
        and pv.gender = any (pt.accept_invites_from))
$$;

-- Public board: race date and goal time only, for runners who stay listed.
drop function public.public_board();
create function public.public_board()
returns table (race_date date, goal_time_s integer)
language sql stable security definer
set search_path = ''
as $$
  select g.race_date, g.goal_time_s
  from public.goals g
  join public.profiles p on p.id = g.user_id
  where g.status = 'active'
    and g.race_date >= current_date
    and not g.moderation_hidden
    and p.show_on_public_board
    and public.is_matchable(g.user_id)
  order by g.race_date, g.goal_time_s
  limit 500
$$;

-- Signed-in board: no age bracket; optional viewer-side gender filter.
drop function public.board(boolean, boolean);
create function public.board(
  p_local_first boolean default true,
  p_matches_only boolean default false,
  p_genders public.gender_option[] default null
)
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
    select o.id, o.gender, o.status, o.current_score, o.score_source,
      coalesce(ts.easy_pace_min_s, public.typical_easy_pace(o.current_score) - 20) as easy_lo,
      coalesce(ts.easy_pace_max_s, public.typical_easy_pace(o.current_score) + 20) as easy_hi,
      case when ts.show_on_board then public.schedule_json(o.id) end as schedule,
      public.distance_mi(me.home_lat, me.home_lng, o.home_lat, o.home_lng) as dist,
      least(me.radius_mi, o.radius_mi) as max_local,
      (me.open_to_virtual and o.open_to_virtual) as both_virtual
    from me
    join public.profiles o on o.id <> me.id
    left join public.training_schedules ts on ts.user_id = o.id
    where public.is_matchable(o.id)
      and public.can_invite(me.id, o.id)
      and (p_genders is null or o.gender = any (p_genders))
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
    s.gender, public.distance_band(s.dist),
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

create or replace function public.send_invite(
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
     or not public.can_invite(me, target)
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

create or replace function public.respond_to_invite(p_invite uuid, p_accept boolean)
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
    and public.can_invite(i.from_user, i.to_user);
  if not found then
    raise exception 'This invite is no longer open' using errcode = '22023';
  end if;
end;
$$;

-- Recipient sees: the sender's name in their chosen format, age bracket, gender,
-- fitness score, goals, note, and schedule if the sender shares it with invites.
drop function public.received_invites();
create function public.received_invites()
returns table (
  invite_id uuid,
  sent_at timestamptz,
  display_name text,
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
  select i.id, i.created_at,
    public.display_name(p.first_name, p.last_initial, p.invite_name_format),
    public.age_bracket(p.birth_date), p.gender,
    p.current_score, p.score_source = 'estimate',
    case when fg.id is not null then jsonb_build_object(
      'race_name', fg.race_name, 'race_date', fg.race_date,
      'distance_km', fg.distance_km, 'goal_time_s', fg.goal_time_s) end,
    case when tg.id is not null then jsonb_build_object(
      'race_name', tg.race_name, 'race_date', tg.race_date) end,
    i.message,
    case when p.share_schedule_with_invites then public.schedule_json(p.id) end
  from public.invites i
  join public.profiles p on p.id = i.from_user
  left join public.goals fg on fg.id = i.from_goal
  left join public.goals tg on tg.id = i.to_goal
  where i.to_user = (select auth.uid())
    and i.status = 'pending'
    and i.created_at > now() - interval '14 days'
    and public.can_invite(i.from_user, i.to_user)
  order by i.created_at desc
$$;

-- Sender sees nothing about the recipient until acceptance; then whatever the
-- recipient shares with connections.
drop function public.sent_invites();
create function public.sent_invites()
returns table (
  invite_id uuid,
  sent_at timestamptz,
  status text,
  target jsonb,
  display_name text,
  age_bracket text,
  schedule jsonb,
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
    case when i.status = 'accepted'
      then public.display_name(p.first_name, p.last_initial, 'first_last_initial') end,
    case when i.status = 'accepted' and p.share_age_with_connections
      then public.age_bracket(p.birth_date) end,
    case when i.status = 'accepted' and p.share_schedule_with_connections
      then public.schedule_json(p.id) end,
    case when i.status = 'accepted' then public.contacts_json(p.id) end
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

drop function public.connections();
create function public.connections()
returns table (
  connection_id uuid,
  connected_at timestamptz,
  display_name text,
  age_bracket text,
  schedule jsonb,
  contacts jsonb
)
language sql stable security definer
set search_path = ''
as $$
  select i.id, i.responded_at,
    public.display_name(p.first_name, p.last_initial, 'first_last_initial'),
    case when p.share_age_with_connections then public.age_bracket(p.birth_date) end,
    case when p.share_schedule_with_connections then public.schedule_json(p.id) end,
    public.contacts_json(p.id)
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

drop function public.can_connect(uuid, uuid);

-- Function access: close everything, reopen the app's API.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.vo2_at_speed(numeric) to anon, authenticated;
grant execute on function public.fitness_score(numeric, numeric) to anon, authenticated;
grant execute on function public.threshold_score(numeric) to anon, authenticated;

grant execute on function public.public_board() to anon, authenticated;
grant execute on function public.board(boolean, boolean, public.gender_option[]) to authenticated;
grant execute on function public.send_invite(uuid, uuid, uuid, text) to authenticated;
grant execute on function public.respond_to_invite(uuid, boolean) to authenticated;
grant execute on function public.received_invites() to authenticated;
grant execute on function public.sent_invites() to authenticated;
grant execute on function public.connections() to authenticated;
grant execute on function public.block_runner(uuid, uuid, uuid) to authenticated;
grant execute on function public.file_report(text, uuid, uuid, uuid) to authenticated;
