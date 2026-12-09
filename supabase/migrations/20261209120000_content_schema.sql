-- =============================================================================
-- Content: paintings, sections (one painting each), chapters (one grid tile
-- each), move sequences, puzzles and themes.
--
-- Clients may only read these tables. Content is written by migrations, the
-- seed and the import script (service role).
-- =============================================================================

-- Helpers that must not be exposed through PostgREST live in `private`.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.puzzle_type as enum ('tactic', 'opening', 'famous_game');

-- -----------------------------------------------------------------------------
-- paintings
-- -----------------------------------------------------------------------------
create table public.paintings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (btrim(title) <> ''),
  artist text not null check (btrim(artist) <> ''),
  -- Text, not a number: museums give dates such as "c. 1665" or "1503–1519".
  year text,
  museum text,
  license text not null check (btrim(license) <> ''),
  source_url text,
  -- Path of the full image in Supabase Storage.
  storage_path text not null unique check (btrim(storage_path) <> ''),
  -- Pixel size of the stored image; the app cuts the grid from it.
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- sections: one painting, cut into grid_rows x grid_cols tiles
-- -----------------------------------------------------------------------------
create table public.sections (
  id uuid primary key default gen_random_uuid(),
  painting_id uuid not null references public.paintings (id) on delete restrict,
  -- Position on the journey map. Deferrable so two sections can swap places in one transaction.
  order_index integer not null check (order_index >= 1),
  grid_rows smallint not null check (grid_rows between 1 and 12),
  grid_cols smallint not null check (grid_cols between 1 and 12),
  -- New sections start hidden; they become visible once their chapters are complete.
  is_active boolean not null default false,
  -- Coins for solving the section's final chapter, on top of the puzzle's coins.
  final_bonus integer not null default 0 check (final_bonus >= 0),
  created_at timestamptz not null default now(),
  constraint sections_order_index_key unique (order_index) deferrable initially immediate
);

create index sections_painting_id_idx on public.sections (painting_id);

-- -----------------------------------------------------------------------------
-- chapters: one step on the map = one tile of the painting = one puzzle
-- -----------------------------------------------------------------------------
create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections (id) on delete cascade,
  -- 1..grid_rows*grid_cols: the order in which the player meets the chapters.
  order_index integer not null check (order_index >= 1),
  -- 0..grid_rows*grid_cols-1, row-major: the tile this chapter reveals.
  tile_index integer not null check (tile_index >= 0),
  is_final boolean not null default false,
  created_at timestamptz not null default now(),
  constraint chapters_section_order_key unique (section_id, order_index) deferrable initially deferred,
  constraint chapters_section_tile_key unique (section_id, tile_index) deferrable initially deferred
);

create unique index chapters_one_final_per_section_uidx on public.chapters (section_id) where is_final;

-- An active section must have exactly grid_rows*grid_cols chapters, numbered
-- 1..n, covering every tile once, with is_final on the last one (and only there).
-- Checked at commit, so a section and its chapters can be written in any order.
create function private.assert_section_chapters(p_section_id uuid)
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
    count(*) filter (where c.order_index > v_n or c.tile_index >= v_n),
    count(*) filter (where c.is_final),
    coalesce(bool_or(c.is_final and c.order_index = v_n), false)
  into v_count, v_out_of_range, v_finals, v_final_is_last
  from public.chapters c
  where c.section_id = p_section_id;

  -- With (section_id, order_index) and (section_id, tile_index) unique, n rows in range are exact permutations.
  if v_count <> v_n or v_out_of_range > 0 or v_finals <> 1 or not v_final_is_last then
    raise exception 'section % is active but its chapters are invalid: % chapters (expected %), % out of range, % final (expected 1, on order_index %)',
      p_section_id, v_count, v_n, v_out_of_range, v_finals, v_n
      using errcode = 'check_violation';
  end if;
end;
$$;

create function private.validate_section_chapters()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'sections' then
    perform private.assert_section_chapters(new.id);
  else
    if tg_op in ('UPDATE', 'DELETE') then
      perform private.assert_section_chapters(old.section_id);
    end if;
    if tg_op in ('INSERT', 'UPDATE') then
      perform private.assert_section_chapters(new.section_id);
    end if;
  end if;
  return null;
end;
$$;

create constraint trigger sections_validate_chapters
after insert or update on public.sections
deferrable initially deferred
for each row execute function private.validate_section_chapters();

create constraint trigger chapters_validate_section
after insert or update or delete on public.chapters
deferrable initially deferred
for each row execute function private.validate_section_chapters();

-- -----------------------------------------------------------------------------
-- move_sequences
-- -----------------------------------------------------------------------------
create table public.move_sequences (
  id uuid primary key default gen_random_uuid(),
  -- Position BEFORE setup_move (the opponent's move the app plays automatically).
  start_fen text not null check (btrim(start_fen) <> ''),
  -- UCI; null when the player moves first from start_fen.
  setup_move text check (setup_move ~ '^[a-h][1-8][a-h][1-8][qrbn]?$'),
  -- Space-separated UCI, starting with the player's first move, then alternating with the opponent's replies.
  moves text not null check (moves ~ '^[a-h][1-8][a-h][1-8][qrbn]?( [a-h][1-8][a-h][1-8][qrbn]?)*$'),
  pgn text,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- puzzles
-- -----------------------------------------------------------------------------
create table public.puzzles (
  id uuid primary key default gen_random_uuid(),
  move_sequence_id uuid not null unique references public.move_sequences (id) on delete restrict,
  type public.puzzle_type not null default 'tactic',
  rating smallint not null check (rating between 100 and 3500),
  rating_deviation smallint check (rating_deviation between 0 and 500),
  popularity smallint check (popularity between -100 and 100),
  source text not null default 'lichess' check (btrim(source) <> ''),
  -- The puzzle's id at the source (Lichess PuzzleId).
  source_id text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint puzzles_source_source_id_key unique (source, source_id)
);

create index puzzles_active_rating_idx on public.puzzles (rating) where is_active;

-- -----------------------------------------------------------------------------
-- themes
-- -----------------------------------------------------------------------------
create table public.themes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+([_-][a-z0-9]+)*$'),
  title text not null check (btrim(title) <> ''),
  category text not null default 'tactics',
  created_at timestamptz not null default now()
);

create table public.puzzle_themes (
  puzzle_id uuid not null references public.puzzles (id) on delete cascade,
  theme_id uuid not null references public.themes (id) on delete cascade,
  weight smallint not null default 1 check (weight between 1 and 10),
  primary key (puzzle_id, theme_id)
);

create index puzzle_themes_theme_id_idx on public.puzzle_themes (theme_id);

-- -----------------------------------------------------------------------------
-- Row level security: read-only for clients
-- -----------------------------------------------------------------------------
alter table public.paintings enable row level security;
alter table public.sections enable row level security;
alter table public.chapters enable row level security;
alter table public.move_sequences enable row level security;
alter table public.puzzles enable row level security;
alter table public.themes enable row level security;
alter table public.puzzle_themes enable row level security;

-- Supabase grants everything on new tables to anon and authenticated by default; take it back.
revoke all on table
  public.paintings, public.sections, public.chapters, public.move_sequences,
  public.puzzles, public.themes, public.puzzle_themes
from anon, authenticated;

grant select on table
  public.paintings, public.sections, public.chapters, public.move_sequences,
  public.puzzles, public.themes, public.puzzle_themes
to anon, authenticated;

create policy paintings_select on public.paintings
for select to anon, authenticated using (true);

create policy sections_select_active on public.sections
for select to anon, authenticated using (is_active);

create policy chapters_select_active on public.chapters
for select to anon, authenticated
using (exists (select 1 from public.sections s where s.id = chapters.section_id and s.is_active));

create policy move_sequences_select on public.move_sequences
for select to anon, authenticated using (true);

create policy puzzles_select_active on public.puzzles
for select to anon, authenticated using (is_active);

create policy themes_select on public.themes
for select to anon, authenticated using (true);

create policy puzzle_themes_select on public.puzzle_themes
for select to anon, authenticated using (true);

revoke all on function private.assert_section_chapters(uuid) from public;
revoke all on function private.validate_section_chapters() from public;
