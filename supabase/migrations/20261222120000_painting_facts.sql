-- =============================================================================
-- Painting facts (2026-12-22, specs/032-painting-screens)
--
-- Two or three short facts about a painting, each a heading and a line or two,
-- shown once the painting is revealed (the gallery, "Behind the painting").
-- Players skip long paragraphs; these replace the description where a painting
-- has them. One row per painting, language and position, written only with the
-- service role (npm run painting-fact:sync, from assets/map/painting-facts.json).
--
-- Additive only: the description and every field the RPCs return stay as they
-- are, so the app already in the stores keeps working. private.localize_painting
-- adds 'facts' next to 'description', and like the title only to a revealed
-- painting (one that already has a 'title'): the facts would give it away.
-- The offline pack does not carry them (it carries no title either).
-- =============================================================================

create table public.painting_facts (
  painting_id uuid not null references public.paintings (id) on delete cascade,
  -- 'en', 'tr', ... (as painting_titles.locale)
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  -- 1, 2, 3: the order on the card. At most three facts per painting and language.
  position smallint not null check (position between 1 and 3),
  heading text not null check (btrim(heading) <> '' and char_length(heading) <= 28),
  body text not null check (btrim(body) <> '' and char_length(body) <= 110),
  primary key (painting_id, locale, position)
);

comment on table public.painting_facts is
  'Short facts about a painting, per language and position (1-3). Reach the client only with a revealed painting.';

-- Read only through the RPCs; written only with the service role.
alter table public.painting_facts enable row level security;
revoke all on table public.painting_facts from anon, authenticated;
grant select, insert, update, delete on table public.painting_facts to service_role;

-- A painting's facts in a locale ('tr', 'tr-TR', null = en): the first of that locale, its language and
-- English that has any, in order, as [{ heading, body }]. Languages are never mixed. Null without any.
create function private.painting_facts(p_painting_id uuid, p_locale text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with chosen as (
    select f.locale
    from public.painting_facts f
    where f.painting_id = p_painting_id
      and f.locale in (p_locale, split_part(coalesce(p_locale, ''), '-', 1), 'en')
    order by case f.locale
      when p_locale then 0
      when split_part(coalesce(p_locale, ''), '-', 1) then 1
      else 2
    end
    limit 1
  )
  select jsonb_agg(jsonb_build_object('heading', f.heading, 'body', f.body) order by f.position)
  from public.painting_facts f
  join chosen c on c.locale = f.locale
  where f.painting_id = p_painting_id;
$$;

revoke all on function private.painting_facts(uuid, text) from public, anon, authenticated;

-- As in 20261217140000, + facts.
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
      || jsonb_build_object(
        'description', private.painting_description((p_painting ->> 'id')::uuid, p_locale),
        'facts', private.painting_facts((p_painting ->> 'id')::uuid, p_locale)
      )
  end;
$$;

revoke all on function private.localize_painting(jsonb, text) from public;
