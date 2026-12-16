-- =============================================================================
-- Stricter rating, unlimited guesses, day streak (2026-12-16)
--
--   1. Rating score (Glicko-2): only a clean solve (no wrong move, no hint)
--      scores 1. A solve with a wrong move or a hint now scores 0, like a fail
--      or an abandon (it was 0.5, a draw, so it could raise the rating).
--   2. Guessing the painting is no longer limited: a wrong guess costs nothing
--      and the player may guess again at once (still from the first open tile
--      until the last). guesses_left stays in the JSON, always 1 while the
--      painting can be guessed; tiles_until_next_guess is 0. Existing players
--      get their guess back.
--   3. get_journey's player gets day_streak: the days in a row, Europe/Istanbul
--      (as the leaderboard's week), with at least one solved puzzle, up to today.
--      A streak whose last day is yesterday still counts until today ends.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. save_puzzle_attempt_impl: a solve with help scores 0
-- (body as in 20261209180100 otherwise)
-- -----------------------------------------------------------------------------
create or replace function private.save_puzzle_attempt_impl(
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
  c_max_hints constant integer := 2;
  c_max_duration_ms constant integer := 86400000; -- one day; longer counts as one day
  c_client_tolerance_ms constant integer := 5000;
  v_user_id uuid := auth.uid();
  v_rating public.player_ratings;
  v_streak public.player_streaks;
  v_attempt public.puzzle_attempts;
  v_tile record;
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
  v_tiles_open integer;
  v_revealed_tile integer;
  v_guess_unlocked boolean := false;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_attempt_id is null or p_status is null or p_client_duration_ms is null
     or p_correct_move_count is null or p_wrong_move_count is null or p_hint_count is null
     or p_max_correct_streak is null then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  -- 'started' and 'expired' are set by the server only.
  if p_status not in ('completed', 'failed', 'abandoned') then
    raise exception 'invalid_status' using errcode = '22023';
  end if;

  if least(p_client_duration_ms, p_correct_move_count, p_wrong_move_count, p_hint_count, p_max_correct_streak) < 0
     or greatest(p_correct_move_count, p_wrong_move_count, p_hint_count, p_max_correct_streak) > c_max_count
     or p_hint_count > c_max_hints then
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

  -- Idle too long: the next assignment expires it and restarts the puzzle.
  if private.attempt_is_idle(v_attempt) then
    raise exception 'attempt_expired' using errcode = '55000';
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

  -- Expired attempts are not tries: the puzzle is still rated on the next one.
  v_first_attempt := not exists (
    select 1 from public.puzzle_attempts
    where user_id = v_user_id and puzzle_id = v_attempt.puzzle_id
      and status not in ('started', 'expired') and id <> v_attempt.id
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

  -- Rating: clean solve 1; a solve with a wrong move or a hint, a fail or an abandon 0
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

  -- Progress: the tile opens (guess state and final bonus in private.on_tile_opened)
  if v_completed and not v_chapter_done then
    insert into public.player_progress (user_id, chapter_id, puzzle_id)
    values (v_user_id, v_chapter.id, v_attempt.puzzle_id);
    v_chapter_completed := true;

    select * into v_tile from private.on_tile_opened(v_user_id, v_section, v_chapter);
    v_tiles_open := v_tile.tiles_open;
    v_revealed_tile := v_tile.revealed_tile_index;
    v_guess_unlocked := v_tile.guess_unlocked;
    v_final_bonus := v_tile.final_bonus;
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

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'duration_ms', v_duration_ms,
    'clean', v_clean,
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
    'section_completed', v_chapter_completed and v_tiles_open = v_section.grid_rows * v_section.grid_cols,
    'revealed_tile_index', v_revealed_tile,
    'guess_unlocked', v_guess_unlocked,
    'next_chapter_id', private.next_chapter_id(v_user_id, v_chapter.id)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. guess_painting_impl: no guess limit
-- (body as in 20261209130100 otherwise; the public wrapper is 20261209170000)
-- -----------------------------------------------------------------------------
create or replace function private.guess_painting_impl(p_section_id uuid, p_text text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_section public.sections;
  v_state public.player_section_state;
  v_total integer;
  v_tiles_open integer;
  v_closed integer;
  v_is_correct boolean;
  v_guess_id uuid;
  v_bonus integer := 0;
  v_achievement_coins integer := 0;
  v_achievements text[] := '{}'::text[];
  v_awarded record;
  v_achievement record;
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_section_id is null or p_text is null or btrim(p_text) = '' then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  if char_length(p_text) > 200 then
    raise exception 'guess_too_long' using errcode = '22023';
  end if;

  if not exists (select 1 from public.profiles where id = v_user_id) then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  select * into v_section from public.sections where id = p_section_id and is_active;
  if not found then
    raise exception 'section_not_found' using errcode = 'P0002';
  end if;

  if not private.section_unlocked(v_user_id, p_section_id) then
    raise exception 'section_locked' using errcode = '55000';
  end if;

  -- Locks the state row: one guess at a time, and no race with save_puzzle_attempt.
  v_state := private.ensure_section_state(v_user_id, p_section_id);

  if v_state.guessed_correctly then
    raise exception 'already_guessed' using errcode = '55000';
  end if;

  v_total := v_section.grid_rows * v_section.grid_cols;
  v_tiles_open := private.section_tiles_open(v_user_id, p_section_id);

  if v_tiles_open = 0 then
    raise exception 'no_tiles_open' using errcode = '55000';
  end if;

  if v_tiles_open >= v_total then
    raise exception 'painting_already_revealed' using errcode = '55000';
  end if;

  v_is_correct := private.guess_matches_painting(v_section.painting_id, p_text);

  insert into public.guess_attempts (user_id, section_id, input_text, normalized_text, is_correct, tiles_open)
  values (v_user_id, p_section_id, p_text, private.normalize_answer(p_text), v_is_correct, v_tiles_open)
  returning id into v_guess_id;

  if v_is_correct then
    v_closed := v_total - v_tiles_open;

    update public.player_section_state
    set guessed_correctly = true, guessed_at = now()
    where user_id = v_user_id and section_id = p_section_id;

    v_bonus := v_section.guess_bonus_per_tile * v_closed;
    if v_bonus > 0 then
      insert into public.currency_ledger (user_id, amount, reason, guess_attempt_id)
      values (v_user_id, v_bonus, 'guess_bonus', v_guess_id);
    end if;

    for v_awarded in
      insert into public.player_achievements (user_id, achievement_id)
      select v_user_id, a.id
      from public.achievements a
      where a.slug = 'painting_guessed'
         or (a.slug = 'sharp_eye' and v_closed::numeric / v_total >= 0.75)
      on conflict (user_id, achievement_id) do nothing
      returning achievement_id
    loop
      select a.slug, a.coin_reward into v_achievement
      from public.achievements a where a.id = v_awarded.achievement_id;

      v_achievements := v_achievements || v_achievement.slug::text;

      if v_achievement.coin_reward > 0 then
        insert into public.currency_ledger (user_id, amount, reason, guess_attempt_id)
        values (v_user_id, v_achievement.coin_reward, 'achievement', v_guess_id);
        v_achievement_coins := v_achievement_coins + v_achievement.coin_reward;
      end if;
    end loop;
    v_achievements := array(select x from unnest(v_achievements) as x order by x);
  end if;
  -- A wrong guess costs nothing: the player may guess again at once.

  v_result := private.section_state_json(v_user_id, p_section_id);

  return jsonb_build_object(
    'is_correct', v_is_correct,
    'coins', v_bonus + v_achievement_coins,
    'guess_bonus', v_bonus,
    'achievements', to_jsonb(v_achievements),
    'guesses_left', v_result -> 'guesses_left',
    'tiles_until_next_guess', v_result -> 'tiles_until_next_guess',
    'painting', case when v_is_correct then v_result -> 'painting' end,
    'next_chapter_id', private.current_chapter_id(v_user_id)
  );
end;
$$;

update public.player_section_state set guesses_left = 1 where guesses_left = 0;

-- -----------------------------------------------------------------------------
-- 3. Day streak
-- -----------------------------------------------------------------------------
create function private.day_streak(p_user_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  with days as (
    select distinct (a.finished_at at time zone 'Europe/Istanbul')::date as day
    from public.puzzle_attempts a
    where a.user_id = p_user_id and a.status = 'completed' and a.finished_at is not null
  ),
  runs as (
    -- Days in a row share day - row number.
    select day, day - (row_number() over (order by day))::integer as run
    from days
  ),
  last_run as (
    select run, max(day) as last_day, count(*)::integer as length
    from runs
    group by run
    order by max(day) desc
    limit 1
  )
  select coalesce((
    select length from last_run
    where last_day >= (now() at time zone 'Europe/Istanbul')::date - 1
  ), 0);
$$;

revoke all on function private.day_streak(uuid) from public, anon, authenticated;

-- get_journey: + player.day_streak (body as in 20261213120000 otherwise).
create or replace function public.get_journey(p_locale text default 'en')
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  -- Checks the caller (not_authenticated, profile_not_found).
  v_journey jsonb := private.journey_json();
  v_user_id uuid := auth.uid();
begin
  return v_journey || jsonb_build_object(
    'sections', coalesce((
      select jsonb_agg(
        s
        || private.section_map_progress(v_user_id, (s ->> 'section_id')::uuid, s ->> 'status' <> 'locked')
        || jsonb_build_object(
          'painting', private.localize_painting(s -> 'painting', p_locale),
          'decorations', coalesce((
            select jsonb_agg(jsonb_build_object('bend', d.bend, 'kind', d.kind, 'path', d.storage_path) order by d.bend)
            from public.section_decorations d
            where d.section_id = (s ->> 'section_id')::uuid
          ), '[]'::jsonb),
          'gate', (
            select jsonb_build_object('kind', g.kind, 'path', g.storage_path, 'aspect', g.aspect)
            from public.section_gates g
            where g.section_id = (s ->> 'section_id')::uuid
          ))
        order by ord)
      from jsonb_array_elements(v_journey -> 'sections') with ordinality as e (s, ord)
    ), '[]'::jsonb),
    'player', jsonb_build_object(
      -- The same sum as leaderboard_all_time.
      'coins', (select coalesce(sum(l.amount), 0)::bigint from public.currency_ledger l where l.user_id = v_user_id),
      'clean_streak', coalesce((select st.current_clean_streak from public.player_streaks st where st.user_id = v_user_id), 0),
      'day_streak', private.day_streak(v_user_id)
    )
  );
end;
$$;
