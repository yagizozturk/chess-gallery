-- =============================================================================
-- Single map (specs/008-single-map)
--
-- The app now has one map of every section, fed by one call. get_journey() gives
-- each section what only get_section_state() had so far:
--   * chapters: the section's steps with their completion;
--   * next_chapter_id: the step the player can play there (null when locked or done);
--   * can_guess, guesses_left, tiles_until_next_guess.
-- A locked section lists its steps (to draw them) but reports no progress.
-- =============================================================================

-- Steps and guess state of a section, as merged into get_journey's sections. The guess fields follow
-- the rules of private.section_state_json; 006_single_map.test.sql checks that both agree.
create function private.section_map_progress(p_user_id uuid, p_section_id uuid, p_unlocked boolean)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_section public.sections;
  v_state public.player_section_state;
  v_chapters jsonb;
  v_next_chapter_id uuid;
  v_total integer;
  v_tiles_open integer := 0;
  v_guessed boolean;
  v_guesses_left integer;
begin
  select * into v_section from public.sections where id = p_section_id;
  v_total := v_section.grid_rows * v_section.grid_cols;

  with steps as (
    select c.id, c.order_index, c.is_final, p_unlocked and exists (
      select 1 from public.player_progress pp where pp.user_id = p_user_id and pp.chapter_id = c.id
    ) as completed
    from public.chapters c
    where c.section_id = p_section_id
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'chapter_id', s.id,
      'order_index', s.order_index,
      'is_final', s.is_final,
      'completed', s.completed
    ) order by s.order_index), '[]'::jsonb),
    count(*) filter (where s.completed),
    (array_agg(s.id order by s.order_index) filter (where p_unlocked and not s.completed))[1]
  into v_chapters, v_tiles_open, v_next_chapter_id
  from steps s;

  if p_unlocked then
    select * into v_state from public.player_section_state where user_id = p_user_id and section_id = p_section_id;
  end if;
  -- No row yet: the player has not entered the section, so the starting guess is untouched.
  v_guessed := coalesce(v_state.guessed_correctly, false);
  v_guesses_left := coalesce(v_state.guesses_left, 1);

  return jsonb_build_object(
    'chapters', v_chapters,
    'next_chapter_id', v_next_chapter_id,
    'can_guess', p_unlocked and not v_guessed and v_tiles_open >= 1 and v_tiles_open < v_total and v_guesses_left > 0,
    'guesses_left', case when v_guessed then 0 else v_guesses_left end,
    'tiles_until_next_guess', case
      when v_guessed or v_tiles_open >= v_total then null
      when v_guesses_left > 0 then 0
      else greatest(0, v_section.guess_cooldown_tiles - (v_tiles_open - v_state.tiles_opened_at_last_wrong_guess))
    end
  );
end;
$$;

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
  return v_journey || jsonb_build_object('sections', coalesce((
    select jsonb_agg(
      s
      || private.section_map_progress(v_user_id, (s ->> 'section_id')::uuid, s ->> 'status' <> 'locked')
      || jsonb_build_object('painting', private.localize_painting(s -> 'painting', p_locale))
      order by ord)
    from jsonb_array_elements(v_journey -> 'sections') with ordinality as e (s, ord)
  ), '[]'::jsonb));
end;
$$;

revoke all on function private.section_map_progress(uuid, uuid, boolean) from public;
