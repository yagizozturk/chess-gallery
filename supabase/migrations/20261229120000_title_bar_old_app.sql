-- =============================================================================
-- The title bar beside version 1.0 (specs/035-title-bar)
--
-- Version 1.0 of the app has no title bar: it shows no loss, says nothing before one and promises the
-- brushes as it always did. So the app now says that it knows the rules, and only then do they apply.
--   Not said (1.0, the old call): no loss is ever written; a solve earns as in 1.0, the accuracy (wrong
--   moves, hints) one of the factors; an attempt that is given up leaves the puzzle as it was.
--   Said: the rules of 20261228120100, and hints are now remembered like wrong moves.
--
--   1. puzzle_attempts.hints_taken; record_hint: the app reports a hint as it is taken.
--   2. puzzle_coins_v1: the brushes of a solve as version 1.0 knows them.
--   3. finish_attempt: + p_brush_rules.
--   4. save_puzzle_attempt: + p_brush_rules default false. The old call, by name or by place, still works.
--   5. start_puzzle_attempt: + hints_taken.
--   6. sync_offline_attempts: each queued attempt says brush_rules for itself (it is played by the rules
--      of the app it was played in, whichever version syncs it), + hints_before.
--
-- The rating and the clean streak are as before: they count the attempt's own wrong moves and hints.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Hints outlive an attempt that never ends
-- -----------------------------------------------------------------------------
alter table public.puzzle_attempts
  add column hints_taken smallint not null default 0 check (hints_taken between 0 and 2);

comment on column public.puzzle_attempts.hints_taken is
  'Hints taken in the puzzle so far, reported when one is taken (record_hint), so they outlive an attempt that never ends. hint_count is what the finished attempt itself had.';
comment on column public.puzzle_attempts.brush_outcome is
  'gain: earned brushes. hints: solved, nothing left after the hints. loss: a wrong move or given up (coins_lost may be 0 at a threshold). spent: lost on this puzzle before. replay: solved before. unpaid: an offline solve that did not add up. Null: before 2026-12-28, or finished by an app that does not know the title bar''s rules.';

-- p_hints_taken is the count in the puzzle, not one more: a report sent twice, or lost, does no harm.
-- Unlike record_puzzle_move it does not keep the attempt alive, and an attempt idle for too long still
-- remembers the hint: the puzzle comes back on the next one.
create function public.record_hint(p_attempt_id uuid, p_hints_taken integer)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_attempt_id is null or p_hints_taken is null or p_hints_taken not between 1 and 2 then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  update public.puzzle_attempts
  set hints_taken = greatest(hints_taken, p_hints_taken)
  where id = p_attempt_id and user_id = auth.uid();
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Earning in version 1.0: round(base x difficulty x accuracy/100 x time x streak)
--    (private.puzzle_coins as in 20261209180100)
-- -----------------------------------------------------------------------------
create function private.puzzle_coins_v1(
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
-- 3. finish_attempt: + p_brush_rules (body as in 20261228120100 otherwise)
-- -----------------------------------------------------------------------------
drop function private.finish_attempt(uuid, uuid, public.attempt_status, integer, integer, timestamptz, integer, integer, integer, integer, boolean);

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
  p_pay_coins boolean,
  p_brush_rules boolean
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
  v_hints_taken integer;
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

  if p_attempt_id is null or p_duration_ms is null or p_duration_ms < 0 or p_finished_at is null or p_pay_coins is null
     or p_brush_rules is null then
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
  -- the solve a loss; so does giving up. Hints never do, but those of an earlier one count too.
  -- p_pay_coins only holds back what is earned.
  v_mistake := p_wrong_move_count > 0 or exists (
    select 1 from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id and mistake
  );
  v_lost_before := exists (
    select 1 from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id and brush_outcome = 'loss'
  );
  v_hints_taken := greatest(p_hint_count, (
    select max(hints_taken) from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id
  ));
  if not p_brush_rules then
    -- The app does not know the rules (version 1.0): the first solve earns as it did there, nothing is
    -- ever lost, and no outcome is kept that a newer app would hold against the player.
    if v_completed and not v_solved_before and p_pay_coins then
      v_coin_breakdown := private.puzzle_coins_v1(
        v_puzzle_rating, v_rating.rating, v_player_moves,
        p_wrong_move_count, p_hint_count, p_duration_ms, v_streak.current_clean_streak
      );
      v_puzzle_coins := (v_coin_breakdown ->> 'coins')::integer;
    end if;
  elsif v_solved_before then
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
      p_wrong_move_count, v_hints_taken, p_duration_ms, v_streak.current_clean_streak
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
      mistake = mistake or (p_brush_rules and p_wrong_move_count > 0)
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
-- 4. save_puzzle_attempt: + p_brush_rules (bodies as in 20261221120000 otherwise)
--    Dropped and created again: beside the old one, an old call would fit both.
-- -----------------------------------------------------------------------------
drop function public.save_puzzle_attempt(uuid, public.attempt_status, integer, integer, integer, integer, integer);
drop function private.save_puzzle_attempt_impl(uuid, public.attempt_status, integer, integer, integer, integer, integer);

create function private.save_puzzle_attempt_impl(
  p_attempt_id uuid,
  p_status public.attempt_status,
  p_client_duration_ms integer,
  p_correct_move_count integer,
  p_wrong_move_count integer,
  p_hint_count integer,
  p_max_correct_streak integer,
  p_brush_rules boolean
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
    p_correct_move_count, p_wrong_move_count, p_hint_count, p_max_correct_streak, true, p_brush_rules
  );
end;
$$;

-- p_brush_rules: the app knows the title bar (it warns of a loss and shows it). Version 1.0 does not send it.
create function public.save_puzzle_attempt(
  p_attempt_id uuid,
  p_status public.attempt_status,
  p_client_duration_ms integer,
  p_correct_move_count integer,
  p_wrong_move_count integer,
  p_hint_count integer,
  p_max_correct_streak integer,
  p_brush_rules boolean default false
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
    p_wrong_move_count, p_hint_count, p_max_correct_streak, coalesce(p_brush_rules, false)
  );
  return private.attempt_saved_extras(auth.uid(), p_attempt_id, v_result, true);
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. start_puzzle_attempt: + hints_taken (body as in 20261228120100 otherwise)
--    The return type changes, so it is dropped and created again; older apps ignore the new column.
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
  brush_loss integer,
  hints_taken integer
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
         ) else 0 end,
         (
           select max(a.hints_taken)::integer from public.puzzle_attempts a
           where a.user_id = v_user_id and a.puzzle_id = v_attempt.puzzle_id
         )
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
-- 6. sync_offline_attempts: + brush_rules, hints_before (body as in 20261228120100 otherwise)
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
          -- A wrong move, and hints, of an earlier visit that was closed before it ended (specs/035-title-bar).
          mistake = a.mistake or coalesce((v_item ->> 'mistake_before')::boolean, false),
          -- The puzzle's count: those before and this visit's own.
          hints_taken = case
            when v_item ? 'hints_before' then least(2, greatest(a.hints_taken, (v_item ->> 'hints_before')::integer + v_hints))
            else a.hints_taken
          end,
          started_at = v_finished - make_interval(secs => v_duration / 1000.0),
          last_move_at = null
      where a.id = v_attempt_id;

      v_result := private.finish_attempt(
        v_user_id, v_attempt_id, v_status, v_duration, v_client_ms, v_finished,
        v_correct, v_wrong, v_hints, v_max_streak, v_issue is null,
        -- Played in an app that knows the title bar; not sent by version 1.0.
        coalesce((v_item ->> 'brush_rules')::boolean, false)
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
-- Grants (create or replace keeps the others)
-- -----------------------------------------------------------------------------
revoke all on function private.puzzle_coins_v1(double precision, double precision, integer, integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function private.finish_attempt(uuid, uuid, public.attempt_status, integer, integer, timestamptz, integer, integer, integer, integer, boolean, boolean) from public, anon, authenticated;
revoke all on function private.save_puzzle_attempt_impl(uuid, public.attempt_status, integer, integer, integer, integer, integer, boolean) from public, anon, authenticated;

revoke all on function public.record_hint(uuid, integer) from public, anon;
grant execute on function public.record_hint(uuid, integer) to authenticated;
revoke all on function public.save_puzzle_attempt(uuid, public.attempt_status, integer, integer, integer, integer, integer, boolean) from public, anon;
grant execute on function public.save_puzzle_attempt(uuid, public.attempt_status, integer, integer, integer, integer, integer, boolean) to authenticated;
revoke all on function public.start_puzzle_attempt(uuid) from public, anon;
grant execute on function public.start_puzzle_attempt(uuid) to authenticated;
