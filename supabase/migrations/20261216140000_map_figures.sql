-- =============================================================================
-- Map figures (2026-12-16)
--
-- Figures stand at random in the hollows of the map's S that have no
-- decoration of their own (section_decorations): one per section, two from
-- 15 steps (the client places them). The files live in the public decorations
-- bucket under figures/; the rows list them. Written only with the service
-- role (npm run figure:sync, from assets/map/fig-*). get_journey returns the
-- list once, at the top: 'figures': [{ kind, path }].
-- Figures are seen before the painting is guessed: none may give it away.
-- =============================================================================

create table public.map_figures (
  -- Path in the decorations bucket: figures/{name}-{hash}.{ext}. A changed file gets a new path.
  storage_path text primary key check (storage_path ~ '^figures/.+'),
  kind public.decoration_kind not null,
  created_at timestamptz not null default now()
);

comment on table public.map_figures is
  'Figures the map puts at random beside the route where a section has no decoration. Written by scripts/sync-figures.ts.';

-- Read only through get_journey; written only with the service role.
alter table public.map_figures enable row level security;
revoke all on table public.map_figures from anon, authenticated;
grant select, insert, update, delete on table public.map_figures to service_role;

-- get_journey: + figures (body as in 20261216130000 otherwise).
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
      select jsonb_agg(jsonb_build_object('kind', f.kind, 'path', f.storage_path) order by f.storage_path)
      from public.map_figures f
    ), '[]'::jsonb)
  );
end;
$$;
