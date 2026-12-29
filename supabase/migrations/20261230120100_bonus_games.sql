-- =============================================================================
-- Bonus games (specs/036-bonus-games)
--
-- Wheels stand on the map between the steps. A wheel is spun once per player and the server draws a small
-- chess game. A bonus opens no tile and touches no rating, streak or progress, and it never takes brushes.
--
--   1. app_config.bonus_rules: every reward, limit and weight.
--   2. Content: bonus_games (with the answers), bonus_wheels.
--   3. Player data: player_wheels (the game drawn, what it paid), bonus_attempts, player_boosts (the x2).
--      No client can read or write any of these tables; the functions below hand out what a player may know.
--   4. The rules, private.*
--   5. RPCs. All games: get_bonus, spin_bonus_wheel, start_bonus_game. Then each game's own:
--        check_bombs   submit_check_bombs    every square tapped, once, when the game ends
--        find_blunder  submit_blunder_guess  one guess
--        famous_game   submit_famous_move    one move; the answer brings the reply. take_famous_hint
--        opening       submit_opening_test   every move tried
--      The same request sent twice gets the same answer and pays once.
--   6. finish_attempt: the x2 on an online solve's puzzle coins.
--   7. get_journey: each section's wheels, and the running x2.
-- =============================================================================

create type public.bonus_game_type as enum ('check_bombs', 'find_blunder', 'famous_game', 'opening');
create type public.bonus_attempt_status as enum ('started', 'won', 'lost');

-- -----------------------------------------------------------------------------
-- 1. The numbers
-- -----------------------------------------------------------------------------
insert into public.app_config (key, value, description) values (
  'bonus_rules',
  '{
    "weights": { "check_bombs": 1, "find_blunder": 1, "famous_game": 1, "opening": 1 },
    "coins": 15,
    "boost": { "multiplier": 2, "minutes": 15, "max_minutes": 30 },
    "check_bombs": {
      "max_wrong": 3,
      "seconds": [
        { "from_rating": 0, "seconds": 20 },
        { "from_rating": 1000, "seconds": 15 },
        { "from_rating": 1400, "seconds": 12 },
        { "from_rating": 1800, "seconds": 10 }
      ],
      "grace_seconds": 5
    },
    "find_blunder": { "guesses": 2 },
    "famous_game": { "hints_per_move": 2, "hint_cost": 3, "min_coins": 5 },
    "opening": { "pass_percent": 80, "perfect_coins": 25 }
  }',
  'The bonus games (specs/036-bonus-games): the wheel''s weights (0: never), the first win''s coins and x2, and each game''s own numbers. check_bombs.seconds goes by the player''s rating.'
);

create function private.bonus_rules()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select c.value from public.app_config c where c.key = 'bonus_rules';
$$;

-- -----------------------------------------------------------------------------
-- 2. Content
-- -----------------------------------------------------------------------------
create table public.bonus_games (
  id uuid primary key default gen_random_uuid(),
  type public.bonus_game_type not null,
  -- Where it was made from, so the content scripts can run again.
  source_key text not null unique check (btrim(source_key) <> ''),
  -- The position it starts from.
  start_fen text not null check (btrim(start_fen) <> ''),
  -- check_bombs: every square a check lands on. find_blunder: the blundered piece's square.
  answer_squares text[] not null default '{}'
    check (array_to_string(answer_squares, ' ', '?') ~ '^([a-h][1-8]( [a-h][1-8])*)?$'),
  -- UCI. find_blunder: the line that punishes the blunder. famous_game, opening: every move from the start.
  moves text[] not null default '{}'
    check (array_to_string(moves, ' ', '?') ~ '^([a-h][1-8][a-h][1-8][qrbn]?( [a-h][1-8][a-h][1-8][qrbn]?)*)?$'),
  -- famous_game, opening: how many moves come before the player's first one. Theirs is every second from there.
  first_ply integer check (first_ply >= 0),
  -- famous_game: the moves that mate as well as its last one, right too.
  other_mates text[] not null default '{}',
  -- What the player may know from the start. famous_game: title, description, white, black, white_short,
  -- black_short, year, event.
  -- opening: name, comments (one for each move).
  details jsonb not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint bonus_games_content_check check (
    case type
      when 'check_bombs' then cardinality(answer_squares) >= 1 and cardinality(moves) = 0 and first_ply is null
      when 'find_blunder' then cardinality(answer_squares) = 1 and cardinality(moves) >= 1 and first_ply is null
      -- The player's own move is the last one.
      when 'famous_game' then cardinality(answer_squares) = 0 and first_ply is not null
        and cardinality(moves) > first_ply and (cardinality(moves) - first_ply) % 2 = 1
        and details ?& array['title', 'description', 'white', 'black', 'white_short', 'black_short', 'year', 'event']
      when 'opening' then cardinality(answer_squares) = 0 and first_ply in (0, 1)
        and cardinality(moves) > first_ply and (cardinality(moves) - first_ply) % 2 = 1
        and details ? 'name' and jsonb_array_length(details -> 'comments') = cardinality(moves)
    end
  )
);

create index bonus_games_type_idx on public.bonus_games (type) where is_active;

comment on table public.bonus_games is 'Bonus games with their answers: clients cannot read it, the RPCs hand out what a player may know.';

create table public.bonus_wheels (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections (id) on delete cascade,
  -- It stands right after this step (chapters.order_index) and opens once the step is solved.
  after_step integer not null check (after_step >= 1),
  created_at timestamptz not null default now(),
  unique (section_id, after_step)
);

-- -----------------------------------------------------------------------------
-- 3. Player data
-- -----------------------------------------------------------------------------
-- A wheel the player has spun.
create table public.player_wheels (
  user_id uuid not null references public.profiles (id) on delete cascade,
  wheel_id uuid not null references public.bonus_wheels (id) on delete cascade,
  -- The game to play now. The spin draws it; a lost check_bombs or find_blunder moves on to another one.
  game_id uuid not null references public.bonus_games (id) on delete restrict,
  spun_at timestamptz not null default now(),
  -- The first win, and the brushes paid so far (an opening passed first and perfect later pays the rest).
  won_at timestamptz,
  coins_paid integer not null default 0 check (coins_paid >= 0),
  primary key (user_id, wheel_id),
  check (won_at is not null or coins_paid = 0)
);

create index player_wheels_wheel_id_idx on public.player_wheels (wheel_id);
create index player_wheels_game_id_idx on public.player_wheels (game_id);

create table public.bonus_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  wheel_id uuid not null references public.bonus_wheels (id) on delete cascade,
  game_id uuid not null references public.bonus_games (id) on delete restrict,
  status public.bonus_attempt_status not null default 'started',
  -- check_bombs: the squares tapped. find_blunder: the wrong guesses. Each once.
  squares text[] not null default '{}',
  -- check_bombs: decided when the clock starts.
  time_limit_seconds integer,
  -- famous_game: how many moves of the game are on the board; the hints on the move to find, and in all.
  ply integer,
  hint_level smallint not null default 0 check (hint_level >= 0),
  hint_count integer not null default 0 check (hint_count >= 0),
  -- opening: the test's score, 0 to 100.
  accuracy numeric check (accuracy between 0 and 100),
  -- What this attempt paid; null: nothing.
  reward jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  check ((status = 'started') = (finished_at is null))
);

-- An attempt left behind stays open, and the player finds it again.
create unique index bonus_attempts_one_open_uidx on public.bonus_attempts (user_id, wheel_id) where status = 'started';
create index bonus_attempts_user_game_idx on public.bonus_attempts (user_id, game_id);
create index bonus_attempts_wheel_id_idx on public.bonus_attempts (wheel_id);
create index bonus_attempts_game_id_idx on public.bonus_attempts (game_id);

create table public.player_boosts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  multiplier integer not null check (multiplier between 1 and 10),
  ends_at timestamptz not null
);

alter table public.currency_ledger
  add column bonus_attempt_id uuid references public.bonus_attempts (id) on delete set null;

-- An attempt pays once.
create unique index currency_ledger_bonus_attempt_uidx
  on public.currency_ledger (bonus_attempt_id) where bonus_attempt_id is not null;

alter table public.bonus_games enable row level security;
alter table public.bonus_wheels enable row level security;
alter table public.player_wheels enable row level security;
alter table public.bonus_attempts enable row level security;
alter table public.player_boosts enable row level security;

revoke all on table
  public.bonus_games, public.bonus_wheels, public.player_wheels, public.bonus_attempts, public.player_boosts
from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. The rules
-- -----------------------------------------------------------------------------
-- What the player's puzzle coins are multiplied by now: 1 without an x2.
create function private.boost_multiplier(p_user_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce((select b.multiplier from public.player_boosts b where b.user_id = p_user_id and b.ends_at > now()), 1);
$$;

-- The running x2 for the app, null without one. now: the server's clock, so the countdown does not depend
-- on the phone's.
create function private.boost_json(p_user_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('multiplier', b.multiplier, 'ends_at', b.ends_at, 'now', now())
  from public.player_boosts b
  where b.user_id = p_user_id and b.ends_at > now();
$$;

-- A new x2 is added to what is left, up to max_minutes from now. The multiplier never adds up.
create function private.grant_boost(p_user_id uuid)
returns void
language sql
volatile
set search_path = ''
as $$
  insert into public.player_boosts as b (user_id, multiplier, ends_at)
  select p_user_id, (r ->> 'multiplier')::integer,
         now() + make_interval(mins => least((r ->> 'minutes')::integer, (r ->> 'max_minutes')::integer))
  from (select private.bonus_rules() -> 'boost' as r) rules
  on conflict (user_id) do update
  set multiplier = excluded.multiplier,
      ends_at = least(
        greatest(b.ends_at, now()) + (excluded.ends_at - now()),
        now() + make_interval(mins => (private.bonus_rules() -> 'boost' ->> 'max_minutes')::integer)
      );
$$;

-- Open once its step is solved, or the section's painting guessed.
create function private.wheel_open(p_user_id uuid, p_wheel public.bonus_wheels)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.chapters c
    join public.player_progress pp on pp.chapter_id = c.id and pp.user_id = p_user_id
    where c.section_id = p_wheel.section_id and c.order_index = p_wheel.after_step
  ) or exists (
    select 1 from public.player_section_state st
    where st.user_id = p_user_id and st.section_id = p_wheel.section_id and st.guessed_correctly
  );
$$;

-- A section's wheels for the map.
create function private.section_wheels(p_user_id uuid, p_section_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'wheel_id', w.id,
    'after_step', w.after_step,
    'status', case when pw.won_at is not null then 'won' when private.wheel_open(p_user_id, w) then 'open' else 'locked' end
  ) order by w.after_step), '[]'::jsonb)
  from public.bonus_wheels w
  left join public.player_wheels pw on pw.wheel_id = w.id and pw.user_id = p_user_id
  where w.section_id = p_section_id;
$$;

-- Raises unless this player may play the wheel.
create function private.check_wheel(p_user_id uuid, p_wheel_id uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_wheel public.bonus_wheels;
begin
  if p_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;
  select w.* into v_wheel
  from public.bonus_wheels w
  join public.sections s on s.id = w.section_id and s.is_active
  where w.id = p_wheel_id;
  if not found then
    raise exception 'wheel_not_found' using errcode = 'P0002';
  end if;
  if not private.wheel_open(p_user_id, v_wheel) then
    raise exception 'wheel_locked' using errcode = '55000';
  end if;
end;
$$;

-- The active games of a type as this player knows them: when they last met each one (null: never), and
-- whether they have won it.
create function private.known_bonus_games(p_user_id uuid, p_type public.bonus_game_type)
returns table (game_id uuid, last_met timestamptz, won boolean)
language sql
stable
set search_path = ''
as $$
  select g.id,
         greatest(
           (select max(a.started_at) from public.bonus_attempts a where a.user_id = p_user_id and a.game_id = g.id),
           (select max(pw.spun_at) from public.player_wheels pw where pw.user_id = p_user_id and pw.game_id = g.id)
         ),
         exists (select 1 from public.bonus_attempts a where a.user_id = p_user_id and a.game_id = g.id and a.status = 'won')
  from public.bonus_games g
  where g.type = p_type and g.is_active;
$$;

-- The wheel's draw. The type first, by weight, among those with an active game; a type the player has won
-- to the last game waits while another has one left. Then the game: one never met, else one not won, else
-- the one met longest ago. Null when there is nothing to play.
create function private.draw_bonus_game(p_user_id uuid)
returns uuid
language sql
volatile
set search_path = ''
as $$
  with games as (
    select t.type, k.*
    from unnest(enum_range(null::public.bonus_game_type)) as t (type)
    cross join lateral private.known_bonus_games(p_user_id, t.type) k
  ),
  types as (
    select g.type, coalesce((private.bonus_rules() -> 'weights' ->> g.type::text)::double precision, 0) as weight, bool_and(g.won) as all_won
    from games g
    group by g.type
  ),
  drawn as (
    select t.type
    from types t
    where t.weight > 0
    -- -ln(random) / weight, the smallest: a draw in proportion to the weights.
    order by t.all_won, -ln(1 - random()) / t.weight
    limit 1
  )
  select g.game_id
  from games g
  join drawn d on d.type = g.type
  order by g.last_met is not null, g.won, g.last_met, random()
  limit 1;
$$;

-- After a loss that showed the answer: another position of the same type, one never met, else the one met
-- longest ago. Null when there is no other.
create function private.next_bonus_position(p_user_id uuid, p_game public.bonus_games)
returns uuid
language sql
volatile
set search_path = ''
as $$
  select k.game_id
  from private.known_bonus_games(p_user_id, p_game.type) k
  where k.game_id <> p_game.id
  order by k.last_met nulls first, random()
  limit 1;
$$;

-- What a famous game's win is worth after so many hints.
create function private.famous_coins(p_hint_count integer)
returns integer
language sql
stable
set search_path = ''
as $$
  select greatest(
    (r ->> 'coins')::integer - p_hint_count * (r -> 'famous_game' ->> 'hint_cost')::integer,
    (r -> 'famous_game' ->> 'min_coins')::integer
  )
  from (select private.bonus_rules() as r) rules;
$$;

-- famous_game: the hints on the move to find (only what they show), and what a win pays now (null: it was
-- won before).
create function private.famous_state(p_attempt public.bonus_attempts, p_game public.bonus_games)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'hint', case when p_attempt.hint_level > 0 then jsonb_build_object(
      'level', p_attempt.hint_level,
      'from', left(p_game.moves[p_attempt.ply + 1], 2),
      'to', case when p_attempt.hint_level > 1 then substr(p_game.moves[p_attempt.ply + 1], 3, 2) end
    ) end,
    'coins', (
      select case when pw.won_at is null then private.famous_coins(p_attempt.hint_count) end
      from public.player_wheels pw
      where pw.user_id = p_attempt.user_id and pw.wheel_id = p_attempt.wheel_id
    )
  );
$$;

-- What the wheel is and what it is worth, without a position or an answer. game is null before the spin.
create function private.bonus_info(p_user_id uuid, p_wheel_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'wheel_id', p_wheel_id,
    'won', pw.won_at is not null,
    'reward', jsonb_build_object(
      'coins', case
        when pw.won_at is not null then 0
        when g.type = 'famous_game' then private.famous_coins(coalesce((
          select a.hint_count from public.bonus_attempts a
          where a.user_id = p_user_id and a.wheel_id = p_wheel_id and a.status = 'started'
        ), 0))
        else (r ->> 'coins')::integer
      end,
      -- An opening without a mistake; what is left of it after a first win.
      'perfect_coins', case when g.type = 'opening' then
        greatest(0, (r -> 'opening' ->> 'perfect_coins')::integer - coalesce(pw.coins_paid, 0))
      end,
      'boost_minutes', case when pw.won_at is null then (r -> 'boost' ->> 'minutes')::integer else 0 end,
      'multiplier', (r -> 'boost' ->> 'multiplier')::integer
    ),
    'game', case when g.id is not null then
      jsonb_build_object('type', g.type, 'details', g.details - 'comments')
    end
  )
  from (select private.bonus_rules() as r) rules
  left join public.player_wheels pw on pw.user_id = p_user_id and pw.wheel_id = p_wheel_id
  left join public.bonus_games g on g.id = pw.game_id;
$$;

-- The player's attempt, for an answer. The wheel's row first, as start_bonus_game locks it.
create function private.lock_bonus_attempt(p_user_id uuid, p_attempt_id uuid, p_type public.bonus_game_type)
returns public.bonus_attempts
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_attempt public.bonus_attempts;
begin
  if p_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  perform 1
  from public.player_wheels pw
  join public.bonus_attempts a on a.user_id = pw.user_id and a.wheel_id = pw.wheel_id
  where a.id = p_attempt_id and a.user_id = p_user_id
  for update of pw;
  select a.* into v_attempt
  from public.bonus_attempts a
  join public.bonus_games g on g.id = a.game_id and g.type = p_type
  where a.id = p_attempt_id and a.user_id = p_user_id;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
  return v_attempt;
end;
$$;

-- Ends an attempt and pays a win: the wheel's first one p_coins and an x2. Later only an opening pays, and
-- only what p_coins is over what it paid before. A loss that shows the answer moves the wheel on.
create function private.finish_bonus_attempt(p_attempt public.bonus_attempts, p_won boolean, p_coins integer default 0)
returns public.bonus_attempts
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_attempt public.bonus_attempts := p_attempt;
  v_wheel public.player_wheels;
  v_game public.bonus_games;
  v_boost jsonb := private.bonus_rules() -> 'boost';
  v_coins integer := 0;
begin
  select * into v_wheel from public.player_wheels where user_id = p_attempt.user_id and wheel_id = p_attempt.wheel_id;
  select * into v_game from public.bonus_games where id = p_attempt.game_id;

  if p_won then
    v_coins := case
      when v_wheel.won_at is null then p_coins
      when v_game.type = 'opening' then greatest(0, p_coins - v_wheel.coins_paid)
      else 0
    end;
    if v_coins > 0 then
      insert into public.currency_ledger (user_id, amount, reason, bonus_attempt_id)
      values (p_attempt.user_id, v_coins, 'bonus', p_attempt.id);
      v_attempt.reward := jsonb_build_object(
        'coins', v_coins,
        'boost_minutes', case when v_wheel.won_at is null then (v_boost ->> 'minutes')::integer else 0 end,
        'multiplier', (v_boost ->> 'multiplier')::integer
      );
    end if;
    if v_wheel.won_at is null then
      perform private.grant_boost(p_attempt.user_id);
    end if;
    update public.player_wheels
    set won_at = coalesce(won_at, now()), coins_paid = coins_paid + v_coins
    where user_id = p_attempt.user_id and wheel_id = p_attempt.wheel_id;
  elsif v_game.type in ('check_bombs', 'find_blunder') then
    update public.player_wheels
    set game_id = coalesce(private.next_bonus_position(p_attempt.user_id, v_game), game_id)
    where user_id = p_attempt.user_id and wheel_id = p_attempt.wheel_id;
  end if;

  update public.bonus_attempts a
  set status = case when p_won then 'won' else 'lost' end::public.bonus_attempt_status,
      finished_at = now(),
      squares = v_attempt.squares,
      ply = v_attempt.ply,
      accuracy = v_attempt.accuracy,
      reward = v_attempt.reward
  where a.id = p_attempt.id
  returning * into v_attempt;
  return v_attempt;
end;
$$;

-- check_bombs: the clock for this player's rating.
create function private.bombs_seconds(p_user_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select (s ->> 'seconds')::integer
  from jsonb_array_elements(private.bonus_rules() -> 'check_bombs' -> 'seconds') s
  where (s ->> 'from_rating')::double precision
    <= greatest(0, coalesce((select r.rating from public.player_ratings r where r.user_id = p_user_id), 0))
  order by (s ->> 'from_rating')::double precision desc
  limit 1;
$$;

-- opening: the test's score from every move tried, in order. A move found at the first try and without a
-- hint is a point, any other half a point; 100 is all of them. p_hinted: which moves had a hint (1: the
-- first). Null when the moves tried do not end with the last one found.
create function private.opening_accuracy(p_expected text[], p_tried text[], p_hinted integer[])
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_next integer := 1;
  v_missed boolean := false;
  v_points numeric := 0;
  v_move text;
begin
  foreach v_move in array p_tried loop
    if v_next > cardinality(p_expected) then
      return null;
    end if;
    if v_move = p_expected[v_next] then
      v_points := v_points + case when v_missed or v_next = any (p_hinted) then 0.5 else 1 end;
      v_next := v_next + 1;
      v_missed := false;
    else
      v_missed := true;
    end if;
  end loop;
  return case when v_next > cardinality(p_expected) then 100 * v_points / cardinality(p_expected) end;
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. RPCs
-- -----------------------------------------------------------------------------
create function public.get_bonus(p_wheel_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_wheel(auth.uid(), p_wheel_id);
  return private.bonus_info(auth.uid(), p_wheel_id);
end;
$$;

-- Once per player: asked again, it gives the same game.
create function public.spin_bonus_wheel(p_wheel_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_game_id uuid;
begin
  perform private.check_wheel(v_user_id, p_wheel_id);
  if not exists (select 1 from public.player_wheels where user_id = v_user_id and wheel_id = p_wheel_id) then
    v_game_id := private.draw_bonus_game(v_user_id);
    if v_game_id is null then
      raise exception 'no_bonus_available' using errcode = 'P0002';
    end if;
    -- Two spins at once: the first one stands.
    insert into public.player_wheels (user_id, wheel_id, game_id)
    values (v_user_id, p_wheel_id, v_game_id)
    on conflict (user_id, wheel_id) do nothing;
  end if;
  return private.bonus_info(v_user_id, p_wheel_id);
end;
$$;

-- The game itself. An attempt left open goes on: the guesses, the moves found and the hints are kept, but
-- check_bombs gets a new clock and the opening's test starts over. The answers are never in it, except an
-- opening's moves, which the lesson shows.
create function public.start_bonus_game(p_wheel_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_rules jsonb := private.bonus_rules();
  v_wheel public.player_wheels;
  v_game public.bonus_games;
  v_attempt public.bonus_attempts;
begin
  perform private.check_wheel(v_user_id, p_wheel_id);
  select * into v_wheel from public.player_wheels where user_id = v_user_id and wheel_id = p_wheel_id for update;
  if not found then
    raise exception 'wheel_not_spun' using errcode = '55000';
  end if;
  select * into v_game from public.bonus_games where id = v_wheel.game_id;

  select * into v_attempt from public.bonus_attempts
  where user_id = v_user_id and wheel_id = p_wheel_id and status = 'started';
  if not found then
    insert into public.bonus_attempts (user_id, wheel_id, game_id, ply)
    values (v_user_id, p_wheel_id, v_game.id, case when v_game.type = 'famous_game' then v_game.first_ply end)
    returning * into v_attempt;
  end if;
  if v_game.type = 'check_bombs' then
    update public.bonus_attempts a
    set started_at = now(), time_limit_seconds = private.bombs_seconds(v_user_id)
    where a.id = v_attempt.id
    returning * into v_attempt;
  end if;

  return jsonb_build_object('attempt_id', v_attempt.id, 'type', v_game.type, 'start_fen', v_game.start_fen)
    || case v_game.type
      when 'check_bombs' then jsonb_build_object(
        'time_limit_seconds', v_attempt.time_limit_seconds,
        'max_wrong', (v_rules -> 'check_bombs' ->> 'max_wrong')::integer
      )
      when 'find_blunder' then jsonb_build_object(
        'guesses', (v_rules -> 'find_blunder' ->> 'guesses')::integer,
        'wrong_squares', v_attempt.squares
      )
      when 'famous_game' then jsonb_build_object(
        'moves', v_game.moves[1:v_attempt.ply],
        'first_ply', v_game.first_ply,
        'moves_to_find', (cardinality(v_game.moves) - v_game.first_ply + 1) / 2,
        'hints_per_move', (v_rules -> 'famous_game' ->> 'hints_per_move')::integer
      ) || private.famous_state(v_attempt, v_game)
      when 'opening' then jsonb_build_object(
        'moves', v_game.moves,
        'first_ply', v_game.first_ply,
        'comments', v_game.details -> 'comments',
        'pass_percent', (v_rules -> 'opening' ->> 'pass_percent')::integer
      )
    end;
end;
$$;

create function public.submit_check_bombs(p_attempt_id uuid, p_squares text[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_attempt public.bonus_attempts := private.lock_bonus_attempt(auth.uid(), p_attempt_id, 'check_bombs');
  v_rules jsonb := private.bonus_rules();
  v_answers text[];
  v_right integer;
  v_wrong integer;
begin
  if p_squares is null or cardinality(p_squares) > 64
     or exists (select 1 from unnest(p_squares) q where q is null or q !~ '^[a-h][1-8]$') then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  if v_attempt.status = 'started' then
    select answer_squares into v_answers from public.bonus_games where id = v_attempt.game_id;
    select coalesce(array_agg(distinct q), '{}'), count(distinct q) filter (where q = any (v_answers)),
           count(distinct q) filter (where q <> all (v_answers))
    into v_attempt.squares, v_right, v_wrong
    from unnest(p_squares) q;
    v_attempt := private.finish_bonus_attempt(
      v_attempt,
      v_right = cardinality(v_answers)
        and v_wrong < (v_rules -> 'check_bombs' ->> 'max_wrong')::integer
        and now() <= v_attempt.started_at
          + make_interval(secs => v_attempt.time_limit_seconds + (v_rules -> 'check_bombs' ->> 'grace_seconds')::integer),
      (v_rules ->> 'coins')::integer
    );
  end if;

  return jsonb_build_object('status', v_attempt.status, 'reward', v_attempt.reward);
end;
$$;

-- solution: the blundered piece's square and the moves that punish it, once the attempt is over.
create function public.submit_blunder_guess(p_attempt_id uuid, p_square text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_attempt public.bonus_attempts := private.lock_bonus_attempt(auth.uid(), p_attempt_id, 'find_blunder');
  v_rules jsonb := private.bonus_rules();
  v_game public.bonus_games;
begin
  if p_square is null or p_square !~ '^[a-h][1-8]$' then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;
  select * into v_game from public.bonus_games where id = v_attempt.game_id;

  if v_attempt.status = 'started' then
    if p_square = v_game.answer_squares[1] then
      v_attempt := private.finish_bonus_attempt(v_attempt, true, (v_rules ->> 'coins')::integer);
    -- A guess sent twice counts once.
    elsif p_square <> all (v_attempt.squares) then
      v_attempt.squares := v_attempt.squares || p_square;
      if cardinality(v_attempt.squares) >= (v_rules -> 'find_blunder' ->> 'guesses')::integer then
        v_attempt := private.finish_bonus_attempt(v_attempt, false);
      else
        update public.bonus_attempts set squares = v_attempt.squares where id = v_attempt.id;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'status', v_attempt.status,
    'reward', v_attempt.reward,
    'wrong_squares', v_attempt.squares,
    'solution', case when v_attempt.status <> 'started' then
      jsonb_build_object('square', v_game.answer_squares[1], 'moves', v_game.moves)
    end
  );
end;
$$;

-- The move at p_ply (how many moves are on the board before it). Right: reply is the opponent's answer,
-- null after the last move. A move found before gets the same answer again.
create function public.submit_famous_move(p_attempt_id uuid, p_ply integer, p_move text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_attempt public.bonus_attempts := private.lock_bonus_attempt(auth.uid(), p_attempt_id, 'famous_game');
  v_game public.bonus_games;
  v_right boolean;
begin
  if p_ply is null or p_move is null then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;
  select * into v_game from public.bonus_games where id = v_attempt.game_id;
  if p_ply < v_game.first_ply or p_ply > v_attempt.ply or (p_ply - v_game.first_ply) % 2 <> 0 then
    raise exception 'invalid_ply' using errcode = '22023';
  end if;

  v_right := lower(p_move) = v_game.moves[p_ply + 1]
    or (p_ply + 1 = cardinality(v_game.moves) and lower(p_move) = any(v_game.other_mates));
  if v_right and v_attempt.status = 'started' and p_ply = v_attempt.ply then
    v_attempt.ply := least(p_ply + 2, cardinality(v_game.moves));
    if v_attempt.ply = cardinality(v_game.moves) then
      v_attempt := private.finish_bonus_attempt(v_attempt, true, private.famous_coins(v_attempt.hint_count));
    else
      update public.bonus_attempts a
      set ply = v_attempt.ply, hint_level = 0
      where a.id = v_attempt.id
      returning * into v_attempt;
    end if;
  end if;

  return jsonb_build_object(
    'right', v_right,
    'reply', case when v_right then v_game.moves[p_ply + 2] end,
    'status', v_attempt.status,
    'reward', v_attempt.reward
  );
end;
$$;

-- p_level: the hint asked for on the move to find (1: the piece, 2: its square too). Asked for again, it costs nothing.
create function public.take_famous_hint(p_attempt_id uuid, p_level integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_attempt public.bonus_attempts := private.lock_bonus_attempt(auth.uid(), p_attempt_id, 'famous_game');
  v_game public.bonus_games;
begin
  if p_level is null or p_level not between 1 and (private.bonus_rules() -> 'famous_game' ->> 'hints_per_move')::integer then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;
  if v_attempt.status <> 'started' then
    raise exception 'attempt_already_finished' using errcode = '55000';
  end if;
  select * into v_game from public.bonus_games where id = v_attempt.game_id;
  update public.bonus_attempts a
  set hint_level = greatest(a.hint_level, p_level),
      hint_count = a.hint_count + greatest(0, p_level - a.hint_level)
  where a.id = v_attempt.id
  returning * into v_attempt;
  return private.famous_state(v_attempt, v_game);
end;
$$;

-- p_moves: every move the player tried, in order. p_hinted: which of their moves had a hint (1: the first).
create function public.submit_opening_test(p_attempt_id uuid, p_moves text[], p_hinted integer[] default '{}')
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_attempt public.bonus_attempts := private.lock_bonus_attempt(auth.uid(), p_attempt_id, 'opening');
  v_rules jsonb := private.bonus_rules();
  v_game public.bonus_games;
begin
  if p_moves is null or p_hinted is null or cardinality(p_moves) > 1000 then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  if v_attempt.status = 'started' then
    select * into v_game from public.bonus_games where id = v_attempt.game_id;
    v_attempt.accuracy := private.opening_accuracy(
      array(select m from unnest(v_game.moves) with ordinality u (m, n) where n > v_game.first_ply and (n - v_game.first_ply) % 2 = 1 order by n),
      array(select lower(m) from unnest(p_moves) with ordinality u (m, n) order by n),
      p_hinted
    );
    if v_attempt.accuracy is null then
      raise exception 'invalid_moves' using errcode = '22023';
    end if;
    v_attempt := private.finish_bonus_attempt(
      v_attempt,
      v_attempt.accuracy >= (v_rules -> 'opening' ->> 'pass_percent')::numeric,
      case when v_attempt.accuracy = 100 then v_rules -> 'opening' ->> 'perfect_coins' else v_rules ->> 'coins' end::integer
    );
  end if;

  -- Rounded down: 100 is only for a perfect test.
  return jsonb_build_object('status', v_attempt.status, 'reward', v_attempt.reward, 'accuracy', floor(v_attempt.accuracy)::integer);
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. finish_attempt: + the wheel's x2 (body as in 20261229120000 otherwise). An app that does not know the
--    brush rules (version 1.0) has no wheel either and earns as before; an offline solve is not doubled.
-- -----------------------------------------------------------------------------
create or replace function private.finish_attempt(
  p_user_id uuid,
  p_attempt_id uuid,
  p_status public.attempt_status,
  p_duration_ms integer,
  p_client_duration_ms integer,
  p_finished_at timestamptz,
  p_correct_move_count integer,
  p_wrong_move_count integer,
  p_hint_count integer,
  p_max_correct_streak integer,
  p_pay_coins boolean,
  p_brush_rules boolean
)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_rating public.player_ratings;
  v_streak public.player_streaks;
  v_attempt public.puzzle_attempts;
  v_tile record;
  v_puzzle_rating smallint;
  v_puzzle_rd smallint;
  v_player_moves integer;
  v_chapter public.chapters;
  v_section public.sections;
  v_chapter_done boolean;
  v_first_attempt boolean;
  v_solved_before boolean;
  v_completed boolean := p_status = 'completed';
  v_clean boolean;
  v_new record;
  v_rating_after double precision;
  v_coin_breakdown jsonb;
  v_puzzle_coins integer := 0;
  v_mistake boolean;
  v_hints_taken integer;
  v_lost_before boolean;
  v_outcome text;
  v_coins_lost integer := 0;
  v_multiplier integer := 1;
  v_final_bonus integer := 0;
  v_chapter_completed boolean := false;
  v_tiles_open integer;
  v_revealed_tile integer;
  v_guess_unlocked boolean := false;
begin
  if p_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_attempt_id is null or p_duration_ms is null or p_duration_ms < 0 or p_finished_at is null or p_pay_coins is null
     or p_brush_rules is null then
    raise exception 'invalid_arguments' using errcode = '22023';
  end if;

  perform private.check_attempt_input(
    p_status, p_client_duration_ms, p_correct_move_count, p_wrong_move_count, p_hint_count, p_max_correct_streak
  );

  -- One save per player at a time: the row lock serializes "first attempt / first solve" checks.
  select * into v_rating from public.player_ratings where user_id = p_user_id for update;
  if not found then
    raise exception 'onboarding_required' using errcode = '55000';
  end if;

  select * into v_attempt from public.puzzle_attempts where id = p_attempt_id and user_id = p_user_id for update;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;

  if v_attempt.status <> 'started' then
    raise exception 'attempt_already_finished' using errcode = '55000';
  end if;

  select p.rating, p.rating_deviation, private.player_move_count(ms.moves)
  into v_puzzle_rating, v_puzzle_rd, v_player_moves
  from public.puzzles p
  join public.move_sequences ms on ms.id = p.move_sequence_id
  where p.id = v_attempt.puzzle_id;

  if p_correct_move_count > v_player_moves
     or p_max_correct_streak > p_correct_move_count
     or (v_completed and p_correct_move_count <> v_player_moves) then
    raise exception 'invalid_attempt_counters' using errcode = '22023';
  end if;

  select c.* into v_chapter from public.chapters c where c.id = v_attempt.chapter_id;
  select * into v_section from public.sections where id = v_chapter.section_id;

  if not v_section.is_active then
    raise exception 'chapter_not_found' using errcode = 'P0002';
  end if;

  v_chapter_done := exists (
    select 1 from public.player_progress where user_id = p_user_id and chapter_id = v_chapter.id
  );

  -- Expired attempts are not tries: the puzzle is still rated on the next one.
  v_first_attempt := not exists (
    select 1 from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id
      and status not in ('started', 'expired') and id <> v_attempt.id
  );
  v_solved_before := exists (
    select 1 from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id and status = 'completed'
  );

  -- A chapter is completed with a puzzle the player has not solved before (assignment guarantees it; belt and braces).
  if v_completed and not v_chapter_done and v_solved_before then
    raise exception 'puzzle_already_solved' using errcode = '55000';
  end if;

  v_clean := v_completed and p_wrong_move_count = 0 and p_hint_count = 0;

  insert into public.player_streaks (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into v_streak from public.player_streaks where user_id = p_user_id for update;

  -- Rating: clean solve 1; a solve with a wrong move or a hint, a fail or an abandon 0
  v_rating_after := v_rating.rating;
  if v_first_attempt then
    select * into v_new
    from private.glicko2_update(
      v_rating.rating, v_rating.rd, v_rating.volatility,
      v_puzzle_rating, coalesce(v_puzzle_rd, 75),
      case when v_clean then 1 else 0 end
    );

    update public.player_ratings
    set rating = v_new.rating, rd = v_new.rd, volatility = v_new.volatility, updated_at = now()
    where user_id = p_user_id;

    v_rating_after := v_new.rating;
  end if;

  -- Brushes (specs/035-title-bar). A puzzle counts once: solved before, or lost before, it moves none.
  -- A wrong move in this attempt, or in an earlier one that was left open (the app closed, idle), makes
  -- the solve a loss; so does giving up. Hints never do, but those of an earlier one count too.
  -- p_pay_coins only holds back what is earned.
  v_mistake := p_wrong_move_count > 0 or exists (
    select 1 from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id and mistake
  );
  v_lost_before := exists (
    select 1 from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id and brush_outcome = 'loss'
  );
  v_hints_taken := greatest(p_hint_count, (
    select max(hints_taken) from public.puzzle_attempts
    where user_id = p_user_id and puzzle_id = v_attempt.puzzle_id
  ));
  if not p_brush_rules then
    -- The app does not know the rules (version 1.0): the first solve earns as it did there, nothing is
    -- ever lost, and no outcome is kept that a newer app would hold against the player.
    if v_completed and not v_solved_before and p_pay_coins then
      v_coin_breakdown := private.puzzle_coins_v1(
        v_puzzle_rating, v_rating.rating, v_player_moves,
        p_wrong_move_count, p_hint_count, p_duration_ms, v_streak.current_clean_streak
      );
      v_puzzle_coins := (v_coin_breakdown ->> 'coins')::integer;
    end if;
  elsif v_solved_before then
    v_outcome := 'replay';
  elsif v_lost_before then
    v_outcome := 'spent';
  elsif v_mistake or not v_completed then
    v_outcome := 'loss';
    v_coins_lost := private.brush_loss(private.brush_total(p_user_id), v_rating.rating, v_puzzle_rating);
  elsif not p_pay_coins then
    v_outcome := 'unpaid';
  else
    v_coin_breakdown := private.puzzle_coins(
      v_puzzle_rating, v_rating.rating, v_player_moves,
      p_wrong_move_count, v_hints_taken, p_duration_ms, v_streak.current_clean_streak
    );
    -- The wheel's x2, on a solve saved online while it runs. The breakdown keeps the coins without it.
    if v_attempt.client_attempt_id is null then
      v_multiplier := private.boost_multiplier(p_user_id);
    end if;
    v_puzzle_coins := (v_coin_breakdown ->> 'coins')::integer * v_multiplier;
    v_outcome := case when v_puzzle_coins > 0 then 'gain' else 'hints' end;
  end if;

  -- Progress: the tile opens (guess state and final bonus in private.on_tile_opened)
  if v_completed and not v_chapter_done then
    insert into public.player_progress (user_id, chapter_id, puzzle_id, completed_at)
    values (p_user_id, v_chapter.id, v_attempt.puzzle_id, p_finished_at);
    v_chapter_completed := true;

    select * into v_tile from private.on_tile_opened(p_user_id, v_section, v_chapter);
    v_tiles_open := v_tile.tiles_open;
    v_revealed_tile := v_tile.revealed_tile_index;
    v_guess_unlocked := v_tile.guess_unlocked;
    v_final_bonus := case when p_pay_coins then v_tile.final_bonus else 0 end;
  end if;

  -- Streak: like the rating, only the first attempt at a puzzle counts (replays cannot build a streak)
  if v_first_attempt then
    update public.player_streaks
    set current_clean_streak = case when v_clean then current_clean_streak + 1 else 0 end,
        best_clean_streak = case when v_clean then greatest(best_clean_streak, current_clean_streak + 1) else best_clean_streak end,
        updated_at = now()
    where user_id = p_user_id
    returning * into v_streak;
  end if;

  -- Attempt and ledger
  update public.puzzle_attempts
  set status = p_status,
      finished_at = p_finished_at,
      duration_ms = p_duration_ms,
      client_duration_ms = p_client_duration_ms,
      correct_move_count = p_correct_move_count,
      wrong_move_count = p_wrong_move_count,
      hint_count = p_hint_count,
      max_correct_streak = p_max_correct_streak,
      rating_before = v_rating.rating,
      rating_after = v_rating_after,
      coins_earned = v_puzzle_coins + v_final_bonus,
      coins_lost = v_coins_lost,
      brush_outcome = v_outcome,
      mistake = mistake or (p_brush_rules and p_wrong_move_count > 0)
  where id = v_attempt.id;

  if v_puzzle_coins > 0 then
    insert into public.currency_ledger (user_id, amount, reason, attempt_id)
    values (p_user_id, v_puzzle_coins, 'puzzle', v_attempt.id);
  end if;

  if v_coins_lost > 0 then
    insert into public.currency_ledger (user_id, amount, reason, attempt_id)
    values (p_user_id, -v_coins_lost, 'puzzle_loss', v_attempt.id);
  end if;

  if v_final_bonus > 0 then
    insert into public.currency_ledger (user_id, amount, reason, attempt_id)
    values (p_user_id, v_final_bonus, 'final_bonus', v_attempt.id);
  end if;

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'duration_ms', p_duration_ms,
    'clean', v_clean,
    'rated', v_first_attempt,
    'rating_before', v_rating.rating,
    'rating_after', v_rating_after,
    'rating_delta', v_rating_after - v_rating.rating,
    'coins', jsonb_build_object(
      'puzzle', v_puzzle_coins,
      'final_bonus', v_final_bonus,
      'total', v_puzzle_coins + v_final_bonus,
      'lost', v_coins_lost,
      'outcome', v_outcome,
      'multiplier', v_multiplier,
      'breakdown', v_coin_breakdown
    ),
    'streak', jsonb_build_object(
      'current', v_streak.current_clean_streak,
      'best', v_streak.best_clean_streak
    ),
    'chapter_completed', v_chapter_completed,
    'section_completed', v_chapter_completed and v_tiles_open = v_section.grid_rows * v_section.grid_cols,
    'revealed_tile_index', v_revealed_tile,
    'guess_unlocked', v_guess_unlocked,
    'next_chapter_id', private.next_chapter_id(p_user_id, v_chapter.id)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. get_journey: + wheels, boost (body as in 20261228120100 otherwise)
-- -----------------------------------------------------------------------------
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
          'name', private.section_name((s ->> 'section_id')::uuid, p_locale),
          'wheels', private.section_wheels(v_user_id, (s ->> 'section_id')::uuid))
        order by ord)
      from jsonb_array_elements(v_journey -> 'sections') with ordinality as e (s, ord)
    ), '[]'::jsonb),
    'player', jsonb_build_object(
      -- The same sum as leaderboard_all_time.
      'coins', (select coalesce(sum(l.amount), 0)::bigint from public.currency_ledger l where l.user_id = v_user_id),
      'clean_streak', coalesce((select st.current_clean_streak from public.player_streaks st where st.user_id = v_user_id), 0),
      'day_streak', private.day_streak(v_user_id)
    ),
    'figures', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', f.kind, 'path', f.storage_path, 'side', f.side, 'aspect', f.aspect, 'shape', f.shape,
        'not_in_sections', coalesce((
          select jsonb_agg(x.id order by x.order_index)
          from public.sections x
          where x.painting_id = any (f.not_with_paintings)
        ), '[]'::jsonb)) order by f.storage_path)
      from public.map_figures f
      where f.role = 'figure'
    ), '[]'::jsonb),
    'skies', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', f.kind, 'path', f.storage_path, 'side', f.side, 'aspect', f.aspect, 'shape', f.shape,
        'not_in_sections', coalesce((
          select jsonb_agg(x.id order by x.order_index)
          from public.sections x
          where x.painting_id = any (f.not_with_paintings)
        ), '[]'::jsonb)) order by f.storage_path)
      from public.map_figures f
      where f.role = 'sky'
    ), '[]'::jsonb),
    'brush_rules', private.brush_rules(),
    'boost', private.boost_json(v_user_id)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
revoke all on function
  private.bonus_rules(),
  private.boost_multiplier(uuid),
  private.boost_json(uuid),
  private.grant_boost(uuid),
  private.wheel_open(uuid, public.bonus_wheels),
  private.section_wheels(uuid, uuid),
  private.check_wheel(uuid, uuid),
  private.known_bonus_games(uuid, public.bonus_game_type),
  private.draw_bonus_game(uuid),
  private.next_bonus_position(uuid, public.bonus_games),
  private.famous_coins(integer),
  private.famous_state(public.bonus_attempts, public.bonus_games),
  private.bonus_info(uuid, uuid),
  private.lock_bonus_attempt(uuid, uuid, public.bonus_game_type),
  private.finish_bonus_attempt(public.bonus_attempts, boolean, integer),
  private.bombs_seconds(uuid),
  private.opening_accuracy(text[], text[], integer[])
from public, anon, authenticated;

revoke all on function
  public.get_bonus(uuid),
  public.spin_bonus_wheel(uuid),
  public.start_bonus_game(uuid),
  public.submit_check_bombs(uuid, text[]),
  public.submit_blunder_guess(uuid, text),
  public.submit_famous_move(uuid, integer, text),
  public.take_famous_hint(uuid, integer),
  public.submit_opening_test(uuid, text[], integer[])
from public, anon;
grant execute on function
  public.get_bonus(uuid),
  public.spin_bonus_wheel(uuid),
  public.start_bonus_game(uuid),
  public.submit_check_bombs(uuid, text[]),
  public.submit_blunder_guess(uuid, text),
  public.submit_famous_move(uuid, integer, text),
  public.take_famous_hint(uuid, integer),
  public.submit_opening_test(uuid, text[], integer[])
to authenticated;
