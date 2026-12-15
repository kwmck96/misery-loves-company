-- Signed-out board: race date, distance category and goal time. Never the race name.

create function public.distance_label(km numeric)
returns text
language sql immutable
set search_path = ''
as $$
  select case
    when km between 4.9 and 5.1 then '5K'
    when km between 9.9 and 10.1 then '10K'
    when km between 21.0 and 21.2 then 'Half marathon'
    when km between 42.1 and 42.3 then 'Marathon'
    -- Other distances are rounded so an unusual race is harder to pick out.
    else 'About ' || round(km)::text || ' km'
  end
$$;

drop function public.public_board();
create function public.public_board()
returns table (race_date date, distance text, goal_time_s integer)
language sql stable security definer
set search_path = ''
as $$
  select g.race_date, public.distance_label(g.distance_km), g.goal_time_s
  from public.goals g
  join public.profiles p on p.id = g.user_id
  where g.status = 'active'
    and g.race_date >= current_date
    and not g.moderation_hidden
    and p.show_on_public_board
    and public.is_matchable(g.user_id)
  order by g.race_date, g.distance_km, g.goal_time_s
  limit 500
$$;

revoke execute on function public.distance_label(numeric) from public, anon, authenticated;
revoke execute on function public.public_board() from public;
grant execute on function public.public_board() to anon, authenticated;
