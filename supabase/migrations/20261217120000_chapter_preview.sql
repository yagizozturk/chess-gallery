-- =============================================================================
-- Step popup on the map (specs/023-step-popup).
--
-- A tap on a playable step opens a small popup with the step's number, the
-- puzzle's main theme and its rating, and a Start button. The puzzle is picked
-- when the chapter is first assigned, so get_chapter_preview assigns it (as
-- next_puzzle_for_chapter does) without starting the clock: Start then calls
-- start_puzzle_attempt, which finds the same attempt and starts it.
--
-- Returns only what the popup shows, not the moves. Calling it again returns
-- the same puzzle (an idle started attempt is expired and the chapter gets a
-- new attempt on the same puzzle, as on any assignment).
-- =============================================================================

create function public.get_chapter_preview(p_chapter_id uuid)
returns table (
  puzzle_rating smallint,
  theme_slug text,
  theme_title text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_attempt public.puzzle_attempts;
begin
  v_attempt := private.assign_puzzle(auth.uid(), p_chapter_id);

  return query
  select p.rating, th.slug, th.title
  from public.puzzles p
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

revoke all on function public.get_chapter_preview(uuid) from public, anon;
grant execute on function public.get_chapter_preview(uuid) to authenticated;
