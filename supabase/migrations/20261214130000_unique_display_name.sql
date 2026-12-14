-- Display names are unique (case-insensitive) and can be changed from Settings (specs/016-default-name).
--
-- Onboarding no longer asks for a name: the client sends a generated artist name and the server makes it
-- unique by adding a number ("Quiet Vermeer 2"). set_display_name changes it later and refuses a taken name.

-- -----------------------------------------------------------------------------
-- private.unique_display_name: p_name if no other player has it, else "p_name N" (N = 2, 3, ...)
-- -----------------------------------------------------------------------------
create function private.unique_display_name(p_name text, p_user_id uuid)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_base text := nullif(left(btrim(p_name), 40), '');
  v_candidate text := v_base;
  v_suffix text;
  v_n int := 1;
begin
  if v_base is null then
    return null;
  end if;

  while exists (
    select 1 from public.profiles
    where lower(display_name) = lower(v_candidate) and id is distinct from p_user_id
  ) loop
    v_n := v_n + 1;
    v_suffix := ' ' || v_n;
    v_candidate := btrim(left(v_base, 40 - char_length(v_suffix))) || v_suffix;
  end loop;

  return v_candidate;
end;
$$;

revoke all on function private.unique_display_name(text, uuid) from public;

-- -----------------------------------------------------------------------------
-- Existing duplicates: the oldest profile keeps the name, the others get a number
-- -----------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select id, display_name
    from (
      select id, display_name,
             row_number() over (partition by lower(display_name) order by created_at, id) as rn
      from public.profiles
      where display_name is not null
    ) ranked
    where rn > 1
    order by display_name, rn
  loop
    update public.profiles
    set display_name = private.unique_display_name(r.display_name, r.id)
    where id = r.id;
  end loop;
end;
$$;

create unique index profiles_display_name_key on public.profiles (lower(display_name));

-- -----------------------------------------------------------------------------
-- handle_new_user: a name from the auth provider is made unique too
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    private.unique_display_name(coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    ), new.id)
  );

  insert into public.player_streaks (user_id) values (new.id);

  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- complete_onboarding: p_display_name is now a default. It is used only when the player has no name yet,
-- and is made unique.
-- -----------------------------------------------------------------------------
create or replace function public.complete_onboarding(
  p_start_level public.start_level,
  p_display_name text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_rating public.player_ratings;
  v_display_name text := nullif(btrim(p_display_name), '');
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_start_level is null then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  if char_length(v_display_name) > 40 then
    raise exception 'display_name_too_long' using errcode = '22023';
  end if;

  select * into v_profile from public.profiles where id = v_user_id for update;

  if not found then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  if v_profile.start_level is not null then
    raise exception 'onboarding_already_completed' using errcode = '55000';
  end if;

  update public.profiles
  set start_level = p_start_level,
      display_name = coalesce(display_name, private.unique_display_name(v_display_name, v_user_id))
  where id = v_user_id
  returning * into v_profile;

  insert into public.player_ratings (user_id, rating, rd, volatility)
  values (v_user_id, private.start_rating(p_start_level), 350, 0.06)
  returning * into v_rating;

  insert into public.player_streaks (user_id) values (v_user_id)
  on conflict (user_id) do nothing;

  return jsonb_build_object('profile', to_jsonb(v_profile), 'rating', to_jsonb(v_rating));
end;
$$;

-- -----------------------------------------------------------------------------
-- set_display_name: the player's own name, 1–40 characters, not taken by another player
-- -----------------------------------------------------------------------------
create function public.set_display_name(p_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_display_name text := nullif(btrim(p_display_name), '');
  v_profile public.profiles;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if v_display_name is null then
    raise exception 'display_name_empty' using errcode = '22023';
  end if;

  if char_length(v_display_name) > 40 then
    raise exception 'display_name_too_long' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.profiles
    where lower(display_name) = lower(v_display_name) and id <> v_user_id
  ) then
    raise exception 'display_name_taken' using errcode = '23505';
  end if;

  begin
    update public.profiles
    set display_name = v_display_name
    where id = v_user_id
    returning * into v_profile;
  exception when unique_violation then
    -- Another player took it between the check and the update.
    raise exception 'display_name_taken' using errcode = '23505';
  end;

  if v_profile.id is null then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  return to_jsonb(v_profile);
end;
$$;

revoke all on function public.set_display_name(text) from public, anon;
grant execute on function public.set_display_name(text) to authenticated;
