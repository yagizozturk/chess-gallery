-- =============================================================================
-- Puzzle player decisions (2026-12-09)
--
--   1. Rating score (Glicko-2): clean solve 1, solve with a wrong move or a
--      hint 0.5, failed 0, abandoned 0. save_puzzle_attempt returns 'clean'.
--   2. Hints: at most 2 per puzzle. The app enforces it; the server refuses more.
--   3. Idle attempts expire: a started attempt with no move for 10 minutes
--      (counted from the last move, else from started_at) becomes 'expired'.
--        * The app reports each move with record_puzzle_move (last_move_at).
--        * The next next_puzzle_for_chapter / start_puzzle_attempt for the
--          chapter marks it expired and opens a new attempt on the same puzzle;
--          start_puzzle_attempt gives it a fresh started_at.
--        * record_puzzle_move and save_puzzle_attempt refuse an idle attempt
--          with 'attempt_expired' (and write nothing).
--        * An expired attempt leaves the rating and the streak alone and does
--          not count as a try of the puzzle (the next one is still rated).
--   4. Full collection coins for every full section: currency_ledger reason
--      'full_collection' with section_id, at most once per player and section
--      (sections.full_collection_bonus, 30). The full_collection achievement is
--      still granted on the first full section, now without coins.
--   5. Coin base in the response: private.puzzle_coins returns 'base' (10), so
--      the app no longer keeps its own copy.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Columns
-- -----------------------------------------------------------------------------
alter table public.puzzle_attempts add column last_move_at timestamptz;

comment on column public.puzzle_attempts.last_move_at is
  'Last player move reported by record_puzzle_move. A started attempt idle for private.attempt_idle_limit() since this (else started_at) expires.';

alter table public.sections
  add column full_collection_bonus integer not null default 30 check (full_collection_bonus >= 0);

comment on column public.sections.full_collection_bonus is
  'Coins paid once per player when every tile of the section is open (currency_ledger reason full_collection).';

alter table public.currency_ledger
  add column section_id uuid references public.sections (id) on delete set null;

comment on column public.currency_ledger.section_id is
  'The section a full_collection payment is for (null for other reasons).';

-- Full collection is paid once per player and section.
create unique index currency_ledger_full_collection_uidx
  on public.currency_ledger (user_id, section_id) where reason = 'full_collection';
create index currency_ledger_section_id_idx on public.currency_ledger (section_id) where section_id is not null;

-- The coins move to the per-section payment.
update public.achievements set coin_reward = 0 where slug = 'full_collection';

-- -----------------------------------------------------------------------------
-- Idle attempts
-- -----------------------------------------------------------------------------
-- How long a started attempt may go without a move.
create function private.attempt_idle_limit()
returns interval
language sql
immutable
set search_path = ''
as $$
  select interval '10 minutes';
$$;

-- A started attempt whose clock runs and that has had no move for the idle limit.
create function private.attempt_is_idle(p_attempt public.puzzle_attempts)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_attempt.status = 'started'
     and p_attempt.started_at is not null
     and coalesce(p_attempt.last_move_at, p_attempt.started_at) < now() - private.attempt_idle_limit();
$$;

-- assign_puzzle as before, plus: an idle open attempt expires and the chapter gets a new
-- attempt on the same puzzle (its clock starts with start_puzzle_attempt).
create or replace function private.assign_puzzle(p_user_id uuid, p_chapter_id uuid)
returns public.puzzle_attempts
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_rating double precision;
  v_attempt public.puzzle_attempts;
  v_puzzle_id uuid;
  v_section_id uuid;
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

  select c.section_id into v_section_id
  from public.chapters c join public.sections s on s.id = c.section_id
  where c.id = p_chapter_id and s.is_active;

  if not found then
    raise exception 'chapter_not_found' using errcode = 'P0002';
  end if;

  select * into v_attempt
  from public.puzzle_attempts a
  where a.user_id = p_user_id and a.chapter_id = p_chapter_id and a.status = 'started';

  if found then
    if not private.attempt_is_idle(v_attempt) then
      return v_attempt;
    end if;

    update public.puzzle_attempts a
    set status = 'expired',
        finished_at = now(),
        duration_ms = least(86400000, floor(extract(epoch from (now() - a.started_at)) * 1000))::integer
    where a.id = v_attempt.id;

    insert into public.puzzle_attempts (user_id, puzzle_id, chapter_id, status)
    values (p_user_id, v_attempt.puzzle_id, p_chapter_id, 'started')
    returning * into v_attempt;

    return v_attempt;
  end if;

  select pp.puzzle_id into v_puzzle_id
  from public.player_progress pp
  where pp.user_id = p_user_id and pp.chapter_id = p_chapter_id;

  if v_puzzle_id is null then
    if not private.chapter_playable(p_user_id, p_chapter_id) then
      raise exception 'chapter_locked' using errcode = '55000';
    end if;

    perform private.ensure_section_state(p_user_id, v_section_id);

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

-- record_puzzle_move: the app reports each player move (right or wrong), which keeps the attempt alive.
create function public.record_puzzle_move(p_attempt_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_attempt public.puzzle_attempts;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_attempt_id is null then
    raise exception 'invalid_arguments' using errcode = '22023';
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

  if private.attempt_is_idle(v_attempt) then
    raise exception 'attempt_expired' using errcode = '55000';
  end if;

  update public.puzzle_attempts set last_move_at = now() where id = v_attempt.id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Coins: 'base' in the breakdown
-- -----------------------------------------------------------------------------
create or replace function private.puzzle_coins(
  p_puzzle_rating double precision,
  p_player_rating double precision,
  p_player_moves integer,
  p_wrong_move_count integer,
  p_hint_count integer,
  p_duration_ms integer,
  p_clean_streak integer
)
returns jsonb
language plpgsql
stable -- jsonb_build_object is stable
set search_path = ''
as $$
declare
  c_base constant integer := 10;
  v_moves double precision := greatest(p_player_moves, 1);
  v_difficulty double precision;
  v_accuracy double precision;
  v_time double precision;
  v_streak double precision;
  v_coins integer;
begin
  v_difficulty := least(1.5, greatest(0.5, 1 + (p_puzzle_rating - p_player_rating) / 400));
  v_accuracy := least(100, greatest(0,
    100
    - least(p_wrong_move_count / v_moves, 1) * 70
    - least(p_hint_count / v_moves, 1) * 50
  ));
  v_time := private.time_factor(p_duration_ms, p_puzzle_rating);
  v_streak := least(1 + 0.1 * greatest(p_clean_streak, 0), 1.5);
  -- numeric round: halves go away from zero (double precision round would go to even).
  v_coins := round((c_base * v_difficulty * v_accuracy / 100 * v_time * v_streak)::numeric)::integer;

  return jsonb_build_object(
    'coins', v_coins,
    'base', c_base,
    'difficulty', round(v_difficulty::numeric, 3),
    'accuracy', round(v_accuracy::numeric, 1),
    'time', round(v_time::numeric, 3),
    'streak', round(v_streak::numeric, 2)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- save_puzzle_attempt_impl: score 0.5, hint limit, idle attempts, expired ignored
-- (body as in 20261209140000 otherwise)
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

  -- Rating: clean solve 1, solve with help 0.5, failed or abandoned 0
  v_rating_after := v_rating.rating;
  if v_first_attempt then
    select * into v_new
    from private.glicko2_update(
      v_rating.rating, v_rating.rd, v_rating.volatility,
      v_puzzle_rating, coalesce(v_puzzle_rd, 75),
      case when v_clean then 1 when v_completed then 0.5 else 0 end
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
-- save_puzzle_attempt: full collection coins per section
--   coins.full_collection  the section's full_collection_bonus, once per section
--   coins.achievements     coins of achievements granted (full_collection: none now)
--   coins.total            includes both, as does the attempt's coins_earned
-- -----------------------------------------------------------------------------
create or replace function public.save_puzzle_attempt(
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
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
  v_section public.sections;
  v_awarded record;
  v_achievements text[] := '{}'::text[];
  v_achievement_coins integer := 0;
  v_collection_coins integer := 0;
begin
  v_result := private.save_puzzle_attempt_impl(
    p_attempt_id, p_status, p_client_duration_ms, p_correct_move_count,
    p_wrong_move_count, p_hint_count, p_max_correct_streak
  );

  if (v_result ->> 'section_completed')::boolean then
    select s.* into v_section
    from public.puzzle_attempts a
    join public.chapters c on c.id = a.chapter_id
    join public.sections s on s.id = c.section_id
    where a.id = p_attempt_id;

    if v_section.full_collection_bonus > 0 then
      insert into public.currency_ledger (user_id, amount, reason, attempt_id, section_id)
      values (v_user_id, v_section.full_collection_bonus, 'full_collection', p_attempt_id, v_section.id)
      on conflict (user_id, section_id) where reason = 'full_collection' do nothing;
      if found then
        v_collection_coins := v_section.full_collection_bonus;
      end if;
    end if;

    for v_awarded in
      with granted as (
        insert into public.player_achievements (user_id, achievement_id)
        select v_user_id, a.id from public.achievements a where a.slug = 'full_collection'
        on conflict (user_id, achievement_id) do nothing
        returning achievement_id
      )
      select a.slug, a.coin_reward from granted g join public.achievements a on a.id = g.achievement_id
    loop
      v_achievements := v_achievements || v_awarded.slug::text;
      if v_awarded.coin_reward > 0 then
        insert into public.currency_ledger (user_id, amount, reason, attempt_id)
        values (v_user_id, v_awarded.coin_reward, 'achievement', p_attempt_id);
        v_achievement_coins := v_achievement_coins + v_awarded.coin_reward;
      end if;
    end loop;

    if v_collection_coins + v_achievement_coins > 0 then
      update public.puzzle_attempts
      set coins_earned = coins_earned + v_collection_coins + v_achievement_coins
      where id = p_attempt_id;
    end if;
  end if;

  return v_result
    || jsonb_build_object('achievements', to_jsonb(v_achievements))
    || jsonb_build_object('coins', (v_result -> 'coins') || jsonb_build_object(
      'full_collection', v_collection_coins,
      'achievements', v_achievement_coins,
      'total', (v_result -> 'coins' ->> 'total')::integer + v_collection_coins + v_achievement_coins
    ));
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
revoke all on function private.attempt_idle_limit() from public;
revoke all on function private.attempt_is_idle(public.puzzle_attempts) from public;

revoke all on function public.record_puzzle_move(uuid) from public, anon;
grant execute on function public.record_puzzle_move(uuid) to authenticated;
