-- =============================================================================
-- Guess the Painting: schema
--
--   * Tiles open in a random order per player (player_section_state.tile_order),
--     not row by row: chapters.tile_index goes away.
--   * After opening at least one tile of a section, the player may guess the
--     painting's name (free text) against painting_answers.
--   * The painting's name must not reach the client before it is revealed, so
--     clients can read only the image columns of paintings, and nothing of
--     painting_answers.
-- =============================================================================

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists fuzzystrmatch with schema extensions;

alter type public.currency_reason add value if not exists 'guess_bonus';

-- -----------------------------------------------------------------------------
-- sections: guess rules per section
-- -----------------------------------------------------------------------------
alter table public.sections
  -- Tiles to open after a wrong guess before the next guess is allowed.
  add column guess_cooldown_tiles smallint not null default 3 check (guess_cooldown_tiles >= 1),
  -- Coins per tile still closed when the painting is guessed.
  add column guess_bonus_per_tile integer not null default 5 check (guess_bonus_per_tile >= 0);

-- -----------------------------------------------------------------------------
-- chapters: the tile is now chosen per player
-- -----------------------------------------------------------------------------
alter table public.chapters drop column tile_index;

comment on column public.chapters.order_index is
  'Position in the section, 1..grid_rows*grid_cols. Completing chapter k reveals tile player_section_state.tile_order[k].';

create or replace function private.assert_section_chapters(p_section_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_section public.sections;
  v_n integer;
  v_count integer;
  v_out_of_range integer;
  v_finals integer;
  v_final_is_last boolean;
begin
  select * into v_section from public.sections where id = p_section_id;

  if not found or not v_section.is_active then
    return;
  end if;

  v_n := v_section.grid_rows * v_section.grid_cols;

  select
    count(*),
    count(*) filter (where c.order_index > v_n),
    count(*) filter (where c.is_final),
    coalesce(bool_or(c.is_final and c.order_index = v_n), false)
  into v_count, v_out_of_range, v_finals, v_final_is_last
  from public.chapters c
  where c.section_id = p_section_id;

  -- With (section_id, order_index) unique, n rows in range are exactly 1..n.
  if v_count <> v_n or v_out_of_range > 0 or v_finals <> 1 or not v_final_is_last then
    raise exception 'section % is active but its chapters are invalid: % chapters (expected %), % out of range, % final (expected 1, on order_index %)',
      p_section_id, v_count, v_n, v_out_of_range, v_finals, v_n
      using errcode = 'check_violation';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- paintings: the client sees the image, not the answer
-- -----------------------------------------------------------------------------
revoke select on table public.paintings from anon, authenticated;
grant select (id, storage_path, width, height) on table public.paintings to anon, authenticated;

comment on column public.paintings.storage_path is
  'Opaque path (no title in it): clients can read it before the painting is guessed.';

-- -----------------------------------------------------------------------------
-- painting_answers: accepted names, matched after normalization
-- -----------------------------------------------------------------------------
create table public.painting_answers (
  id uuid primary key default gen_random_uuid(),
  painting_id uuid not null references public.paintings (id) on delete cascade,
  answer text not null check (btrim(answer) <> '' and char_length(answer) <= 200),
  -- Language of the name (BCP 47, e.g. nl, en, tr).
  locale text not null check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  created_at timestamptz not null default now(),
  constraint painting_answers_painting_answer_key unique (painting_id, answer)
);

-- -----------------------------------------------------------------------------
-- player_section_state: the player's tile order and guess state in a section
-- -----------------------------------------------------------------------------
create table public.player_section_state (
  user_id uuid not null references public.profiles (id) on delete cascade,
  section_id uuid not null references public.sections (id) on delete cascade,
  -- Permutation of 0..n-1 (row-major tile indices): chapter k reveals tile_order[k].
  tile_order integer[] not null check (cardinality(tile_order) >= 1),
  guesses_left smallint not null default 1 check (guesses_left >= 0),
  -- Tiles open at the last wrong guess; a new guess comes guess_cooldown_tiles tiles later.
  tiles_opened_at_last_wrong_guess integer not null default 0 check (tiles_opened_at_last_wrong_guess >= 0),
  -- When the painting was guessed correctly.
  guessed_at timestamptz,
  guessed_correctly boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, section_id),
  constraint player_section_state_guessed_at_check check (guessed_correctly = (guessed_at is not null))
);

create index player_section_state_section_id_idx on public.player_section_state (section_id);

-- -----------------------------------------------------------------------------
-- guess_attempts: every guess
-- -----------------------------------------------------------------------------
create table public.guess_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  section_id uuid not null references public.sections (id) on delete restrict,
  input_text text not null check (char_length(input_text) <= 200),
  normalized_text text not null,
  is_correct boolean not null,
  -- Tiles open in the section when the guess was made.
  tiles_open integer not null check (tiles_open >= 0),
  created_at timestamptz not null default now()
);

create index guess_attempts_user_section_idx on public.guess_attempts (user_id, section_id);
create index guess_attempts_section_id_idx on public.guess_attempts (section_id);

-- -----------------------------------------------------------------------------
-- currency_ledger: guess bonuses point at the guess
-- -----------------------------------------------------------------------------
alter table public.currency_ledger
  add column guess_attempt_id uuid references public.guess_attempts (id) on delete set null;

create index currency_ledger_guess_attempt_id_idx on public.currency_ledger (guess_attempt_id);

-- -----------------------------------------------------------------------------
-- Achievements used by guess_painting (granted once per player)
-- -----------------------------------------------------------------------------
insert into public.achievements (slug, title, description, coin_reward) values
  ('painting_guessed', 'Painting guessed', 'Guessed a painting before all of its tiles were open.', 0),
  ('sharp_eye', 'Sharp eye', 'Guessed a painting with 75% or more of its tiles still closed.', 0)
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- Row level security
-- -----------------------------------------------------------------------------
alter table public.painting_answers enable row level security;
alter table public.player_section_state enable row level security;
alter table public.guess_attempts enable row level security;

revoke all on table public.painting_answers, public.player_section_state, public.guess_attempts from anon, authenticated;

-- painting_answers: no client access at all (no grant, no policy).
grant select on table public.player_section_state, public.guess_attempts to authenticated;

create policy player_section_state_select_own on public.player_section_state
for select to authenticated using (user_id = (select auth.uid()));

create policy guess_attempts_select_own on public.guess_attempts
for select to authenticated using (user_id = (select auth.uid()));
