-- =============================================================================
-- Guess the Painting: matching, section unlocking and RPCs
--
--   get_section_state(section_id)  open tiles, guess state
--   guess_painting(section_id, text)
--   save_puzzle_attempt            + guess_unlocked, revealed tile, no final
--                                  bonus in a guessed section
--
-- Progress rules after this migration:
--   * A section is finished when all its chapters are completed or its painting
--     was guessed. The next active section unlocks when every earlier active
--     section is finished.
--   * Within an unlocked section chapters still go in order. A guessed section
--     stays playable: its remaining chapters can be solved as usual.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Matching
-- -----------------------------------------------------------------------------

-- Lower case, accents removed (Turkish letters included), apostrophes dropped,
-- other punctuation to spaces, spaces collapsed, one leading article removed.
create function private.normalize_answer(p_text text)
returns text
language sql
stable
set search_path = ''
as $$
  select btrim(regexp_replace(
    btrim(regexp_replace(
      regexp_replace(
        lower(extensions.unaccent('extensions.unaccent'::regdictionary, translate(coalesce(p_text, ''), 'ıİ', 'iI'))),
        '[''’‘`´]', '', 'g'),
      '[^a-z0-9]+', ' ', 'g')),
    '^(the|la|le|il|der|die|das|el) ', ''));
$$;

-- Both arguments normalized. Exact, trigram similarity >= 0.8, or a few typos
-- (Levenshtein distance up to max(1, answer length / 8)).
create function private.answer_matches(p_input text, p_answer text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_input <> '' and p_answer <> '' and (
    p_input = p_answer
    or extensions.similarity(p_input, p_answer) >= 0.8
    or extensions.levenshtein(p_input, p_answer) <= greatest(1, char_length(p_answer) / 8)
  );
$$;

-- The painting's name, possibly with the artist's name around it. The artist's
-- name alone is never correct.
create function private.guess_matches_painting(p_painting_id uuid, p_input text)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  v_input text := private.normalize_answer(p_input);
  v_artist text;
  v_stripped text;
  v_token text;
begin
  if v_input = '' then
    return false;
  end if;

  select private.normalize_answer(p.artist) into v_artist from public.paintings p where p.id = p_painting_id;

  if v_artist <> '' and private.answer_matches(v_input, v_artist) then
    return false;
  end if;

  -- "vermeer inci kupeli kiz" → "inci kupeli kiz": drop the artist's name words (3+ letters).
  v_stripped := ' ' || v_input || ' ';
  for v_token in select t from regexp_split_to_table(coalesce(v_artist, ''), ' ') as t loop
    if char_length(v_token) >= 3 then
      v_stripped := replace(v_stripped, ' ' || v_token || ' ', ' ');
    end if;
  end loop;
  v_stripped := private.normalize_answer(v_stripped);

  if v_stripped = '' then
    return false;
  end if;

  return exists (
    select 1
    from public.painting_answers a
    where a.painting_id = p_painting_id
      and (private.answer_matches(v_input, private.normalize_answer(a.answer))
           or private.answer_matches(v_stripped, private.normalize_answer(a.answer)))
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Sections and tiles
-- -----------------------------------------------------------------------------
create function private.section_tiles_open(p_user_id uuid, p_section_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer
  from public.player_progress pp
  join public.chapters c on c.id = pp.chapter_id
  where pp.user_id = p_user_id and c.section_id = p_section_id;
$$;

-- All chapters completed, or the painting guessed.
create function private.section_finished(p_user_id uuid, p_section_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
      select 1 from public.player_section_state st
      where st.user_id = p_user_id and st.section_id = p_section_id and st.guessed_correctly
    )
    or not exists (
      select 1 from public.chapters c
      where c.section_id = p_section_id
        and not exists (select 1 from public.player_progress pp where pp.user_id = p_user_id and pp.chapter_id = c.id)
    );
$$;

-- Active, and every earlier active section finished.
create function private.section_unlocked(p_user_id uuid, p_section_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((
    select s.is_active and not exists (
      select 1 from public.sections e
      where e.is_active and e.order_index < s.order_index
        and not private.section_finished(p_user_id, e.id)
    )
    from public.sections s
    where s.id = p_section_id
  ), false);
$$;

-- The player's state in the section; on first entry the tiles are shuffled.
create function private.ensure_section_state(p_user_id uuid, p_section_id uuid)
returns public.player_section_state
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_state public.player_section_state;
begin
  insert into public.player_section_state (user_id, section_id, tile_order)
  select p_user_id, s.id, (
    select array_agg(i order by random()) from generate_series(0, s.grid_rows * s.grid_cols - 1) as i
  )
  from public.sections s
  where s.id = p_section_id
  on conflict (user_id, section_id) do nothing;

  select * into v_state
  from public.player_section_state
  where user_id = p_user_id and section_id = p_section_id
  for update;

  return v_state;
end;
$$;

-- An unfinished chapter the player may play now: its section is unlocked and
-- every earlier chapter of the section is completed.
create function private.chapter_playable(p_user_id uuid, p_chapter_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((
    select private.section_unlocked(p_user_id, c.section_id)
      and not exists (select 1 from public.player_progress pp where pp.user_id = p_user_id and pp.chapter_id = c.id)
      and not exists (
        select 1 from public.chapters e
        where e.section_id = c.section_id and e.order_index < c.order_index
          and not exists (select 1 from public.player_progress pp where pp.user_id = p_user_id and pp.chapter_id = e.id)
      )
    from public.chapters c
    where c.id = p_chapter_id
  ), false);
$$;

-- The first playable chapter in map order (null when there is none).
create or replace function private.current_chapter_id(p_user_id uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select c.id
  from public.chapters c
  join public.sections s on s.id = c.section_id
  where s.is_active
    and not exists (select 1 from public.player_progress pp where pp.user_id = p_user_id and pp.chapter_id = c.id)
    and private.section_unlocked(p_user_id, s.id)
  order by s.order_index, c.order_index
  limit 1;
$$;

-- After finishing a chapter: the next one in the same section if it is
-- playable, otherwise the first playable chapter in map order.
create function private.next_chapter_id(p_user_id uuid, p_chapter_id uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select n.id
      from public.chapters c
      join public.chapters n on n.section_id = c.section_id and n.order_index > c.order_index
      where c.id = p_chapter_id and private.chapter_playable(p_user_id, n.id)
      order by n.order_index
      limit 1
    ),
    private.current_chapter_id(p_user_id)
  );
$$;

-- -----------------------------------------------------------------------------
-- assign_puzzle: playable chapters instead of the single current chapter, and
-- the section's tile order is created on entry.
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
-- The section as the player sees it (shared by get_section_state and guess_painting)
-- -----------------------------------------------------------------------------
create function private.section_state_json(p_user_id uuid, p_section_id uuid)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_section public.sections;
  v_painting public.paintings;
  v_state public.player_section_state;
  v_unlocked boolean;
  v_total integer;
  v_tiles_open integer;
  v_open_tiles integer[];
  v_completed boolean;
  v_guessed boolean := false;
  v_revealed boolean;
  v_guesses_left integer := 1;
  v_tiles_until integer;
  v_can_guess boolean;
  v_next_chapter_id uuid;
begin
  select * into v_section from public.sections where id = p_section_id and is_active;
  if not found then
    raise exception 'section_not_found' using errcode = 'P0002';
  end if;

  select * into v_painting from public.paintings where id = v_section.painting_id;

  v_total := v_section.grid_rows * v_section.grid_cols;
  v_unlocked := private.section_unlocked(p_user_id, p_section_id);
  v_tiles_open := private.section_tiles_open(p_user_id, p_section_id);
  v_completed := v_tiles_open >= v_total;

  if v_unlocked then
    v_state := private.ensure_section_state(p_user_id, p_section_id);
    v_guessed := v_state.guessed_correctly;
    v_guesses_left := v_state.guesses_left;

    select coalesce(array_agg(v_state.tile_order[c.order_index] order by c.order_index), '{}')
    into v_open_tiles
    from public.chapters c
    join public.player_progress pp on pp.chapter_id = c.id and pp.user_id = p_user_id
    where c.section_id = p_section_id;

    select c.id into v_next_chapter_id
    from public.chapters c
    where c.section_id = p_section_id
      and not exists (select 1 from public.player_progress pp where pp.user_id = p_user_id and pp.chapter_id = c.id)
    order by c.order_index
    limit 1;
  else
    v_open_tiles := '{}';
  end if;

  v_revealed := v_completed or v_guessed;
  v_can_guess := v_unlocked and not v_guessed and v_tiles_open >= 1 and v_tiles_open < v_total and v_guesses_left > 0;
  v_tiles_until := case
    when v_revealed then null
    when v_guesses_left > 0 then 0
    else greatest(0, v_section.guess_cooldown_tiles - (v_tiles_open - v_state.tiles_opened_at_last_wrong_guess))
  end;

  return jsonb_build_object(
    'section_id', v_section.id,
    'order_index', v_section.order_index,
    'grid_rows', v_section.grid_rows,
    'grid_cols', v_section.grid_cols,
    'total_tiles', v_total,
    'unlocked', v_unlocked,
    'tiles_open', v_tiles_open,
    -- Tile indices (row-major) to show; every tile once the painting is revealed.
    'open_tiles', case
      when v_revealed then to_jsonb((select array_agg(i order by i) from generate_series(0, v_total - 1) as i))
      else to_jsonb(v_open_tiles)
    end,
    'completed', v_completed,
    'guessed_correctly', v_guessed,
    'revealed', v_revealed,
    'can_guess', v_can_guess,
    'guesses_left', case when v_guessed then 0 else v_guesses_left end,
    'tiles_until_next_guess', v_tiles_until,
    'next_chapter_id', case when v_unlocked then v_next_chapter_id end,
    'painting', jsonb_build_object(
      'id', v_painting.id,
      'storage_path', v_painting.storage_path,
      'width', v_painting.width,
      'height', v_painting.height
    ) || case when v_revealed then jsonb_build_object(
      'title', v_painting.title,
      'artist', v_painting.artist,
      'year', v_painting.year,
      'museum', v_painting.museum,
      'license', v_painting.license,
      'source_url', v_painting.source_url
    ) else '{}'::jsonb end
  );
end;
$$;

revoke all on function private.normalize_answer(text) from public;
revoke all on function private.answer_matches(text, text) from public;
revoke all on function private.guess_matches_painting(uuid, text) from public;
revoke all on function private.section_tiles_open(uuid, uuid) from public;
revoke all on function private.section_finished(uuid, uuid) from public;
revoke all on function private.section_unlocked(uuid, uuid) from public;
revoke all on function private.ensure_section_state(uuid, uuid) from public;
revoke all on function private.chapter_playable(uuid, uuid) from public;
revoke all on function private.next_chapter_id(uuid, uuid) from public;
revoke all on function private.section_state_json(uuid, uuid) from public;

-- -----------------------------------------------------------------------------
-- get_section_state
-- -----------------------------------------------------------------------------
create function public.get_section_state(p_section_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_section_id is null then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = v_user_id) then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  return private.section_state_json(v_user_id, p_section_id);
end;
$$;

-- -----------------------------------------------------------------------------
-- guess_painting
--
-- Needs: an unlocked section, at least one open tile, a closed tile left, a
-- guess left, and no correct guess yet.
--   Wrong: the guess is used up; another comes after guess_cooldown_tiles more tiles.
--   Right: guess_bonus_per_tile × closed tiles (reason 'guess_bonus'),
--          achievements painting_guessed and, with >= 75% of tiles closed,
--          sharp_eye (each once per player); the painting counts as revealed
--          and the next section unlocks.
-- -----------------------------------------------------------------------------
create function public.guess_painting(p_section_id uuid, p_text text)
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

  if v_state.guesses_left <= 0 then
    raise exception 'no_guesses_left' using errcode = '55000';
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
  else
    update public.player_section_state
    set guesses_left = guesses_left - 1,
        tiles_opened_at_last_wrong_guess = v_tiles_open
    where user_id = v_user_id and section_id = p_section_id;
  end if;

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

-- -----------------------------------------------------------------------------
-- save_puzzle_attempt: as before, plus the section's guess state
--   * guess_unlocked: the opened tile gave back a guess (after a wrong one).
--   * revealed_tile_index: the tile the completed chapter opened.
--   * No final_bonus in a section whose painting was guessed.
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
  v_state public.player_section_state;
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

  -- Progress: the tile opens; a guess may come back; the final bonus unless the painting was guessed
  if v_completed and not v_chapter_done then
    insert into public.player_progress (user_id, chapter_id, puzzle_id)
    values (v_user_id, v_chapter.id, v_attempt.puzzle_id);
    v_chapter_completed := true;

    v_state := private.ensure_section_state(v_user_id, v_section.id);
    v_tiles_open := private.section_tiles_open(v_user_id, v_section.id);
    v_revealed_tile := v_state.tile_order[v_chapter.order_index];

    if not v_state.guessed_correctly
       and v_state.guesses_left = 0
       and v_tiles_open < v_section.grid_rows * v_section.grid_cols
       and v_tiles_open - v_state.tiles_opened_at_last_wrong_guess >= v_section.guess_cooldown_tiles then
      update public.player_section_state
      set guesses_left = 1
      where user_id = v_user_id and section_id = v_section.id;
      v_guess_unlocked := true;
    end if;

    if v_chapter.is_final and not v_state.guessed_correctly then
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
    'section_completed', v_chapter_completed and v_tiles_open = v_section.grid_rows * v_section.grid_cols,
    'revealed_tile_index', v_revealed_tile,
    'guess_unlocked', v_guess_unlocked,
    'next_chapter_id', private.next_chapter_id(v_user_id, v_chapter.id)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
revoke all on function public.get_section_state(uuid) from public, anon;
revoke all on function public.guess_painting(uuid, text) from public, anon;

grant execute on function public.get_section_state(uuid) to authenticated;
grant execute on function public.guess_painting(uuid, text) to authenticated;
