-- The leaderboard screen (specs/017-leaderboard): one RPC for the weekly and the all-time board.
--
-- Same sums as the leaderboard_weekly and leaderboard_all_time views (coins from currency_ledger, only
-- players above zero), plus what the screen needs: each player's start level (their avatar piece), the
-- calling player's own row even when they are far down or not on the board, and when the week ends.
-- The week runs from Monday 00:00 to the next Monday 00:00, Europe/Istanbul; nothing is stored per week,
-- the board simply counts the coins earned since the week began.

create function public.get_leaderboard(p_period text, p_limit integer default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_week_start timestamp := date_trunc('week', now() at time zone 'Europe/Istanbul');
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_from timestamptz;
  v_ends_at timestamptz;
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  if p_period = 'weekly' then
    v_from := v_week_start at time zone 'Europe/Istanbul';
    v_ends_at := (v_week_start + interval '7 days') at time zone 'Europe/Istanbul';
  elsif p_period = 'all_time' then
    v_from := null;
    v_ends_at := null;
  else
    raise exception 'invalid_period' using errcode = '22023';
  end if;

  with totals as (
    select l.user_id, sum(l.amount)::bigint as coins
    from public.currency_ledger l
    where v_from is null or l.created_at >= v_from
    group by l.user_id
    having sum(l.amount) > 0
  ),
  ranked as (
    select
      t.user_id,
      t.coins,
      p.display_name,
      p.start_level,
      rank() over (order by t.coins desc) as rank,
      -- Order inside a tie, so the list and the podium do not shuffle between loads.
      row_number() over (order by t.coins desc, lower(p.display_name), t.user_id) as position
    from totals t
    join public.profiles p on p.id = t.user_id
  )
  select jsonb_build_object(
    'period', p_period,
    'ends_at', v_ends_at,
    'entries', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'rank', r.rank,
            'display_name', r.display_name,
            'coins', r.coins,
            'start_level', r.start_level,
            'is_me', r.user_id = v_user_id
          )
          order by r.position
        )
        from ranked r
        where r.position <= v_limit
      ),
      '[]'::jsonb
    ),
    -- The caller, always: rank null and 0 coins when they have earned nothing in the period.
    'me', (
      select jsonb_build_object(
        'rank', r.rank,
        'display_name', p.display_name,
        'coins', coalesce(r.coins, 0),
        'start_level', p.start_level,
        'is_me', true
      )
      from public.profiles p
      left join ranked r on r.user_id = p.id
      where p.id = v_user_id
    )
  )
  into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_leaderboard(text, integer) from public, anon;
grant execute on function public.get_leaderboard(text, integer) to authenticated;
