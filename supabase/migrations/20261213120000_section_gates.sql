-- =============================================================================
-- Section gates (specs/013-dark-map)
--
-- A section may stand on a gate: a full-width picture (a museum entrance) under
-- its first step. At most one per section; most sections have none. The file
-- lives in the public "decorations" bucket, next to the bend decorations (012).
-- get_journey returns it with each section, or null.
-- Gates are seen before the painting is guessed: none may give it away.
-- =============================================================================

create table public.section_gates (
  section_id uuid primary key references public.sections (id) on delete cascade,
  kind public.decoration_kind not null,
  -- Path in the decorations bucket. A new file gets a new path (devices cache by path).
  storage_path text not null check (storage_path <> ''),
  -- Height / width: the map gives the gate the screen's width and this height.
  aspect numeric not null check (aspect > 0 and aspect <= 4),
  created_at timestamptz not null default now()
);

comment on table public.section_gates is
  'Full-width picture under a section''s first step on the map. Written by scripts/set-gate.ts.';
comment on column public.section_gates.aspect is
  'Height divided by width of the picture.';

-- Read only through get_journey; written only with the service role.
alter table public.section_gates enable row level security;
revoke all on table public.section_gates from anon, authenticated;

-- get_journey: + gate of each section, { kind, path, aspect } or null.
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
          ))
        order by ord)
      from jsonb_array_elements(v_journey -> 'sections') with ordinality as e (s, ord)
    ), '[]'::jsonb),
    'player', jsonb_build_object(
      -- The same sum as leaderboard_all_time.
      'coins', (select coalesce(sum(l.amount), 0)::bigint from public.currency_ledger l where l.user_id = v_user_id),
      'clean_streak', coalesce((select st.current_clean_streak from public.player_streaks st where st.user_id = v_user_id), 0)
    )
  );
end;
$$;

revoke all on function public.get_journey(text) from public, anon;
grant execute on function public.get_journey(text) to authenticated;
