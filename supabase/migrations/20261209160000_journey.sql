-- =============================================================================
-- Journey map
--   * get_journey(): every active section for the main map in one call: status,
--     progress, signed URLs of the tiles the player opened, and the painting's
--     name once revealed. A locked section gives neither tiles nor name.
--   * get_section_state() also lists the section's chapters (steps of the
--     section map) with their completion.
-- =============================================================================

create function public.get_journey()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_url_ttl_seconds constant integer := 3600;
  v_user_id uuid := auth.uid();
  v_section public.sections;
  v_painting public.paintings;
  v_unlocked boolean;
  v_finished boolean;
  v_guessed boolean;
  v_total integer;
  v_tiles_open integer;
  v_revealed boolean;
  v_paths jsonb;
  v_rows jsonb[] := '{}'::jsonb[];
  v_all_paths text[] := '{}'::text[];
  v_urls jsonb;
  v_row jsonb;
  v_result jsonb := '[]'::jsonb;
  v_focus uuid;
  v_last_completed uuid;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = v_user_id) then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  -- Pass 1: state and image paths of every section (signing happens once, below).
  for v_section in
    select * from public.sections where is_active order by order_index
  loop
    select * into v_painting from public.paintings where id = v_section.painting_id;
    v_total := v_section.grid_rows * v_section.grid_cols;
    v_unlocked := private.section_unlocked(v_user_id, v_section.id);

    if v_unlocked then
      v_tiles_open := private.section_tiles_open(v_user_id, v_section.id);
      v_finished := private.section_finished(v_user_id, v_section.id);
      v_guessed := coalesce((
        select st.guessed_correctly from public.player_section_state st
        where st.user_id = v_user_id and st.section_id = v_section.id
      ), false);
      v_revealed := v_guessed or v_tiles_open >= v_total;
      v_paths := private.section_image_paths(v_user_id, v_section.id);

      v_all_paths := v_all_paths || coalesce((
        select array_agg(t ->> 'path') from jsonb_array_elements(v_paths -> 'tiles') as t
      ), '{}'::text[]);
      if v_paths ->> 'full' is not null then
        v_all_paths := v_all_paths || (v_paths ->> 'full');
      end if;
    else
      v_tiles_open := 0;
      v_finished := false;
      v_guessed := false;
      v_revealed := false;
      v_paths := jsonb_build_object('tiles', '[]'::jsonb, 'full', null);
    end if;

    if v_focus is null and v_unlocked and not v_finished then
      v_focus := v_section.id;
    end if;
    if v_finished then
      v_last_completed := v_section.id;
    end if;

    v_rows := v_rows || jsonb_build_object(
      'section_id', v_section.id,
      'order_index', v_section.order_index,
      'grid_rows', v_section.grid_rows,
      'grid_cols', v_section.grid_cols,
      'total_tiles', v_total,
      'status', case when not v_unlocked then 'locked' when v_finished then 'completed' else 'active' end,
      'tiles_open', v_tiles_open,
      'guessed_correctly', v_guessed,
      'revealed', v_revealed,
      '_paths', v_paths,
      'painting', jsonb_build_object('id', v_painting.id, 'width', v_painting.width, 'height', v_painting.height)
        || case when v_revealed then jsonb_build_object(
          'title', v_painting.title,
          'artist', v_painting.artist,
          'year', v_painting.year,
          'museum', v_painting.museum
        ) else '{}'::jsonb end
    );
  end loop;

  -- One signing request for every image on the map.
  v_urls := private.sign_storage_paths('tiles', v_all_paths, c_url_ttl_seconds);

  -- Pass 2: paths → signed URLs.
  foreach v_row in array v_rows loop
    v_result := v_result || jsonb_build_array(
      (v_row - '_paths')
      || jsonb_build_object(
        'tiles', coalesce((
          select jsonb_agg(jsonb_build_object(
            'tile_index', (t ->> 'tile_index')::int,
            'url', v_urls -> (t ->> 'path')
          ))
          from jsonb_array_elements(v_row -> '_paths' -> 'tiles') as t
        ), '[]'::jsonb)
      )
      || jsonb_build_object(
        'painting', (v_row -> 'painting') || case when (v_row ->> 'revealed')::boolean then jsonb_build_object(
          'full_image_url', v_urls -> (v_row -> '_paths' ->> 'full')
        ) else '{}'::jsonb end
      )
    );
  end loop;

  return jsonb_build_object(
    'sections', v_result,
    -- Where the map opens: the section being played, else the last finished one.
    'focus_section_id', coalesce(v_focus, v_last_completed, (v_result -> 0 ->> 'section_id')::uuid),
    'urls_expire_at', now() + make_interval(secs => c_url_ttl_seconds)
  );
end;
$$;

-- get_section_state + the section's chapters (steps on the section map).
create or replace function public.get_section_state(p_section_id uuid)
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

revoke all on function public.get_journey() from public, anon;
grant execute on function public.get_journey() to authenticated;
