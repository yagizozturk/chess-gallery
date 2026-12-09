-- =============================================================================
-- Scoring: Glicko-2 and the coin formula. Pure functions in the private schema,
-- called by the RPCs; clients cannot call them.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Starting rating for the onboarding level
-- -----------------------------------------------------------------------------
create function private.start_rating(p_level public.start_level)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select case p_level
    when 'beginner' then 800
    when 'easy' then 1100
    when 'medium' then 1400
    when 'hard' then 1700
    when 'expert' then 2000
  end::double precision;
$$;

-- -----------------------------------------------------------------------------
-- Glicko-2 (Glickman, "Example of the Glicko-2 system", 2013): one rating
-- period with a single game against the puzzle. score: 1 win, 0 loss.
-- The puzzle's rating is not changed.
-- RD stays within [45, 350]; 45 is the floor Lichess uses for puzzle ratings,
-- so a rating never stops moving.
-- -----------------------------------------------------------------------------
create function private.glicko2_update(
  p_rating double precision,
  p_rd double precision,
  p_volatility double precision,
  p_opponent_rating double precision,
  p_opponent_rd double precision,
  p_score double precision,
  p_tau double precision default 0.5,
  out rating double precision,
  out rd double precision,
  out volatility double precision
)
language plpgsql
immutable
set search_path = ''
as $$
declare
  c_scale constant double precision := 173.7178;
  c_epsilon constant double precision := 0.000001;
  c_min_rd constant double precision := 45;
  c_max_rd constant double precision := 350;
  v_mu double precision := (p_rating - 1500) / c_scale;
  v_phi double precision := p_rd / c_scale;
  v_mu_j double precision := (p_opponent_rating - 1500) / c_scale;
  v_phi_j double precision := p_opponent_rd / c_scale;
  v_g double precision;
  v_e double precision;
  v_v double precision;
  v_delta double precision;
  v_a double precision;
  v_big_a double precision;
  v_big_b double precision;
  v_big_c double precision;
  v_f_a double precision;
  v_f_b double precision;
  v_f_c double precision;
  v_k integer;
  v_sigma double precision;
  v_phi_star double precision;
  v_phi_new double precision;
  v_mu_new double precision;
begin
  if p_score is null or p_score < 0 or p_score > 1 then
    raise exception 'glicko2: score must be between 0 and 1, got %', p_score;
  end if;

  -- Step 3–4
  v_g := 1 / sqrt(1 + 3 * v_phi_j ^ 2 / pi() ^ 2);
  v_e := 1 / (1 + exp(-v_g * (v_mu - v_mu_j)));
  v_v := 1 / (v_g ^ 2 * v_e * (1 - v_e));
  v_delta := v_v * v_g * (p_score - v_e);

  -- Step 5: new volatility (Illinois algorithm)
  v_a := ln(p_volatility ^ 2);
  v_big_a := v_a;

  if v_delta ^ 2 > v_phi ^ 2 + v_v then
    v_big_b := ln(v_delta ^ 2 - v_phi ^ 2 - v_v);
  else
    v_k := 1;
    while private.glicko2_f(v_a - v_k * p_tau, v_delta, v_phi, v_v, v_a, p_tau) < 0 loop
      v_k := v_k + 1;
    end loop;
    v_big_b := v_a - v_k * p_tau;
  end if;

  v_f_a := private.glicko2_f(v_big_a, v_delta, v_phi, v_v, v_a, p_tau);
  v_f_b := private.glicko2_f(v_big_b, v_delta, v_phi, v_v, v_a, p_tau);

  while abs(v_big_b - v_big_a) > c_epsilon loop
    v_big_c := v_big_a + (v_big_a - v_big_b) * v_f_a / (v_f_b - v_f_a);
    v_f_c := private.glicko2_f(v_big_c, v_delta, v_phi, v_v, v_a, p_tau);
    if v_f_c * v_f_b <= 0 then
      v_big_a := v_big_b;
      v_f_a := v_f_b;
    else
      v_f_a := v_f_a / 2;
    end if;
    v_big_b := v_big_c;
    v_f_b := v_f_c;
  end loop;

  v_sigma := exp(v_big_a / 2);

  -- Step 6–7
  v_phi_star := sqrt(v_phi ^ 2 + v_sigma ^ 2);
  v_phi_new := 1 / sqrt(1 / v_phi_star ^ 2 + 1 / v_v);
  v_mu_new := v_mu + v_phi_new ^ 2 * v_g * (p_score - v_e);

  -- Step 8
  rating := c_scale * v_mu_new + 1500;
  rd := least(c_max_rd, greatest(c_min_rd, c_scale * v_phi_new));
  volatility := v_sigma;
end;
$$;

-- f(x) from step 5.
create function private.glicko2_f(
  p_x double precision,
  p_delta double precision,
  p_phi double precision,
  p_v double precision,
  p_a double precision,
  p_tau double precision
)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select exp(p_x) * (p_delta ^ 2 - p_phi ^ 2 - p_v - exp(p_x))
         / (2 * (p_phi ^ 2 + p_v + exp(p_x)) ^ 2)
         - (p_x - p_a) / p_tau ^ 2;
$$;

-- -----------------------------------------------------------------------------
-- Moves the player must find: moves alternates player, opponent, player, ...
-- -----------------------------------------------------------------------------
create function private.player_move_count(p_moves text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select ((coalesce(array_length(regexp_split_to_array(btrim(p_moves), '\s+'), 1), 0) + 1) / 2)::integer;
$$;

-- -----------------------------------------------------------------------------
-- Time allowance for a full time score, by puzzle rating: piecewise linear
-- between the anchors (ChessVolt's rating-timing table), flat outside them.
-- -----------------------------------------------------------------------------
create function private.time_allowance_ms(p_rating double precision)
returns double precision
language plpgsql
immutable
set search_path = ''
as $$
declare
  c_ratings constant double precision[] := array[1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600];
  c_ms constant double precision[] := array[45000, 50000, 55000, 60000, 90000, 120000, 150000, 180000];
  v_t double precision;
begin
  if p_rating <= c_ratings[1] then
    return c_ms[1];
  end if;
  if p_rating >= c_ratings[array_length(c_ratings, 1)] then
    return c_ms[array_length(c_ms, 1)];
  end if;

  for v_i in 1 .. array_length(c_ratings, 1) - 1 loop
    if p_rating <= c_ratings[v_i + 1] then
      v_t := (p_rating - c_ratings[v_i]) / (c_ratings[v_i + 1] - c_ratings[v_i]);
      return c_ms[v_i] + v_t * (c_ms[v_i + 1] - c_ms[v_i]);
    end if;
  end loop;

  return c_ms[array_length(c_ms, 1)];
end;
$$;

-- 1.0 up to the allowance, then down linearly to 0.8 over a grace window of
-- 2/3 of the allowance (ChessVolt: 3 min allowance → 0.8 at 5 min), 0.8 after.
create function private.time_factor(p_duration_ms integer, p_puzzle_rating double precision)
returns double precision
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_allowance double precision := private.time_allowance_ms(p_puzzle_rating);
  v_grace double precision := v_allowance * 2.0 / 3.0;
begin
  if p_duration_ms is null or p_duration_ms <= v_allowance then
    return 1.0;
  end if;
  return 1.0 - 0.2 * least((p_duration_ms - v_allowance) / v_grace, 1.0);
end;
$$;

-- -----------------------------------------------------------------------------
-- Coins for a puzzle solve (without the final bonus):
--   coin     = round(10 × difficulty × accuracy/100 × time × streak)
--   difficulty = clamp(1 + (puzzle_rating − player_rating)/400, 0.5, 1.5)
--   accuracy = clamp(100 − (wrong/moves)×70 − (hints/moves)×50, 0, 100),
--              each ratio capped at 1 (ChessVolt), moves = the player's moves
--   time     = private.time_factor
--   streak   = min(1 + 0.1 × clean streak before this solve, 1.5)
-- Returns the factors too, so the app can show the breakdown.
-- -----------------------------------------------------------------------------
create function private.puzzle_coins(
  p_puzzle_rating double precision,
  p_player_rating double precision,
  p_player_moves integer,
  p_wrong_move_count integer,
  p_hint_count integer,
  p_duration_ms integer,
  p_clean_streak integer
)
returns jsonb
language plpgsql
stable -- jsonb_build_object is stable
set search_path = ''
as $$
declare
  v_moves double precision := greatest(p_player_moves, 1);
  v_difficulty double precision;
  v_accuracy double precision;
  v_time double precision;
  v_streak double precision;
  v_coins integer;
begin
  v_difficulty := least(1.5, greatest(0.5, 1 + (p_puzzle_rating - p_player_rating) / 400));
  v_accuracy := least(100, greatest(0,
    100
    - least(p_wrong_move_count / v_moves, 1) * 70
    - least(p_hint_count / v_moves, 1) * 50
  ));
  v_time := private.time_factor(p_duration_ms, p_puzzle_rating);
  v_streak := least(1 + 0.1 * greatest(p_clean_streak, 0), 1.5);
  -- numeric round: halves go away from zero (double precision round would go to even).
  v_coins := round((10 * v_difficulty * v_accuracy / 100 * v_time * v_streak)::numeric)::integer;

  return jsonb_build_object(
    'coins', v_coins,
    'difficulty', round(v_difficulty::numeric, 3),
    'accuracy', round(v_accuracy::numeric, 1),
    'time', round(v_time::numeric, 3),
    'streak', round(v_streak::numeric, 2)
  );
end;
$$;

revoke all on function private.start_rating(public.start_level) from public;
revoke all on function private.glicko2_update(
  double precision, double precision, double precision, double precision, double precision, double precision, double precision
) from public;
revoke all on function private.glicko2_f(
  double precision, double precision, double precision, double precision, double precision, double precision
) from public;
revoke all on function private.player_move_count(text) from public;
revoke all on function private.time_allowance_ms(double precision) from public;
revoke all on function private.time_factor(integer, double precision) from public;
revoke all on function private.puzzle_coins(
  double precision, double precision, integer, integer, integer, integer, integer
) from public;
