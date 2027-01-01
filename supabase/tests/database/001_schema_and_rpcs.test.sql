-- Run with: npx supabase test db   (needs the local stack and the seed)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- =============================================================================
-- Scoring functions
-- =============================================================================
-- Reference values from an independent JS implementation of Glickman (2013).
select ok(abs((select rating from private.glicko2_update(1400, 350, 0.06, 1500, 75, 1)) - 1631.2552) < 0.01, 'glicko2: win rating');
select ok(abs((select rd from private.glicko2_update(1400, 350, 0.06, 1500, 75, 1)) - 254.7231) < 0.01, 'glicko2: win rd');
select ok(abs((select rating from private.glicko2_update(1400, 350, 0.06, 1500, 75, 0)) - 1267.9050) < 0.01, 'glicko2: loss rating');
select ok(abs((select rating from private.glicko2_update(1600, 60, 0.06, 1450, 80, 1)) - 1606.1042) < 0.01, 'glicko2: low rd rating');
select ok(abs((select volatility from private.glicko2_update(1600, 60, 0.06, 1450, 80, 1)) - 0.0599985) < 0.000001, 'glicko2: volatility');
select is((select rd from private.glicko2_update(1500, 30, 0.06, 1500, 45, 1)), 45::double precision, 'glicko2: rd floor 45');

select is(private.player_move_count('e2e4'), 1, 'player moves: 1 token');
select is(private.player_move_count('e2e4 e7e5 g1f3'), 2, 'player moves: 3 tokens');
select is(private.player_move_count('e2e4 e7e5 g1f3 b8c6'), 2, 'player moves: 4 tokens');

select is(private.time_allowance_ms(1000), 45000::double precision, 'allowance below range');
select is(private.time_allowance_ms(1300), 47500::double precision, 'allowance 1300 interpolated');
select is(private.time_allowance_ms(1900), 75000::double precision, 'allowance 1900 interpolated');
select is(private.time_allowance_ms(3000), 180000::double precision, 'allowance above range');
select is(private.time_factor(45000, 1200), 1.0::double precision, 'time: within allowance');
select is(round(private.time_factor(60000, 1200)::numeric, 6), 0.9, 'time: half the grace window');
select is(round(private.time_factor(75000, 1200)::numeric, 6), 0.8, 'time: end of grace window');
select is(round(private.time_factor(600000, 1200)::numeric, 6), 0.8, 'time: floor 0.8');

select is((private.puzzle_coins(1500, 1500, 3, 0, 0, 10000, 0) ->> 'coins')::int, 10, 'coins: base');
select is((private.puzzle_coins(1500, 1500, 3, 0, 0, 10000, 5) ->> 'coins')::int, 15, 'coins: streak 5');
select is((private.puzzle_coins(1500, 1500, 3, 0, 0, 10000, 9) ->> 'coins')::int, 15, 'coins: streak capped at 1.5');
select is((private.puzzle_coins(1500, 1500, 2, 1, 0, 10000, 0) ->> 'coins')::int, 0, 'coins: a wrong move earns nothing (specs/035)');
select is((private.puzzle_coins(1500, 1500, 2, 0, 1, 10000, 0) ->> 'coins')::int, 5, 'coins: one hint halves them (specs/035)');
select is((private.puzzle_coins(1500, 1500, 1, 5, 5, 10000, 0) ->> 'coins')::int, 0, 'coins: wrong moves and hints: 0');
select is((private.puzzle_coins(2100, 1500, 3, 0, 0, 10000, 0) ->> 'coins')::int, 15, 'coins: difficulty capped at 1.5');
select is((private.puzzle_coins(1100, 1500, 3, 0, 0, 10000, 0) ->> 'coins')::int, 5, 'coins: difficulty floor 0.5');
select is((private.puzzle_coins(1200, 1200, 3, 0, 0, 120000, 0) ->> 'coins')::int, 8, 'coins: slow solve × 0.8');

-- =============================================================================
-- Section / chapter integrity
-- =============================================================================
set constraints all immediate;

select throws_ok(
  $$ insert into public.sections (painting_id, order_index, grid_rows, grid_cols, is_active)
     values ('00000000-0000-4000-8000-000000000001', 90, 2, 2, true) $$,
  '23514', null, 'active section without chapters is rejected'
);

select lives_ok($$
  insert into public.sections (id, painting_id, order_index, grid_rows, grid_cols)
  values ('00000000-0000-4000-8000-0000000009a1', '00000000-0000-4000-8000-000000000001', 91, 2, 2);
  insert into public.chapters (section_id, order_index, is_final)
  select '00000000-0000-4000-8000-0000000009a1', n, n = 4 from generate_series(1, 4) n;
  update public.sections set is_active = true where id = '00000000-0000-4000-8000-0000000009a1';
$$, 'section with rows*cols chapters and a final last chapter can be activated');

select throws_ok(
  $$ delete from public.chapters where section_id = '00000000-0000-4000-8000-0000000009a1' and order_index = 2 $$,
  '23514', null, 'removing a chapter from an active section is rejected'
);

select throws_ok(
  $$ update public.chapters set is_final = false where section_id = '00000000-0000-4000-8000-0000000009a1' $$,
  '23514', null, 'an active section needs a final chapter'
);

-- Keep the test section out of the journey below.
update public.sections set is_active = false where id = '00000000-0000-4000-8000-0000000009a1';
set constraints all deferred;

-- =============================================================================
-- Users
-- =============================================================================
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('11111111-1111-4111-8111-111111111111', 'alice@test.local', '{"display_name": "Alice"}', 'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'bob@test.local', '{}', 'authenticated', 'authenticated');

select is((select display_name from public.profiles where id = '11111111-1111-4111-8111-111111111111'), 'Alice', 'profile created from auth user');
select is((select count(*)::int from public.player_streaks where user_id = '11111111-1111-4111-8111-111111111111'), 1, 'streak row created');

-- Player moves in a move list (same rule as private.player_move_count, which clients cannot call).
create function pg_temp.pm(p_moves text) returns int language sql immutable
as $$ select (array_length(regexp_split_to_array(p_moves, ' '), 1) + 1) / 2 $$;

-- Scratch space shared with the authenticated role.
create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

insert into t
select 'ch' || s.order_index || '_' || c.order_index, to_jsonb(c.id)
from public.chapters c join public.sections s on s.id = c.section_id
where s.order_index in (1, 2);

-- =============================================================================
-- As Alice (authenticated)
-- =============================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}';

-- Direct writes are refused
select throws_ok($$ insert into public.player_ratings (user_id, rating, rd, volatility) values ('11111111-1111-4111-8111-111111111111', 3000, 50, 0.06) $$, '42501', null, 'client cannot insert a rating');
select throws_ok($$ update public.profiles set display_name = 'Mallory' $$, '42501', null, 'client cannot update the profile');
select throws_ok($$ insert into public.currency_ledger (user_id, amount, reason) values ('11111111-1111-4111-8111-111111111111', 1000, 'puzzle') $$, '42501', null, 'client cannot write coins');
select throws_ok($$ insert into public.player_progress (user_id, chapter_id, puzzle_id) select '11111111-1111-4111-8111-111111111111', (select (v #>> '{}')::uuid from t where k = 'ch1_1'), id from public.puzzles limit 1 $$, '42501', null, 'client cannot write progress');
select throws_ok($$ select private.puzzle_coins(1500, 1500, 3, 0, 0, 1, 0) $$, '42501', null, 'client cannot call private functions');

-- Onboarding
select throws_ok($$ select * from public.next_puzzle_for_chapter((select (v #>> '{}')::uuid from t where k = 'ch1_1')) $$, '55000', 'onboarding_required', 'next puzzle needs onboarding');
select is((public.complete_onboarding('medium', null) -> 'rating' ->> 'rating')::numeric, 1400::numeric, 'medium starts at 1400');
select is((select rd from public.player_ratings), 350::double precision, 'rd starts at 350');
select is((select display_name from public.profiles), 'Alice', 'display name kept when not given');
select throws_ok($$ select public.complete_onboarding('expert') $$, '55000', 'onboarding_already_completed', 'onboarding runs once');

-- Chapter order
select throws_ok($$ select * from public.next_puzzle_for_chapter((select (v #>> '{}')::uuid from t where k = 'ch1_2')) $$, '55000', 'chapter_locked', 'second chapter is locked');
select throws_ok($$ select * from public.start_puzzle_attempt((select (v #>> '{}')::uuid from t where k = 'ch1_2')) $$, '55000', 'chapter_locked', 'cannot start a locked chapter');

-- Assignment: asking again gives the same puzzle
insert into t select 'p1', to_jsonb(x) from public.next_puzzle_for_chapter((select (v #>> '{}')::uuid from t where k = 'ch1_1')) x;
select ok((select (v ->> 'puzzle_rating')::int between 1000 and 1300 from t where k = 'p1'), 'the first puzzle is a little under the level (024_first_puzzle)');
select is((select (v ->> 'already_completed')::boolean from t where k = 'p1'), false, 'chapter not completed yet');
select is((select v ->> 'started_at' from t where k = 'p1'), null, 'next_puzzle_for_chapter does not start the clock');
select is(
  (select puzzle_id::text || attempt_id::text from public.next_puzzle_for_chapter((select (v #>> '{}')::uuid from t where k = 'ch1_1'))),
  (select (v ->> 'puzzle_id') || (v ->> 'attempt_id') from t where k = 'p1'), 'asking again returns the same assignment');
select throws_ok($$
  select public.save_puzzle_attempt((select (v ->> 'attempt_id')::uuid from t where k = 'p1'), 'failed', 0, 0, 1, 0, 0)
$$, '55000', 'attempt_not_started', 'cannot save before start');

insert into t select 's1', to_jsonb(x) from public.start_puzzle_attempt((select (v #>> '{}')::uuid from t where k = 'ch1_1')) x;
select is((select v ->> 'puzzle_id' from t where k = 's1'), (select v ->> 'puzzle_id' from t where k = 'p1'), 'start keeps the assigned puzzle');
select isnt((select v ->> 'started_at' from t where k = 's1'), null, 'start sets started_at');
select is(
  (select puzzle_id::text || started_at::text from public.start_puzzle_attempt((select (v #>> '{}')::uuid from t where k = 'ch1_1'))),
  (select (v ->> 'puzzle_id') || (v ->> 'started_at')::timestamptz::text from t where k = 's1'), 'starting again keeps the puzzle and the clock');
select is((select count(*)::int from public.puzzle_attempts), 1, 'one attempt row so far');

-- Pretend the player thought for two minutes (the clock is server-side).
reset role;
update public.puzzle_attempts set started_at = started_at - interval '120 seconds';
set local role authenticated;

-- Counter and duration validation
select throws_ok($$
  select public.save_puzzle_attempt((select (v ->> 'attempt_id')::uuid from t where k = 'p1'), 'completed', 10000, 0, 0, 0, 0)
$$, '22023', 'invalid_attempt_counters', 'completed needs every player move correct');
select throws_ok($$
  select public.save_puzzle_attempt((select (v ->> 'attempt_id')::uuid from t where k = 'p1'), 'failed', -1, 0, 0, 0, 0)
$$, '22023', 'invalid_attempt_counters', 'negative duration rejected');
select throws_ok($$
  select public.save_puzzle_attempt((select (v ->> 'attempt_id')::uuid from t where k = 'p1'), 'failed', 200000, 0, 1, 0, 0)
$$, '22023', 'invalid_duration', 'client duration longer than the server''s is refused');

-- Clean solve of chapter 1
insert into t
select 'r1', public.save_puzzle_attempt((v ->> 'attempt_id')::uuid, 'completed', 118000, pg_temp.pm(v ->> 'moves'), 0, 0, pg_temp.pm(v ->> 'moves'))
from t where k = 'p1';

select is((select (v ->> 'duration_ms')::int from t where k = 'r1'), 120000, 'duration measured by the server');
select is((select duration_ms from public.puzzle_attempts where id = (select (v ->> 'attempt_id')::uuid from t where k = 'p1')), 120000, 'server duration stored');
select is((select client_duration_ms from public.puzzle_attempts where id = (select (v ->> 'attempt_id')::uuid from t where k = 'p1')), 118000, 'client duration stored');
select is((select (v ->> 'rated')::boolean from t where k = 'r1'), true, 'first attempt is rated');
select ok((select (v ->> 'rating_after')::float8 > 1400 from t where k = 'r1'), 'clean solve raises the rating');
select ok((select (v -> 'coins' ->> 'puzzle')::int > 0 from t where k = 'r1'), 'first solve earns coins');
select is((select (v -> 'coins' -> 'breakdown' ->> 'streak')::numeric from t where k = 'r1'), 1.00, 'no streak bonus on the first solve');
select is((select (v ->> 'chapter_completed')::boolean from t where k = 'r1'), true, 'chapter completed');
select is((select (v -> 'streak' ->> 'current')::int from t where k = 'r1'), 1, 'clean streak 1');
select is((select v ->> 'next_chapter_id' from t where k = 'r1'), (select v #>> '{}' from t where k = 'ch1_2'), 'next chapter is chapter 2');
select is((select coalesce(sum(amount), 0)::int from public.currency_ledger), (select (v -> 'coins' ->> 'total')::int from t where k = 'r1'), 'ledger has the coins');
select is((select count(*)::int from public.player_progress), 1, 'one tile revealed');
select ok((select abs(rating - (select (v ->> 'rating_after')::float8 from t where k = 'r1')) < 1e-6 from public.player_ratings), 'rating stored');
select throws_ok($$
  select public.save_puzzle_attempt((select (v ->> 'attempt_id')::uuid from t where k = 'p1'), 'completed', 0, 1, 0, 0, 1)
$$, '55000', 'attempt_already_finished', 'a finished attempt cannot be saved again');

-- Replay of the completed chapter: same puzzle, nothing changes
insert into t select 'p1b', to_jsonb(x) from public.start_puzzle_attempt((select (v #>> '{}')::uuid from t where k = 'ch1_1')) x;
select is((select v ->> 'puzzle_id' from t where k = 'p1b'), (select v ->> 'puzzle_id' from t where k = 'p1'), 'completed chapter replays its puzzle');
select is((select (v ->> 'already_completed')::boolean from t where k = 'p1b'), true, 'replay is flagged as completed');
insert into t
select 'r1b', public.save_puzzle_attempt((v ->> 'attempt_id')::uuid, 'completed', 0, pg_temp.pm(v ->> 'moves'), 0, 0, pg_temp.pm(v ->> 'moves'))
from t where k = 'p1b';
select is((select (v ->> 'rated')::boolean from t where k = 'r1b'), false, 'replay is not rated');
select is((select (v -> 'coins' ->> 'total')::int from t where k = 'r1b'), 0, 'replay earns no coins');
select is((select (v -> 'streak' ->> 'current')::int from t where k = 'r1b'), 1, 'replay does not grow the streak');

-- Failed first try on chapter 2
insert into t select 'p2', to_jsonb(x) from public.start_puzzle_attempt((select (v #>> '{}')::uuid from t where k = 'ch1_2')) x;
select ok((select abs((v ->> 'puzzle_rating')::int - (select (r.v ->> 'rating_after')::float8 from t r where r.k = 'r1')) <= 150 from t where k = 'p2'), 'from then on a puzzle within ±150 of the rating');
insert into t
select 'r2', public.save_puzzle_attempt((v ->> 'attempt_id')::uuid, 'failed', 0, 0, 1, 0, 0) from t where k = 'p2';
select is((select (v ->> 'rated')::boolean from t where k = 'r2'), true, 'failed first try is rated');
select ok((select (v ->> 'rating_delta')::float8 < 0 from t where k = 'r2'), 'failure lowers the rating');
select is((select (v -> 'coins' ->> 'total')::int from t where k = 'r2'), 0, 'failure earns no coins');
select is((select (v ->> 'chapter_completed')::boolean from t where k = 'r2'), false, 'failure does not complete the chapter');
select is((select (v -> 'streak' ->> 'current')::int from t where k = 'r2'), 0, 'failure resets the streak');
select isnt(
  (select puzzle_id::text from public.next_puzzle_for_chapter((select (v #>> '{}')::uuid from t where k = 'ch1_2'))),
  (select v ->> 'puzzle_id' from t where k = 'p2'), 'after a failure the chapter gets a new, untried puzzle');

-- Solve chapters 2..9 cleanly (one hint on chapter 3)
do $$
declare
  v_chapter uuid;
  v_p record;
  v_n int;
  v_r jsonb;
begin
  for i in 2 .. 9 loop
    select (v #>> '{}')::uuid into v_chapter from t where k = 'ch1_' || i;
    select * into v_p from public.start_puzzle_attempt(v_chapter);
    v_n := pg_temp.pm(v_p.moves);
    v_r := public.save_puzzle_attempt(v_p.attempt_id, 'completed', 0, v_n, 0, case when i = 3 then 1 else 0 end, v_n);
    insert into t values ('r1_' || i, v_r);
  end loop;
end;
$$;

select is((select (v -> 'streak' ->> 'current')::int from t where k = 'r1_3'), 0, 'a hint resets the streak');
select is((select (v -> 'streak' ->> 'current')::int from t where k = 'r1_9'), 6, 'clean streak counts up again');
select is((select (v -> 'coins' ->> 'final_bonus')::int from t where k = 'r1_9'), 50, 'final chapter pays the section bonus');
select is((select (v ->> 'section_completed')::boolean from t where k = 'r1_9'), true, 'section completed');
select is((select v ->> 'next_chapter_id' from t where k = 'r1_9'), (select v #>> '{}' from t where k = 'ch2_1'), 'journey moves to the next section');
select is((select count(*)::int from public.currency_ledger where reason = 'final_bonus'), 1, 'one final bonus row');
select is((select count(*)::int from public.player_progress), 9, 'nine tiles revealed');
select is((select best_clean_streak from public.player_streaks), 6, 'best streak');
select is((select coins from public.leaderboard_all_time where user_id = '11111111-1111-4111-8111-111111111111'),
          (select sum(amount) from public.currency_ledger), 'all-time leaderboard sums the ledger');
select is((select coins from public.leaderboard_weekly where user_id = '11111111-1111-4111-8111-111111111111'),
          (select sum(amount) from public.currency_ledger), 'weekly leaderboard includes this week');
select is((select week_start from public.leaderboard_weekly limit 1),
          date_trunc('week', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul', 'week starts Monday 00:00 Istanbul');
select is((select extract(isodow from week_start at time zone 'Europe/Istanbul')::int from public.leaderboard_weekly limit 1), 1, 'week_start is a Monday in Istanbul');

-- =============================================================================
-- As Bob: cannot see Alice's rows, sees the leaderboard
-- =============================================================================
set local request.jwt.claims = '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}';
select is((select count(*)::int from public.puzzle_attempts), 0, 'other players'' attempts are hidden');
select is((select count(*)::int from public.currency_ledger), 0, 'other players'' ledger is hidden');
select is((select count(*)::int from public.player_progress), 0, 'other players'' progress is hidden');
select is((select count(*)::int from public.profiles), 1, 'only own profile visible');
select is((select display_name from public.leaderboard_all_time where rank = 1), 'Alice', 'leaderboard shows other players');

-- =============================================================================
-- As anon
-- =============================================================================
reset request.jwt.claims;
set local role anon;
select is((select count(*)::int from public.puzzles), 300, 'anon reads active puzzles');
select is((select count(*)::int from public.sections), 2, 'anon sees only active sections');
select throws_ok($$ select public.complete_onboarding('easy') $$, '42501', null, 'anon cannot call RPCs');
select throws_ok($$ select * from public.leaderboard_all_time $$, '42501', null, 'anon cannot read the leaderboard');

reset role;
select * from finish();
rollback;
