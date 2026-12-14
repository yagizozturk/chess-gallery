-- get_leaderboard: weekly and all-time boards, the caller's own row, the week's end (specs/017-leaderboard).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('17171717-1717-4017-8017-000000000001', 'a@test.local', '{"full_name": "Ada"}', 'authenticated', 'authenticated'),
  ('17171717-1717-4017-8017-000000000002', 'b@test.local', '{"full_name": "Ben"}', 'authenticated', 'authenticated'),
  ('17171717-1717-4017-8017-000000000003', 'c@test.local', '{"full_name": "Cem"}', 'authenticated', 'authenticated'),
  ('17171717-1717-4017-8017-000000000004', 'd@test.local', '{"full_name": "Dia"}', 'authenticated', 'authenticated');

update public.profiles set start_level = 'expert' where id = '17171717-1717-4017-8017-000000000001';

-- Only the test's players on the board.
delete from public.currency_ledger;

-- Ada: 100 this week, 500 long ago. Ben: 300 this week. Cem: 300 this week (tie with Ben). Dia: nothing.
insert into public.currency_ledger (user_id, amount, reason, created_at) values
  ('17171717-1717-4017-8017-000000000001', 100, 'achievement', now()),
  ('17171717-1717-4017-8017-000000000001', 500, 'achievement', now() - interval '30 days'),
  ('17171717-1717-4017-8017-000000000002', 300, 'achievement', now()),
  ('17171717-1717-4017-8017-000000000003', 300, 'achievement', now());

create function pg_temp.board(p text) returns jsonb language sql as $$ select public.get_leaderboard(p) $$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "17171717-1717-4017-8017-000000000001", "role": "authenticated"}';

-- Weekly
select is(jsonb_array_length(pg_temp.board('weekly') -> 'entries'), 3, 'weekly: players with coins this week');
select is(pg_temp.board('weekly') -> 'entries' -> 0 ->> 'display_name', 'Ben', 'weekly: tie ordered by name');
select is((pg_temp.board('weekly') -> 'entries' -> 1 ->> 'rank')::int, 1, 'weekly: a tie shares the rank');
select is((pg_temp.board('weekly') -> 'entries' -> 2 ->> 'rank')::int, 3, 'weekly: rank after a tie skips');
select is((pg_temp.board('weekly') -> 'entries' -> 2 ->> 'coins')::int, 100, 'weekly: old coins not counted');
select is((pg_temp.board('weekly') -> 'entries' -> 2 ->> 'is_me')::boolean, true, 'weekly: own row marked');
select is((pg_temp.board('weekly') -> 'entries' -> 0 ->> 'is_me')::boolean, false, 'weekly: other row not marked');
select ok(not (pg_temp.board('weekly') -> 'entries' -> 0 ? 'user_id'), 'other players'' ids are not exposed');
select is(pg_temp.board('weekly') -> 'me' ->> 'rank', '3', 'weekly: own rank');
select is(pg_temp.board('weekly') -> 'me' ->> 'start_level', 'expert', 'weekly: own start level');

-- The week ends on the next Monday 00:00 in Istanbul.
select is(
  extract(isodow from ((pg_temp.board('weekly') ->> 'ends_at')::timestamptz at time zone 'Europe/Istanbul'))::int,
  1, 'ends_at is a Monday'
);
select is(
  ((pg_temp.board('weekly') ->> 'ends_at')::timestamptz at time zone 'Europe/Istanbul')::time,
  '00:00'::time, 'ends_at is midnight in Istanbul'
);
select ok(
  (pg_temp.board('weekly') ->> 'ends_at')::timestamptz > now()
  and (pg_temp.board('weekly') ->> 'ends_at')::timestamptz <= now() + interval '7 days',
  'ends_at is within the next 7 days'
);

-- All time
select is(pg_temp.board('all_time') -> 'entries' -> 0 ->> 'display_name', 'Ada', 'all time: old coins counted');
select is((pg_temp.board('all_time') -> 'entries' -> 0 ->> 'coins')::int, 600, 'all time: sum');
select is(pg_temp.board('all_time') ->> 'ends_at', null, 'all time: no end');
select is(pg_temp.board('all_time') -> 'me' ->> 'rank', '1', 'all time: own rank');

-- Limit
select is(jsonb_array_length(public.get_leaderboard('all_time', 1) -> 'entries'), 1, 'limit applies');

-- A player with no coins still gets their own row.
set local request.jwt.claims = '{"sub": "17171717-1717-4017-8017-000000000004", "role": "authenticated"}';
select is(pg_temp.board('weekly') -> 'me' ->> 'rank', null, 'no coins: no rank');
select is((pg_temp.board('weekly') -> 'me' ->> 'coins')::int, 0, 'no coins: 0');
select is(pg_temp.board('weekly') -> 'me' ->> 'display_name', 'Dia', 'no coins: own name');

select throws_ok($$ select public.get_leaderboard('monthly') $$, '22023', 'invalid_period', 'unknown period refused');

reset role;
set local role anon;
select throws_ok($$ select public.get_leaderboard('weekly') $$, '42501', null, 'anon cannot call get_leaderboard');
reset role;

select * from finish();
rollback;
