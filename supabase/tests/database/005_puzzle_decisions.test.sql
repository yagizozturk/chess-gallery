-- Puzzle player decisions: rating score, hint limit, idle attempts, coin base. Run with: npx supabase test db
-- (Full collection coins per section: 004_titles_collection_versions.test.sql.)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role) values
  ('88888888-8888-4888-8888-888888888888', 'hana@test.local', 'authenticated', 'authenticated'),
  ('99999999-9999-4999-8999-999999999999', 'ivo@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

insert into t
select 'ch' || s.order_index || '_' || c.order_index, to_jsonb(c.id)
from public.chapters c join public.sections s on s.id = c.section_id
where s.order_index = 1;

create function pg_temp.ch(p_key text) returns uuid language sql as $$ select (v #>> '{}')::uuid from t where k = p_key $$;
create function pg_temp.val(p_key text, p_field text) returns text language sql as $$ select v ->> p_field from t where k = p_key $$;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select (v ->> 'attempt_id')::uuid from t where k = p_key $$;
-- The player's moves in a UCI move list.
create function pg_temp.pm(p_moves text) returns int language sql as $$
  select (array_length(regexp_split_to_array(p_moves, ' '), 1) + 1) / 2
$$;
create function pg_temp.moves(p_key text) returns int language sql as $$ select pg_temp.pm(v ->> 'moves') from t where k = p_key $$;
create function pg_temp.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end;
$$;
create function pg_temp.start(p_key text, p_chapter text) returns void language sql as $$
  insert into t select p_key, to_jsonb(s) from public.start_puzzle_attempt(pg_temp.ch(p_chapter)) s
  on conflict (k) do update set v = excluded.v
$$;
-- Run as postgres: the rating Glicko-2 gives the player for this attempt's puzzle and a score.
create function pg_temp.expect(p_key text, p_user uuid, p_attempt_key text, p_score float8) returns void language sql as $$
  insert into t
  select p_key, to_jsonb(g.rating)
  from public.player_ratings r
  cross join public.puzzle_attempts a
  join public.puzzles p on p.id = a.puzzle_id
  cross join lateral private.glicko2_update(r.rating, r.rd, r.volatility, p.rating, coalesce(p.rating_deviation, 75), p_score) g
  where r.user_id = p_user and a.id = pg_temp.id(p_attempt_key)
$$;
create function pg_temp.num(p_key text) returns float8 language sql as $$ select (v #>> '{}')::float8 from t where k = p_key $$;

-- =============================================================================
-- 1. Rating score: clean 1; with help, failed or abandoned 0 (20261216120000)
-- =============================================================================
set local role authenticated;
select pg_temp.as_user('88888888-8888-4888-8888-888888888888');
select public.complete_onboarding('medium');

-- Solved with a hint: 0
select pg_temp.start('a1', 'ch1_1');
reset role;
select pg_temp.expect('e1', '88888888-8888-4888-8888-888888888888', 'a1', 0);
set local role authenticated;
insert into t select 'r1', public.save_puzzle_attempt(pg_temp.id('a1'), 'completed', 0, pg_temp.moves('a1'), 0, 1, pg_temp.moves('a1'));
select ok(abs(pg_temp.val('r1', 'rating_after')::float8 - pg_temp.num('e1')) < 1e-6, 'solve with a hint: score 0');
select is(pg_temp.val('r1', 'clean')::boolean, false, 'solve with a hint is not clean');
select is(pg_temp.val('r1', 'rated')::boolean, true, 'first try is rated');
select ok(pg_temp.val('r1', 'rating_delta')::float8 < 0, 'a solve with a hint does not raise the rating');

-- Clean: 1
select pg_temp.start('a2', 'ch1_2');
reset role;
select pg_temp.expect('e2', '88888888-8888-4888-8888-888888888888', 'a2', 1);
set local role authenticated;
insert into t select 'r2', public.save_puzzle_attempt(pg_temp.id('a2'), 'completed', 0, pg_temp.moves('a2'), 0, 0, pg_temp.moves('a2'));
select ok(abs(pg_temp.val('r2', 'rating_after')::float8 - pg_temp.num('e2')) < 1e-6, 'clean solve: score 1');
select is(pg_temp.val('r2', 'clean')::boolean, true, 'clean solve is clean');

-- Coin base in the breakdown
select is((select (v -> 'coins' -> 'breakdown' ->> 'base')::int from t where k = 'r2'), 10, 'breakdown carries the coin base');

-- Solved after a wrong move: 0
select pg_temp.start('a3', 'ch1_3');
reset role;
select pg_temp.expect('e3', '88888888-8888-4888-8888-888888888888', 'a3', 0);
set local role authenticated;
insert into t select 'r3', public.save_puzzle_attempt(pg_temp.id('a3'), 'completed', 0, pg_temp.moves('a3'), 1, 0, pg_temp.moves('a3') - 1);
select ok(abs(pg_temp.val('r3', 'rating_after')::float8 - pg_temp.num('e3')) < 1e-6, 'solve after a wrong move: score 0');
select is(pg_temp.val('r3', 'clean')::boolean, false, 'solve after a wrong move is not clean');
select is((select (v -> 'streak' ->> 'current')::int from t where k = 'r3'), 0, 'a solve with help still breaks the clean streak');

-- =============================================================================
-- 2. Hints: at most 2 per puzzle
-- =============================================================================
select pg_temp.start('a4', 'ch1_4');
select throws_ok(
  format($$ select public.save_puzzle_attempt(%L, 'completed', 0, %s, 0, 3, %s) $$, pg_temp.id('a4'), pg_temp.moves('a4'), pg_temp.moves('a4')),
  '22023', 'invalid_attempt_counters', 'three hints are refused');
reset role;
select pg_temp.expect('e4', '88888888-8888-4888-8888-888888888888', 'a4', 0);
set local role authenticated;
insert into t select 'r4', public.save_puzzle_attempt(pg_temp.id('a4'), 'completed', 0, pg_temp.moves('a4'), 0, 2, pg_temp.moves('a4'));
select is(pg_temp.val('r4', 'chapter_completed')::boolean, true, 'two hints are allowed');
select ok(abs(pg_temp.val('r4', 'rating_after')::float8 - pg_temp.num('e4')) < 1e-6, 'two hints: score 0');

-- Failed: 0
select pg_temp.start('a5', 'ch1_5');
reset role;
select pg_temp.expect('e5', '88888888-8888-4888-8888-888888888888', 'a5', 0);
set local role authenticated;
insert into t select 'r5', public.save_puzzle_attempt(pg_temp.id('a5'), 'failed', 0, 0, 1, 0, 0);
select ok(abs(pg_temp.val('r5', 'rating_after')::float8 - pg_temp.num('e5')) < 1e-6, 'failed: score 0');

-- Abandoned: 0, and the next try of the step brings another puzzle
select pg_temp.start('a6', 'ch1_5');
select isnt(pg_temp.val('a6', 'puzzle_id'), pg_temp.val('a5', 'puzzle_id'), 'after a failure the step brings another puzzle');
reset role;
select pg_temp.expect('e6', '88888888-8888-4888-8888-888888888888', 'a6', 0);
set local role authenticated;
insert into t select 'r6', public.save_puzzle_attempt(pg_temp.id('a6'), 'abandoned', 0, 0, 0, 0, 0);
select ok(abs(pg_temp.val('r6', 'rating_after')::float8 - pg_temp.num('e6')) < 1e-6, 'abandoned: score 0');
select pg_temp.start('a7', 'ch1_5');
select isnt(pg_temp.val('a7', 'puzzle_id'), pg_temp.val('a6', 'puzzle_id'), 'after giving up the step brings another puzzle');

-- 'expired' is the server's to set
select throws_ok(format($$ select public.save_puzzle_attempt(%L, 'expired', 0, 0, 0, 0, 0) $$, pg_temp.id('a7')),
  '22023', 'invalid_status', 'the app cannot save an attempt as expired');

-- =============================================================================
-- 3. Idle attempts expire after 10 minutes without a move
-- =============================================================================
select pg_temp.as_user('99999999-9999-4999-8999-999999999999');
select public.complete_onboarding('easy');

-- A clean solve first: streak 1
select pg_temp.start('x0', 'ch1_1');
insert into t select 'xr0', public.save_puzzle_attempt(pg_temp.id('x0'), 'completed', 0, pg_temp.moves('x0'), 0, 0, pg_temp.moves('x0'));
select is((select (v -> 'streak' ->> 'current')::int from t where k = 'xr0'), 1, 'streak 1 before the idle attempt');

-- Started 11 minutes ago, no move since
select pg_temp.start('x1', 'ch1_2');
reset role;
update public.puzzle_attempts set started_at = now() - interval '11 minutes' where id = pg_temp.id('x1');
insert into t select 'rating_before', to_jsonb(rating) from public.player_ratings where user_id = '99999999-9999-4999-8999-999999999999';
set local role authenticated;

select throws_ok(format($$ select public.record_puzzle_move(%L) $$, pg_temp.id('x1')),
  '55000', 'attempt_expired', 'a move on an idle attempt is refused');
select throws_ok(
  format($$ select public.save_puzzle_attempt(%L, 'completed', 0, %s, 0, 0, %s) $$, pg_temp.id('x1'), pg_temp.moves('x1'), pg_temp.moves('x1')),
  '55000', 'attempt_expired', 'saving an idle attempt is refused');
reset role;
select is((select status::text from public.puzzle_attempts where id = pg_temp.id('x1')), 'started', 'a refused save writes nothing');
set local role authenticated;

-- Coming back: the same puzzle with a new clock
select pg_temp.start('x2', 'ch1_2');
select isnt(pg_temp.id('x2'), pg_temp.id('x1'), 'coming back opens a new attempt');
select is(pg_temp.val('x2', 'puzzle_id'), pg_temp.val('x1', 'puzzle_id'), 'on the same puzzle');
select is(pg_temp.val('x2', 'started_at')::timestamptz, now(), 'with a new started_at');
reset role;
select is((select status::text from public.puzzle_attempts where id = pg_temp.id('x1')), 'expired', 'the idle attempt is expired');
select ok((select finished_at is not null and duration_ms = 660000 from public.puzzle_attempts where id = pg_temp.id('x1')),
  'the expired attempt is closed with its duration');
select ok((select abs(rating - pg_temp.num('rating_before')) < 1e-9 from public.player_ratings
           where user_id = '99999999-9999-4999-8999-999999999999'), 'expiry leaves the rating alone');
select is((select current_clean_streak from public.player_streaks where user_id = '99999999-9999-4999-8999-999999999999'), 1,
  'expiry leaves the streak alone');
select is((select count(*)::int from public.currency_ledger l join public.puzzle_attempts a on a.id = l.attempt_id
           where a.id = pg_temp.id('x1')), 0, 'expiry pays nothing');
set local role authenticated;

-- The expired attempt was not a try: the new one is rated and grows the streak
insert into t select 'xr2', public.save_puzzle_attempt(pg_temp.id('x2'), 'completed', 0, pg_temp.moves('x2'), 0, 0, pg_temp.moves('x2'));
select is(pg_temp.val('xr2', 'rated')::boolean, true, 'the attempt after an expired one is rated');
select is((select (v -> 'streak' ->> 'current')::int from t where k = 'xr2'), 2, 'and counts for the streak');
select is(pg_temp.val('xr2', 'chapter_completed')::boolean, true, 'and completes the chapter');

-- Moves keep an attempt alive
select pg_temp.start('y1', 'ch1_3');
reset role;
update public.puzzle_attempts set started_at = now() - interval '15 minutes', last_move_at = now() - interval '5 minutes'
where id = pg_temp.id('y1');
set local role authenticated;
select pg_temp.start('y2', 'ch1_3');
select is(pg_temp.id('y2'), pg_temp.id('y1'), 'a move 5 minutes ago keeps the attempt');
select lives_ok(format($$ select public.record_puzzle_move(%L) $$, pg_temp.id('y1')), 'a move is recorded');
reset role;
select is((select last_move_at from public.puzzle_attempts where id = pg_temp.id('y1')), now(), 'record_puzzle_move sets last_move_at');

-- Idle since the last move: next_puzzle_for_chapter expires it too (the new clock waits for start)
update public.puzzle_attempts set last_move_at = now() - interval '12 minutes' where id = pg_temp.id('y1');
set local role authenticated;
insert into t select 'y3', to_jsonb(s) from public.next_puzzle_for_chapter(pg_temp.ch('ch1_3')) s;
select isnt(pg_temp.id('y3'), pg_temp.id('y1'), 'next_puzzle_for_chapter expires an idle attempt');
select is(pg_temp.val('y3', 'puzzle_id'), pg_temp.val('y1', 'puzzle_id'), 'and keeps the puzzle');
select is(pg_temp.val('y3', 'started_at'), null, 'the new attempt has not started yet');
select throws_ok(format($$ select public.record_puzzle_move(%L) $$, pg_temp.id('y3')),
  '55000', 'attempt_not_started', 'no move before the attempt starts');

-- An assignment whose clock never started does not expire
reset role;
update public.puzzle_attempts set created_at = now() - interval '1 day' where id = pg_temp.id('y3');
set local role authenticated;
insert into t select 'y4', to_jsonb(s) from public.next_puzzle_for_chapter(pg_temp.ch('ch1_3')) s;
select is(pg_temp.id('y4'), pg_temp.id('y3'), 'an unstarted assignment never expires');

-- Access
select throws_ok(format($$ select public.record_puzzle_move(%L) $$, pg_temp.id('x2')),
  '55000', 'attempt_already_finished', 'no move on a finished attempt');
select pg_temp.as_user('88888888-8888-4888-8888-888888888888');
select throws_ok(format($$ select public.record_puzzle_move(%L) $$, pg_temp.id('y3')),
  'P0002', 'attempt_not_found', 'no move on another player''s attempt');
select throws_ok($$ select private.attempt_is_idle(null::public.puzzle_attempts) $$, '42501', null,
  'clients cannot call private.attempt_is_idle');
reset role;

set local role anon;
select throws_ok($$ select public.record_puzzle_move(gen_random_uuid()) $$, '42501', null, 'anon cannot call record_puzzle_move');
reset role;

select * from finish();
rollback;
