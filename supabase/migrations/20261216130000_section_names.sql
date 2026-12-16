-- =============================================================================
-- Section names (2026-12-16)
--
-- The map marks where a section starts with a line, "SECTION n" and the
-- section's own name ("The Grand Gallery"): a name of the room, not of the
-- painting, so it gives nothing away. One row per section and language,
-- written only with the service role (npm run section-name:sync, from
-- assets/map/section-names.json). get_journey gives each section 'name' in the
-- caller's language, else English, else null (the map then shows the number
-- only).
-- =============================================================================

create table public.section_names (
  section_id uuid not null references public.sections (id) on delete cascade,
  -- 'en', 'tr', ... (a language, as painting_titles.locale)
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  name text not null check (btrim(name) <> '' and char_length(name) <= 60),
  primary key (section_id, locale)
);

-- Read only through get_journey; written only with the service role.
alter table public.section_names enable row level security;
revoke all on table public.section_names from anon, authenticated;
grant select, insert, update, delete on table public.section_names to service_role;

-- A section's name in a locale ('tr', 'tr-TR', null = en): that language, else English, else null.
create function private.section_name(p_section_id uuid, p_locale text)
returns text
language sql
stable
set search_path = ''
as $$
  select n.name
  from public.section_names n
  where n.section_id = p_section_id
    and n.locale in (p_locale, split_part(coalesce(p_locale, ''), '-', 1), 'en')
  order by case n.locale
    when p_locale then 0
    when split_part(coalesce(p_locale, ''), '-', 1) then 1
    else 2
  end
  limit 1;
$$;

revoke all on function private.section_name(uuid, text) from public, anon, authenticated;

-- get_journey: + name of each section (body as in 20261216120000 otherwise).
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
    )
  );
end;
$$;
