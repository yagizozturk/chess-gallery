-- =============================================================================
-- Learn the Basics (specs/038-learn-the-basics)
--
-- The lessons for players who are new to chess live in the app: no lesson, step or painting of them is here.
-- The server knows two things about them.
--
--   1. complete_onboarding(..., p_new_to_chess): a beginner who starts at 600 instead of 800.
--   2. player_basics: the player finished the lessons, or skipped them. Nothing else, and only once it is over.
--   3. record_basics: the app reports it, later if there was no connection.
-- Lessons never touch brushes, ratings, titles or streaks.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Onboarding. The old signature goes, or a call with two arguments (App Store 1.0) would fit both; with
-- the new argument's default that call works as before. Body as in 20261214130000 otherwise.
-- -----------------------------------------------------------------------------
drop function public.complete_onboarding(public.start_level, text);

create function public.complete_onboarding(
  p_start_level public.start_level,
  p_display_name text default null,
  p_new_to_chess boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- "New to chess": under every beginner, until the lessons are over and real puzzles move it.
  c_new_to_chess_rating constant double precision := 600;
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_rating public.player_ratings;
  v_display_name text := nullif(btrim(p_display_name), '');
  v_new_to_chess boolean := coalesce(p_new_to_chess, false);
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_start_level is null or (v_new_to_chess and p_start_level <> 'beginner') then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  if char_length(v_display_name) > 40 then
    raise exception 'display_name_too_long' using errcode = '22023';
  end if;

  select * into v_profile from public.profiles where id = v_user_id for update;

  if not found then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  if v_profile.start_level is not null then
    raise exception 'onboarding_already_completed' using errcode = '55000';
  end if;

  update public.profiles
  set start_level = p_start_level,
      display_name = coalesce(display_name, private.unique_display_name(v_display_name, v_user_id))
  where id = v_user_id
  returning * into v_profile;

  insert into public.player_ratings (user_id, rating, rd, volatility)
  values (
    v_user_id,
    case when v_new_to_chess then c_new_to_chess_rating else private.start_rating(p_start_level) end,
    350,
    0.06
  )
  returning * into v_rating;

  insert into public.player_streaks (user_id) values (v_user_id)
  on conflict (user_id) do nothing;

  return jsonb_build_object('profile', to_jsonb(v_profile), 'rating', to_jsonb(v_rating));
end;
$$;

revoke all on function public.complete_onboarding(public.start_level, text, boolean) from public, anon;
grant execute on function public.complete_onboarding(public.start_level, text, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. How the lessons ended
-- -----------------------------------------------------------------------------
create type public.basics_status as enum ('finished', 'skipped');

create table public.player_basics (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status public.basics_status not null,
  recorded_at timestamptz not null default now()
);

comment on table public.player_basics is
  'Learn the Basics (specs/038-learn-the-basics): the player finished the lessons or skipped them. No row: never offered, or not over yet; how far the player is stays on the phone.';

alter table public.player_basics enable row level security;
revoke all on table public.player_basics from anon, authenticated;
grant select on table public.player_basics to authenticated;

create policy player_basics_select_own on public.player_basics
for select to authenticated using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 3. The app reports it. Two phones may report in any order: finished stays finished.
-- -----------------------------------------------------------------------------
create function public.record_basics(p_status public.basics_status)
returns public.basics_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_status public.basics_status;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_status is null then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  insert into public.player_basics as known (user_id, status)
  values (v_user_id, p_status)
  on conflict (user_id) do update
    set status = excluded.status, recorded_at = now()
    where known.status = 'skipped' and excluded.status = 'finished';

  select b.status into v_status from public.player_basics b where b.user_id = v_user_id;
  return v_status;
end;
$$;

revoke all on function public.record_basics(public.basics_status) from public, anon;
grant execute on function public.record_basics(public.basics_status) to authenticated;
