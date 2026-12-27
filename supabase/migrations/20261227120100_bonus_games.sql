-- =============================================================================
-- Bonus games (specs/034-bonus-games)
--
-- Small games beside the route, apart from the steps: they open no tile and touch no rating, streak or
-- progress (their attempts live in bonus_attempts, never in puzzle_attempts). A bonus is a place on the
-- map (bonus_placements): a chest holds one game, a wheel is spun once and the server draws the game.
--
--   1. app_config: every reward, limit and wheel weight.
--   2. Content: bonus_games (with the answers), bonus_placements. No client access at all.
--   3. Player data: player_bonus_spins, bonus_attempts, player_bonus_rewards (one row per bonus won: the
--      reward is paid with it, so only once), player_boosts (the x2's end).
--   4. The rules, private.*
--   5. RPCs: get_bonus (what it is, no position), spin_bonus_wheel, start_bonus_game (position, clock),
--      submit_bonus_answer (squares, or the counters of a puzzle game).
--   6. finish_attempt: the x2 on an online solve's puzzle coins.
--   7. get_journey: each section's bonuses, and the running x2.
--
-- A new game type: a value of bonus_game_type, its checks in bonus_games, a weight, two achievements, and
-- its branch in submit_bonus_answer.
-- =============================================================================

create type public.bonus_game_type as enum ('check_bombs', 'find_blunder', 'finish_like_master', 'famous_game');
create type public.bonus_placement_kind as enum ('chest', 'wheel');
create type public.bonus_attempt_status as enum ('started', 'won', 'lost', 'abandoned');

-- -----------------------------------------------------------------------------
-- 1. app_config: the one place for the numbers
-- -----------------------------------------------------------------------------
insert into public.app_config (key, value, description) values
  ('bonus_chest_coins', '25', 'Brushes for the first win of a chest.'),
  ('bonus_wheel_coins', '15', 'Brushes for the first win of a wheel.'),
  ('bonus_boost_multiplier', '2', 'What the wheel''s boost multiplies a puzzle''s brushes by (it never adds up).'),
  ('bonus_boost_minutes', '15', 'How long a wheel''s boost lasts; a new one is added to what is left.'),
  ('bonus_boost_max_minutes', '30', 'At most this much boost can be stored up.'),
  ('bonus_time_grace_ms', '5000', 'Slack for the network on a timed game''s clock.'),
  ('bonus_bombs_max_wrong', '3', 'check_bombs: the game is lost at this many wrong squares.'),
  ('bonus_blunder_guesses', '2', 'find_blunder: guesses in one try.'),
  ('bonus_wheel_weight_check_bombs', '3', 'The wheel''s odds, against the other weights (0: never).'),
  ('bonus_wheel_weight_find_blunder', '3', 'The wheel''s odds, against the other weights (0: never).'),
  ('bonus_wheel_weight_finish_like_master', '3', 'The wheel''s odds, against the other weights (0: never).'),
  ('bonus_wheel_weight_famous_game', '1', 'The wheel''s odds, against the other weights (0: never).');

-- -----------------------------------------------------------------------------
-- 2. Content
-- -----------------------------------------------------------------------------
create table public.bonus_games (
  id uuid primary key default gen_random_uuid(),
  type public.bonus_game_type not null,
  -- Where it was made from, so the script can run again (bonus:generate, bonus:famous).
  source_key text not null unique check (btrim(source_key) <> ''),
  -- find_blunder: the line that punishes the blunder. finish_like_master, famous_game: the puzzle.
  move_sequence_id uuid references public.move_sequences (id) on delete restrict,
  -- The position the player sees first (a puzzle game: before the setup move).
  start_fen text not null check (btrim(start_fen) <> ''),
  -- check_bombs: every square a check lands on. find_blunder: the blundered piece's square.
  answer_squares text[] not null default '{}',
  time_limit_seconds integer check (time_limit_seconds between 5 and 600),
  title_en text not null check (btrim(title_en) <> ''),
  title_tr text not null check (btrim(title_tr) <> ''),
  description_en text not null check (btrim(description_en) <> ''),
  description_tr text not null check (btrim(description_tr) <> ''),
  -- famous_game only.
  white_player text,
  black_player text,
  year smallint check (year between 1400 and 2100),
  event text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint bonus_games_squares_check check (
    array_to_string(answer_squares, ' ', '?') ~ '^([a-h][1-8]( [a-h][1-8])*)?$'
  ),
  constraint bonus_games_content_check check (
    case type
      when 'check_bombs' then cardinality(answer_squares) >= 1 and time_limit_seconds is not null
      when 'find_blunder' then cardinality(answer_squares) = 1 and move_sequence_id is not null
      else cardinality(answer_squares) = 0 and move_sequence_id is not null
    end
  ),
  constraint bonus_games_players_check check (
    case when type = 'famous_game' then white_player is not null and black_player is not null
      else white_player is null and black_player is null and year is null and event is null end
  )
);

create index bonus_games_type_idx on public.bonus_games (type) where is_active;
create index bonus_games_move_sequence_id_idx on public.bonus_games (move_sequence_id);

comment on table public.bonus_games is 'Bonus games with their answers: clients cannot read it, the RPCs hand out what a player may know.';

create table public.bonus_placements (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections (id) on delete cascade,
  -- It stands beside this step (chapters.order_index) and opens once the step is solved.
  after_step integer not null check (after_step >= 1),
  kind public.bonus_placement_kind not null,
  -- A chest's game; a wheel has none, its game is drawn per player.
  game_id uuid references public.bonus_games (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint bonus_placements_section_step_key unique (section_id, after_step),
  constraint bonus_placements_game_check check ((kind = 'chest') = (game_id is not null))
);

create index bonus_placements_game_id_idx on public.bonus_placements (game_id);

-- -----------------------------------------------------------------------------
-- 3. Player data
-- -----------------------------------------------------------------------------
create table public.player_bonus_spins (
  user_id uuid not null references public.profiles (id) on delete cascade,
  placement_id uuid not null references public.bonus_placements (id) on delete cascade,
  game_id uuid not null references public.bonus_games (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (user_id, placement_id)
);

create index player_bonus_spins_placement_id_idx on public.player_bonus_spins (placement_id);
create index player_bonus_spins_game_id_idx on public.player_bonus_spins (game_id);

create table public.bonus_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  placement_id uuid not null references public.bonus_placements (id) on delete cascade,
  game_id uuid not null references public.bonus_games (id) on delete restrict,
  status public.bonus_attempt_status not null default 'started',
  -- The squares tapped, each once.
  squares text[] not null default '{}',
  wrong_count integer not null default 0 check (wrong_count >= 0),
  hint_count integer not null default 0 check (hint_count >= 0),
  -- What this try was paid: sent again if the same answer comes twice.
  reward jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint bonus_attempts_finished_check check ((status = 'started') = (finished_at is null))
);

create unique index bonus_attempts_one_open_uidx on public.bonus_attempts (user_id, placement_id) where status = 'started';
create index bonus_attempts_placement_id_idx on public.bonus_attempts (placement_id);
create index bonus_attempts_game_id_idx on public.bonus_attempts (game_id);

-- One row per bonus won: the first win. The reward is paid only with it.
create table public.player_bonus_rewards (
  user_id uuid not null references public.profiles (id) on delete cascade,
  placement_id uuid not null references public.bonus_placements (id) on delete cascade,
  game_type public.bonus_game_type not null,
  coins integer not null check (coins >= 0),
  boost_minutes integer not null default 0 check (boost_minutes >= 0),
  won_at timestamptz not null default now(),
  primary key (user_id, placement_id)
);

create index player_bonus_rewards_placement_id_idx on public.player_bonus_rewards (placement_id);

create table public.player_boosts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  multiplier integer not null check (multiplier between 1 and 10),
  ends_at timestamptz not null
);

alter table public.currency_ledger
  add column bonus_placement_id uuid references public.bonus_placements (id) on delete set null;

-- A bonus pays once (player_bonus_rewards already makes sure; belt and braces).
create unique index currency_ledger_bonus_uidx
  on public.currency_ledger (user_id, bonus_placement_id) where bonus_placement_id is not null;
create index currency_ledger_bonus_placement_id_idx
  on public.currency_ledger (bonus_placement_id) where bonus_placement_id is not null;

-- No client access: what a player may see comes through the RPCs.
alter table public.bonus_games enable row level security;
alter table public.bonus_placements enable row level security;
alter table public.player_bonus_spins enable row level security;
alter table public.bonus_attempts enable row level security;
alter table public.player_bonus_rewards enable row level security;
alter table public.player_boosts enable row level security;

revoke all on table
  public.bonus_games, public.bonus_placements, public.player_bonus_spins,
  public.bonus_attempts, public.player_bonus_rewards, public.player_boosts
from anon, authenticated;
grant select, insert, update, delete on table public.bonus_games, public.bonus_placements to service_role;

-- The badges: the first win and the 10th in each game (player_bonus_rewards, so different bonuses).
insert into public.achievements (slug, title, description, coin_reward) values
  ('bonus_check_bombs_1', 'First bomb', 'Won Check Bombs for the first time.', 0),
  ('bonus_check_bombs_10', 'Bomb expert', 'Won 10 Check Bombs bonuses.', 0),
  ('bonus_find_blunder_1', 'First catch', 'Won Find the Blunder for the first time.', 0),
  ('bonus_find_blunder_10', 'Blunder hunter', 'Won 10 Find the Blunder bonuses.', 0),
  ('bonus_finish_like_master_1', 'First finish', 'Won Finish Like a Master for the first time.', 0),
  ('bonus_finish_like_master_10', 'Master finisher', 'Won 10 Finish Like a Master bonuses.', 0),
  ('bonus_famous_game_1', 'Into the archives', 'Won a famous game for the first time.', 0),
  ('bonus_famous_game_10', 'Chess historian', 'Won 10 famous games.', 0)
on conflict (slug) do nothing;

-- -----------------------------------------------------------------------------
-- 4. The rules
-- -----------------------------------------------------------------------------
-- What the player's puzzle coins are multiplied by now: 1 without a boost.
create function private.coin_multiplier(p_user_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce((select b.multiplier from public.player_boosts b where b.user_id = p_user_id and b.ends_at > now()), 1);
$$;

-- The running boost for the app, null without one. now: the server's clock, so the app's countdown does
-- not depend on the phone's.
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

-- A new boost is added to what is left, up to bonus_boost_max_minutes from now; the multiplier stays.
create function private.grant_boost(p_user_id uuid, p_minutes integer)
returns void
language sql
volatile
set search_path = ''
as $$
  insert into public.player_boosts as b (user_id, multiplier, ends_at)
  values (
    p_user_id,
    private.config_int('bonus_boost_multiplier', 2),
    now() + make_interval(mins => least(p_minutes, private.config_int('bonus_boost_max_minutes', 30)))
  )
  on conflict (user_id) do update
  set multiplier = excluded.multiplier,
      ends_at = least(
        greatest(b.ends_at, now()) + make_interval(mins => p_minutes),
        now() + make_interval(mins => private.config_int('bonus_boost_max_minutes', 30))
      );
$$;

create function private.bonus_open(p_user_id uuid, p_placement public.bonus_placements)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.chapters c
    join public.sections s on s.id = c.section_id and s.is_active
    join public.player_progress pp on pp.chapter_id = c.id and pp.user_id = p_user_id
    where c.section_id = p_placement.section_id and c.order_index = p_placement.after_step
  );
$$;

-- A section's bonuses for the map. A locked one says only where it stands and what it is.
create function private.section_bonuses(p_user_id uuid, p_section_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'placement_id', b.id,
    'after_step', b.after_step,
    'kind', b.kind,
    'status', case
      when exists (select 1 from public.player_bonus_rewards r where r.user_id = p_user_id and r.placement_id = b.id) then 'won'
      when private.bonus_open(p_user_id, b) then 'open'
      else 'locked'
    end
  ) order by b.after_step), '[]'::jsonb)
  from public.bonus_placements b
  where b.section_id = p_section_id;
$$;

-- The bonus, if this player may play it.
create function private.playable_bonus(p_user_id uuid, p_placement_id uuid)
returns public.bonus_placements
language plpgsql
stable
set search_path = ''
as $$
declare
  v_placement public.bonus_placements;
begin
  if p_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;
  select * into v_placement from public.bonus_placements where id = p_placement_id;
  if not found then
    raise exception 'bonus_not_found' using errcode = 'P0002';
  end if;
  if not private.bonus_open(p_user_id, v_placement) then
    raise exception 'bonus_locked' using errcode = '55000';
  end if;
  return v_placement;
end;
$$;

-- The game behind a bonus: the chest's, or the one the player's spin drew (null before it).
create function private.bonus_game_id(p_user_id uuid, p_placement public.bonus_placements)
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(p_placement.game_id, (
    select sp.game_id from public.player_bonus_spins sp where sp.user_id = p_user_id and sp.placement_id = p_placement.id
  ));
$$;

-- What a bonus is, without its position or its answers.
create function private.bonus_info(p_user_id uuid, p_placement public.bonus_placements, p_locale text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'placement_id', p_placement.id,
    'kind', p_placement.kind,
    'won', exists (select 1 from public.player_bonus_rewards r where r.user_id = p_user_id and r.placement_id = p_placement.id),
    'reward', jsonb_build_object(
      'coins', case p_placement.kind
        when 'chest' then private.config_int('bonus_chest_coins', 25)
        else private.config_int('bonus_wheel_coins', 15) end,
      'boost_minutes', case p_placement.kind when 'wheel' then private.config_int('bonus_boost_minutes', 15) else 0 end,
      'multiplier', private.config_int('bonus_boost_multiplier', 2)
    ),
    'game', (
      select jsonb_build_object(
        'type', g.type,
        'title', case when p_locale = 'tr' then g.title_tr else g.title_en end,
        'description', case when p_locale = 'tr' then g.description_tr else g.description_en end,
        'time_limit_seconds', g.time_limit_seconds,
        'white_player', g.white_player,
        'black_player', g.black_player,
        'year', g.year,
        'event', g.event
      )
      from public.bonus_games g
      where g.id = private.bonus_game_id(p_user_id, p_placement)
    )
  );
$$;

-- The first win of a bonus: its row, the coins, the boost, the badges. Null when it was won before.
create function private.reward_bonus(p_user_id uuid, p_placement public.bonus_placements, p_type public.bonus_game_type)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_coins integer := case p_placement.kind
    when 'chest' then private.config_int('bonus_chest_coins', 25)
    else private.config_int('bonus_wheel_coins', 15) end;
  v_minutes integer := case p_placement.kind when 'wheel' then private.config_int('bonus_boost_minutes', 15) else 0 end;
  v_wins integer;
  v_awarded record;
  v_achievements text[] := '{}'::text[];
  v_achievement_coins integer := 0;
begin
  insert into public.player_bonus_rewards (user_id, placement_id, game_type, coins, boost_minutes)
  values (p_user_id, p_placement.id, p_type, v_coins, v_minutes)
  on conflict (user_id, placement_id) do nothing;
  if not found then
    return null;
  end if;

  if v_coins > 0 then
    insert into public.currency_ledger (user_id, amount, reason, bonus_placement_id)
    values (p_user_id, v_coins, 'bonus', p_placement.id);
  end if;

  if v_minutes > 0 then
    perform private.grant_boost(p_user_id, v_minutes);
  end if;

  select count(*) into v_wins from public.player_bonus_rewards r where r.user_id = p_user_id and r.game_type = p_type;

  for v_awarded in
    with granted as (
      insert into public.player_achievements (user_id, achievement_id)
      select p_user_id, a.id
      from public.achievements a
      where (v_wins >= 1 and a.slug = 'bonus_' || p_type || '_1')
         or (v_wins >= 10 and a.slug = 'bonus_' || p_type || '_10')
      on conflict (user_id, achievement_id) do nothing
      returning achievement_id
    )
    select a.slug, a.coin_reward from granted g join public.achievements a on a.id = g.achievement_id order by a.slug
  loop
    v_achievements := v_achievements || v_awarded.slug::text;
    if v_awarded.coin_reward > 0 then
      insert into public.currency_ledger (user_id, amount, reason) values (p_user_id, v_awarded.coin_reward, 'achievement');
      v_achievement_coins := v_achievement_coins + v_awarded.coin_reward;
    end if;
  end loop;

  return jsonb_build_object(
    'coins', v_coins,
    'boost_minutes', v_minutes,
    'multiplier', private.config_int('bonus_boost_multiplier', 2),
    'achievements', to_jsonb(v_achievements),
    'achievement_coins', v_achievement_coins
  );
end;
$$;

-- What the app is told after an answer. The blunder and the line that punishes it only once the try is over.
create function private.bonus_attempt_json(p_attempt public.bonus_attempts)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'attempt_id', p_attempt.id,
    'status', p_attempt.status,
    'wrong_count', p_attempt.wrong_count,
    'reward', p_attempt.reward,
    'solution', case when g.type = 'find_blunder' and p_attempt.status in ('won', 'lost') then (
      select jsonb_build_object('square', g.answer_squares[1], 'moves', ms.moves)
      from public.move_sequences ms where ms.id = g.move_sequence_id
    ) end
  )
  from public.bonus_games g
  where g.id = p_attempt.game_id;
$$;

-- -----------------------------------------------------------------------------
-- 5. RPCs
-- -----------------------------------------------------------------------------
create function public.get_bonus(p_placement_id uuid, p_locale text default 'en')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return private.bonus_info(auth.uid(), private.playable_bonus(auth.uid(), p_placement_id), p_locale);
end;
$$;

-- Spins a wheel: once per player. Calling it again gives the same game.
create function public.spin_bonus_wheel(p_placement_id uuid, p_locale text default 'en')
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_placement public.bonus_placements := private.playable_bonus(auth.uid(), p_placement_id);
  v_type public.bonus_game_type;
  v_game_id uuid;
begin
  if v_placement.kind <> 'wheel' then
    raise exception 'bonus_not_a_wheel' using errcode = '55000';
  end if;

  if private.bonus_game_id(v_user_id, v_placement) is null then
    -- First the kind of game, by weight, among those that have one; then a game the player has not met.
    -- -ln(random)/weight, smallest first: a draw in proportion to the weights.
    select w.type into v_type
    from (
      select t.type, private.config_int('bonus_wheel_weight_' || t.type, 1) as weight
      from unnest(enum_range(null::public.bonus_game_type)) as t (type)
      where exists (select 1 from public.bonus_games g where g.type = t.type and g.is_active)
    ) w
    where w.weight > 0
    order by -ln(1 - random()) / w.weight
    limit 1;

    select g.id into v_game_id
    from public.bonus_games g
    where g.type = v_type and g.is_active
    order by
      exists (select 1 from public.player_bonus_spins sp where sp.user_id = v_user_id and sp.game_id = g.id)
        or exists (select 1 from public.bonus_attempts a where a.user_id = v_user_id and a.game_id = g.id),
      random()
    limit 1;

    if v_game_id is null then
      raise exception 'no_bonus_available' using errcode = 'P0002';
    end if;

    -- Two spins at once: the first one stands.
    insert into public.player_bonus_spins (user_id, placement_id, game_id)
    values (v_user_id, v_placement.id, v_game_id)
    on conflict (user_id, placement_id) do nothing;
  end if;

  return private.bonus_info(v_user_id, v_placement, p_locale);
end;
$$;

-- Starts a try: the position, and the server's clock. An open try of the same bonus is given up.
-- A puzzle game comes with its moves, as start_puzzle_attempt gives them; the others never with an answer.
create function public.start_bonus_game(p_placement_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_placement public.bonus_placements := private.playable_bonus(auth.uid(), p_placement_id);
  v_game public.bonus_games;
  v_attempt public.bonus_attempts;
begin
  -- Serializes this player's bonus tries.
  perform 1 from public.profiles where id = v_user_id for update;

  select * into v_game from public.bonus_games where id = private.bonus_game_id(v_user_id, v_placement);
  if not found then
    raise exception 'bonus_not_spun' using errcode = '55000';
  end if;

  update public.bonus_attempts a
  set status = 'abandoned', finished_at = now()
  where a.user_id = v_user_id and a.placement_id = v_placement.id and a.status = 'started';

  insert into public.bonus_attempts (user_id, placement_id, game_id)
  values (v_user_id, v_placement.id, v_game.id)
  returning * into v_attempt;

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'type', v_game.type,
    'start_fen', v_game.start_fen,
    'time_limit_seconds', v_game.time_limit_seconds,
    'max_wrong', case v_game.type
      when 'check_bombs' then private.config_int('bonus_bombs_max_wrong', 3)
      when 'find_blunder' then private.config_int('bonus_blunder_guesses', 2)
    end,
    'puzzle', case when v_game.type not in ('check_bombs', 'find_blunder') then (
      select jsonb_build_object('setup_move', ms.setup_move, 'moves', ms.moves)
      from public.move_sequences ms where ms.id = v_game.move_sequence_id
    ) end
  );
end;
$$;

-- The player's answer.
--   check_bombs         p_squares: every square tapped, in order, when the game ends
--   find_blunder        p_squares: the one square of this guess
--   the puzzle games    p_correct_move_count, p_wrong_move_count, p_hint_count, once solved
-- A finished try answers the same again and pays nothing more.
create function public.submit_bonus_answer(
  p_attempt_id uuid,
  p_squares text[] default null,
  p_correct_move_count integer default null,
  p_wrong_move_count integer default null,
  p_hint_count integer default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_max_count constant integer := 1000;
  c_max_hints constant integer := 2;
  v_user_id uuid := auth.uid();
  v_attempt public.bonus_attempts;
  v_game public.bonus_games;
  v_placement public.bonus_placements;
  v_squares text[];
  v_right integer;
  v_wrong integer;
  v_in_time boolean;
  v_hints integer := 0;
  v_status public.bonus_attempt_status := 'started';
  v_player_moves integer;
  v_reward jsonb;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into v_attempt from public.bonus_attempts where id = p_attempt_id and user_id = v_user_id for update;
  if not found then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
  if v_attempt.status in ('won', 'lost') then
    return private.bonus_attempt_json(v_attempt);
  end if;
  if v_attempt.status = 'abandoned' then
    raise exception 'attempt_already_finished' using errcode = '55000';
  end if;

  select * into v_game from public.bonus_games where id = v_attempt.game_id;
  select * into v_placement from public.bonus_placements where id = v_attempt.placement_id;

  if v_game.type in ('check_bombs', 'find_blunder') then
    if p_squares is null or cardinality(p_squares) > 64
       or exists (select 1 from unnest(p_squares) q where q is null or q !~ '^[a-h][1-8]$')
       or (v_game.type = 'find_blunder' and cardinality(p_squares) <> 1) then
      raise exception 'invalid_arguments' using errcode = '22023';
    end if;

    -- Each square once; a guess sent twice counts once.
    select coalesce(array_agg(q order by first), '{}') into v_squares
    from (select q, min(ord) as first from unnest(v_attempt.squares || p_squares) with ordinality u (q, ord) group by q) d;
    select count(*) filter (where q = any (v_game.answer_squares)), count(*) filter (where q <> all (v_game.answer_squares))
    into v_right, v_wrong
    from unnest(v_squares) q;

    if v_game.type = 'check_bombs' then
      v_in_time := now() <= v_attempt.started_at
        + make_interval(secs => v_game.time_limit_seconds + private.config_int('bonus_time_grace_ms', 5000) / 1000.0);
      v_status := case
        when v_in_time and v_right = cardinality(v_game.answer_squares)
          and v_wrong < private.config_int('bonus_bombs_max_wrong', 3) then 'won'
        else 'lost'
      end;
    else
      v_status := case
        when v_right > 0 then 'won'
        when v_wrong >= private.config_int('bonus_blunder_guesses', 2) then 'lost'
        else 'started'
      end;
    end if;
  else
    select private.player_move_count(ms.moves) into v_player_moves
    from public.move_sequences ms where ms.id = v_game.move_sequence_id;
    if p_correct_move_count is null or p_wrong_move_count is null or p_hint_count is null
       or p_correct_move_count <> v_player_moves
       or p_wrong_move_count not between 0 and c_max_count or p_hint_count not between 0 and c_max_hints then
      raise exception 'invalid_attempt_counters' using errcode = '22023';
    end if;
    v_squares := '{}';
    v_wrong := p_wrong_move_count;
    v_hints := p_hint_count;
    v_status := 'won';
  end if;

  if v_status = 'won' then
    v_reward := private.reward_bonus(v_user_id, v_placement, v_game.type);
  end if;

  update public.bonus_attempts a
  set status = v_status,
      squares = v_squares,
      wrong_count = v_wrong,
      hint_count = v_hints,
      finished_at = case when v_status <> 'started' then now() end,
      reward = v_reward
  where a.id = v_attempt.id
  returning * into v_attempt;

  return private.bonus_attempt_json(v_attempt);
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. finish_attempt: + the x2 (body as in 20261221120000 otherwise)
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
  p_pay_coins boolean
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

  if p_attempt_id is null or p_duration_ms is null or p_duration_ms < 0 or p_finished_at is null or p_pay_coins is null then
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

  -- Coins: first successful solve of this puzzle
  if v_completed and not v_solved_before and p_pay_coins then
    v_coin_breakdown := private.puzzle_coins(
      v_puzzle_rating, v_rating.rating, v_player_moves,
      p_wrong_move_count, p_hint_count, p_duration_ms, v_streak.current_clean_streak
    );
    v_puzzle_coins := (v_coin_breakdown ->> 'coins')::integer;

    -- The wheel's x2 (specs/034-bonus-games): the puzzle's own coins only, and never an offline solve's
    -- (its client_attempt_id is set before it gets here).
    if v_attempt.client_attempt_id is null then
      v_multiplier := private.coin_multiplier(p_user_id);
      v_puzzle_coins := v_puzzle_coins * v_multiplier;
    end if;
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
      coins_earned = v_puzzle_coins + v_final_bonus
  where id = v_attempt.id;

  if v_puzzle_coins > 0 then
    insert into public.currency_ledger (user_id, amount, reason, attempt_id)
    values (p_user_id, v_puzzle_coins, 'puzzle', v_attempt.id);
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
-- 7. get_journey: + bonuses per section, + boost (body as in 20261222170000 otherwise)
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
    -- The running x2, null without one.
    'boost', private.boost_json(v_user_id),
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
          'bonuses', private.section_bonuses(v_user_id, (s ->> 'section_id')::uuid))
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
    ), '[]'::jsonb)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
revoke all on function private.coin_multiplier(uuid) from public, anon, authenticated;
revoke all on function private.boost_json(uuid) from public, anon, authenticated;
revoke all on function private.grant_boost(uuid, integer) from public, anon, authenticated;
revoke all on function private.bonus_open(uuid, public.bonus_placements) from public, anon, authenticated;
revoke all on function private.section_bonuses(uuid, uuid) from public, anon, authenticated;
revoke all on function private.playable_bonus(uuid, uuid) from public, anon, authenticated;
revoke all on function private.bonus_game_id(uuid, public.bonus_placements) from public, anon, authenticated;
revoke all on function private.bonus_info(uuid, public.bonus_placements, text) from public, anon, authenticated;
revoke all on function private.reward_bonus(uuid, public.bonus_placements, public.bonus_game_type) from public, anon, authenticated;
revoke all on function private.bonus_attempt_json(public.bonus_attempts) from public, anon, authenticated;

revoke all on function public.get_bonus(uuid, text) from public, anon;
grant execute on function public.get_bonus(uuid, text) to authenticated;
revoke all on function public.spin_bonus_wheel(uuid, text) from public, anon;
grant execute on function public.spin_bonus_wheel(uuid, text) to authenticated;
revoke all on function public.start_bonus_game(uuid) from public, anon;
grant execute on function public.start_bonus_game(uuid) to authenticated;
revoke all on function public.submit_bonus_answer(uuid, text[], integer, integer, integer) from public, anon;
grant execute on function public.submit_bonus_answer(uuid, text[], integer, integer, integer) to authenticated;
