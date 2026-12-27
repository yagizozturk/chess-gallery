-- =============================================================================
-- Bonus games: hints in the famous games, a shorter Check Bombs (specs/034-bonus-games)
--
-- A famous game gives two hints on every move (the other puzzle games two in all, as a step does), and
-- each one used takes a little off the brushes of its first win, down to a floor. Check Bombs lasts 10 s.
-- The functions are those of 20261227120100 otherwise.
-- =============================================================================
insert into public.app_config (key, value, description) values
  ('bonus_hint_cost', '3', 'famous_game: brushes each hint takes off the first win.'),
  ('bonus_min_coins', '5', 'famous_game: the first win pays at least this, whatever the hints.');

update public.bonus_games set time_limit_seconds = 10 where type = 'check_bombs';

-- + what a hint costs.
create or replace function private.bonus_info(p_user_id uuid, p_placement public.bonus_placements, p_locale text)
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
      'multiplier', private.config_int('bonus_boost_multiplier', 2),
      'hint_cost', private.config_int('bonus_hint_cost', 3),
      'min_coins', private.config_int('bonus_min_coins', 5)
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

-- + p_hints.
drop function private.reward_bonus(uuid, public.bonus_placements, public.bonus_game_type);
create function private.reward_bonus(p_user_id uuid, p_placement public.bonus_placements, p_type public.bonus_game_type, p_hints integer)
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
  -- Each hint of a famous game takes a little off, down to a floor (never over the full reward).
  if p_type = 'famous_game' then
    v_coins := greatest(
      v_coins - p_hints * private.config_int('bonus_hint_cost', 3),
      least(v_coins, private.config_int('bonus_min_coins', 5))
    );
  end if;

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

-- + a famous game's hints: counted against its moves, and off its reward.
create or replace function public.submit_bonus_answer(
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
       or p_wrong_move_count not between 0 and c_max_count or p_hint_count not between 0 and c_max_hints * (case when v_game.type = 'famous_game' then v_player_moves else 1 end) then
      raise exception 'invalid_attempt_counters' using errcode = '22023';
    end if;
    v_squares := '{}';
    v_wrong := p_wrong_move_count;
    v_hints := p_hint_count;
    v_status := 'won';
  end if;

  if v_status = 'won' then
    v_reward := private.reward_bonus(v_user_id, v_placement, v_game.type, v_hints);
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

revoke all on function private.reward_bonus(uuid, public.bonus_placements, public.bonus_game_type, integer) from public, anon, authenticated;
