-- The title bar beside version 1.0 (specs/035-title-bar). An app that does not say it knows the rules plays
-- by 1.0's: a solve earns by its accuracy, nothing is ever lost, nothing is held against the player once
-- they update. And in an app that knows them, a hint outlives a closed app, online and offline.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
select ('22220000-0000-4000-8000-00000000000' || n)::uuid, 'old' || n || '@test.local', 'authenticated', 'authenticated' from generate_series(1, 5) n;

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

create function pg_temp.as_user(p_n int) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', '22220000-0000-4000-8000-00000000000' || p_n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.uid() returns uuid language sql as $$ select (current_setting('request.jwt.claims')::jsonb ->> 'sub')::uuid $$;
create function pg_temp.chapter(p_section int, p_order int) returns uuid language sql as $$
  select c.id from public.chapters c join public.sections s on s.id = c.section_id
  where s.order_index = p_section and c.order_index = p_order;
$$;
create function pg_temp.total() returns bigint language sql security definer as $$
  select coalesce(sum(amount), 0)::bigint from public.currency_ledger where user_id = pg_temp.uid();
$$;
-- Starts the step and keeps the row under p_key.
create function pg_temp.start(p_key text, p_order int, p_section int default 1) returns void language sql as $$
  insert into t select p_key, to_jsonb(s) from public.start_puzzle_attempt(pg_temp.chapter(p_section, p_order)) s
  on conflict (k) do update set v = excluded.v;
$$;
create function pg_temp.moves(p_key text) returns int language sql as $$
  select (array_length(regexp_split_to_array(v ->> 'moves', ' '), 1) + 1) / 2 from t where k = p_key;
$$;
-- Ends the attempt under p_key as version 1.0 does: the arguments it sends, by name.
create function pg_temp.finish_1_0(p_key text, p_wrong int default 0, p_hints int default 0, p_status text default 'completed') returns void language sql as $$
  insert into t select 'r_' || p_key, public.save_puzzle_attempt(
    p_attempt_id => (select (v ->> 'attempt_id')::uuid from t where k = p_key),
    p_status => p_status::public.attempt_status,
    p_client_duration_ms => 0,
    p_correct_move_count => case when p_status = 'completed' then pg_temp.moves(p_key) else 0 end,
    p_wrong_move_count => p_wrong,
    p_hint_count => p_hints,
    p_max_correct_streak => case when p_status = 'completed' then pg_temp.moves(p_key) else 0 end);
$$;
-- And as the app with the title bar does.
create function pg_temp.finish(p_key text, p_wrong int default 0, p_hints int default 0, p_status text default 'completed') returns void language sql as $$
  insert into t select 'r_' || p_key, public.save_puzzle_attempt(
    p_attempt_id => (select (v ->> 'attempt_id')::uuid from t where k = p_key),
    p_status => p_status::public.attempt_status,
    p_client_duration_ms => 0,
    p_correct_move_count => case when p_status = 'completed' then pg_temp.moves(p_key) else 0 end,
    p_wrong_move_count => p_wrong,
    p_hint_count => p_hints,
    p_max_correct_streak => case when p_status = 'completed' then pg_temp.moves(p_key) else 0 end,
    p_brush_rules => true);
$$;
create function pg_temp.coins(p_key text, p_field text) returns text language sql as $$ select v -> 'coins' ->> p_field from t where k = 'r_' || p_key $$;
create function pg_temp.val(p_key text, p_field text) returns text language sql as $$ select v ->> p_field from t where k = p_key $$;
create function pg_temp.breakdown(p_key text, p_field text) returns text language sql as $$ select v -> 'coins' -> 'breakdown' ->> p_field from t where k = 'r_' || p_key $$;
-- 1.0's accuracy: a wrong move takes 70 shared over the moves, a hint 50.
create function pg_temp.accuracy(p_key text, p_wrong int, p_hints int) returns numeric language sql as $$
  select round(greatest(0, 100 - least(p_wrong::numeric / m, 1) * 70 - least(p_hints::numeric / m, 1) * 50), 1) from (select pg_temp.moves(p_key) as m) x;
$$;
create function pg_temp.losses() returns int language sql security definer as $$
  select count(*)::int from public.currency_ledger where user_id = pg_temp.uid() and reason = 'puzzle_loss';
$$;

create function pg_temp.kept(p_key text) returns public.puzzle_attempts language sql security definer as $$
  select a from public.puzzle_attempts a where a.id = (select (v ->> 'attempt_id')::uuid from t where k = p_key);
$$;
grant execute on function pg_temp.kept(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 1. The old call is still one function, and the old formula is 1.0's
-- -----------------------------------------------------------------------------
select is((select count(*)::int from pg_proc where proname = 'save_puzzle_attempt' and pronamespace = 'public'::regnamespace), 1,
  'one save_puzzle_attempt: a call without p_brush_rules is not ambiguous');
select is((private.puzzle_coins_v1(1500, 1500, 2, 0, 0, 10000, 0) ->> 'coins')::int, 10, 'v1: clean');
select is((private.puzzle_coins_v1(1500, 1500, 2, 1, 0, 10000, 0) ->> 'coins')::int, 7, 'v1: accuracy 65: 6.5 rounds up');
select is((private.puzzle_coins_v1(1500, 1500, 2, 0, 1, 10000, 0) ->> 'coins')::int, 8, 'v1: a hint on half the moves: accuracy 75');
select is((private.puzzle_coins_v1(1500, 1500, 1, 0, 2, 10000, 0) ->> 'coins')::int, 5, 'v1: two hints still earn');

-- Room to lose, for everybody.
insert into public.currency_ledger (user_id, amount, reason)
select ('22220000-0000-4000-8000-00000000000' || n)::uuid, 350, 'achievement' from generate_series(1, 5) n;

-- -----------------------------------------------------------------------------
-- 2. Version 1.0 online: solve, hints, wrong moves, giving up
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user(1);
select public.complete_onboarding('medium');

select pg_temp.start('clean', 1);
select pg_temp.finish_1_0('clean');
select ok(pg_temp.coins('clean', 'puzzle')::int > 0, '1.0: a clean solve earns');
select is(pg_temp.breakdown('clean', 'accuracy')::numeric, 100.0, 'at full accuracy');
select is(
  (select array_agg(x order by x) from t, jsonb_object_keys(v -> 'coins' -> 'breakdown') x where k = 'r_clean'),
  array['accuracy', 'base', 'coins', 'difficulty', 'streak', 'time'], 'the breakdown 1.0 knows');
select ok((select v ?& array['attempt_id', 'duration_ms', 'clean', 'rated', 'rating_before', 'rating_after', 'rating_delta', 'coins', 'streak',
    'chapter_completed', 'section_completed', 'revealed_tile_index', 'guess_unlocked', 'next_chapter_id', 'achievements', 'day_streak'] from t where k = 'r_clean'),
  'every field 1.0 reads is there');
select ok((select v -> 'coins' ?& array['puzzle', 'final_bonus', 'full_collection', 'achievements', 'total', 'breakdown'] from t where k = 'r_clean'),
  'and in coins');

select pg_temp.start('hint1', 2);
select pg_temp.finish_1_0('hint1', 0, 1);
select is(pg_temp.breakdown('hint1', 'accuracy')::numeric, pg_temp.accuracy('hint1', 0, 1), '1.0: a hint takes its accuracy, not half');
select ok(pg_temp.coins('hint1', 'puzzle')::int > 0, 'and earns');

select pg_temp.start('hint2', 3);
select pg_temp.finish_1_0('hint2', 0, 2);
select is(pg_temp.breakdown('hint2', 'accuracy')::numeric, pg_temp.accuracy('hint2', 0, 2), '1.0: two hints');
select ok(pg_temp.coins('hint2', 'puzzle')::int > 0, '1.0: two hints still earn');

select pg_temp.start('wrong', 4);
select public.record_puzzle_move(pg_temp.val('wrong', 'attempt_id')::uuid);
insert into t values ('before', to_jsonb(pg_temp.total()));
select pg_temp.finish_1_0('wrong', 1);
select is(pg_temp.breakdown('wrong', 'accuracy')::numeric, pg_temp.accuracy('wrong', 1, 0), '1.0: a wrong move takes its accuracy');
select is(pg_temp.coins('wrong', 'lost')::int, 0, 'and loses nothing');
select is(pg_temp.total(), (select (v #>> '{}')::bigint from t where k = 'before') + pg_temp.coins('wrong', 'total')::int, 'the total moves by what 1.0 shows');

insert into t values ('before_quit', to_jsonb(pg_temp.total()));
select pg_temp.start('quit', 5);
select pg_temp.finish_1_0('quit', 1, 1, 'abandoned');
select is(pg_temp.coins('quit', 'lost')::int + pg_temp.coins('quit', 'total')::int, 0, '1.0: giving up moves nothing');
select is(to_jsonb(pg_temp.total()), (select v from t where k = 'before_quit'), 'the total stays');
select is(pg_temp.losses(), 0, 'not one loss in the ledger');
select is((pg_temp.kept('quit')).brush_outcome, null, 'no outcome is kept');
select ok(not (pg_temp.kept('quit')).mistake, 'nor a mistake');

-- A replay earns nothing, as in 1.0.
select pg_temp.start('replay', 1);
select pg_temp.finish_1_0('replay', 1);
select is(pg_temp.coins('replay', 'total')::int, 0, '1.0: a replay earns nothing');
select is(pg_temp.losses(), 0, 'and loses nothing');

-- The same puzzle given up in 1.0, then solved in 1.0: it pays, as it did.
reset role;
insert into public.puzzle_attempts (user_id, puzzle_id, chapter_id, status)
select pg_temp.uid(), pg_temp.val('quit', 'puzzle_id')::uuid, pg_temp.chapter(1, 5), 'started';
set local role authenticated;
select pg_temp.start('quit_again', 5);
select pg_temp.finish_1_0('quit_again');
select ok(pg_temp.coins('quit_again', 'puzzle')::int > 0, '1.0: solved after giving up: it pays');

-- Given up in 1.0, solved after the update: nothing is held against it.
select pg_temp.start('before_update', 6);
select pg_temp.finish_1_0('before_update', 2, 2, 'abandoned');
reset role;
insert into public.puzzle_attempts (user_id, puzzle_id, chapter_id, status)
select pg_temp.uid(), pg_temp.val('before_update', 'puzzle_id')::uuid, pg_temp.chapter(1, 6), 'started';
set local role authenticated;
select pg_temp.start('updated', 6);
select is(pg_temp.val('updated', 'puzzle_id'), pg_temp.val('before_update', 'puzzle_id'), 'the same puzzle after the update');
select is(pg_temp.val('updated', 'brush_state'), 'open', 'still open');
select is(pg_temp.val('updated', 'had_mistake'), 'false', 'without a mistake');
select is(pg_temp.val('updated', 'hints_taken')::int, 0, 'or a hint');
select pg_temp.finish('updated');
select is(pg_temp.coins('updated', 'outcome'), 'gain', 'it earns');
select is(pg_temp.breakdown('updated', 'hints')::numeric, 1::numeric, 'all of it');

-- The same player, now with the title bar: the rules apply.
select pg_temp.start('new_wrong', 7);
select pg_temp.finish('new_wrong', 1);
select is(pg_temp.coins('new_wrong', 'outcome'), 'loss', 'after the update a wrong move is a loss');
select is(pg_temp.losses(), 1, 'the first');

-- -----------------------------------------------------------------------------
-- 3. A hint, the app closed, opened again, solved (online)
-- -----------------------------------------------------------------------------
select pg_temp.as_user(2);
select public.complete_onboarding('medium');

select pg_temp.start('h', 1);
select is(pg_temp.val('h', 'hints_taken')::int, 0, 'no hint yet');
select public.record_hint(pg_temp.val('h', 'attempt_id')::uuid, 1);
select pg_temp.start('h_back', 1);
select is(pg_temp.val('h_back', 'attempt_id'), pg_temp.val('h', 'attempt_id'), 'back in the same attempt');
select is(pg_temp.val('h_back', 'hints_taken')::int, 1, 'the hint is there');
select pg_temp.finish('h_back');
select is(pg_temp.breakdown('h_back', 'hints')::numeric, 0.5, 'solved without another: half');
select is(pg_temp.val('r_h_back', 'clean')::boolean, true, 'the rating and the clean streak count this visit only, as for a wrong move');

-- Two, one on each visit; a late or repeated report changes nothing.
select pg_temp.start('hh', 2);
select public.record_hint(pg_temp.val('hh', 'attempt_id')::uuid, 2);
select public.record_hint(pg_temp.val('hh', 'attempt_id')::uuid, 1);
select pg_temp.start('hh_back', 2);
select is(pg_temp.val('hh_back', 'hints_taken')::int, 2, 'two hints');
select pg_temp.finish('hh_back');
select is(pg_temp.coins('hh_back', 'outcome'), 'hints', 'nothing left of the brushes');
select is(pg_temp.losses(), 0, 'and no loss');

-- Through an attempt that was idle for too long; the report can even come after.
select pg_temp.start('idle', 3);
reset role;
update public.puzzle_attempts set started_at = started_at - interval '1 hour' where id = pg_temp.val('idle', 'attempt_id')::uuid;
set local role authenticated;
select public.record_hint(pg_temp.val('idle', 'attempt_id')::uuid, 1);
select pg_temp.start('idle_back', 3);
select isnt(pg_temp.val('idle_back', 'attempt_id'), pg_temp.val('idle', 'attempt_id'), 'a new attempt');
select is(pg_temp.val('idle_back', 'puzzle_id'), pg_temp.val('idle', 'puzzle_id'), 'on the same puzzle');
select is(pg_temp.val('idle_back', 'hints_taken')::int, 1, 'that remembers the hint');
select pg_temp.finish('idle_back');
select is(pg_temp.breakdown('idle_back', 'hints')::numeric, 0.5, 'half');

-- Version 1.0 on another device does not know of it: its own hints count, by its own rule.
select pg_temp.start('mixed', 4);
select public.record_hint(pg_temp.val('mixed', 'attempt_id')::uuid, 2);
select public.record_wrong_move(pg_temp.val('mixed', 'attempt_id')::uuid);
select pg_temp.finish_1_0('mixed');
select is(pg_temp.breakdown('mixed', 'accuracy')::numeric, 100.0, '1.0 after a hint and a mistake elsewhere: as it shows');
select is(pg_temp.losses(), 0, 'no loss');

select throws_ok($$ select public.record_hint(pg_temp.val('mixed', 'attempt_id')::uuid, 3) $$, '22023', 'invalid_arguments', 'two hints at most');
select throws_ok($$ select public.record_hint(pg_temp.val('clean', 'attempt_id')::uuid, 1) $$, 'P0002', 'attempt_not_found', 'only one''s own attempts');
select throws_ok($$ select private.puzzle_coins_v1(1500, 1500, 2, 0, 0, 0, 0) $$, '42501', null, 'the private function is closed');
reset role;
select ok(not has_function_privilege('anon', 'public.record_hint(uuid, integer)', 'execute'), 'nobody signed out reports hints');
select ok(not has_function_privilege('anon', 'public.save_puzzle_attempt(uuid, public.attempt_status, integer, integer, integer, integer, integer, boolean)', 'execute'), 'or saves');

-- -----------------------------------------------------------------------------
-- 4. The offline queue
-- -----------------------------------------------------------------------------
update public.app_config set value = '5' where key = 'offline_pack_min_steps';
-- p_app: what the app that played it adds to the item; nothing for version 1.0.
create function pg_temp.item(p_n int, p_order int, p_status text, p_wrong int, p_hints int, p_app jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object(
    'client_attempt_id', '2222' || right((pg_temp.uid())::text, 1) || '000-0000-4000-8000-0000000000' || lpad(p_n::text, 2, '0'),
    'pack_id', v ->> 'pack_id',
    'chapter_id', s ->> 'chapter_id',
    'puzzle_id', s -> 'puzzle' ->> 'puzzle_id',
    'status', p_status,
    'duration_ms', 30000,
    'finished_at', now() + make_interval(secs => p_n),
    'move_offsets_ms', (select coalesce(jsonb_agg(29000 - (m + p_wrong - g) * 1000), '[]') from generate_series(1, m + p_wrong) g),
    'correct_move_count', m,
    'wrong_move_count', p_wrong,
    'hint_count', p_hints,
    'max_correct_streak', m
  ) || p_app
  from t, jsonb_array_elements(v -> 'steps') s,
    lateral (select case when p_status = 'completed' then (array_length(regexp_split_to_array(s -> 'puzzle' ->> 'moves', ' '), 1) + 1) / 2 else 0 end) x (m)
  where k = 'pack' || right((pg_temp.uid())::text, 1) and (s ->> 'order_index')::int = p_order;
$$;
create function pg_temp.synced(p_key text, p_n int, p_field text) returns text language sql as $$
  select v -> 'results' -> (p_n - 1) -> 'result' -> 'coins' ->> p_field from t where k = p_key;
$$;

-- Version 1.0's queue.
set local role authenticated;
select pg_temp.as_user(3);
select public.complete_onboarding('medium');
insert into t values ('pack3', public.get_offline_pack());
insert into t values ('old_queue', public.sync_offline_attempts(jsonb_build_array(
  pg_temp.item(1, 1, 'completed', 0, 0),
  pg_temp.item(2, 2, 'completed', 0, 2),
  pg_temp.item(3, 3, 'completed', 1, 0),
  pg_temp.item(4, 4, 'abandoned', 1, 0),
  pg_temp.item(5, 4, 'completed', 0, 0)
)));
select is((select array_agg(r ->> 'outcome' order by ord) from t, jsonb_array_elements(v -> 'results') with ordinality e (r, ord) where k = 'old_queue'),
  array_fill('accepted'::text, array[5]), '1.0''s queue is accepted as it was sent');
select ok(pg_temp.synced('old_queue', 1, 'puzzle')::int > 0, '1.0 offline: a clean solve earns');
select ok(pg_temp.synced('old_queue', 2, 'puzzle')::int > 0, 'two hints still earn');
select ok((select (v -> 'results' -> 2 -> 'result' -> 'coins' -> 'breakdown' ->> 'accuracy')::numeric < 100 from t where k = 'old_queue'), 'a wrong move takes its accuracy');
select is(pg_temp.synced('old_queue', 4, 'total')::int, 0, 'giving up moves nothing');
select ok(pg_temp.synced('old_queue', 5, 'puzzle')::int > 0, 'and the solve after it pays');
select is(pg_temp.losses(), 0, 'no loss in the whole queue');
select is(pg_temp.total(), 350 + (select sum((r -> 'result' -> 'coins' ->> 'total')::int) from t, jsonb_array_elements(v -> 'results') r where k = 'old_queue'), 'the total is what 1.0 adds up');

-- The app was updated with 1.0's attempts still waiting: each by the rules it was played under.
select pg_temp.as_user(4);
select public.complete_onboarding('medium');
insert into t values ('pack4', public.get_offline_pack());
insert into t values ('mixed_queue', public.sync_offline_attempts(jsonb_build_array(
  pg_temp.item(1, 1, 'completed', 1, 0, '{"brush_rules": false, "mistake_before": false, "hints_before": 0}'),
  pg_temp.item(2, 2, 'completed', 1, 0, '{"brush_rules": true, "mistake_before": false, "hints_before": 0}')
)));
select is(pg_temp.synced('mixed_queue', 1, 'lost')::int, 0, 'played in 1.0: no loss');
select is(pg_temp.synced('mixed_queue', 2, 'outcome'), 'loss', 'played after the update: a loss');
select is(pg_temp.losses(), 1, 'one in all');

-- A hint, the app closed, opened again, solved, all offline; then a hint the server heard of before.
select pg_temp.as_user(5);
select public.complete_onboarding('medium');
insert into t values ('pack5', public.get_offline_pack());
select pg_temp.start('online_hint', 1);
select public.record_hint(pg_temp.val('online_hint', 'attempt_id')::uuid, 1);
insert into t values ('hint_queue', public.sync_offline_attempts(jsonb_build_array(
  pg_temp.item(1, 1, 'completed', 0, 0, '{"brush_rules": true}'),
  pg_temp.item(2, 2, 'completed', 0, 0, '{"brush_rules": true, "hints_before": 1}'),
  pg_temp.item(3, 3, 'completed', 0, 0, '{"brush_rules": true, "hints_before": 2}'),
  pg_temp.item(4, 4, 'completed', 0, 1, '{"brush_rules": true, "hints_before": 1}')
)));
select is((select array_agg(r ->> 'outcome' order by ord) from t, jsonb_array_elements(v -> 'results') with ordinality e (r, ord) where k = 'hint_queue'),
  array_fill('accepted'::text, array[4]), 'all accepted');
select is((select v -> 'results' -> 0 -> 'result' -> 'coins' -> 'breakdown' ->> 'hints' from t where k = 'hint_queue'), '0.5', 'taken online, solved offline: half');
select is((select v -> 'results' -> 1 -> 'result' -> 'coins' -> 'breakdown' ->> 'hints' from t where k = 'hint_queue'), '0.5', 'taken offline before the app closed: half');
select is(pg_temp.synced('hint_queue', 3, 'outcome'), 'hints', 'two before: nothing');
select is(pg_temp.synced('hint_queue', 4, 'outcome'), 'hints', 'one before and one now: nothing');
select is(pg_temp.losses(), 0, 'and no loss');

select * from finish();
rollback;
