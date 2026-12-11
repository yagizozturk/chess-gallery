-- =============================================================================
-- Step types (specs/010-step-types)
--
-- Every step of the map has a type, which picks the icon on its button. The app
-- maps types to icons; the database only says which type a step has.
-- The type does not choose the puzzle: that still follows the player's rating.
-- =============================================================================

alter table public.chapters add column type public.puzzle_type not null default 'tactic';

comment on column public.chapters.type is
  'Icon of the step on the map. Does not affect which puzzle the step gets.';

-- The steps of get_journey: + type.
create or replace function private.section_map_progress(p_user_id uuid, p_section_id uuid, p_unlocked boolean)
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
    select c.id, c.order_index, c.type, c.is_final, p_unlocked and exists (
      select 1 from public.player_progress pp where pp.user_id = p_user_id and pp.chapter_id = c.id
    ) as completed
    from public.chapters c
    where c.section_id = p_section_id
  )
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'chapter_id', s.id,
      'order_index', s.order_index,
      'type', s.type,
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

-- The steps of get_section_state: + type.
create or replace function private.section_state_with_chapters(p_section_id uuid)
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

  return private.section_state_json(v_user_id, p_section_id)
    || jsonb_build_object('chapters', coalesce((
      select jsonb_agg(jsonb_build_object(
        'chapter_id', c.id,
        'order_index', c.order_index,
        'type', c.type,
        'is_final', c.is_final,
        'completed', exists (
          select 1 from public.player_progress pp where pp.user_id = v_user_id and pp.chapter_id = c.id
        )
      ) order by c.order_index)
      from public.chapters c
      where c.section_id = p_section_id
    ), '[]'::jsonb));
end;
$$;
