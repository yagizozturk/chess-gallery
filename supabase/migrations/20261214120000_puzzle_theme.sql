-- =============================================================================
-- The puzzle screen (specs/014-puzzle-screen) shows the puzzle's main theme
-- under its title, next to its rating.
--
-- start_puzzle_attempt also returns theme_slug and theme_title: the puzzle's
-- heaviest theme in puzzle_themes (weight, then slug for a fixed pick), or
-- null when it has none. The app translates the slug and falls back to the
-- title (opening names stay as they are).
-- The return type changes, so the function is dropped and created again.
-- =============================================================================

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
  started_at timestamptz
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
begin
  v_attempt := private.assign_puzzle(v_user_id, p_chapter_id);

  if v_attempt.started_at is null then
    update public.puzzle_attempts a set started_at = now()
    where a.id = v_attempt.id
    returning * into v_attempt;
  end if;

  return query
  select v_attempt.id, p.id, p.type, p.rating, th.slug, th.title, ms.start_fen, ms.setup_move, ms.moves, c.is_final,
         exists (select 1 from public.player_progress pp where pp.user_id = v_user_id and pp.chapter_id = c.id),
         v_attempt.started_at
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

revoke all on function public.start_puzzle_attempt(uuid) from public, anon;
grant execute on function public.start_puzzle_attempt(uuid) to authenticated;
