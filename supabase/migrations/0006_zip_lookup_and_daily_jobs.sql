-- ZIP code coordinates (US Census ZCTA Gazetteer) and scheduled daily jobs.

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Rounded to 0.01 degree (about 0.7 mi). Loaded by the import-zips Edge Function.
create table public.zip_codes (
  zip text primary key check (zip ~ '^[0-9]{5}$'),
  lat numeric(5, 2) not null,
  lng numeric(5, 2) not null
);
alter table public.zip_codes enable row level security;
revoke all on public.zip_codes from anon, authenticated;

-- The import function refuses to run unless this is 'true'; it sets it back to 'false'.
insert into public.app_settings (key, value) values ('zip_import_open', 'true');

-- Location always comes from the ZIP code, so a runner cannot place themselves
-- somewhere else by writing coordinates directly.
create or replace function public.profiles_before_write()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  s record;
  z record;
begin
  if new.birth_date > (current_date - interval '18 years') then
    raise exception 'You must be 18 or older to use this app' using errcode = '22023';
  end if;

  if new.home_zip is null then
    new.home_lat := null;
    new.home_lng := null;
  elsif tg_op = 'INSERT' or new.home_zip is distinct from old.home_zip
        or new.home_lat is distinct from old.home_lat or new.home_lng is distinct from old.home_lng then
    select zc.lat, zc.lng into z from public.zip_codes zc where zc.zip = new.home_zip;
    if not found then
      raise exception 'We could not find that ZIP code' using errcode = '22023';
    end if;
    new.home_lat := z.lat;
    new.home_lng := z.lng;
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

-- Marks invites older than 14 days as expired (reads already treat them that way).
create function public.expire_stale_invites()
returns void
language sql security definer
set search_path = ''
as $$
  update public.invites set status = 'expired'
  where status = 'pending' and created_at <= now() - interval '14 days'
$$;

revoke execute on function public.expire_stale_invites() from public, anon, authenticated;
revoke execute on function public.rescore_all_profiles() from public, anon, authenticated;

-- Daily at 09:10 UTC (3:10 AM Central standard time, 4:10 AM daylight time).
select cron.schedule('daily-rescore', '10 9 * * *', $$select public.rescore_all_profiles()$$);
select cron.schedule('daily-expire-invites', '15 9 * * *', $$select public.expire_stale_invites()$$);
