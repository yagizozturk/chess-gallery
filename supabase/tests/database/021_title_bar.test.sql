-- The title bar (specs/035-title-bar): titles, tiers and stars from the brush total, what a puzzle earns
-- and takes (hints, wrong moves, giving up), once per puzzle, never under the level's threshold; a
-- mistake outlives a closed app; replays move nothing; the offline queue follows the same rules in order;
-- the boards count the net. The app says it knows the rules (p_brush_rules, brush_rules); without that,
-- and the hints that outlive a closed app: 022_title_bar_old_app. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role) values
  ('21210000-0000-4000-8000-000000000001', 'tita@test.local', 'authenticated', 'authenticated'),
  ('21210000-0000-4000-8000-000000000002', 'tolga@test.local', 'authenticated', 'authenticated'),
  ('21210000-0000-4000-8000-000000000003', 'tuna@test.local', 'authenticated', 'authenticated'),
  ('21210000-0000-4000-8000-000000000004', 'tess@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

-- -----------------------------------------------------------------------------
-- 1. Levels and stars
-- -----------------------------------------------------------------------------
select is(
  (select array_agg(private.title_level(at) order by ord)
     from unnest(array[0, 20, 60, 120, 200, 300, 450, 650, 900, 1200, 1600, 2100, 2700, 3500, 4500, 5800, 7500, 9500, 12000, 15000, 19000]::bigint[])
       with ordinality x (at, ord)),
  (select array_agg(g) from generate_series(1, 21) g),
  'each threshold begins its level: 21 in all'
);
select is(
  (select array_agg(private.title_level(at - 1) order by ord)
     from unnest(array[20, 60, 120, 200, 300, 450, 650, 900, 1200, 1600, 2100, 2700, 3500, 4500, 5800, 7500, 9500, 12000, 15000, 19000]::bigint[])
       with ordinality x (at, ord)),
  (select array_agg(g) from generate_series(1, 20) g),
  'one brush short is still the level before'
);
select is(private.title_level(21999), 21, 'no star one brush short of 22000');
select is(private.title_level(22000), 22, 'the first star at 22000');
select is(private.title_level(24999), 22, 'still one star');
select is(private.title_level(25000), 23, 'the second at 25000');
select is(private.title_level(19000 + 3000 * 120), 141, 'no upper end: 120 stars');
select is(private.title_floor(0), 0::bigint, 'floor of nothing');
select is(private.title_floor(199), 120::bigint, 'floor: the tier''s threshold');
select is(private.title_floor(200), 200::bigint, 'floor: on the threshold itself');
select is(private.title_floor(21999), 19000::bigint, 'floor: the last tier');
select is(private.title_floor(26500), 25000::bigint, 'floor: the star''s threshold');

-- -----------------------------------------------------------------------------
-- 2. The loss: round(10 x clamp(1 + (player - puzzle)/400, 0.5, 1.5) x k), down to the floor
-- -----------------------------------------------------------------------------
select is(
  (select array_agg(private.brush_loss(total, 1500, 1500) order by ord)
     from unnest(array[59, 299, 899, 2099, 4499, 9499, 18999, 21999]::bigint[]) with ordinality x (total, ord)),
  array[3, 4, 5, 6, 7, 8, 10, 10],
  'even ratings: 10 x k for the seven titles, and with stars'
);
select is(private.brush_loss(18999, 1700, 1500), 15, 'an easier puzzle costs more');
select is(private.brush_loss(18999, 2500, 1500), 15, 'at most 1.5 times');
select is(private.brush_loss(18999, 1600, 1500), 13, '12.5 rounds up');
select is(private.brush_loss(18999, 1300, 1500), 5, 'a harder puzzle costs less');
select is(private.brush_loss(18999, 500, 1500), 5, 'at least half');
select is(private.brush_loss(202, 1500, 1500), 2, 'down to the threshold, no further');
select is(private.brush_loss(200, 1500, 1500), 0, 'nothing on the threshold');
select is(private.brush_loss(0, 1500, 1500), 0, 'nothing from nothing');
select is(private.brush_loss(22004, 1500, 1500), 4, 'a star is kept too');

-- -----------------------------------------------------------------------------
-- 3. Hints
-- -----------------------------------------------------------------------------
select is((private.puzzle_coins(1500, 1500, 3, 0, 0, 10000, 0) ->> 'coins')::int, 10, 'no hint: all of it');
select is((private.puzzle_coins(1500, 1500, 3, 0, 1, 10000, 0) ->> 'coins')::int, 5, 'one hint: half');
select is((private.puzzle_coins(1500, 1500, 1, 0, 1, 10000, 0) ->> 'coins')::int, 5, 'half whatever the number of moves');
select is((private.puzzle_coins(1500, 1500, 3, 0, 2, 10000, 0) ->> 'coins')::int, 0, 'two hints: nothing');
select is((private.puzzle_coins(1500, 1500, 3, 0, 1, 10000, 5) ->> 'coins')::int, 8, 'half of 15: 7.5 rounds up');

-- -----------------------------------------------------------------------------
-- Playing
-- -----------------------------------------------------------------------------
create function pg_temp.as_user(p_n int) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', '21210000-0000-4000-8000-00000000000' || p_n, 'role', 'authenticated')::text, true);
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
-- Ends the attempt under p_key; the answer goes under r_<key>.
create function pg_temp.finish(p_key text, p_wrong int default 0, p_hints int default 0, p_status text default 'completed') returns void language sql as $$
  insert into t select 'r_' || p_key, public.save_puzzle_attempt(
    (select (v ->> 'attempt_id')::uuid from t where k = p_key), p_status::public.attempt_status, 0,
    case when p_status = 'completed' then pg_temp.moves(p_key) else 0 end, p_wrong, p_hints,
    case when p_status = 'completed' then pg_temp.moves(p_key) else 0 end, p_brush_rules => true);
$$;
create function pg_temp.coins(p_key text, p_field text) returns text language sql as $$ select v -> 'coins' ->> p_field from t where k = 'r_' || p_key $$;
create function pg_temp.val(p_key text, p_field text) returns text language sql as $$ select v ->> p_field from t where k = p_key $$;
-- As postgres: brushes from nowhere, so the loss has room.
create function pg_temp.give(p_n int, p_amount int) returns void language sql security definer as $$
  insert into public.currency_ledger (user_id, amount, reason) values (('21210000-0000-4000-8000-00000000000' || p_n)::uuid, p_amount, 'achievement');
$$;
create function pg_temp.losses() returns int language sql security definer as $$
  select count(*)::int from public.currency_ledger where user_id = pg_temp.uid() and reason = 'puzzle_loss';
$$;

select pg_temp.give(1, 290);

set local role authenticated;
select pg_temp.as_user(1);
select public.complete_onboarding('medium');

-- Clean: the formula as it was.
select pg_temp.start('clean', 1);
select is(pg_temp.val('clean', 'brush_state'), 'open', 'a new puzzle can move the brushes');
select is(pg_temp.val('clean', 'had_mistake'), 'false', 'no mistake yet');
select ok(pg_temp.val('clean', 'brush_loss')::int > 0, 'start says what giving up takes');
select pg_temp.finish('clean');
select is(pg_temp.coins('clean', 'outcome'), 'gain', 'a clean solve earns');
select ok(pg_temp.coins('clean', 'puzzle')::int > 0, 'brushes');
select is(pg_temp.coins('clean', 'lost')::int, 0, 'nothing lost');
select is((select (v -> 'balance' ->> 'before')::int from t where k = 'r_clean'), 290, 'balance before');
select is((select (v -> 'balance' ->> 'after')::bigint from t where k = 'r_clean'), pg_temp.total(), 'balance after: the ledger');

-- Replay: neither, even with wrong moves or given up.
select pg_temp.start('replay', 1);
select is(pg_temp.val('replay', 'brush_state'), 'solved', 'a solved step is a replay');
select is(pg_temp.val('replay', 'brush_loss')::int, 0, 'with nothing to lose');
select pg_temp.finish('replay', 2);
select is(pg_temp.coins('replay', 'outcome'), 'replay', 'replay with wrong moves');
select pg_temp.start('replay2', 1);
select pg_temp.finish('replay2', 0, 0, 'abandoned');
select is(pg_temp.coins('replay2', 'outcome'), 'replay', 'replay given up');
select is(pg_temp.losses(), 0, 'replays take nothing');

-- One hint, two hints.
select pg_temp.start('hint1', 2);
select pg_temp.finish('hint1', 0, 1);
select is(pg_temp.coins('hint1', 'outcome'), 'gain', 'one hint still earns');
select pg_temp.start('hint2', 3);
select pg_temp.finish('hint2', 0, 2);
select is(pg_temp.coins('hint2', 'outcome'), 'hints', 'two hints: nothing');
select is(pg_temp.coins('hint2', 'total')::int + pg_temp.coins('hint2', 'lost')::int, 0, 'neither earned nor lost');
select is(pg_temp.val('r_hint2', 'chapter_completed')::boolean, true, 'the tile opens');
select is(pg_temp.losses(), 0, 'a hint is not a loss');
reset role;

-- To the middle of a level again, so a loss has room whatever was earned above.
select pg_temp.give(1, (350 - (select sum(amount) from public.currency_ledger where user_id = '21210000-0000-4000-8000-000000000001'))::int);
set local role authenticated;

-- A wrong move: a loss, the tile opens; the number of wrong moves and hints change nothing.
select pg_temp.start('wrong', 4);
select pg_temp.finish('wrong', 3, 2);
select is(pg_temp.coins('wrong', 'outcome'), 'loss', 'solved after wrong moves: a loss');
select is(pg_temp.coins('wrong', 'lost')::int, pg_temp.val('wrong', 'brush_loss')::int, 'as much as start said, with 3 wrong moves and 2 hints');
select is(pg_temp.coins('wrong', 'total')::int, 0, 'coins.total is never negative (older apps)');
select is(pg_temp.val('r_wrong', 'chapter_completed')::boolean, true, 'the tile opens');
select is(pg_temp.total(), 350 - pg_temp.coins('wrong', 'lost')::bigint, 'the ledger has what was taken');
select is((select (v -> 'balance' ->> 'before')::int from t where k = 'r_wrong'), 350, 'balance before a loss');
select throws_ok($$ select pg_temp.finish('wrong', 3, 2) $$, '55000', 'attempt_already_finished', 'sent again: refused');
select is(pg_temp.losses(), 1, 'taken once');

-- Giving up: a loss, no tile.
select pg_temp.start('quit', 5);
select pg_temp.finish('quit', 0, 0, 'abandoned');
select is(pg_temp.coins('quit', 'outcome'), 'loss', 'given up: a loss');
select is(pg_temp.coins('quit', 'lost')::int, pg_temp.val('quit', 'brush_loss')::int, 'the amount the question showed');
select is(pg_temp.val('r_quit', 'chapter_completed')::boolean, false, 'no tile');
select is(pg_temp.losses(), 2, 'one more row');
reset role;

-- The same puzzle again after a loss (as an offline pack hands it out): no second loss, no brushes.
insert into public.puzzle_attempts (user_id, puzzle_id, chapter_id, status)
select '21210000-0000-4000-8000-000000000001', pg_temp.val('quit', 'puzzle_id')::uuid, pg_temp.chapter(1, 5), 'started';
set local role authenticated;
select pg_temp.start('again', 5);
select is(pg_temp.val('again', 'puzzle_id'), pg_temp.val('quit', 'puzzle_id'), 'the same puzzle');
select is(pg_temp.val('again', 'brush_state'), 'lost', 'start knows it was lost');
select is(pg_temp.val('again', 'brush_loss')::int, 0, 'nothing more to lose');
select pg_temp.finish('again', 0, 0, 'abandoned');
select is(pg_temp.coins('again', 'outcome'), 'spent', 'given up again: nothing');
reset role;
insert into public.puzzle_attempts (user_id, puzzle_id, chapter_id, status)
select '21210000-0000-4000-8000-000000000001', pg_temp.val('quit', 'puzzle_id')::uuid, pg_temp.chapter(1, 5), 'started';
set local role authenticated;
select pg_temp.start('solved_later', 5);
select pg_temp.finish('solved_later');
select is(pg_temp.coins('solved_later', 'outcome'), 'spent', 'solved later: no brushes');
select is(pg_temp.coins('solved_later', 'total')::int, 0, 'none at all');
select is(pg_temp.val('r_solved_later', 'chapter_completed')::boolean, true, 'but the tile opens');
select is(pg_temp.losses(), 2, 'no second loss');

-- A mistake, then the app closes: coming back to the attempt, a clean finish is still a loss.
select pg_temp.start('closed', 6);
select public.record_wrong_move(pg_temp.val('closed', 'attempt_id')::uuid);
select is(pg_temp.losses(), 2, 'the wrong move alone takes nothing');
select pg_temp.start('closed', 6);
select is(pg_temp.val('closed', 'had_mistake'), 'true', 'back in the puzzle: the mistake is there');
select pg_temp.finish('closed');
select is(pg_temp.coins('closed', 'outcome'), 'loss', 'a clean finish after it is a loss');

-- The same through an idle attempt that expired.
select pg_temp.start('idle', 7);
select public.record_wrong_move(pg_temp.val('idle', 'attempt_id')::uuid);
reset role;
update public.puzzle_attempts set started_at = started_at - interval '1 hour', last_move_at = last_move_at - interval '1 hour'
where id = pg_temp.val('idle', 'attempt_id')::uuid;
insert into t values ('losses_before_idle', to_jsonb((select count(*) from public.currency_ledger where reason = 'puzzle_loss')));
set local role authenticated;
select throws_ok($$ select public.record_wrong_move(pg_temp.val('idle', 'attempt_id')::uuid) $$, '55000', 'attempt_expired', 'an idle attempt takes no more moves');
select pg_temp.start('idle2', 7);
select isnt(pg_temp.val('idle2', 'attempt_id'), pg_temp.val('idle', 'attempt_id'), 'a new attempt');
select is(pg_temp.val('idle2', 'puzzle_id'), pg_temp.val('idle', 'puzzle_id'), 'on the same puzzle');
select is(pg_temp.val('idle2', 'had_mistake'), 'true', 'that remembers the mistake');
select is(pg_temp.losses(), (select (v #>> '{}')::int from t where k = 'losses_before_idle'), 'being idle takes nothing');

-- On the threshold nothing is taken, and the puzzle is still spent.
reset role;
select pg_temp.give(1, (450 - (select sum(amount) from public.currency_ledger where user_id = '21210000-0000-4000-8000-000000000001'))::int);
set local role authenticated;
select pg_temp.finish('idle2', 0, 0, 'abandoned');
select is(pg_temp.coins('idle2', 'outcome'), 'loss', 'a loss on the threshold');
select is(pg_temp.coins('idle2', 'lost')::int, 0, 'takes nothing');
select is(pg_temp.total(), 450::bigint, 'the level is kept');
reset role;
select pg_temp.give(1, 2);
set local role authenticated;
select pg_temp.start('floor', 7);
select is(pg_temp.val('floor', 'brush_loss')::int, 2, 'the question shows what can really go');
select pg_temp.finish('floor', 1);
select is(pg_temp.coins('floor', 'lost')::int, 2, 'down to the threshold');
select is(pg_temp.total(), 450::bigint, 'and no further');

-- The painting's bonuses come whatever the puzzle did.
reset role;
select pg_temp.give(1, 100);
set local role authenticated;
select pg_temp.start('eight', 8);
select pg_temp.finish('eight');
select pg_temp.start('last', 9);
select pg_temp.finish('last', 1);
select is(pg_temp.coins('last', 'outcome'), 'loss', 'the last step, lost');
select ok(pg_temp.coins('last', 'final_bonus')::int > 0, 'pays the painting''s bonus all the same');
select is(
  (select (v -> 'balance' ->> 'after')::int - (v -> 'balance' ->> 'before')::int from t where k = 'r_last'),
  pg_temp.coins('last', 'total')::int - pg_temp.coins('last', 'lost')::int, 'the balance moves by the net');

-- The rating and the clean streak are as before: a hint or a wrong move ends the streak.
select is((select (v -> 'streak' ->> 'current')::int from t where k = 'r_last'), 0, 'a wrong move ends the clean streak');

-- -----------------------------------------------------------------------------
-- The app gets the rules; nobody calls the private functions
-- -----------------------------------------------------------------------------
select is((select jsonb_array_length(public.get_journey('en') -> 'brush_rules' -> 'titles')), 7, 'get_journey carries the seven titles');
select is((select public.get_journey('en') -> 'brush_rules' ->> 'star_step'), '3000', 'and the star step');
select throws_ok($$ select private.brush_rules() $$, '42501', null, 'the private function is closed');
select throws_ok($$ select public.record_wrong_move(gen_random_uuid()) $$, 'P0002', 'attempt_not_found', 'only one''s own attempts');

-- -----------------------------------------------------------------------------
-- The boards: net brushes, never under 0, the title from all of them
-- -----------------------------------------------------------------------------
reset role;
insert into public.currency_ledger (user_id, amount, reason, created_at) values
  ('21210000-0000-4000-8000-000000000002', 500, 'puzzle', now() - interval '30 days'),
  ('21210000-0000-4000-8000-000000000002', -20, 'puzzle_loss', now()),
  ('21210000-0000-4000-8000-000000000003', 100, 'puzzle', now()),
  ('21210000-0000-4000-8000-000000000003', -30, 'puzzle_loss', now());
set local role authenticated;
select pg_temp.as_user(2);
insert into t values ('weekly', public.get_leaderboard('weekly', 50)), ('all', public.get_leaderboard('all_time', 50));
select is((select (v -> 'me' ->> 'coins')::int from t where k = 'weekly'), 0, 'a week below zero shows 0');
select is((select v -> 'me' ->> 'rank' from t where k = 'weekly'), null, 'without a rank');
select is((select (v -> 'me' ->> 'coins')::int from t where k = 'all'), 480, 'all time: the net');
select is((select (v -> 'me' ->> 'title_level')::int from t where k = 'weekly'), 7, 'the weekly board shows the title of all the brushes');
select ok((select bool_and((e ->> 'coins')::int > 0) from t, jsonb_array_elements(v -> 'entries') e where k = 'weekly'), 'nobody at or under 0 on the board');
select is((select (e ->> 'coins')::int from t, jsonb_array_elements(v -> 'entries') e where k = 'weekly' and (e ->> 'title_level')::int = private_level.l),
  70, 'the net of the week') from (select 3 as l) private_level;

-- -----------------------------------------------------------------------------
-- Offline: the queue in order, by the same rules
-- -----------------------------------------------------------------------------
reset role;
select pg_temp.give(4, 350);
update public.app_config set value = '5' where key = 'offline_pack_min_steps';
set local role authenticated;
select pg_temp.as_user(4);
select public.complete_onboarding('medium');
insert into t values ('pack', public.get_offline_pack());
create function pg_temp.item(p_n int, p_order int, p_status text default 'completed', p_wrong int default 0, p_hints int default 0, p_before boolean default null)
returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'client_attempt_id', '21214000-0000-4000-8000-0000000000' || lpad(p_n::text, 2, '0'),
    'pack_id', v ->> 'pack_id',
    'chapter_id', s ->> 'chapter_id',
    'puzzle_id', s -> 'puzzle' ->> 'puzzle_id',
    'status', p_status,
    'duration_ms', 30000,
    'finished_at', now() + make_interval(secs => p_n),
    'move_offsets_ms', (select jsonb_agg(29000 - (m + p_wrong - g) * 1000) from generate_series(1, m + p_wrong) g),
    'correct_move_count', m,
    'wrong_move_count', p_wrong,
    'hint_count', p_hints,
    'max_correct_streak', m,
    'mistake_before', p_before,
    'brush_rules', true
  ))
  from t, jsonb_array_elements(v -> 'steps') s,
    lateral (select case when p_status = 'completed' then (array_length(regexp_split_to_array(s -> 'puzzle' ->> 'moves', ' '), 1) + 1) / 2 else 0 end) x (m)
  where k = 'pack' and (s ->> 'order_index')::int = p_order;
$$;
insert into t values ('queue', jsonb_build_array(
  pg_temp.item(1, 1),                                 -- clean: earns
  pg_temp.item(2, 2, 'abandoned', 1),                 -- given up: a loss
  pg_temp.item(3, 2),                                 -- the same puzzle, solved: spent
  pg_temp.item(4, 3, 'completed', 2),                 -- wrong moves: a loss
  pg_temp.item(5, 4, 'completed', 0, 2),              -- two hints
  pg_temp.item(6, 5, 'completed', 0, 0, true)         -- a mistake before the app was closed: a loss
));
insert into t values ('synced', public.sync_offline_attempts((select v from t where k = 'queue')));
select is(
  (select array_agg(r -> 'result' -> 'coins' ->> 'outcome' order by ord) from t, jsonb_array_elements(v -> 'results') with ordinality e (r, ord) where k = 'synced'),
  array['gain', 'loss', 'spent', 'loss', 'hints', 'loss'], 'the queue in the order it was played');
select ok(
  (select bool_and((b.r -> 'result' -> 'balance' ->> 'before') = (a.r -> 'result' -> 'balance' ->> 'after'))
     from (select r, ord from t, jsonb_array_elements(v -> 'results') with ordinality e (r, ord) where k = 'synced') a
     join (select r, ord from t, jsonb_array_elements(v -> 'results') with ordinality e (r, ord) where k = 'synced') b on b.ord = a.ord + 1),
  'each starts from the total the one before left');
select is(pg_temp.losses(), 3, 'three losses');
insert into t values ('total_synced', to_jsonb(pg_temp.total()));
insert into t values ('resent', public.sync_offline_attempts((select v from t where k = 'queue')));
select ok((select bool_and(r ->> 'outcome' = 'duplicate') from t, jsonb_array_elements(v -> 'results') r where k = 'resent'), 'sent again: duplicates');
select is(to_jsonb(pg_temp.total()), (select v from t where k = 'total_synced'), 'and nothing moves');

select * from finish();
rollback;
