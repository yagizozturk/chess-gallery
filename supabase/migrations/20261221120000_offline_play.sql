-- =============================================================================
-- Offline play (specs/030-offline-play)
--
--   1. app_config: tunable numbers (offline_pack_min_steps …), read by private.config_int.
--   2. Offline packs: get_offline_pack() reserves the puzzles of the next steps (at least
--      offline_pack_min_steps, always to the end of a painting) and returns them with signed URLs of
--      every tile and the full image of the pack's paintings. A reservation is the usual open
--      assignment (puzzle_attempts 'started', started_at null): online play of the step gets the same
--      puzzle, pick_puzzle never hands it to another step.
--   3. assign_puzzle refuses a reserved step that is not playable yet (a reservation cannot skip ahead).
--   4. The save logic is shared: save_puzzle_attempt_impl's body moves to private.finish_attempt and
--      the public wrapper's ending (full collection, achievements, day streak) to
--      private.attempt_saved_extras. save_puzzle_attempt and sync_offline_attempts both call them.
--   5. sync_offline_attempts(p_attempts): the app's queue of offline attempts, in order. Idempotent by
--      client_attempt_id; a step already completed is 'played_elsewhere' (the first sync wins). The
--      duration comes from the app, at most offline_attempt_max_ms. An attempt whose move times do not
--      add up, or whose clock falls outside the window (ahead of the server, before the pack, before
--      the last accepted offline solve; offline_clock_tolerance_seconds), opens its tile and is rated
--      but earns no coins (offline_issue). At most as many solves per call as the last pack had steps.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. app_config
-- -----------------------------------------------------------------------------
create table public.app_config (
  key text primary key check (key ~ '^[a-z0-9_]+$'),
  value jsonb not null,
  description text
);

alter table public.app_config enable row level security;
revoke all on table public.app_config from anon, authenticated;
-- No grant, no policy: the values reach the app through the RPCs that use them.

comment on table public.app_config is 'Tunable numbers of the game rules, read by private.config_int. Edit with SQL; no deploy needed.';

insert into public.app_config (key, value, description) values
  ('offline_pack_min_steps', '20', 'An offline pack has at least this many steps, then runs to the end of that painting.'),
  ('offline_rating_low', '-100', 'The first new puzzle of a pack aims at rating + this.'),
  ('offline_rating_high', '150', 'The last new puzzle of a pack aims at rating + this (easy to hard in between).'),
  ('offline_attempt_max_ms', '600000', 'An offline attempt counts at most this long (10 minutes).'),
  ('offline_clock_tolerance_seconds', '120', 'Slack of the clock window of an offline solve.'),
  ('offline_min_move_gap_ms', '250', 'Player moves closer than this (or a first move sooner) are impossible: the app waits at least 300 ms.'),
  ('offline_end_tolerance_ms', '10000', 'A solve is saved at most this long after its last move.');

-- An integer from app_config, else the default.
create function private.config_int(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (c.value #>> '{}')::integer from public.app_config c where c.key = p_key), p_default);
$$;

-- -----------------------------------------------------------------------------
-- 2. Packs and the attempt's offline columns
-- -----------------------------------------------------------------------------
create table public.offline_packs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  min_steps integer not null check (min_steps >= 1),
  step_count integer not null default 0 check (step_count >= 0)
);

create index offline_packs_user_created_idx on public.offline_packs (user_id, created_at desc);

create table public.offline_pack_items (
  pack_id uuid not null references public.offline_packs (id) on delete cascade,
  step_index integer not null check (step_index >= 0),
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  puzzle_id uuid not null references public.puzzles (id) on delete cascade,
  -- The rating the puzzle was picked for; null when the step kept a puzzle reserved before.
  target_rating integer,
  primary key (pack_id, step_index),
  unique (pack_id, chapter_id)
);

create index offline_pack_items_chapter_id_idx on public.offline_pack_items (chapter_id);
create index offline_pack_items_puzzle_id_idx on public.offline_pack_items (puzzle_id);

alter table public.offline_packs enable row level security;
alter table public.offline_pack_items enable row level security;
revoke all on table public.offline_packs from anon, authenticated;
revoke all on table public.offline_pack_items from anon, authenticated;

comment on table public.offline_packs is 'Steps handed to the app for offline play (get_offline_pack). created_at bounds the clock of its solves.';

alter table public.puzzle_attempts
  add column client_attempt_id uuid,
  add column offline_pack_id uuid references public.offline_packs (id) on delete set null,
  add column move_offsets_ms integer[],
  add column offline_issue text check (offline_issue in ('clock', 'moves', 'speed'));

create unique index puzzle_attempts_client_attempt_uidx
  on public.puzzle_attempts (user_id, client_attempt_id) where client_attempt_id is not null;
create index puzzle_attempts_offline_pack_id_idx on public.puzzle_attempts (offline_pack_id) where offline_pack_id is not null;

comment on column public.puzzle_attempts.client_attempt_id is 'Offline attempts: the id the app gave it, so a resent attempt is processed once.';
comment on column public.puzzle_attempts.move_offsets_ms is 'Offline attempts: each player move, in ms from the attempt''s start.';
comment on column public.puzzle_attempts.offline_issue is 'Offline attempts that did not add up (clock, moves, speed): rated, tile opened, no coins.';

-- -----------------------------------------------------------------------------
-- 3. assign_puzzle: a reserved step must still be playable (body as in 20261209180100 otherwise)
-- -----------------------------------------------------------------------------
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
  v_chapter_done boolean;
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

  v_chapter_done := exists (
    select 1 from public.player_progress pp where pp.user_id = p_user_id and pp.chapter_id = p_chapter_id
  );

  select * into v_attempt
  from public.puzzle_attempts a
  where a.user_id = p_user_id and a.chapter_id = p_chapter_id and a.status = 'started';

  if found then
    -- An offline pack reserves steps ahead: they open only in turn.
    if not v_chapter_done and not private.chapter_playable(p_user_id, p_chapter_id) then
      raise exception 'chapter_locked' using errcode = '55000';
    end if;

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

-- -----------------------------------------------------------------------------
-- 4. Shared save logic
-- -----------------------------------------------------------------------------
-- The counters an attempt may report (both paths).
create function private.check_attempt_input(
  p_status public.attempt_status,
  p_client_duration_ms integer,
  p_correct_move_count integer,
  p_wrong_move_count integer,
  p_hint_count integer,
  p_max_correct_streak integer
)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  c_max_count constant integer := 1000;
  c_max_hints constant integer := 2;
begin
  if p_status is null or p_client_duration_ms is null or p_correct_move_count is null or p_wrong_move_count is null
     or p_hint_count is null or p_max_correct_streak is null then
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
end;
$$;

-- Finishes a started attempt: rating, coins, tile, streak, ledger (the body of save_puzzle_attempt_impl
-- as in 20261216120000). The caller has checked the attempt's clock and passes the duration and the
-- moment it ended. p_pay_coins false: everything as usual but no coins (an offline attempt that does
-- not add up).
create function private.finish_attempt(
  p_user_id uuid,
  p_attempt_id uuid,
  p_status public.attempt_status,
  p_duration_ms integer,
  p_client_duration_ms integer,
  p_finished_at timestamptz,
  p_correct_move_count integer,
  p_wrong_move_count integer,
  p_hint_count integer,
  p_max_correct_streak integer,
  p_pay_coins boolean
)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_rating public.player_ratings;
  v_streak public.player_streaks;
  v_attempt public.puzzle_attempts;
  v_tile record;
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
  if p_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_attempt_id is null or p_duration_ms is null or p_duration_ms < 0 or p_finished_at is null or p_pay_coins is null then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  perform private.check_attempt_input(
    p_status, p_client_duration_ms, p_correct_move_count, p_wrong_move_count, p_hint_count, p_max_correct_streak
  );

  -- One save per player at a time: the row lock serializes "first attempt / first solve" checks.
  select * into v_rating from public.player_ratings where user_id = p_user_id for update;
  if not found then
    raise exception 'onboarding_required' using errcode = '55000';
  end if;

  select * into v_attempt from public.puzzle_attempts where id = p_attempt_id and user_id = p_user_id for update;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;

  if v_attempt.status <> 'started' then
    raise exception 'attempt_already_finished' using errcode = '55000';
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
    select 1 from public.player_progress where user_id = p_user_id and chapter_id = v_chapter.id
  );

  -- Expired attempts are not tries: the puzzle is still rated on the next one.
  v_first_attempt := not exists (
    select 1 from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id
      and status not in ('started', 'expired') and id <> v_attempt.id
  );
  v_solved_before := exists (
    select 1 from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id and status = 'completed'
  );

  -- A chapter is completed with a puzzle the player has not solved before (assignment guarantees it; belt and braces).
  if v_completed and not v_chapter_done and v_solved_before then
    raise exception 'puzzle_already_solved' using errcode = '55000';
  end if;

  v_clean := v_completed and p_wrong_move_count = 0 and p_hint_count = 0;

  insert into public.player_streaks (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into v_streak from public.player_streaks where user_id = p_user_id for update;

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
    where user_id = p_user_id;

    v_rating_after := v_new.rating;
  end if;

  -- Coins: first successful solve of this puzzle
  if v_completed and not v_solved_before and p_pay_coins then
    v_coin_breakdown := private.puzzle_coins(
      v_puzzle_rating, v_rating.rating, v_player_moves,
      p_wrong_move_count, p_hint_count, p_duration_ms, v_streak.current_clean_streak
    );
    v_puzzle_coins := (v_coin_breakdown ->> 'coins')::integer;
  end if;

  -- Progress: the tile opens (guess state and final bonus in private.on_tile_opened)
  if v_completed and not v_chapter_done then
    insert into public.player_progress (user_id, chapter_id, puzzle_id, completed_at)
    values (p_user_id, v_chapter.id, v_attempt.puzzle_id, p_finished_at);
    v_chapter_completed := true;

    select * into v_tile from private.on_tile_opened(p_user_id, v_section, v_chapter);
    v_tiles_open := v_tile.tiles_open;
    v_revealed_tile := v_tile.revealed_tile_index;
    v_guess_unlocked := v_tile.guess_unlocked;
    v_final_bonus := case when p_pay_coins then v_tile.final_bonus else 0 end;
  end if;

  -- Streak: like the rating, only the first attempt at a puzzle counts (replays cannot build a streak)
  if v_first_attempt then
    update public.player_streaks
    set current_clean_streak = case when v_clean then current_clean_streak + 1 else 0 end,
        best_clean_streak = case when v_clean then greatest(best_clean_streak, current_clean_streak + 1) else best_clean_streak end,
        updated_at = now()
    where user_id = p_user_id
    returning * into v_streak;
  end if;

  -- Attempt and ledger
  update public.puzzle_attempts
  set status = p_status,
      finished_at = p_finished_at,
      duration_ms = p_duration_ms,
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
    values (p_user_id, v_puzzle_coins, 'puzzle', v_attempt.id);
  end if;

  if v_final_bonus > 0 then
    insert into public.currency_ledger (user_id, amount, reason, attempt_id)
    values (p_user_id, v_final_bonus, 'final_bonus', v_attempt.id);
  end if;

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'duration_ms', p_duration_ms,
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
    'next_chapter_id', private.next_chapter_id(p_user_id, v_chapter.id)
  );
end;
$$;

-- The online save: the server's clock decides the duration, then the shared logic.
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
  c_max_duration_ms constant integer := 86400000; -- one day; longer counts as one day
  c_client_tolerance_ms constant integer := 5000;
  v_user_id uuid := auth.uid();
  v_attempt public.puzzle_attempts;
  v_duration_ms integer;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_attempt_id is null then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  perform private.check_attempt_input(
    p_status, p_client_duration_ms, p_correct_move_count, p_wrong_move_count, p_hint_count, p_max_correct_streak
  );

  perform 1 from public.player_ratings where user_id = v_user_id for update;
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

  return private.finish_attempt(
    v_user_id, p_attempt_id, p_status, v_duration_ms, p_client_duration_ms, now(),
    p_correct_move_count, p_wrong_move_count, p_hint_count, p_max_correct_streak, true
  );
end;
$$;

-- After a finished attempt (the ending of save_puzzle_attempt as in 20261217130000): the full collection
-- coins and achievement once the section is complete, and the day streak of a solve. "Today" of the day
-- streak is the day the attempt finished (now for an online save). p_pay_coins false: the achievement is
-- still granted, no coins.
create function private.attempt_saved_extras(p_user_id uuid, p_attempt_id uuid, p_result jsonb, p_pay_coins boolean)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_section public.sections;
  v_awarded record;
  v_achievements text[] := '{}'::text[];
  v_achievement_coins integer := 0;
  v_collection_coins integer := 0;
  v_day_streak jsonb := null;
  v_attempt public.puzzle_attempts;
begin
  if (p_result ->> 'section_completed')::boolean then
    select s.* into v_section
    from public.puzzle_attempts a
    join public.chapters c on c.id = a.chapter_id
    join public.sections s on s.id = c.section_id
    where a.id = p_attempt_id;

    if v_section.full_collection_bonus > 0 and p_pay_coins then
      insert into public.currency_ledger (user_id, amount, reason, attempt_id, section_id)
      values (p_user_id, v_section.full_collection_bonus, 'full_collection', p_attempt_id, v_section.id)
      on conflict (user_id, section_id) where reason = 'full_collection' do nothing;
      if found then
        v_collection_coins := v_section.full_collection_bonus;
      end if;
    end if;

    for v_awarded in
      with granted as (
        insert into public.player_achievements (user_id, achievement_id)
        select p_user_id, a.id from public.achievements a where a.slug = 'full_collection'
        on conflict (user_id, achievement_id) do nothing
        returning achievement_id
      )
      select a.slug, a.coin_reward from granted g join public.achievements a on a.id = g.achievement_id
    loop
      v_achievements := v_achievements || v_awarded.slug::text;
      if v_awarded.coin_reward > 0 and p_pay_coins then
        insert into public.currency_ledger (user_id, amount, reason, attempt_id)
        values (p_user_id, v_awarded.coin_reward, 'achievement', p_attempt_id);
        v_achievement_coins := v_achievement_coins + v_awarded.coin_reward;
      end if;
    end loop;

    if v_collection_coins + v_achievement_coins > 0 then
      update public.puzzle_attempts
      set coins_earned = coins_earned + v_collection_coins + v_achievement_coins
      where id = p_attempt_id;
    end if;
  end if;

  -- The attempt as the save left it: only a solve counts for the day streak.
  select * into v_attempt from public.puzzle_attempts a where a.id = p_attempt_id;
  if v_attempt.status = 'completed' then
    v_day_streak := jsonb_build_object(
      'count', private.day_streak(p_user_id),
      'first_today', not exists (
        select 1 from public.puzzle_attempts a
        where a.user_id = p_user_id and a.id <> p_attempt_id and a.status = 'completed'
          and a.finished_at is not null
          and (a.finished_at at time zone 'Europe/Istanbul')::date = (v_attempt.finished_at at time zone 'Europe/Istanbul')::date
      )
    ) || private.day_streak_week(p_user_id);
  end if;

  return p_result
    || jsonb_build_object('achievements', to_jsonb(v_achievements))
    || jsonb_build_object('day_streak', v_day_streak)
    || jsonb_build_object('coins', (p_result -> 'coins') || jsonb_build_object(
      'full_collection', v_collection_coins,
      'achievements', v_achievement_coins,
      'total', (p_result -> 'coins' ->> 'total')::integer + v_collection_coins + v_achievement_coins
    ));
end;
$$;

-- save_puzzle_attempt: the online save, then the shared ending.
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
  v_result jsonb;
begin
  v_result := private.save_puzzle_attempt_impl(
    p_attempt_id, p_status, p_client_duration_ms, p_correct_move_count,
    p_wrong_move_count, p_hint_count, p_max_correct_streak
  );
  return private.attempt_saved_extras(auth.uid(), p_attempt_id, v_result, true);
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. The pack
-- -----------------------------------------------------------------------------
-- The pack's steps: from the player's current step, the unsolved steps in map order, whole paintings,
-- until at least p_min_steps (the painting reaching it is taken to its end).
create function private.pack_chapters(p_user_id uuid, p_min_steps integer)
returns table (step_index integer, chapter_id uuid, section_id uuid)
language sql
stable
set search_path = ''
as $$
  with start as (
    select s.order_index as s_ord, c.order_index as c_ord
    from public.chapters c
    join public.sections s on s.id = c.section_id
    where c.id = private.current_chapter_id(p_user_id)
  ),
  steps_left as (
    select c.id, c.section_id, s.order_index as s_ord, c.order_index as c_ord
    from public.chapters c
    join public.sections s on s.id = c.section_id
    cross join start
    where s.is_active
      and (s.order_index, c.order_index) >= (start.s_ord, start.c_ord)
      and not exists (select 1 from public.player_progress pp where pp.user_id = p_user_id and pp.chapter_id = c.id)
  ),
  per_section as (
    select l.section_id, l.s_ord, count(*) as steps, sum(count(*)) over (order by l.s_ord) as running
    from steps_left l
    group by l.section_id, l.s_ord
  )
  select (row_number() over (order by l.s_ord, l.c_ord) - 1)::integer, l.id, l.section_id
  from steps_left l
  join per_section p on p.section_id = l.section_id
  -- A painting is taken while fewer than p_min_steps came before it.
  where p.running - p.steps < greatest(p_min_steps, 1)
  order by l.s_ord, l.c_ord;
$$;

create function public.get_offline_pack()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_url_ttl_seconds constant integer := 3600;
  v_user_id uuid := auth.uid();
  v_rating double precision;
  v_min integer := private.config_int('offline_pack_min_steps', 20);
  v_low integer := private.config_int('offline_rating_low', -100);
  v_high integer := private.config_int('offline_rating_high', 150);
  v_pack public.offline_packs;
  v_step record;
  v_count integer;
  v_open public.puzzle_attempts;
  v_puzzle_id uuid;
  v_target integer;
  v_paths text[];
  v_urls jsonb;
  v_steps jsonb;
  v_sections jsonb;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  -- Serializes with this player's assignments and saves.
  select pr.rating into v_rating from public.player_ratings pr where pr.user_id = v_user_id for update;
  if not found then
    raise exception 'onboarding_required' using errcode = '55000';
  end if;

  -- Old packs go (their offline solves are long synced); the last three stay.
  delete from public.offline_packs p
  where p.user_id = v_user_id
    and p.created_at < now() - interval '30 days'
    and p.id not in (select o.id from public.offline_packs o where o.user_id = v_user_id order by o.created_at desc limit 3);

  insert into public.offline_packs (user_id, min_steps) values (v_user_id, greatest(v_min, 1)) returning * into v_pack;

  select count(*)::integer into v_count from private.pack_chapters(v_user_id, v_min);

  for v_step in select * from private.pack_chapters(v_user_id, v_min) order by 1 loop
    -- The section's shuffled tile order: each step's tile is known ahead.
    perform private.ensure_section_state(v_user_id, v_step.section_id);

    select * into v_open
    from public.puzzle_attempts a
    where a.user_id = v_user_id and a.chapter_id = v_step.chapter_id and a.status = 'started';

    if found then
      -- Reserved before (an earlier pack, the step popup): the step keeps its puzzle.
      v_puzzle_id := v_open.puzzle_id;
      v_target := null;
    else
      -- Easy to hard over the pack.
      v_target := round(v_rating + v_low + (v_high - v_low) * v_step.step_index::double precision / greatest(v_count - 1, 1))::integer;
      v_puzzle_id := private.pick_puzzle(v_user_id, v_target);

      if v_puzzle_id is null then
        -- Out of puzzles: the painting would be cut, so the pack ends before it.
        delete from public.offline_pack_items i
        using public.chapters c
        where i.pack_id = v_pack.id and c.id = i.chapter_id and c.section_id = v_step.section_id;
        exit;
      end if;

      insert into public.puzzle_attempts (user_id, puzzle_id, chapter_id, status)
      values (v_user_id, v_puzzle_id, v_step.chapter_id, 'started');
    end if;

    insert into public.offline_pack_items (pack_id, step_index, chapter_id, puzzle_id, target_rating)
    values (v_pack.id, v_step.step_index, v_step.chapter_id, v_puzzle_id, v_target);
  end loop;

  update public.offline_packs p
  set step_count = (select count(*) from public.offline_pack_items i where i.pack_id = v_pack.id)
  where p.id = v_pack.id
  returning * into v_pack;

  select coalesce(jsonb_agg(jsonb_build_object(
    'position', i.step_index,
    'chapter_id', c.id,
    'section_id', c.section_id,
    'order_index', c.order_index,
    'is_final', c.is_final,
    'tile_index', st.tile_order[c.order_index],
    'puzzle', jsonb_build_object(
      'puzzle_id', p.id,
      'puzzle_type', p.type,
      'puzzle_rating', p.rating,
      'theme_slug', th.slug,
      'theme_title', th.title,
      'start_fen', ms.start_fen,
      'setup_move', ms.setup_move,
      'moves', ms.moves
    )
  ) order by i.step_index), '[]'::jsonb)
  into v_steps
  from public.offline_pack_items i
  join public.chapters c on c.id = i.chapter_id
  join public.player_section_state st on st.user_id = v_user_id and st.section_id = c.section_id
  join public.puzzles p on p.id = i.puzzle_id
  join public.move_sequences ms on ms.id = p.move_sequence_id
  left join lateral (
    select t.slug, t.title
    from public.puzzle_themes pt
    join public.themes t on t.id = pt.theme_id
    where pt.puzzle_id = p.id
    order by pt.weight desc, t.slug
    limit 1
  ) th on true
  where i.pack_id = v_pack.id;

  -- Every tile and the full image of the pack's paintings, signed in one request.
  with pack_sections as (
    select distinct s.id, s.grid_rows, s.grid_cols, s.tile_version
    from public.offline_pack_items i
    join public.chapters c on c.id = i.chapter_id
    join public.sections s on s.id = c.section_id
    where i.pack_id = v_pack.id
  )
  select array_agg(path) into v_paths
  from (
    select s.id || '/v' || s.tile_version || '/' || g || '.webp' as path
    from pack_sections s, generate_series(0, s.grid_rows * s.grid_cols - 1) g
    union all
    select s.id || '/v' || s.tile_version || '/full.webp' from pack_sections s
  ) x;

  v_urls := private.sign_storage_paths('tiles', v_paths, c_url_ttl_seconds);

  select coalesce(jsonb_agg(jsonb_build_object(
    'section_id', s.id,
    'total_tiles', s.grid_rows * s.grid_cols,
    'tiles', (
      select jsonb_agg(jsonb_build_object('tile_index', g, 'url', v_urls -> (s.id || '/v' || s.tile_version || '/' || g || '.webp')) order by g)
      from generate_series(0, s.grid_rows * s.grid_cols - 1) g
    ),
    'full_image_url', v_urls -> (s.id || '/v' || s.tile_version || '/full.webp')
  ) order by s.order_index), '[]'::jsonb)
  into v_sections
  from public.sections s
  where s.id in (
    select c.section_id from public.offline_pack_items i join public.chapters c on c.id = i.chapter_id where i.pack_id = v_pack.id
  );

  return jsonb_build_object(
    'pack_id', v_pack.id,
    'created_at', v_pack.created_at,
    'min_steps', v_pack.min_steps,
    'steps', v_steps,
    'sections', v_sections,
    'urls_expire_at', now() + make_interval(secs => c_url_ttl_seconds)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. The sync
-- -----------------------------------------------------------------------------
create function public.sync_offline_attempts(p_attempts jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_max_items constant integer := 200;
  v_user_id uuid := auth.uid();
  v_max_ms integer := private.config_int('offline_attempt_max_ms', 600000);
  v_tolerance interval := make_interval(secs => private.config_int('offline_clock_tolerance_seconds', 120));
  v_min_gap integer := private.config_int('offline_min_move_gap_ms', 250);
  v_end_tolerance integer := private.config_int('offline_end_tolerance_ms', 10000);
  v_limit integer;
  v_solves integer := 0;
  v_floor timestamptz;
  v_item jsonb;
  v_results jsonb := '[]'::jsonb;
  v_client_id uuid;
  v_pack_id uuid;
  v_chapter_id uuid;
  v_puzzle_id uuid;
  v_status public.attempt_status;
  v_client_ms integer;
  v_duration integer;
  v_finished timestamptz;
  v_offsets integer[];
  v_correct integer;
  v_wrong integer;
  v_hints integer;
  v_max_streak integer;
  v_pack_created timestamptz;
  v_existing public.puzzle_attempts;
  v_reuse boolean;
  v_attempt_id uuid;
  v_issue text;
  v_result jsonb;
  v_prev integer;
  v_offset integer;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_attempts is null or jsonb_typeof(p_attempts) <> 'array' or jsonb_array_length(p_attempts) > c_max_items then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  -- Serializes with this player's assignments and saves.
  perform 1 from public.player_ratings where user_id = v_user_id for update;
  if not found then
    raise exception 'onboarding_required' using errcode = '55000';
  end if;

  -- At most as many solves per call as the last pack had steps.
  v_limit := coalesce((
    select p.step_count from public.offline_packs p where p.user_id = v_user_id order by p.created_at desc limit 1
  ), 0);

  -- No offline solve may be older than the last one accepted with a sound clock.
  select max(a.finished_at) into v_floor
  from public.puzzle_attempts a
  where a.user_id = v_user_id and a.client_attempt_id is not null and a.offline_issue is distinct from 'clock';

  for v_item in select e.value from jsonb_array_elements(p_attempts) with ordinality as e (value, ord) order by e.ord loop
    begin
      v_client_id := (v_item ->> 'client_attempt_id')::uuid;
      v_pack_id := (v_item ->> 'pack_id')::uuid;
      v_chapter_id := (v_item ->> 'chapter_id')::uuid;
      v_puzzle_id := (v_item ->> 'puzzle_id')::uuid;
      v_status := (v_item ->> 'status')::public.attempt_status;
      v_client_ms := (v_item ->> 'duration_ms')::integer;
      v_finished := (v_item ->> 'finished_at')::timestamptz;
      v_correct := (v_item ->> 'correct_move_count')::integer;
      v_wrong := (v_item ->> 'wrong_move_count')::integer;
      v_hints := (v_item ->> 'hint_count')::integer;
      v_max_streak := (v_item ->> 'max_correct_streak')::integer;
      v_offsets := case
        when jsonb_typeof(v_item -> 'move_offsets_ms') = 'array'
          then array(select x::integer from jsonb_array_elements_text(v_item -> 'move_offsets_ms') as x)
      end;

      if v_client_id is null or v_pack_id is null or v_chapter_id is null or v_puzzle_id is null
         or v_finished is null or v_offsets is null then
        raise exception 'invalid_arguments' using errcode = '22023';
      end if;

      perform private.check_attempt_input(v_status, v_client_ms, v_correct, v_wrong, v_hints, v_max_streak);

      -- Sent before: the first answer stands.
      select * into v_existing from public.puzzle_attempts a where a.user_id = v_user_id and a.client_attempt_id = v_client_id;
      if found then
        v_results := v_results || jsonb_build_array(jsonb_build_object(
          'client_attempt_id', v_client_id,
          'outcome', 'duplicate',
          'result', jsonb_build_object(
            'status', v_existing.status,
            'coins_earned', v_existing.coins_earned,
            'rating_after', v_existing.rating_after,
            'issue', v_existing.offline_issue
          )
        ));
        continue;
      end if;

      if v_status = 'completed' and v_solves >= v_limit then
        v_results := v_results || jsonb_build_array(jsonb_build_object(
          'client_attempt_id', v_client_id, 'outcome', 'deferred', 'reason', 'sync_limit'
        ));
        continue;
      end if;

      -- Only what a pack of this player handed out for this step.
      select p.created_at into v_pack_created
      from public.offline_packs p
      join public.offline_pack_items i on i.pack_id = p.id
      where p.id = v_pack_id and p.user_id = v_user_id and i.chapter_id = v_chapter_id and i.puzzle_id = v_puzzle_id;
      if not found then
        v_results := v_results || jsonb_build_array(jsonb_build_object(
          'client_attempt_id', v_client_id, 'outcome', 'rejected', 'reason', 'not_in_pack'
        ));
        continue;
      end if;

      -- The first sync wins: the step is done (another device, or online).
      if exists (select 1 from public.player_progress pp where pp.user_id = v_user_id and pp.chapter_id = v_chapter_id) then
        v_results := v_results || jsonb_build_array(jsonb_build_object(
          'client_attempt_id', v_client_id, 'outcome', 'rejected', 'reason', 'played_elsewhere'
        ));
        continue;
      end if;

      if not private.chapter_playable(v_user_id, v_chapter_id) then
        v_results := v_results || jsonb_build_array(jsonb_build_object(
          'client_attempt_id', v_client_id, 'outcome', 'rejected', 'reason', 'chapter_locked'
        ));
        continue;
      end if;

      v_duration := least(v_client_ms, v_max_ms);
      v_issue := null;

      -- The clock: not ahead of the server, not before the pack, not before the last offline solve.
      if v_finished > now() + v_tolerance
         or v_finished < v_pack_created - v_tolerance
         or (v_floor is not null and v_finished < v_floor - v_tolerance) then
        v_issue := 'clock';
        v_finished := now();
      end if;

      -- The moves: one time per move, in order, within the attempt, at a human pace, the solve saved
      -- soon after its last move.
      if v_issue is null then
        if cardinality(v_offsets) <> v_correct + v_wrong then
          v_issue := 'moves';
        else
          v_prev := null;
          foreach v_offset in array v_offsets loop
            if v_offset < 0 or v_offset > v_client_ms or (v_prev is not null and v_offset < v_prev) then
              v_issue := 'moves';
              exit;
            end if;
            if v_offset < coalesce(v_prev, 0) + v_min_gap then
              v_issue := 'speed';
              exit;
            end if;
            v_prev := v_offset;
          end loop;
          if v_issue is null and v_status = 'completed' and (v_prev is null or v_client_ms - v_prev > v_end_tolerance) then
            v_issue := 'moves';
          end if;
        end if;
      end if;

      -- The step's open (reserved) attempt carries the solve; another puzzle's gives way.
      v_reuse := false;
      select * into v_existing
      from public.puzzle_attempts a
      where a.user_id = v_user_id and a.chapter_id = v_chapter_id and a.status = 'started'
      for update;
      if found then
        if v_existing.puzzle_id = v_puzzle_id then
          v_reuse := true;
          v_attempt_id := v_existing.id;
        else
          update public.puzzle_attempts a
          set status = 'expired', started_at = coalesce(a.started_at, now()), finished_at = now(), duration_ms = 0
          where a.id = v_existing.id;
        end if;
      end if;
      if not v_reuse then
        insert into public.puzzle_attempts (user_id, puzzle_id, chapter_id, status)
        values (v_user_id, v_puzzle_id, v_chapter_id, 'started')
        returning id into v_attempt_id;
      end if;

      update public.puzzle_attempts a
      set client_attempt_id = v_client_id,
          offline_pack_id = v_pack_id,
          move_offsets_ms = v_offsets,
          offline_issue = v_issue,
          started_at = v_finished - make_interval(secs => v_duration / 1000.0),
          last_move_at = null
      where a.id = v_attempt_id;

      v_result := private.finish_attempt(
        v_user_id, v_attempt_id, v_status, v_duration, v_client_ms, v_finished,
        v_correct, v_wrong, v_hints, v_max_streak, v_issue is null
      );
      v_result := private.attempt_saved_extras(v_user_id, v_attempt_id, v_result, v_issue is null);

      if v_status = 'completed' then
        v_solves := v_solves + 1;
      end if;
      if v_issue is distinct from 'clock' then
        v_floor := greatest(coalesce(v_floor, v_finished), v_finished);
      end if;

      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'client_attempt_id', v_client_id, 'outcome', 'accepted', 'issue', v_issue, 'result', v_result
      ));
    exception when others then
      -- This attempt's writes are rolled back (the block's savepoint); the rest goes on.
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'client_attempt_id', v_item ->> 'client_attempt_id', 'outcome', 'rejected', 'reason', 'invalid', 'detail', sqlerrm
      ));
    end;
  end loop;

  return jsonb_build_object('results', v_results, 'synced_at', now());
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
revoke all on function private.config_int(text, integer) from public, anon, authenticated;
revoke all on function private.check_attempt_input(public.attempt_status, integer, integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function private.finish_attempt(uuid, uuid, public.attempt_status, integer, integer, timestamptz, integer, integer, integer, integer, boolean) from public, anon, authenticated;
revoke all on function private.attempt_saved_extras(uuid, uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function private.pack_chapters(uuid, integer) from public, anon, authenticated;

revoke all on function public.get_offline_pack() from public, anon;
grant execute on function public.get_offline_pack() to authenticated;
revoke all on function public.sync_offline_attempts(jsonb) from public, anon;
grant execute on function public.sync_offline_attempts(jsonb) to authenticated;
