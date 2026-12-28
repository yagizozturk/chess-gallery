-- =============================================================================
-- The title bar (specs/035-title-bar)
--
-- A player's brushes (the ledger's sum) fill a title: seven titles of three tiers, then a star every
-- star_step brushes. Everything the rules are made of (thresholds, loss factors, hint factors, star
-- step) is one row of app_config, 'brush_rules'; get_journey hands it to the app.
--
--   1. brush_rules and the functions over it: title_level, title_floor, brush_loss, brush_total.
--   2. puzzle_attempts: mistake (a wrong move was made, kept when the app closes), brush_outcome, coins_lost.
--   3. puzzle_coins: a hint takes the share hint_factors says, no longer part of the accuracy.
--   4. finish_attempt: a wrong move or giving up costs brushes, once per puzzle, never below the
--      threshold of the level the player is on. The ledger keeps what was really taken (puzzle_loss).
--   5. attempt_saved_extras: + balance { before, after }.
--   6. record_wrong_move: the app reports a wrong move as it is made.
--   7. start_puzzle_attempt: + brush_state, had_mistake, brush_loss (what the puzzle can still move).
--   8. sync_offline_attempts: + mistake_before. The queue is worked in order, so the rules are the same.
--   9. get_journey: + brush_rules. get_leaderboard: + title_level.
--
-- Older apps: coins.total stays what was earned (never negative), the loss comes apart in coins.lost.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. The rules
-- -----------------------------------------------------------------------------
insert into public.app_config (key, value, description) values (
  'brush_rules',
  '{
    "titles": [
      { "slug": "visitor", "thresholds": [0, 20, 60], "loss_factor": 0.3 },
      { "slug": "apprentice", "thresholds": [120, 200, 300], "loss_factor": 0.4 },
      { "slug": "journeyman", "thresholds": [450, 650, 900], "loss_factor": 0.5 },
      { "slug": "painter", "thresholds": [1200, 1600, 2100], "loss_factor": 0.6 },
      { "slug": "master", "thresholds": [2700, 3500, 4500], "loss_factor": 0.7 },
      { "slug": "maestro", "thresholds": [5800, 7500, 9500], "loss_factor": 0.8 },
      { "slug": "legend", "thresholds": [12000, 15000, 19000], "loss_factor": 1.0 }
    ],
    "star_step": 3000,
    "loss_base": 10,
    "hint_factors": [1, 0.5, 0]
  }',
  'Titles (specs/035): brush thresholds of their three tiers and loss factor (k), brushes per star after the last tier, the loss formula''s base, the share of the brushes left after 0, 1, 2 hints. Read by private.brush_rules and sent to the app.'
);

create function private.brush_rules()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select c.value from public.app_config c where c.key = 'brush_rules';
$$;

-- A player's brushes: the ledger's sum (the same as the all-time leaderboard).
create function private.brush_total(p_user_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(l.amount), 0)::bigint from public.currency_ledger l where l.user_id = p_user_id;
$$;

-- 1 to 21: the tiers in order (title = (level - 1) / 3). 22 and up: the last tier with level - 21 stars.
create function private.title_level(p_total bigint)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with rules as (select private.brush_rules() as r),
  steps as (
    select x.value::bigint as at
    from rules, jsonb_array_elements(r -> 'titles') t, jsonb_array_elements_text(t.value -> 'thresholds') x
  )
  select greatest(1, (select count(*) from steps where at <= p_total))::integer
    + greatest(0, floor((p_total - (select max(at) from steps))::numeric / (select (r ->> 'star_step')::numeric from rules)))::integer;
$$;

-- Where the level begins: the total never falls under it.
create function private.title_floor(p_total bigint)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  with rules as (select private.brush_rules() as r),
  steps as (
    select x.value::bigint as at
    from rules, jsonb_array_elements(r -> 'titles') t, jsonb_array_elements_text(t.value -> 'thresholds') x
  ),
  last as (select max(at) as at from steps)
  select case
    when p_total < last.at then coalesce((select max(s.at) from steps s where s.at <= p_total), 0)
    else last.at + (r ->> 'star_step')::bigint * floor((p_total - last.at)::numeric / (r ->> 'star_step')::numeric)::bigint
  end
  from rules, last;
$$;

-- What a lost puzzle takes from a player with this total:
--   round(loss_base x clamp(1 + (player - puzzle)/400, 0.5, 1.5) x k), at most down to title_floor.
create function private.brush_loss(p_total bigint, p_player_rating double precision, p_puzzle_rating double precision)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with rules as (select private.brush_rules() as r)
  select least(
    round((
      (r ->> 'loss_base')::double precision
      * least(1.5, greatest(0.5, 1 + (p_player_rating - p_puzzle_rating) / 400))
      * (r -> 'titles' -> least((private.title_level(p_total) - 1) / 3, jsonb_array_length(r -> 'titles') - 1) ->> 'loss_factor')::double precision
    )::numeric)::bigint,
    greatest(0, p_total - private.title_floor(p_total))
  )::integer
  from rules;
$$;

-- -----------------------------------------------------------------------------
-- 2. What an attempt did to the brushes
-- -----------------------------------------------------------------------------
alter table public.puzzle_attempts
  add column mistake boolean not null default false,
  add column brush_outcome text check (brush_outcome in ('gain', 'hints', 'loss', 'spent', 'replay', 'unpaid')),
  add column coins_lost integer not null default 0 check (coins_lost >= 0);

comment on column public.puzzle_attempts.mistake is
  'A wrong move was made: reported when it happens (record_wrong_move), so it outlives an attempt that never ends.';
comment on column public.puzzle_attempts.brush_outcome is
  'gain: earned brushes. hints: solved, nothing left after the hints. loss: a wrong move or given up (coins_lost may be 0 at a threshold). spent: lost on this puzzle before. replay: solved before. unpaid: an offline solve that did not add up. Null before 2026-12-28.';

-- -----------------------------------------------------------------------------
-- 3. Earning: coin = round(base x difficulty x time x streak x hints)
--    accuracy stays in the breakdown as the figure shown to the player; it no longer moves the brushes.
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
stable
set search_path = ''
as $$
declare
  c_base constant integer := 10;
  v_moves double precision := greatest(p_player_moves, 1);
  v_factors jsonb := private.brush_rules() -> 'hint_factors';
  v_difficulty double precision;
  v_accuracy double precision;
  v_time double precision;
  v_streak double precision;
  v_hints double precision;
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
  -- A solve with a wrong move earns nothing (finish_attempt makes it a loss).
  v_hints := case
    when p_wrong_move_count > 0 then 0
    else (v_factors ->> least(greatest(p_hint_count, 0), jsonb_array_length(v_factors) - 1))::double precision
  end;
  -- numeric round: halves go away from zero (double precision round would go to even).
  v_coins := round((c_base * v_difficulty * v_time * v_streak * v_hints)::numeric)::integer;

  return jsonb_build_object(
    'coins', v_coins,
    'base', c_base,
    'difficulty', round(v_difficulty::numeric, 3),
    'accuracy', round(v_accuracy::numeric, 1),
    'time', round(v_time::numeric, 3),
    'streak', round(v_streak::numeric, 2),
    'hints', v_hints
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. finish_attempt: the loss (body as in 20261221120000 otherwise)
-- -----------------------------------------------------------------------------
create or replace function private.finish_attempt(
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
  v_mistake boolean;
  v_lost_before boolean;
  v_outcome text;
  v_coins_lost integer := 0;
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

  -- Brushes (specs/035-title-bar). A puzzle counts once: solved before, or lost before, it moves none.
  -- A wrong move in this attempt, or in an earlier one that was left open (the app closed, idle), makes
  -- the solve a loss; so does giving up. Hints never do. p_pay_coins only holds back what is earned.
  v_mistake := p_wrong_move_count > 0 or exists (
    select 1 from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id and mistake
  );
  v_lost_before := exists (
    select 1 from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id and brush_outcome = 'loss'
  );
  if v_solved_before then
    v_outcome := 'replay';
  elsif v_lost_before then
    v_outcome := 'spent';
  elsif v_mistake or not v_completed then
    v_outcome := 'loss';
    v_coins_lost := private.brush_loss(private.brush_total(p_user_id), v_rating.rating, v_puzzle_rating);
  elsif not p_pay_coins then
    v_outcome := 'unpaid';
  else
    v_coin_breakdown := private.puzzle_coins(
      v_puzzle_rating, v_rating.rating, v_player_moves,
      p_wrong_move_count, p_hint_count, p_duration_ms, v_streak.current_clean_streak
    );
    v_puzzle_coins := (v_coin_breakdown ->> 'coins')::integer;
    v_outcome := case when v_puzzle_coins > 0 then 'gain' else 'hints' end;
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
      coins_earned = v_puzzle_coins + v_final_bonus,
      coins_lost = v_coins_lost,
      brush_outcome = v_outcome,
      mistake = mistake or p_wrong_move_count > 0
  where id = v_attempt.id;

  if v_puzzle_coins > 0 then
    insert into public.currency_ledger (user_id, amount, reason, attempt_id)
    values (p_user_id, v_puzzle_coins, 'puzzle', v_attempt.id);
  end if;

  if v_coins_lost > 0 then
    insert into public.currency_ledger (user_id, amount, reason, attempt_id)
    values (p_user_id, -v_coins_lost, 'puzzle_loss', v_attempt.id);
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
      'lost', v_coins_lost,
      'outcome', v_outcome,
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

-- -----------------------------------------------------------------------------
-- 5. attempt_saved_extras: + balance (body as in 20261221120000 otherwise)
-- -----------------------------------------------------------------------------
create or replace function private.attempt_saved_extras(p_user_id uuid, p_attempt_id uuid, p_result jsonb, p_pay_coins boolean)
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
  v_total integer := (p_result -> 'coins' ->> 'total')::integer;
  v_balance bigint;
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

  v_total := v_total + v_collection_coins + v_achievement_coins;
  v_balance := private.brush_total(p_user_id);

  return p_result
    || jsonb_build_object('achievements', to_jsonb(v_achievements))
    || jsonb_build_object('day_streak', v_day_streak)
    || jsonb_build_object('coins', (p_result -> 'coins') || jsonb_build_object(
      'full_collection', v_collection_coins,
      'achievements', v_achievement_coins,
      'total', v_total
    ))
    -- The brush total around this save, for the title tube.
    || jsonb_build_object('balance', jsonb_build_object(
      'before', v_balance - v_total + (p_result -> 'coins' ->> 'lost')::integer,
      'after', v_balance
    ));
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. record_wrong_move: as record_puzzle_move (it keeps the attempt alive), and remembers the mistake
-- -----------------------------------------------------------------------------
create function public.record_wrong_move(p_attempt_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Checks the caller and the attempt (not_authenticated, attempt_not_found, attempt_expired …).
  perform public.record_puzzle_move(p_attempt_id);
  update public.puzzle_attempts set mistake = true where id = p_attempt_id and user_id = auth.uid();
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. start_puzzle_attempt: + what the puzzle can still move (body as in 20261214120000 otherwise)
--    brush_state: open (it can earn or cost brushes), lost (it cost them before), solved (a replay).
--    brush_loss: what giving up now, or a solve with a wrong move, takes; 0 when nothing can be lost.
--    The return type changes, so the function is dropped and created again: same name, same argument,
--    more columns, which older apps ignore.
-- -----------------------------------------------------------------------------
drop function public.start_puzzle_attempt(uuid);

create function public.start_puzzle_attempt(p_chapter_id uuid)
returns table (
  attempt_id uuid,
  puzzle_id uuid,
  puzzle_type public.puzzle_type,
  puzzle_rating smallint,
  theme_slug text,
  theme_title text,
  start_fen text,
  setup_move text,
  moves text,
  is_final boolean,
  already_completed boolean,
  started_at timestamptz,
  brush_state text,
  had_mistake boolean,
  brush_loss integer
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
  v_state text;
begin
  v_attempt := private.assign_puzzle(v_user_id, p_chapter_id);

  if v_attempt.started_at is null then
    update public.puzzle_attempts a set started_at = now()
    where a.id = v_attempt.id
    returning * into v_attempt;
  end if;

  v_state := case
    when exists (
      select 1 from public.puzzle_attempts a
      where a.user_id = v_user_id and a.puzzle_id = v_attempt.puzzle_id and a.status = 'completed'
    ) then 'solved'
    when exists (
      select 1 from public.puzzle_attempts a
      where a.user_id = v_user_id and a.puzzle_id = v_attempt.puzzle_id and a.brush_outcome = 'loss'
    ) then 'lost'
    else 'open'
  end;

  return query
  select v_attempt.id, p.id, p.type, p.rating, th.slug, th.title, ms.start_fen, ms.setup_move, ms.moves, c.is_final,
         exists (select 1 from public.player_progress pp where pp.user_id = v_user_id and pp.chapter_id = c.id),
         v_attempt.started_at,
         v_state,
         exists (
           select 1 from public.puzzle_attempts a
           where a.user_id = v_user_id and a.puzzle_id = v_attempt.puzzle_id and a.mistake
         ),
         case when v_state = 'open' then private.brush_loss(
           private.brush_total(v_user_id),
           (select pr.rating from public.player_ratings pr where pr.user_id = v_user_id),
           p.rating
         ) else 0 end
  from public.puzzles p
  join public.move_sequences ms on ms.id = p.move_sequence_id
  join public.chapters c on c.id = v_attempt.chapter_id
  left join lateral (
    select t.slug, t.title
    from public.puzzle_themes pt
    join public.themes t on t.id = pt.theme_id
    where pt.puzzle_id = p.id
    order by pt.weight desc, t.slug
    limit 1
  ) th on true
  where p.id = v_attempt.puzzle_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- 8. sync_offline_attempts: + mistake_before, coins_lost (body as in 20261221120000 otherwise)
-- -----------------------------------------------------------------------------
create or replace function public.sync_offline_attempts(p_attempts jsonb)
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
            'coins_lost', v_existing.coins_lost,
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
          -- A wrong move of an earlier visit that was closed before it ended (specs/035-title-bar).
          mistake = a.mistake or coalesce((v_item ->> 'mistake_before')::boolean, false),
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
-- 9. get_journey: + brush_rules (body as in 20261222170000 otherwise)
-- -----------------------------------------------------------------------------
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
          ),
          'name', private.section_name((s ->> 'section_id')::uuid, p_locale))
        order by ord)
      from jsonb_array_elements(v_journey -> 'sections') with ordinality as e (s, ord)
    ), '[]'::jsonb),
    'player', jsonb_build_object(
      -- The same sum as leaderboard_all_time.
      'coins', (select coalesce(sum(l.amount), 0)::bigint from public.currency_ledger l where l.user_id = v_user_id),
      'clean_streak', coalesce((select st.current_clean_streak from public.player_streaks st where st.user_id = v_user_id), 0),
      'day_streak', private.day_streak(v_user_id)
    ),
    'figures', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', f.kind, 'path', f.storage_path, 'side', f.side, 'aspect', f.aspect, 'shape', f.shape,
        'not_in_sections', coalesce((
          select jsonb_agg(x.id order by x.order_index)
          from public.sections x
          where x.painting_id = any (f.not_with_paintings)
        ), '[]'::jsonb)) order by f.storage_path)
      from public.map_figures f
      where f.role = 'figure'
    ), '[]'::jsonb),
    'skies', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', f.kind, 'path', f.storage_path, 'side', f.side, 'aspect', f.aspect, 'shape', f.shape,
        'not_in_sections', coalesce((
          select jsonb_agg(x.id order by x.order_index)
          from public.sections x
          where x.painting_id = any (f.not_with_paintings)
        ), '[]'::jsonb)) order by f.storage_path)
      from public.map_figures f
      where f.role = 'sky'
    ), '[]'::jsonb),
    'brush_rules', private.brush_rules()
  );
end;
$$;

-- get_leaderboard: + title_level, from all the player's brushes on both boards (body as in 20261214140000 otherwise).
create or replace function public.get_leaderboard(p_period text, p_limit integer default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_week_start timestamp := date_trunc('week', now() at time zone 'Europe/Istanbul');
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_from timestamptz;
  v_ends_at timestamptz;
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_period = 'weekly' then
    v_from := v_week_start at time zone 'Europe/Istanbul';
    v_ends_at := (v_week_start + interval '7 days') at time zone 'Europe/Istanbul';
  elsif p_period = 'all_time' then
    v_from := null;
    v_ends_at := null;
  else
    raise exception 'invalid_period' using errcode = '22023';
  end if;

  with totals as (
    select l.user_id, sum(l.amount)::bigint as coins
    from public.currency_ledger l
    where v_from is null or l.created_at >= v_from
    group by l.user_id
    having sum(l.amount) > 0
  ),
  ranked as (
    select
      t.user_id,
      t.coins,
      p.display_name,
      p.start_level,
      rank() over (order by t.coins desc) as rank,
      -- Order inside a tie, so the list and the podium do not shuffle between loads.
      row_number() over (order by t.coins desc, lower(p.display_name), t.user_id) as position
    from totals t
    join public.profiles p on p.id = t.user_id
  )
  select jsonb_build_object(
    'period', p_period,
    'ends_at', v_ends_at,
    'entries', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'rank', r.rank,
            'display_name', r.display_name,
            'coins', r.coins,
            'start_level', r.start_level,
            'title_level', private.title_level(private.brush_total(r.user_id)),
            'is_me', r.user_id = v_user_id
          )
          order by r.position
        )
        from ranked r
        where r.position <= v_limit
      ),
      '[]'::jsonb
    ),
    -- The caller, always: rank null and 0 coins when they have earned nothing in the period.
    'me', (
      select jsonb_build_object(
        'rank', r.rank,
        'display_name', p.display_name,
        'coins', coalesce(r.coins, 0),
        'start_level', p.start_level,
        'title_level', private.title_level(private.brush_total(p.id)),
        'is_me', true
      )
      from public.profiles p
      left join ranked r on r.user_id = p.id
      where p.id = v_user_id
    )
  )
  into v_result;

  return v_result;
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants (create or replace keeps the others)
-- -----------------------------------------------------------------------------
revoke all on function private.brush_rules() from public, anon, authenticated;
revoke all on function private.brush_total(uuid) from public, anon, authenticated;
revoke all on function private.title_level(bigint) from public, anon, authenticated;
revoke all on function private.title_floor(bigint) from public, anon, authenticated;
revoke all on function private.brush_loss(bigint, double precision, double precision) from public, anon, authenticated;

revoke all on function public.start_puzzle_attempt(uuid) from public, anon;
grant execute on function public.start_puzzle_attempt(uuid) to authenticated;
revoke all on function public.record_wrong_move(uuid) from public, anon;
grant execute on function public.record_wrong_move(uuid) to authenticated;
