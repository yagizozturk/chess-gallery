-- Day streak screen (specs/024-day-streak-screen): after the first solve of a day the app shows the
-- day streak once. save_puzzle_attempt says so: a completed save returns day_streak
--   { count, first_today, week, today }
-- count: private.day_streak (days in a row with a solve, Europe/Istanbul) after this solve;
-- first_today: no other completed attempt finished today, Europe/Istanbul;
-- week: Monday to Sunday of this week, true on a day with a solve; today: 0 (Monday) to 6.
-- Other saves (abandoned, failed) return day_streak null.

create function private.day_streak_week(p_user_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with today as (
    select (now() at time zone 'Europe/Istanbul')::date as day
  ),
  monday as (
    -- Postgres weeks start on Monday.
    select date_trunc('week', day)::date as day from today
  )
  select jsonb_build_object(
    'week', (
      select jsonb_agg(
        exists (
          select 1 from public.puzzle_attempts a
          where a.user_id = p_user_id and a.status = 'completed' and a.finished_at is not null
            and (a.finished_at at time zone 'Europe/Istanbul')::date = m.day + d
        )
        order by d
      )
      from monday m, generate_series(0, 6) d
    ),
    'today', (select t.day - m.day from today t, monday m)
  );
$$;

revoke all on function private.day_streak_week(uuid) from public, anon, authenticated;

-- save_puzzle_attempt: + day_streak (body as in 20261209180100 otherwise).
create or replace function public.save_puzzle_attempt(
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
  v_section public.sections;
  v_awarded record;
  v_achievements text[] := '{}'::text[];
  v_achievement_coins integer := 0;
  v_collection_coins integer := 0;
  v_day_streak jsonb := null;
begin
  v_result := private.save_puzzle_attempt_impl(
    p_attempt_id, p_status, p_client_duration_ms, p_correct_move_count,
    p_wrong_move_count, p_hint_count, p_max_correct_streak
  );

  if (v_result ->> 'section_completed')::boolean then
    select s.* into v_section
    from public.puzzle_attempts a
    join public.chapters c on c.id = a.chapter_id
    join public.sections s on s.id = c.section_id
    where a.id = p_attempt_id;

    if v_section.full_collection_bonus > 0 then
      insert into public.currency_ledger (user_id, amount, reason, attempt_id, section_id)
      values (v_user_id, v_section.full_collection_bonus, 'full_collection', p_attempt_id, v_section.id)
      on conflict (user_id, section_id) where reason = 'full_collection' do nothing;
      if found then
        v_collection_coins := v_section.full_collection_bonus;
      end if;
    end if;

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

    if v_collection_coins + v_achievement_coins > 0 then
      update public.puzzle_attempts
      set coins_earned = coins_earned + v_collection_coins + v_achievement_coins
      where id = p_attempt_id;
    end if;
  end if;

  -- The attempt as the save left it: only a solve counts for the day streak.
  if exists (select 1 from public.puzzle_attempts a where a.id = p_attempt_id and a.status = 'completed') then
    v_day_streak := jsonb_build_object(
      'count', private.day_streak(v_user_id),
      'first_today', not exists (
        select 1 from public.puzzle_attempts a
        where a.user_id = v_user_id and a.id <> p_attempt_id and a.status = 'completed'
          and a.finished_at is not null
          and (a.finished_at at time zone 'Europe/Istanbul')::date = (now() at time zone 'Europe/Istanbul')::date
      )
    ) || private.day_streak_week(v_user_id);
  end if;

  return v_result
    || jsonb_build_object('achievements', to_jsonb(v_achievements))
    || jsonb_build_object('day_streak', v_day_streak)
    || jsonb_build_object('coins', (v_result -> 'coins') || jsonb_build_object(
      'full_collection', v_collection_coins,
      'achievements', v_achievement_coins,
      'total', (v_result -> 'coins' ->> 'total')::integer + v_collection_coins + v_achievement_coins
    ));
end;
$$;
