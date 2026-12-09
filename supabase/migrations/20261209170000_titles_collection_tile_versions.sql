-- =============================================================================
-- Display titles, full collection, versioned tile paths (2026-12-09)
--
--   1. painting_titles: the painting's title and artist as shown in a language.
--      get_journey, get_section_state and guess_painting take p_locale and show
--      that language, else English, else paintings.title / artist. The client
--      cannot read the table (names stay hidden until the painting is revealed).
--   2. Achievement full_collection (30 coins): every tile of a section opened.
--      Granted once per player, like every achievement; save_puzzle_attempt
--      returns the achievements it granted.
--   3. Tile paths carry the slicing version: tiles/{section_id}/v{n}/{tile}.webp
--      and .../v{n}/full.webp, n = sections.tile_version (0 = never sliced).
--      A new slicing writes v{n+1}, so cached images never go stale.
--
-- The public RPCs keep their bodies: each moves to the private schema and a
-- public wrapper adds the new behaviour.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Display titles
-- -----------------------------------------------------------------------------
create table public.painting_titles (
  painting_id uuid not null references public.paintings (id) on delete cascade,
  -- Language code, optionally with a region: en, tr, pt-BR.
  locale text not null check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  title text not null check (btrim(title) <> ''),
  artist_display text not null check (btrim(artist_display) <> ''),
  primary key (painting_id, locale)
);

alter table public.painting_titles enable row level security;
revoke all on table public.painting_titles from anon, authenticated;
-- No grant, no policy: titles reach the client only through the RPCs below.

comment on table public.painting_titles is
  'Title and artist as shown in a language. Fallback: the requested locale, its language, en, then paintings.title/artist.';

-- { title, artist } of a painting in a locale ('tr', 'tr-TR', null = en).
create function private.painting_display(p_painting_id uuid, p_locale text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select jsonb_build_object('title', t.title, 'artist', t.artist_display)
      from public.painting_titles t
      where t.painting_id = p_painting_id
        and t.locale in (p_locale, split_part(coalesce(p_locale, ''), '-', 1), 'en')
      order by case t.locale
        when p_locale then 0
        when split_part(coalesce(p_locale, ''), '-', 1) then 1
        else 2
      end
      limit 1
    ),
    (select jsonb_build_object('title', p.title, 'artist', p.artist) from public.paintings p where p.id = p_painting_id)
  );
$$;

-- A painting object from the RPCs, with title and artist in the locale (only when it already has them).
create function private.localize_painting(p_painting jsonb, p_locale text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when p_painting is null or jsonb_typeof(p_painting) <> 'object' or not (p_painting ? 'title') then p_painting
    else p_painting || private.painting_display((p_painting ->> 'id')::uuid, p_locale)
  end;
$$;

-- get_journey(p_locale)
alter function public.get_journey() set schema private;
alter function private.get_journey() rename to journey_json;
revoke all on function private.journey_json() from public, anon, authenticated;

create function public.get_journey(p_locale text default 'en')
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_journey jsonb := private.journey_json();
begin
  return v_journey || jsonb_build_object('sections', coalesce((
    select jsonb_agg(s || jsonb_build_object('painting', private.localize_painting(s -> 'painting', p_locale)) order by ord)
    from jsonb_array_elements(v_journey -> 'sections') with ordinality as e (s, ord)
  ), '[]'::jsonb));
end;
$$;

-- get_section_state(p_section_id, p_locale)
alter function public.get_section_state(uuid) set schema private;
alter function private.get_section_state(uuid) rename to section_state_with_chapters;
revoke all on function private.section_state_with_chapters(uuid) from public, anon, authenticated;

create function public.get_section_state(p_section_id uuid, p_locale text default 'en')
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_state jsonb := private.section_state_with_chapters(p_section_id);
begin
  return v_state || jsonb_build_object('painting', private.localize_painting(v_state -> 'painting', p_locale));
end;
$$;

-- guess_painting(p_section_id, p_text, p_locale)
alter function public.guess_painting(uuid, text) set schema private;
alter function private.guess_painting(uuid, text) rename to guess_painting_impl;
revoke all on function private.guess_painting_impl(uuid, text) from public, anon, authenticated;

create function public.guess_painting(p_section_id uuid, p_text text, p_locale text default 'en')
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_result jsonb := private.guess_painting_impl(p_section_id, p_text);
begin
  return v_result || jsonb_build_object('painting', private.localize_painting(v_result -> 'painting', p_locale));
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Full collection
-- -----------------------------------------------------------------------------
insert into public.achievements (slug, title, description, coin_reward) values
  ('full_collection', 'Full collection', 'Opened every tile of a painting.', 30)
on conflict (slug) do update set coin_reward = excluded.coin_reward;

alter function public.save_puzzle_attempt(uuid, public.attempt_status, integer, integer, integer, integer, integer)
  set schema private;
alter function private.save_puzzle_attempt(uuid, public.attempt_status, integer, integer, integer, integer, integer)
  rename to save_puzzle_attempt_impl;
revoke all on function private.save_puzzle_attempt_impl(uuid, public.attempt_status, integer, integer, integer, integer, integer)
  from public, anon, authenticated;

-- save_puzzle_attempt as before, plus 'achievements' (slugs granted by this save)
-- and coins.achievements (included in coins.total and the attempt's coins_earned).
create function public.save_puzzle_attempt(
  p_attempt_id uuid,
  p_status public.attempt_status,
  p_client_duration_ms integer,
  p_correct_move_count integer,
  p_wrong_move_count integer,
  p_hint_count integer,
  p_max_correct_streak integer
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_result jsonb;
  v_awarded record;
  v_achievements text[] := '{}'::text[];
  v_achievement_coins integer := 0;
begin
  v_result := private.save_puzzle_attempt_impl(
    p_attempt_id, p_status, p_client_duration_ms, p_correct_move_count,
    p_wrong_move_count, p_hint_count, p_max_correct_streak
  );

  if (v_result ->> 'section_completed')::boolean then
    for v_awarded in
      with granted as (
        insert into public.player_achievements (user_id, achievement_id)
        select v_user_id, a.id from public.achievements a where a.slug = 'full_collection'
        on conflict (user_id, achievement_id) do nothing
        returning achievement_id
      )
      select a.slug, a.coin_reward from granted g join public.achievements a on a.id = g.achievement_id
    loop
      v_achievements := v_achievements || v_awarded.slug::text;
      if v_awarded.coin_reward > 0 then
        insert into public.currency_ledger (user_id, amount, reason, attempt_id)
        values (v_user_id, v_awarded.coin_reward, 'achievement', p_attempt_id);
        v_achievement_coins := v_achievement_coins + v_awarded.coin_reward;
      end if;
    end loop;

    if v_achievement_coins > 0 then
      update public.puzzle_attempts
      set coins_earned = coins_earned + v_achievement_coins
      where id = p_attempt_id;
    end if;
  end if;

  return v_result
    || jsonb_build_object('achievements', to_jsonb(v_achievements))
    || jsonb_build_object('coins', (v_result -> 'coins') || jsonb_build_object(
      'achievements', v_achievement_coins,
      'total', (v_result -> 'coins' ->> 'total')::integer + v_achievement_coins
    ));
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Versioned tile paths
-- -----------------------------------------------------------------------------
alter table public.sections
  add column tile_version integer not null default 0 check (tile_version >= 0);

-- The chapter check reads private functions; tools writing sections with the service role
-- (slicing, later an admin) have no access to the private schema.
alter function private.validate_section_chapters() security definer;

comment on column public.sections.tile_version is
  'Slicing version: tiles live under tiles/{section_id}/v{tile_version}/. 0 = not sliced yet. Bumped by scripts/lib/slice.ts.';

create or replace function private.section_image_paths(p_user_id uuid, p_section_id uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_section public.sections;
  v_state public.player_section_state;
  v_prefix text;
  v_tiles jsonb;
  v_tiles_open integer;
  v_revealed boolean;
begin
  select * into v_section from public.sections where id = p_section_id;
  select * into v_state from public.player_section_state where user_id = p_user_id and section_id = p_section_id;

  if v_state is null then
    return jsonb_build_object('tiles', '[]'::jsonb, 'full', null);
  end if;

  v_prefix := p_section_id || '/v' || v_section.tile_version || '/';

  select
    coalesce(jsonb_agg(jsonb_build_object(
      'tile_index', v_state.tile_order[c.order_index],
      'path', v_prefix || v_state.tile_order[c.order_index] || '.webp'
    ) order by c.order_index), '[]'::jsonb),
    count(*)
  into v_tiles, v_tiles_open
  from public.chapters c
  join public.player_progress pp on pp.chapter_id = c.id and pp.user_id = p_user_id
  where c.section_id = p_section_id;

  v_revealed := v_state.guessed_correctly or v_tiles_open >= v_section.grid_rows * v_section.grid_cols;

  return jsonb_build_object(
    'tiles', v_tiles,
    'full', case when v_revealed then v_prefix || 'full.webp' end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
revoke all on function private.painting_display(uuid, text) from public;
revoke all on function private.localize_painting(jsonb, text) from public;

revoke all on function public.get_journey(text) from public, anon;
revoke all on function public.get_section_state(uuid, text) from public, anon;
revoke all on function public.guess_painting(uuid, text, text) from public, anon;
revoke all on function public.save_puzzle_attempt(uuid, public.attempt_status, integer, integer, integer, integer, integer)
  from public, anon;

grant execute on function public.get_journey(text) to authenticated;
grant execute on function public.get_section_state(uuid, text) to authenticated;
grant execute on function public.guess_painting(uuid, text, text) to authenticated;
grant execute on function public.save_puzzle_attempt(uuid, public.attempt_status, integer, integer, integer, integer, integer)
  to authenticated;
