-- =============================================================================
-- Map figure shapes (2026-12-22)
--
-- A figure fills little of its box: a painter and his easel leave a corner
-- empty, a cat on a chaise leaves the top. The map fitted the whole box beside
-- the route, so the empty corners kept the figures small. shape is the
-- figure's silhouette on a coarse grid (npm run figure:sync, from the picture's
-- transparency): rows from the top, joined by '/', each a string of 0 (empty)
-- and 1 (drawn), left to right. The map fits the drawn cells instead of the box
-- (figureSpot in src/features/map/map-rows.ts). null (a Lottie, or before this):
-- the whole box. get_journey returns it with each figure:
-- 'figures': [{ kind, path, side, aspect, shape, not_in_sections }].
-- =============================================================================

alter table public.map_figures
  add column shape text check (shape ~ '^[01]+(/[01]+)*$');

comment on column public.map_figures.shape is
  'The figure''s silhouette on a coarse grid: rows from the top joined by /, 0 empty and 1 drawn. null: the whole box.';

-- get_journey: + shape of each figure (body as in 20261222150000 otherwise).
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
    ), '[]'::jsonb)
  );
end;
$$;
