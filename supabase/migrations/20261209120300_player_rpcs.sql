-- =============================================================================
-- Player RPCs. The app calls these directly with the user's session; each one
-- acts for auth.uid() only. They are the only way player data changes.
--
--   complete_onboarding(start_level, display_name)  starting rating, once
--   next_puzzle_for_chapter(chapter_id)              the chapter's assigned puzzle
--   start_puzzle_attempt(chapter_id)                 same, and starts the clock
--   save_puzzle_attempt(attempt_id, ...)             finishes the attempt: rating,
--                                                    coins, progress and streak
--
-- A chapter's puzzle is assigned once and stored as an open ('started')
-- puzzle_attempts row; asking again returns the same row until it is saved, so
-- a player cannot look for an easier puzzle by asking again.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- The chapter the player is on: the first chapter, in map order, of the active
-- sections that the player has not completed. Null when everything is done.
-- -----------------------------------------------------------------------------
create function private.current_chapter_id(p_user_id uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select c.id
  from public.chapters c
  join public.sections s on s.id = c.section_id
  where s.is_active
    and not exists (
      select 1 from public.player_progress pp
      where pp.user_id = p_user_id and pp.chapter_id = c.id
    )
  order by s.order_index, c.order_index
  limit 1;
$$;

-- -----------------------------------------------------------------------------
-- Puzzle choice: a random active puzzle the player has not solved, within ±150
-- of their rating; the window grows by 150 until a puzzle is found. Puzzles the
-- player has never tried come before ones they failed.
-- -----------------------------------------------------------------------------
create function private.pick_puzzle(p_user_id uuid, p_rating double precision)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  c_window_step constant integer := 150;
  c_max_window constant integer := 3500;
  v_window integer := c_window_step;
  v_puzzle_id uuid;
begin
  while v_puzzle_id is null and v_window <= c_max_window loop
    select p.id into v_puzzle_id
    from public.puzzles p
    where p.is_active
      and abs(p.rating - p_rating) <= v_window
      and not exists (
        select 1 from public.puzzle_attempts a
        where a.user_id = p_user_id and a.puzzle_id = p.id and a.status = 'completed'
      )
      -- Not already waiting on another chapter.
      and not exists (
        select 1 from public.puzzle_attempts a
        where a.user_id = p_user_id and a.puzzle_id = p.id and a.status = 'started'
      )
    order by
      exists (select 1 from public.puzzle_attempts a where a.user_id = p_user_id and a.puzzle_id = p.id),
      random()
    limit 1;

    v_window := v_window + c_window_step;
  end loop;

  return v_puzzle_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- The open attempt (assignment) for the player's chapter, created if needed.
-- A completed chapter is replayed with the puzzle that completed it; any other
-- chapter must be the player's current one.
-- -----------------------------------------------------------------------------
create function private.assign_puzzle(p_user_id uuid, p_chapter_id uuid)
returns public.puzzle_attempts
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_rating double precision;
  v_attempt public.puzzle_attempts;
  v_puzzle_id uuid;
begin
  if p_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_chapter_id is null then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  -- Serializes this player's assignments and saves.
  select pr.rating into v_rating from public.player_ratings pr where pr.user_id = p_user_id for update;
  if not found then
    raise exception 'onboarding_required' using errcode = '55000';
  end if;

  if not exists (
    select 1 from public.chapters c join public.sections s on s.id = c.section_id
    where c.id = p_chapter_id and s.is_active
  ) then
    raise exception 'chapter_not_found' using errcode = 'P0002';
  end if;

  select * into v_attempt
  from public.puzzle_attempts a
  where a.user_id = p_user_id and a.chapter_id = p_chapter_id and a.status = 'started';

  if found then
    return v_attempt;
  end if;

  select pp.puzzle_id into v_puzzle_id
  from public.player_progress pp
  where pp.user_id = p_user_id and pp.chapter_id = p_chapter_id;

  if v_puzzle_id is null then
    if p_chapter_id is distinct from private.current_chapter_id(p_user_id) then
      raise exception 'chapter_locked' using errcode = '55000';
    end if;

    v_puzzle_id := private.pick_puzzle(p_user_id, v_rating);

    if v_puzzle_id is null then
      raise exception 'no_puzzle_available' using errcode = 'P0002';
    end if;
  end if;

  insert into public.puzzle_attempts (user_id, puzzle_id, chapter_id, status)
  values (p_user_id, v_puzzle_id, p_chapter_id, 'started')
  returning * into v_attempt;

  return v_attempt;
end;
$$;

revoke all on function private.current_chapter_id(uuid) from public;
revoke all on function private.pick_puzzle(uuid, double precision) from public;
revoke all on function private.assign_puzzle(uuid, uuid) from public;

-- -----------------------------------------------------------------------------
-- complete_onboarding
-- -----------------------------------------------------------------------------
create function public.complete_onboarding(
  p_start_level public.start_level,
  p_display_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_rating public.player_ratings;
  v_display_name text := nullif(btrim(p_display_name), '');
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_start_level is null then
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
      display_name = coalesce(v_display_name, display_name)
  where id = v_user_id
  returning * into v_profile;

  insert into public.player_ratings (user_id, rating, rd, volatility)
  values (v_user_id, private.start_rating(p_start_level), 350, 0.06)
  returning * into v_rating;

  insert into public.player_streaks (user_id) values (v_user_id)
  on conflict (user_id) do nothing;

  return jsonb_build_object('profile', to_jsonb(v_profile), 'rating', to_jsonb(v_rating));
end;
$$;

-- -----------------------------------------------------------------------------
-- next_puzzle_for_chapter / start_puzzle_attempt
--
-- Both return the chapter's assignment (created on the first call). Only
-- start_puzzle_attempt starts the clock, and only once: calling it again keeps
-- the first started_at.
-- -----------------------------------------------------------------------------
create function public.next_puzzle_for_chapter(p_chapter_id uuid)
returns table (
  attempt_id uuid,
  puzzle_id uuid,
  puzzle_type public.puzzle_type,
  puzzle_rating smallint,
  start_fen text,
  setup_move text,
  moves text,
  is_final boolean,
  already_completed boolean,
  started_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user_id uuid := auth.uid();
  v_attempt public.puzzle_attempts;
begin
  v_attempt := private.assign_puzzle(v_user_id, p_chapter_id);

  return query
  select v_attempt.id, p.id, p.type, p.rating, ms.start_fen, ms.setup_move, ms.moves, c.is_final,
         exists (select 1 from public.player_progress pp where pp.user_id = v_user_id and pp.chapter_id = c.id),
         v_attempt.started_at
  from public.puzzles p
  join public.move_sequences ms on ms.id = p.move_sequence_id
  join public.chapters c on c.id = v_attempt.chapter_id
  where p.id = v_attempt.puzzle_id;
end;
$$;

create function public.start_puzzle_attempt(p_chapter_id uuid)
returns table (
  attempt_id uuid,
  puzzle_id uuid,
  puzzle_type public.puzzle_type,
  puzzle_rating smallint,
  start_fen text,
  setup_move text,
  moves text,
  is_final boolean,
  already_completed boolean,
  started_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user_id uuid := auth.uid();
  v_attempt public.puzzle_attempts;
begin
  v_attempt := private.assign_puzzle(v_user_id, p_chapter_id);

  if v_attempt.started_at is null then
    update public.puzzle_attempts a set started_at = now()
    where a.id = v_attempt.id
    returning * into v_attempt;
  end if;

  return query
  select v_attempt.id, p.id, p.type, p.rating, ms.start_fen, ms.setup_move, ms.moves, c.is_final,
         exists (select 1 from public.player_progress pp where pp.user_id = v_user_id and pp.chapter_id = c.id),
         v_attempt.started_at
  from public.puzzles p
  join public.move_sequences ms on ms.id = p.move_sequence_id
  join public.chapters c on c.id = v_attempt.chapter_id
  where p.id = v_attempt.puzzle_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- save_puzzle_attempt
--
-- Finishes a started attempt (completed, failed or abandoned).
--   * Duration: measured by the server from started_at. The app's own duration
--     is stored for checking; more than 5 s above the server's is refused.
--   * Rating (Glicko-2) changes on the player's first attempt at a puzzle only:
--     a clean solve (no wrong move, no hint) is a win, anything else a loss.
--   * Coins only on the first successful solve of the puzzle (private.puzzle_coins),
--     plus the section's final_bonus when this completes a final chapter.
--   * A completed attempt on the current chapter completes it (player_progress).
--   * The clean streak grows on a clean solve and resets on anything else, on
--     the first attempt at a puzzle only.
-- Counters are the attempt's totals as the app counted them.
-- -----------------------------------------------------------------------------
create function public.save_puzzle_attempt(
  p_attempt_id uuid,
  p_status public.attempt_status,
  p_client_duration_ms integer,
  p_correct_move_count integer,
  p_wrong_move_count integer,
  p_hint_count integer,
  p_max_correct_streak integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_count constant integer := 1000;
  c_max_duration_ms constant integer := 86400000; -- one day; longer counts as one day
  c_client_tolerance_ms constant integer := 5000;
  v_user_id uuid := auth.uid();
  v_rating public.player_ratings;
  v_streak public.player_streaks;
  v_attempt public.puzzle_attempts;
  v_duration_ms integer;
  v_puzzle_rating smallint;
  v_puzzle_rd smallint;
  v_player_moves integer;
  v_chapter public.chapters;
  v_section public.sections;
  v_chapter_done boolean;
  v_first_attempt boolean;
  v_solved_before boolean;
  v_completed boolean := p_status = 'completed';
  v_clean boolean;
  v_new record;
  v_rating_after double precision;
  v_coin_breakdown jsonb;
  v_puzzle_coins integer := 0;
  v_final_bonus integer := 0;
  v_chapter_completed boolean := false;
  v_next_chapter_id uuid;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_attempt_id is null or p_status is null or p_client_duration_ms is null
     or p_correct_move_count is null or p_wrong_move_count is null or p_hint_count is null
     or p_max_correct_streak is null then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  if p_status = 'started' then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  if least(p_client_duration_ms, p_correct_move_count, p_wrong_move_count, p_hint_count, p_max_correct_streak) < 0
     or greatest(p_correct_move_count, p_wrong_move_count, p_hint_count, p_max_correct_streak) > c_max_count then
    raise exception 'invalid_attempt_counters' using errcode = '22023';
  end if;

  -- One save per player at a time: the row lock serializes "first attempt / first solve" checks.
  select * into v_rating from public.player_ratings where user_id = v_user_id for update;
  if not found then
    raise exception 'onboarding_required' using errcode = '55000';
  end if;

  select * into v_attempt from public.puzzle_attempts where id = p_attempt_id and user_id = v_user_id for update;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;

  if v_attempt.status <> 'started' then
    raise exception 'attempt_already_finished' using errcode = '55000';
  end if;

  if v_attempt.started_at is null then
    raise exception 'attempt_not_started' using errcode = '55000';
  end if;

  v_duration_ms := least(c_max_duration_ms, floor(extract(epoch from (now() - v_attempt.started_at)) * 1000))::integer;

  if p_client_duration_ms > v_duration_ms + c_client_tolerance_ms then
    raise exception 'invalid_duration' using errcode = '22023';
  end if;

  select p.rating, p.rating_deviation, private.player_move_count(ms.moves)
  into v_puzzle_rating, v_puzzle_rd, v_player_moves
  from public.puzzles p
  join public.move_sequences ms on ms.id = p.move_sequence_id
  where p.id = v_attempt.puzzle_id;

  if p_correct_move_count > v_player_moves
     or p_max_correct_streak > p_correct_move_count
     or (v_completed and p_correct_move_count <> v_player_moves) then
    raise exception 'invalid_attempt_counters' using errcode = '22023';
  end if;

  select c.* into v_chapter from public.chapters c where c.id = v_attempt.chapter_id;
  select * into v_section from public.sections where id = v_chapter.section_id;

  if not v_section.is_active then
    raise exception 'chapter_not_found' using errcode = 'P0002';
  end if;

  v_chapter_done := exists (
    select 1 from public.player_progress where user_id = v_user_id and chapter_id = v_chapter.id
  );

  v_first_attempt := not exists (
    select 1 from public.puzzle_attempts
    where user_id = v_user_id and puzzle_id = v_attempt.puzzle_id and status <> 'started' and id <> v_attempt.id
  );
  v_solved_before := exists (
    select 1 from public.puzzle_attempts
    where user_id = v_user_id and puzzle_id = v_attempt.puzzle_id and status = 'completed'
  );

  -- A chapter is completed with a puzzle the player has not solved before (assignment guarantees it; belt and braces).
  if v_completed and not v_chapter_done and v_solved_before then
    raise exception 'puzzle_already_solved' using errcode = '55000';
  end if;

  v_clean := v_completed and p_wrong_move_count = 0 and p_hint_count = 0;

  insert into public.player_streaks (user_id) values (v_user_id) on conflict (user_id) do nothing;
  select * into v_streak from public.player_streaks where user_id = v_user_id for update;

  -- Rating
  v_rating_after := v_rating.rating;
  if v_first_attempt then
    select * into v_new
    from private.glicko2_update(
      v_rating.rating, v_rating.rd, v_rating.volatility,
      v_puzzle_rating, coalesce(v_puzzle_rd, 75),
      case when v_clean then 1 else 0 end
    );

    update public.player_ratings
    set rating = v_new.rating, rd = v_new.rd, volatility = v_new.volatility, updated_at = now()
    where user_id = v_user_id;

    v_rating_after := v_new.rating;
  end if;

  -- Coins: first successful solve of this puzzle
  if v_completed and not v_solved_before then
    v_coin_breakdown := private.puzzle_coins(
      v_puzzle_rating, v_rating.rating, v_player_moves,
      p_wrong_move_count, p_hint_count, v_duration_ms, v_streak.current_clean_streak
    );
    v_puzzle_coins := (v_coin_breakdown ->> 'coins')::integer;
  end if;

  -- Progress (and the final bonus, once per final chapter)
  if v_completed and not v_chapter_done then
    insert into public.player_progress (user_id, chapter_id, puzzle_id)
    values (v_user_id, v_chapter.id, v_attempt.puzzle_id);
    v_chapter_completed := true;

    if v_chapter.is_final then
      v_final_bonus := v_section.final_bonus;
    end if;
  end if;

  -- Streak: like the rating, only the first attempt at a puzzle counts (replays cannot build a streak)
  if v_first_attempt then
    update public.player_streaks
    set current_clean_streak = case when v_clean then current_clean_streak + 1 else 0 end,
        best_clean_streak = case when v_clean then greatest(best_clean_streak, current_clean_streak + 1) else best_clean_streak end,
        updated_at = now()
    where user_id = v_user_id
    returning * into v_streak;
  end if;

  -- Attempt and ledger
  update public.puzzle_attempts
  set status = p_status,
      finished_at = now(),
      duration_ms = v_duration_ms,
      client_duration_ms = p_client_duration_ms,
      correct_move_count = p_correct_move_count,
      wrong_move_count = p_wrong_move_count,
      hint_count = p_hint_count,
      max_correct_streak = p_max_correct_streak,
      rating_before = v_rating.rating,
      rating_after = v_rating_after,
      coins_earned = v_puzzle_coins + v_final_bonus
  where id = v_attempt.id;

  if v_puzzle_coins > 0 then
    insert into public.currency_ledger (user_id, amount, reason, attempt_id)
    values (v_user_id, v_puzzle_coins, 'puzzle', v_attempt.id);
  end if;

  if v_final_bonus > 0 then
    insert into public.currency_ledger (user_id, amount, reason, attempt_id)
    values (v_user_id, v_final_bonus, 'final_bonus', v_attempt.id);
  end if;

  v_next_chapter_id := private.current_chapter_id(v_user_id);

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'duration_ms', v_duration_ms,
    'rated', v_first_attempt,
    'rating_before', v_rating.rating,
    'rating_after', v_rating_after,
    'rating_delta', v_rating_after - v_rating.rating,
    'coins', jsonb_build_object(
      'puzzle', v_puzzle_coins,
      'final_bonus', v_final_bonus,
      'total', v_puzzle_coins + v_final_bonus,
      'breakdown', v_coin_breakdown
    ),
    'streak', jsonb_build_object(
      'current', v_streak.current_clean_streak,
      'best', v_streak.best_clean_streak
    ),
    'chapter_completed', v_chapter_completed,
    'section_completed', v_chapter_completed and v_chapter.is_final,
    'next_chapter_id', v_next_chapter_id
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Only signed-in users may call the RPCs (Supabase grants new functions to anon by default)
-- -----------------------------------------------------------------------------
revoke all on function public.complete_onboarding(public.start_level, text) from public, anon;
revoke all on function public.next_puzzle_for_chapter(uuid) from public, anon;
revoke all on function public.start_puzzle_attempt(uuid) from public, anon;
revoke all on function public.save_puzzle_attempt(
  uuid, public.attempt_status, integer, integer, integer, integer, integer
) from public, anon;

grant execute on function public.complete_onboarding(public.start_level, text) to authenticated;
grant execute on function public.next_puzzle_for_chapter(uuid) to authenticated;
grant execute on function public.start_puzzle_attempt(uuid) to authenticated;
grant execute on function public.save_puzzle_attempt(
  uuid, public.attempt_status, integer, integer, integer, integer, integer
) to authenticated;
