-- =============================================================================
-- Player data: profile, Glicko-2 rating, map progress, attempts, coins,
-- clean-solve streak, achievements, and the leaderboard views.
--
-- Clients can read only their own rows and cannot write any of these tables:
-- every write goes through the SECURITY DEFINER functions in the RPC migration.
-- =============================================================================

create type public.start_level as enum ('beginner', 'easy', 'medium', 'hard', 'expert');
create type public.attempt_status as enum ('started', 'completed', 'failed', 'abandoned');
create type public.currency_reason as enum ('puzzle', 'final_bonus', 'achievement');

-- -----------------------------------------------------------------------------
-- profiles: created by the auth.users trigger below
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(btrim(display_name)) between 1 and 40),
  -- Null until onboarding; complete_onboarding sets it once.
  start_level public.start_level,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- player_ratings: Glicko-2 state, created by complete_onboarding
-- -----------------------------------------------------------------------------
create table public.player_ratings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  rating double precision not null,
  rd double precision not null check (rd > 0 and rd <= 350),
  volatility double precision not null check (volatility > 0),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- player_progress: one row per completed chapter = one revealed tile
-- -----------------------------------------------------------------------------
create table public.player_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  chapter_id uuid not null references public.chapters (id) on delete restrict,
  -- The puzzle that completed the chapter.
  puzzle_id uuid not null references public.puzzles (id) on delete restrict,
  completed_at timestamptz not null default now(),
  primary key (user_id, chapter_id)
);

create index player_progress_chapter_id_idx on public.player_progress (chapter_id);

-- -----------------------------------------------------------------------------
-- puzzle_attempts: one row per try. The row is created when the puzzle is
-- assigned to the chapter (status 'started'), the clock starts with
-- start_puzzle_attempt (started_at) and save_puzzle_attempt finishes it.
-- -----------------------------------------------------------------------------
create table public.puzzle_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  puzzle_id uuid not null references public.puzzles (id) on delete restrict,
  chapter_id uuid not null references public.chapters (id) on delete restrict,
  status public.attempt_status not null default 'started',
  -- Null until start_puzzle_attempt; the server measures the duration from it.
  started_at timestamptz,
  finished_at timestamptz,
  -- Server-measured: finished_at - started_at.
  duration_ms integer check (duration_ms >= 0),
  -- What the app reported; kept for checking only.
  client_duration_ms integer check (client_duration_ms >= 0),
  correct_move_count integer not null default 0 check (correct_move_count >= 0),
  wrong_move_count integer not null default 0 check (wrong_move_count >= 0),
  hint_count integer not null default 0 check (hint_count >= 0),
  max_correct_streak integer not null default 0 check (max_correct_streak >= 0),
  -- Equal when the attempt was not rated (only the first try of a puzzle is).
  rating_before double precision,
  rating_after double precision,
  -- Puzzle coins plus the section's final bonus, when either was earned.
  coins_earned integer not null default 0 check (coins_earned >= 0),
  created_at timestamptz not null default now(),
  constraint puzzle_attempts_finished_has_times check (
    status = 'started' or (started_at is not null and finished_at is not null and duration_ms is not null)
  )
);

-- One open assignment per player and chapter: asking again returns the same puzzle.
create unique index puzzle_attempts_one_open_per_chapter_uidx
  on public.puzzle_attempts (user_id, chapter_id) where status = 'started';
create index puzzle_attempts_user_puzzle_idx on public.puzzle_attempts (user_id, puzzle_id);
create index puzzle_attempts_user_created_idx on public.puzzle_attempts (user_id, created_at desc);
create index puzzle_attempts_puzzle_id_idx on public.puzzle_attempts (puzzle_id);
create index puzzle_attempts_chapter_id_idx on public.puzzle_attempts (chapter_id);

-- -----------------------------------------------------------------------------
-- currency_ledger: every coin movement; the balance and leaderboard are sums
-- -----------------------------------------------------------------------------
create table public.currency_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null check (amount <> 0),
  reason public.currency_reason not null,
  attempt_id uuid references public.puzzle_attempts (id) on delete set null,
  created_at timestamptz not null default now()
);

create index currency_ledger_user_id_idx on public.currency_ledger (user_id);
create index currency_ledger_created_at_idx on public.currency_ledger (created_at);
-- An attempt pays each reason at most once.
create unique index currency_ledger_attempt_reason_uidx
  on public.currency_ledger (attempt_id, reason) where attempt_id is not null;

-- -----------------------------------------------------------------------------
-- player_streaks: consecutive clean solves (no wrong move, no hint)
-- -----------------------------------------------------------------------------
create table public.player_streaks (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  current_clean_streak integer not null default 0 check (current_clean_streak >= 0),
  best_clean_streak integer not null default 0 check (best_clean_streak >= 0),
  updated_at timestamptz not null default now(),
  constraint player_streaks_best_ge_current check (best_clean_streak >= current_clean_streak)
);

-- -----------------------------------------------------------------------------
-- achievements: tables only, the rules come later
-- -----------------------------------------------------------------------------
create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+([_-][a-z0-9]+)*$'),
  title text not null check (btrim(title) <> ''),
  description text,
  coin_reward integer not null default 0 check (coin_reward >= 0),
  created_at timestamptz not null default now()
);

create table public.player_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id uuid not null references public.achievements (id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create index player_achievements_achievement_id_idx on public.player_achievements (achievement_id);

-- -----------------------------------------------------------------------------
-- New auth user → profile + streak row
-- -----------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(left(btrim(coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    )), 40), '')
  );

  insert into public.player_streaks (user_id) values (new.id);

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Row level security: own rows, read-only
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.player_ratings enable row level security;
alter table public.player_progress enable row level security;
alter table public.puzzle_attempts enable row level security;
alter table public.currency_ledger enable row level security;
alter table public.player_streaks enable row level security;
alter table public.achievements enable row level security;
alter table public.player_achievements enable row level security;

revoke all on table
  public.profiles, public.player_ratings, public.player_progress, public.puzzle_attempts,
  public.currency_ledger, public.player_streaks, public.achievements, public.player_achievements
from anon, authenticated;

grant select on table
  public.profiles, public.player_ratings, public.player_progress, public.puzzle_attempts,
  public.currency_ledger, public.player_streaks, public.player_achievements
to authenticated;

grant select on table public.achievements to anon, authenticated;

create policy profiles_select_own on public.profiles
for select to authenticated using (id = (select auth.uid()));

create policy player_ratings_select_own on public.player_ratings
for select to authenticated using (user_id = (select auth.uid()));

create policy player_progress_select_own on public.player_progress
for select to authenticated using (user_id = (select auth.uid()));

create policy puzzle_attempts_select_own on public.puzzle_attempts
for select to authenticated using (user_id = (select auth.uid()));

create policy currency_ledger_select_own on public.currency_ledger
for select to authenticated using (user_id = (select auth.uid()));

create policy player_streaks_select_own on public.player_streaks
for select to authenticated using (user_id = (select auth.uid()));

create policy achievements_select on public.achievements
for select to anon, authenticated using (true);

create policy player_achievements_select_own on public.player_achievements
for select to authenticated using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Leaderboards (coins from currency_ledger)
--
-- These views run with their owner's rights on purpose (security_invoker off):
-- the ledger's RLS hides other players' rows, and the views expose only each
-- player's display name and total, never the ledger rows themselves.
-- The week starts on Monday 00:00 Europe/Istanbul.
-- -----------------------------------------------------------------------------
create view public.leaderboard_all_time
with (security_invoker = false)
as
select
  l.user_id,
  p.display_name,
  sum(l.amount)::bigint as coins,
  rank() over (order by sum(l.amount) desc) as rank
from public.currency_ledger l
join public.profiles p on p.id = l.user_id
group by l.user_id, p.display_name
having sum(l.amount) > 0;

create view public.leaderboard_weekly
with (security_invoker = false)
as
select
  l.user_id,
  p.display_name,
  sum(l.amount)::bigint as coins,
  rank() over (order by sum(l.amount) desc) as rank,
  (date_trunc('week', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul') as week_start
from public.currency_ledger l
join public.profiles p on p.id = l.user_id
where l.created_at >= (date_trunc('week', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul')
group by l.user_id, p.display_name
having sum(l.amount) > 0;

revoke all on table public.leaderboard_all_time, public.leaderboard_weekly from anon, authenticated;
grant select on table public.leaderboard_all_time, public.leaderboard_weekly to authenticated;
