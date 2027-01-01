-- =============================================================================
-- The first puzzle (specs/037-first-open)
--
-- Until a player has solved a puzzle, the step they are on gets one picked by a rule instead of by rating
-- alone: one move and mate for beginner, easy and medium, two moves for hard and expert, a little under
-- their level and well liked. Nothing suitable: the usual pick.
--
--   1. app_config.first_puzzle_rules: the rule of each start level.
--   2. private.pick_first_puzzle
--   3. assign_puzzle and get_offline_pack ask it first. The pack is downloaded right after onboarding, so it
--      may be the one that reserves the first puzzle.
-- No RPC changes its name, arguments or answer.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. The numbers
-- -----------------------------------------------------------------------------
insert into public.app_config (key, value, description) values (
  'first_puzzle_rules',
  '{
    "popular_pool": 50,
    "levels": {
      "beginner": { "mate": true, "player_moves": 1, "min": 600, "max": 700 },
      "easy": { "mate": true, "player_moves": 1, "min": 800, "max": 1050 },
      "medium": { "mate": true, "player_moves": 1, "min": 1000, "max": 1300 },
      "hard": { "mate": false, "player_moves": 2, "min": 1500, "max": 1650 },
      "expert": { "mate": false, "player_moves": 2, "min": 1800, "max": 1950 }
    }
  }',
  'The puzzle of a player who has solved none yet (specs/037-first-open), by start level: the checkmate theme or any, the player''s moves, the rating range. One of the popular_pool most popular that fit, at random.'
);

-- -----------------------------------------------------------------------------
-- 2. The pick
-- -----------------------------------------------------------------------------
-- Null for a player who has solved a puzzle, without a start level, or when no puzzle fits that the player
-- has not seen: the caller then picks as usual.
create function private.pick_first_puzzle(p_user_id uuid)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_rules jsonb;
  v_rule jsonb;
  v_puzzle_id uuid;
begin
  if exists (select 1 from public.puzzle_attempts a where a.user_id = p_user_id and a.status = 'completed') then
    return null;
  end if;

  select c.value into v_rules from public.app_config c where c.key = 'first_puzzle_rules';
  select v_rules -> 'levels' -> pr.start_level::text into v_rule from public.profiles pr where pr.id = p_user_id;

  if v_rule is null then
    return null;
  end if;

  select popular.id into v_puzzle_id
  from (
    select p.id
    from public.puzzles p
    join public.move_sequences ms on ms.id = p.move_sequence_id
    where p.is_active
      and p.rating between (v_rule ->> 'min')::integer and (v_rule ->> 'max')::integer
      and private.player_move_count(ms.moves) = (v_rule ->> 'player_moves')::integer
      and (
        not (v_rule ->> 'mate')::boolean
        or exists (
          select 1
          from public.puzzle_themes pt
          join public.themes t on t.id = pt.theme_id
          where pt.puzzle_id = p.id and t.slug = 'checkmate'
        )
      )
      -- Given up before, or waiting on another step.
      and not exists (select 1 from public.puzzle_attempts a where a.user_id = p_user_id and a.puzzle_id = p.id)
    order by p.popularity desc nulls last, random()
    limit (v_rules ->> 'popular_pool')::integer
  ) popular
  order by random()
  limit 1;

  return v_puzzle_id;
end;
$$;

revoke all on function private.pick_first_puzzle(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Who asks it (bodies as in 20261221120000 otherwise)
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

    v_puzzle_id := coalesce(private.pick_first_puzzle(p_user_id), private.pick_puzzle(p_user_id, v_rating));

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

create or replace function public.get_offline_pack()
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
      -- The step to play now may be the player's first puzzle.
      v_puzzle_id := case when v_step.step_index = 0 then private.pick_first_puzzle(v_user_id) end;
      v_puzzle_id := coalesce(v_puzzle_id, private.pick_puzzle(v_user_id, v_target));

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
