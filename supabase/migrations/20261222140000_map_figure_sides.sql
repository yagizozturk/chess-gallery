-- =============================================================================
-- Map figure sides and shapes (2026-12-22)
--
-- A figure is drawn for one side of the screen: a figure named *_right stands
-- only in a hollow on the right of the route, *_left only on the left, *_mix on
-- either (npm run figure:sync, from assets/map/right-left). Figures are no
-- longer square: aspect (height / width) lets the map fit the figure's own box
-- in a hollow. get_journey returns both with each figure:
-- 'figures': [{ kind, path, side, aspect }].
-- =============================================================================

alter table public.map_figures
  add column side text not null default 'any' check (side in ('left', 'right', 'any')),
  add column aspect numeric(6, 4) not null default 1 check (aspect > 0 and aspect <= 4);

comment on column public.map_figures.side is
  'The side of the screen the figure is drawn for: left, right or any (the file name ends in _left, _right or _mix).';
comment on column public.map_figures.aspect is
  'Height / width of the figure''s picture (1 for a square).';

-- get_journey: + side and aspect of each figure (body as in 20261216140000 otherwise).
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
      select jsonb_agg(jsonb_build_object('kind', f.kind, 'path', f.storage_path, 'side', f.side, 'aspect', f.aspect) order by f.storage_path)
      from public.map_figures f
    ), '[]'::jsonb)
  );
end;
$$;
