-- =============================================================================
-- Painting fact kinds (2026-12-22, specs/032-painting-screens, second pass)
--
-- Each fact says what kind it is, so the card can show it with an icon and a
-- label: look (something to find in the painting), story, technique, matters
-- (its place in art history). Additive: a new nullable column; the facts in
-- the RPCs gain 'kind' next to heading and body. Nothing else changes.
-- =============================================================================

alter table public.painting_facts
  add column kind text check (kind in ('look', 'story', 'technique', 'matters'));

comment on column public.painting_facts.kind is
  'look | story | technique | matters (its place in art history). Picks the icon on the card; null shows a plain bullet.';

-- As in 20261222120000, + kind.
create or replace function private.painting_facts(p_painting_id uuid, p_locale text)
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
  select jsonb_agg(jsonb_build_object('heading', f.heading, 'body', f.body, 'kind', f.kind) order by f.position)
  from public.painting_facts f
  join chosen c on c.locale = f.locale
  where f.painting_id = p_painting_id;
$$;

revoke all on function private.painting_facts(uuid, text) from public, anon, authenticated;
