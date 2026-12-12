-- =============================================================================
-- Map decorations (specs/012-map-decorations)
--
-- Every bend of a section's route can have a decoration in its empty side: a
-- Lottie animation, or a still/animated image when there is no animation.
-- The files live in the public "decorations" bucket; the rows say which file
-- stands at which bend. get_journey returns them with each section.
-- Decorations are seen before the painting is guessed: none may give it away.
-- =============================================================================

create type public.decoration_kind as enum ('lottie', 'image');

create table public.section_decorations (
  section_id uuid not null references public.sections (id) on delete cascade,
  -- 0 = the first bend from the top (its empty side is on the right), 1 = the next (left)…
  bend smallint not null check (bend >= 0),
  kind public.decoration_kind not null,
  -- Path in the decorations bucket. A new file gets a new path (devices cache by path).
  storage_path text not null check (storage_path <> ''),
  created_at timestamptz not null default now(),
  primary key (section_id, bend)
);

comment on table public.section_decorations is
  'Decoration at a bend of a section''s route on the map. Written by scripts/set-decoration.ts.';
comment on column public.section_decorations.kind is
  'lottie: Lottie JSON. image: PNG, WebP or GIF (WebP and GIF may be animated).';

-- Read only through get_journey; written only with the service role.
alter table public.section_decorations enable row level security;
revoke all on table public.section_decorations from anon, authenticated;

-- Public bucket: decorations are not secret, and public URLs cache well.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('decorations', 'decorations', true, 2097152, array['application/json', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

-- get_journey: + decorations of each section, [{ bend, kind, path }] by bend.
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
          ), '[]'::jsonb))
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
