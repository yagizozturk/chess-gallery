-- =============================================================================
-- Painting descriptions (2026-12-17)
--
-- A few sentences about a painting, shown once it is revealed: in the map's
-- full-screen viewer (a tap on the painting) and in the gallery's popup. One
-- row per painting and language, written only with the service role (npm run
-- painting-description:sync, from assets/map/painting-descriptions.json).
--
-- Every RPC that gives a painting runs it through private.localize_painting,
-- which adds title and artist only to a revealed painting (one that already has
-- a 'title'). It now adds 'description' as well: the caller's language, else
-- English, else null. An unrevealed painting gets none: the text would give it
-- away.
-- =============================================================================

create table public.painting_descriptions (
  painting_id uuid not null references public.paintings (id) on delete cascade,
  -- 'en', 'tr', ... (as painting_titles.locale)
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  description text not null check (btrim(description) <> '' and char_length(description) <= 2000),
  primary key (painting_id, locale)
);

-- Read only through the RPCs; written only with the service role.
alter table public.painting_descriptions enable row level security;
revoke all on table public.painting_descriptions from anon, authenticated;
grant select, insert, update, delete on table public.painting_descriptions to service_role;

-- A painting's description in a locale ('tr', 'tr-TR', null = en): that language, else English, else null.
create function private.painting_description(p_painting_id uuid, p_locale text)
returns text
language sql
stable
set search_path = ''
as $$
  select d.description
  from public.painting_descriptions d
  where d.painting_id = p_painting_id
    and d.locale in (p_locale, split_part(coalesce(p_locale, ''), '-', 1), 'en')
  order by case d.locale
    when p_locale then 0
    when split_part(coalesce(p_locale, ''), '-', 1) then 1
    else 2
  end
  limit 1;
$$;

revoke all on function private.painting_description(uuid, text) from public, anon, authenticated;

-- As in 20261209170000, + description.
create or replace function private.localize_painting(p_painting jsonb, p_locale text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when p_painting is null or jsonb_typeof(p_painting) <> 'object' or not (p_painting ? 'title') then p_painting
    else p_painting
      || private.painting_display((p_painting ->> 'id')::uuid, p_locale)
      || jsonb_build_object('description', private.painting_description((p_painting ->> 'id')::uuid, p_locale))
  end;
$$;

revoke all on function private.localize_painting(jsonb, text) from public;
