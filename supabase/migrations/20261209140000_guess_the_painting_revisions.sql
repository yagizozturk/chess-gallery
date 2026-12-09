-- =============================================================================
-- Guess the Painting, revised (2026-12-09)
--
--   1. Tile images: private "tiles" bucket, {section_id}/{tile_index}.webp and
--      {section_id}/full.webp (written by scripts/slice-painting.ts).
--      get_section_state returns signed URLs (60 min) for the player's open
--      tiles only, and for full.webp only once the painting is revealed.
--      The database signs through the Storage API (http extension) with the
--      service key kept in Vault: secrets storage_url (public Storage URL),
--      service_role_key and, where the database reaches Storage at another
--      address (the local stack), storage_internal_url.
--   2. Achievements pay coins: painting_guessed 25, sharp_eye 50 (reason 'achievement').
--   3. guess_unlocked is also true when the first tile opens.
--   4. Matching is looser: Levenshtein up to max(1, length/6), common Turkish
--      suffixes dropped, an answer contained in the guess counts, and word-by-
--      word Double Metaphone ("Starry Nite" = "Starry Night").
-- =============================================================================

create extension if not exists http with schema extensions;

-- -----------------------------------------------------------------------------
-- 1. Tile images
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tiles', 'tiles', false, 5242880, array['image/webp'])
on conflict (id) do nothing;
-- No storage.objects policies for this bucket: clients get files only through signed URLs.

-- The client no longer needs a path: images come as signed URLs.
revoke select (storage_path) on table public.paintings from anon, authenticated;

comment on column public.paintings.storage_path is
  'Path of the full image in the private tiles bucket ({section_id}/full.webp), set by scripts/slice-painting.ts.';

create function private.vault_secret(p_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1;
$$;

-- Called by scripts/slice-painting.ts --target remote (service role only).
create function public.configure_storage_signing(
  p_storage_url text,
  p_service_role_key text,
  p_storage_internal_url text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_value text;
  v_id uuid;
begin
  if p_storage_url is null or p_storage_url !~ '^https?://' or coalesce(p_service_role_key, '') = '' then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  for v_name, v_value in
    select * from (values
      ('storage_url', rtrim(p_storage_url, '/')),
      ('service_role_key', p_service_role_key),
      ('storage_internal_url', rtrim(p_storage_internal_url, '/'))
    ) as s (name, value)
  loop
    select id into v_id from vault.secrets where name = v_name;
    if v_value is null then
      if v_id is not null then
        delete from vault.secrets where id = v_id;
      end if;
    elsif v_id is null then
      perform vault.create_secret(v_value, v_name);
    else
      perform vault.update_secret(v_id, v_value);
    end if;
  end loop;
end;
$$;

-- Signs object paths of a bucket: { path: url }. Paths that cannot be signed
-- (missing object, Storage down, signing not configured) are left out.
create function private.sign_storage_paths(p_bucket text, p_paths text[], p_expires_in integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_public_url text := rtrim(private.vault_secret('storage_url'), '/');
  v_internal_url text := rtrim(coalesce(private.vault_secret('storage_internal_url'), private.vault_secret('storage_url')), '/');
  v_key text := private.vault_secret('service_role_key');
  v_headers extensions.http_header[];
  v_response extensions.http_response;
  v_item jsonb;
  v_result jsonb := '{}'::jsonb;
begin
  if coalesce(cardinality(p_paths), 0) = 0 then
    return v_result;
  end if;

  if v_public_url is null or v_key is null then
    raise warning 'tile URLs not signed: set the Vault secrets storage_url and service_role_key';
    return v_result;
  end if;

  v_headers := array[extensions.http_header('apikey', v_key)];
  -- New-style secret keys (sb_secret_...) go in apikey only; legacy JWT keys also as the bearer token.
  if v_key not like 'sb\_%' then
    v_headers := v_headers || extensions.http_header('Authorization', 'Bearer ' || v_key);
  end if;

  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '5000');

  v_response := extensions.http((
    'POST',
    v_internal_url || '/object/sign/' || p_bucket,
    v_headers,
    'application/json',
    jsonb_build_object('expiresIn', p_expires_in, 'paths', to_jsonb(p_paths))::text
  )::extensions.http_request);

  if v_response.status <> 200 then
    raise warning 'tile URLs not signed: Storage answered %: %', v_response.status, left(v_response.content, 200);
    return v_result;
  end if;

  for v_item in select value from jsonb_array_elements(v_response.content::jsonb) loop
    if v_item ->> 'signedURL' is not null then
      v_result := v_result || jsonb_build_object(v_item ->> 'path', v_public_url || (v_item ->> 'signedURL'));
    end if;
  end loop;

  return v_result;
exception when others then
  raise warning 'tile URLs not signed: %', sqlerrm;
  return '{}'::jsonb;
end;
$$;

-- The bucket paths the player may see in a section: open tiles in the order
-- they opened, and the full image once revealed (guessed or all tiles open).
create function private.section_image_paths(p_user_id uuid, p_section_id uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_section public.sections;
  v_state public.player_section_state;
  v_tiles jsonb;
  v_tiles_open integer;
  v_revealed boolean;
begin
  select * into v_section from public.sections where id = p_section_id;
  select * into v_state from public.player_section_state where user_id = p_user_id and section_id = p_section_id;

  if v_state is null then
    return jsonb_build_object('tiles', '[]'::jsonb, 'full', null);
  end if;

  select
    coalesce(jsonb_agg(jsonb_build_object(
      'tile_index', v_state.tile_order[c.order_index],
      'path', p_section_id || '/' || v_state.tile_order[c.order_index] || '.webp'
    ) order by c.order_index), '[]'::jsonb),
    count(*)
  into v_tiles, v_tiles_open
  from public.chapters c
  join public.player_progress pp on pp.chapter_id = c.id and pp.user_id = p_user_id
  where c.section_id = p_section_id;

  v_revealed := v_state.guessed_correctly or v_tiles_open >= v_section.grid_rows * v_section.grid_cols;

  return jsonb_build_object(
    'tiles', v_tiles,
    'full', case when v_revealed then p_section_id || '/full.webp' end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- section_state_json: signed URLs instead of the storage path
-- -----------------------------------------------------------------------------
create or replace function private.section_state_json(p_user_id uuid, p_section_id uuid)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  c_url_ttl_seconds constant integer := 3600;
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
  v_paths jsonb := jsonb_build_object('tiles', '[]'::jsonb, 'full', null);
  v_all_paths text[];
  v_urls jsonb;
  v_tiles jsonb;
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

    v_paths := private.section_image_paths(p_user_id, p_section_id);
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

  -- One signing request for every image the player may see.
  select array_agg(t ->> 'path') into v_all_paths from jsonb_array_elements(v_paths -> 'tiles') as t;
  if v_paths ->> 'full' is not null then
    v_all_paths := coalesce(v_all_paths, '{}') || (v_paths ->> 'full');
  end if;
  v_urls := private.sign_storage_paths('tiles', v_all_paths, c_url_ttl_seconds);

  select coalesce(jsonb_agg(jsonb_build_object('tile_index', (t ->> 'tile_index')::int, 'url', v_urls -> (t ->> 'path'))), '[]'::jsonb)
  into v_tiles
  from jsonb_array_elements(v_paths -> 'tiles') as t;

  return jsonb_build_object(
    'section_id', v_section.id,
    'order_index', v_section.order_index,
    'grid_rows', v_section.grid_rows,
    'grid_cols', v_section.grid_cols,
    'total_tiles', v_total,
    'unlocked', v_unlocked,
    'tiles_open', v_tiles_open,
    -- Tile indices (row-major) the player earned, in the order they opened.
    'open_tiles', to_jsonb(v_open_tiles),
    -- Signed URLs for those tiles (url null when the image is missing or signing is not set up).
    'tiles', v_tiles,
    'urls_expire_at', now() + make_interval(secs => c_url_ttl_seconds),
    'completed', v_completed,
    'guessed_correctly', v_guessed,
    'revealed', v_revealed,
    'can_guess', v_can_guess,
    'guesses_left', case when v_guessed then 0 else v_guesses_left end,
    'tiles_until_next_guess', v_tiles_until,
    'next_chapter_id', case when v_unlocked then v_next_chapter_id end,
    'painting', jsonb_build_object(
      'id', v_painting.id,
      'width', v_painting.width,
      'height', v_painting.height
    ) || case when v_revealed then jsonb_build_object(
      'title', v_painting.title,
      'artist', v_painting.artist,
      'year', v_painting.year,
      'museum', v_painting.museum,
      'license', v_painting.license,
      'source_url', v_painting.source_url,
      'full_image_url', v_urls -> (v_paths ->> 'full')
    ) else '{}'::jsonb end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Achievement coins
-- -----------------------------------------------------------------------------
update public.achievements set coin_reward = 25 where slug = 'painting_guessed';
update public.achievements set coin_reward = 50 where slug = 'sharp_eye';

-- -----------------------------------------------------------------------------
-- 3. A tile opened: guess state and final bonus
--   guess_unlocked: the first tile makes the starting guess usable, or after a
--   wrong guess guess_cooldown_tiles more tiles give a guess back. Never when
--   the painting is guessed or every tile is open.
-- -----------------------------------------------------------------------------
create function private.on_tile_opened(
  p_user_id uuid,
  p_section public.sections,
  p_chapter public.chapters,
  out tiles_open integer,
  out revealed_tile_index integer,
  out guess_unlocked boolean,
  out final_bonus integer
)
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_state public.player_section_state;
  v_total integer := p_section.grid_rows * p_section.grid_cols;
begin
  v_state := private.ensure_section_state(p_user_id, p_section.id);
  tiles_open := private.section_tiles_open(p_user_id, p_section.id);
  revealed_tile_index := v_state.tile_order[p_chapter.order_index];
  guess_unlocked := false;
  final_bonus := 0;

  if not v_state.guessed_correctly and tiles_open < v_total then
    if tiles_open = 1 and v_state.guesses_left > 0 then
      guess_unlocked := true;
    elsif v_state.guesses_left = 0
          and tiles_open - v_state.tiles_opened_at_last_wrong_guess >= p_section.guess_cooldown_tiles then
      update public.player_section_state
      set guesses_left = 1
      where user_id = p_user_id and section_id = p_section.id;
      guess_unlocked := true;
    end if;
  end if;

  if p_chapter.is_final and not v_state.guessed_correctly then
    final_bonus := p_section.final_bonus;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- save_puzzle_attempt: the tile logic moves to private.on_tile_opened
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
-- 4. Matching
-- -----------------------------------------------------------------------------

-- Lower case, accents removed (Turkish letters included), apostrophes dropped,
-- other punctuation to spaces, one leading article removed, and common Turkish
-- possessive/genitive endings (-ı -i -u -ü -sı -si -su -sü -nın -nin -in -ın)
-- dropped from words that keep at least 3 letters ("kızı" → "kiz",
-- "vermeer'in" → "vermeer"). Answers go through the same function, so a word
-- that merely ends like a suffix changes the same way on both sides.
create or replace function private.normalize_answer(p_text text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_text text;
  v_word text;
  v_words text[] := '{}'::text[];
begin
  v_text := btrim(regexp_replace(
    btrim(regexp_replace(
      regexp_replace(
        lower(extensions.unaccent('extensions.unaccent'::regdictionary, translate(coalesce(p_text, ''), 'ıİ', 'iI'))),
        '[''’‘`´]', '', 'g'),
      '[^a-z0-9]+', ' ', 'g')),
    '^(the|la|le|il|der|die|das|el) ', ''));

  if v_text = '' then
    return '';
  end if;

  foreach v_word in array string_to_array(v_text, ' ') loop
    -- Accents are already gone: nın/nin → nin, sı/si → si, su/sü → su, ın/in → in, ı/i → i, u/ü → u.
    v_words := v_words || regexp_replace(v_word, '^([a-z0-9]{3,}?)(nin|si|su|in|i|u)$', '\1');
  end loop;

  return array_to_string(v_words, ' ');
end;
$$;

-- Same name, allowing for typos and spelling by ear (both arguments normalized):
-- exact, trigram similarity >= 0.8, Levenshtein <= max(1, length / 6), or the
-- same number of words with each pair starting alike and sounding alike
-- (Double Metaphone).
create function private.text_similar(p_input text, p_answer text)
returns boolean
language plpgsql
stable
set search_path = ''
as $$
declare
  v_in text[];
  v_ans text[];
begin
  if coalesce(p_input, '') = '' or coalesce(p_answer, '') = '' then
    return false;
  end if;

  if p_input = p_answer
     or extensions.similarity(p_input, p_answer) >= 0.8
     or extensions.levenshtein(p_input, p_answer) <= greatest(1, char_length(p_answer) / 6) then
    return true;
  end if;

  v_in := string_to_array(p_input, ' ');
  v_ans := string_to_array(p_answer, ' ');
  if cardinality(v_in) <> cardinality(v_ans) then
    return false;
  end if;

  for i in 1 .. cardinality(v_ans) loop
    if left(v_in[i], 1) <> left(v_ans[i], 1)
       or extensions.dmetaphone(v_in[i]) <> extensions.dmetaphone(v_ans[i])
       or extensions.dmetaphone(v_ans[i]) = '' then
      return false;
    end if;
  end loop;

  return true;
end;
$$;

-- An accepted answer: similar to the whole guess, or found whole inside it
-- ("johannes vermeer girl with a pearl earring").
create or replace function private.answer_matches(p_input text, p_answer text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(p_input, '') <> '' and coalesce(p_answer, '') <> '' and (
    private.text_similar(p_input, p_answer)
    or position(' ' || p_answer || ' ' in ' ' || p_input || ' ') > 0
  );
$$;

-- The painting's name, possibly with other words around it. The artist's name
-- alone (or anything similar to it) is never correct.
create or replace function private.guess_matches_painting(p_painting_id uuid, p_input text)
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

  if v_artist <> '' and private.text_similar(v_input, v_artist) then
    return false;
  end if;

  -- Without the artist's name words (3+ letters); nothing left means only the artist was named.
  v_stripped := ' ' || v_input || ' ';
  for v_token in select t from regexp_split_to_table(coalesce(v_artist, ''), ' ') as t loop
    if char_length(v_token) >= 3 then
      v_stripped := replace(v_stripped, ' ' || v_token || ' ', ' ');
    end if;
  end loop;
  v_stripped := btrim(regexp_replace(v_stripped, '\s+', ' ', 'g'));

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
-- Grants
-- -----------------------------------------------------------------------------
revoke all on function private.vault_secret(text) from public;
revoke all on function private.sign_storage_paths(text, text[], integer) from public;
revoke all on function private.section_image_paths(uuid, uuid) from public;
revoke all on function private.on_tile_opened(uuid, public.sections, public.chapters) from public;
revoke all on function private.text_similar(text, text) from public;

revoke all on function public.configure_storage_signing(text, text, text) from public, anon, authenticated;
grant execute on function public.configure_storage_signing(text, text, text) to service_role;
