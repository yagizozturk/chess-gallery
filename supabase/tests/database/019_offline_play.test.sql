-- Offline play (specs/030): the pack (whole paintings, at least app_config.offline_pack_min_steps, puzzles
-- reserved easy to hard) and the sync of offline attempts (idempotency, the first sync wins, the duration
-- cap, the move and clock checks, the per-call limit). The seed has two paintings: 9 and 16 steps.
-- Inside one transaction now() does not move: the pack's created_at is now(), so the times below are
-- relative to it.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('19191919-1919-4019-8019-191919191919', 'otto@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

-- The step (painting n, step m) of the player's newest pack, with its puzzle's player move count.
create function pg_temp.step(p_section integer, p_order integer)
returns table (chapter_id uuid, puzzle_id uuid, pack_id uuid, moves integer)
language sql
as $$
  select i.chapter_id, i.puzzle_id, i.pack_id, private.player_move_count(ms.moves)
  from public.offline_pack_items i
  join public.offline_packs p on p.id = i.pack_id
  join public.chapters c on c.id = i.chapter_id
  join public.sections s on s.id = c.section_id
  join public.puzzles z on z.id = i.puzzle_id
  join public.move_sequences ms on ms.id = z.move_sequence_id
  where p.user_id = '19191919-1919-4019-8019-191919191919' and s.order_index = p_section and c.order_index = p_order
  order by p.created_at desc, p.step_count desc
  limit 1;
$$;

-- An attempt as the app queues it. By default a clean solve, one move a second, saved 650 ms after the
-- last move.
create function pg_temp.item(
  p_section integer,
  p_order integer,
  p_client text,
  p_finished timestamptz,
  p_status text default 'completed',
  p_duration integer default null,
  p_offsets integer[] default null,
  p_correct integer default null,
  p_wrong integer default 0,
  p_puzzle uuid default null
)
returns jsonb
language sql
as $$
  select jsonb_build_object(
    'client_attempt_id', p_client,
    'pack_id', s.pack_id,
    'chapter_id', s.chapter_id,
    'puzzle_id', coalesce(p_puzzle, s.puzzle_id),
    'status', p_status,
    'duration_ms', coalesce(p_duration, s.moves * 1000 + 1650),
    'finished_at', p_finished,
    'move_offsets_ms', to_jsonb(coalesce(p_offsets, array(
      select coalesce(p_duration, s.moves * 1000 + 1650) - 650 - (s.moves - g) * 1000 from generate_series(1, s.moves) g
    ))),
    'correct_move_count', coalesce(p_correct, s.moves),
    'wrong_move_count', p_wrong,
    'hint_count', 0,
    'max_correct_streak', coalesce(p_correct, s.moves),
    'brush_rules', true
  )
  from pg_temp.step(p_section, p_order) s;
$$;

-- The attempt the sync wrote for an app id.
create function pg_temp.attempt(p_client text)
returns public.puzzle_attempts
language sql
as $$
  select * from public.puzzle_attempts
  where user_id = '19191919-1919-4019-8019-191919191919' and client_attempt_id = p_client::uuid;
$$;

create function pg_temp.done(p_section integer, p_order integer)
returns boolean
language sql
as $$
  select exists (
    select 1 from public.player_progress pp
    join public.chapters c on c.id = pp.chapter_id
    join public.sections s on s.id = c.section_id
    where pp.user_id = '19191919-1919-4019-8019-191919191919' and s.order_index = p_section and c.order_index = p_order
  );
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
select public.complete_onboarding('medium');
reset role;

-- -----------------------------------------------------------------------------
-- The pack
-- -----------------------------------------------------------------------------
update public.app_config set value = '5' where key = 'offline_pack_min_steps';

set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('pack5', public.get_offline_pack());
reset role;

select is(jsonb_array_length((select v -> 'steps' from t where k = 'pack5')), 9, 'min 5: the whole first painting (9 steps), not 5');
select is(jsonb_array_length((select v -> 'sections' from t where k = 'pack5')), 1, 'min 5: one painting');
select is((select (v ->> 'min_steps')::int from t where k = 'pack5'), 5, 'the minimum comes from app_config');
select is(
  (select array_agg((e ->> 'order_index')::int order by (e ->> 'position')::int) from t, jsonb_array_elements(v -> 'steps') e where k = 'pack5'),
  array[1, 2, 3, 4, 5, 6, 7, 8, 9], 'the steps in map order'
);
select is(
  (select jsonb_array_length(v -> 'sections' -> 0 -> 'tiles') from t where k = 'pack5'), 9, 'every tile of the painting'
);
select ok((select v -> 'sections' -> 0 ? 'full_image_url' from t where k = 'pack5'), 'the full image too');
select ok(
  (select bool_and(e -> 'puzzle' ? 'moves' and e -> 'puzzle' ? 'start_fen' and e ? 'tile_index') from t, jsonb_array_elements(v -> 'steps') e where k = 'pack5'),
  'each step has its puzzle and its tile'
);
select ok(
  (select not (v::text ilike '%pearl%' or v::text ilike '%vermeer%') from t where k = 'pack5'),
  'no painting name in the pack'
);
select is(
  (select count(*)::int from public.puzzle_attempts where user_id = '19191919-1919-4019-8019-191919191919' and status = 'started' and started_at is null),
  9, 'the nine puzzles are reserved (open attempts, no clock)'
);
select is(
  (select count(distinct puzzle_id)::int from public.puzzle_attempts where user_id = '19191919-1919-4019-8019-191919191919'),
  9, 'nine different puzzles'
);
select is(
  (select array[min(target_rating), max(target_rating)] from public.offline_pack_items i join public.offline_packs p on p.id = i.pack_id
    where p.user_id = '19191919-1919-4019-8019-191919191919'),
  (select array[round(rating - 100)::int, round(rating + 150)::int] from public.player_ratings where user_id = '19191919-1919-4019-8019-191919191919'),
  'aimed from rating − 100 to rating + 150'
);
select ok(
  (select bool_and(a.target_rating <= b.target_rating)
     from public.offline_pack_items a join public.offline_pack_items b on b.pack_id = a.pack_id and b.step_index = a.step_index + 1),
  'easy to hard'
);

update public.app_config set value = '20' where key = 'offline_pack_min_steps';

set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('pack20', public.get_offline_pack());
reset role;

select is(jsonb_array_length((select v -> 'steps' from t where k = 'pack20')), 25, 'min 20: both paintings whole (9 + 16)');
select is(jsonb_array_length((select v -> 'sections' from t where k = 'pack20')), 2, 'min 20: two paintings');
select is(
  (select array_agg(e -> 'puzzle' ->> 'puzzle_id' order by (e ->> 'position')::int) from t, jsonb_array_elements(v -> 'steps') e where k = 'pack20' and (e ->> 'position')::int < 9),
  (select array_agg(e -> 'puzzle' ->> 'puzzle_id' order by (e ->> 'position')::int) from t, jsonb_array_elements(v -> 'steps') e where k = 'pack5'),
  'reserved steps keep their puzzles'
);

-- Online play gets the reserved puzzle; a reserved step ahead stays locked.
insert into t values
  ('step1', to_jsonb((select chapter_id from pg_temp.step(1, 1)))),
  ('step3', to_jsonb((select chapter_id from pg_temp.step(1, 3))));
set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t select 'preview', to_jsonb(x) from public.get_chapter_preview((select (v #>> '{}')::uuid from t where k = 'step1')) x;
select throws_ok(
  $$ select * from public.start_puzzle_attempt((select (v #>> '{}')::uuid from t where k = 'step3')) $$,
  '55000', 'chapter_locked', 'a reserved step ahead cannot be started online'
);
reset role;

select is(
  (select (v ->> 'puzzle_rating')::int from t where k = 'preview'),
  (select p.rating::int from public.puzzles p where p.id = (select puzzle_id from pg_temp.step(1, 1))),
  'the step popup previews the reserved puzzle'
);

-- -----------------------------------------------------------------------------
-- The sync
-- -----------------------------------------------------------------------------
insert into t values
  ('locked', jsonb_build_array(pg_temp.item(1, 3, '19190000-0000-4000-8000-000000000003', now()))),
  ('first', jsonb_build_array(
    pg_temp.item(1, 1, '19190000-0000-4000-8000-000000000001', now() + interval '1 second'),
    pg_temp.item(1, 1, '19190000-0000-4000-8000-000000000001', now() + interval '1 second')
  ));

set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('r_locked', public.sync_offline_attempts((select v from t where k = 'locked')));
insert into t values ('r_first', public.sync_offline_attempts((select v from t where k = 'first')));
insert into t values ('r_again', public.sync_offline_attempts((select v from t where k = 'first')));
reset role;

select is((select v -> 'results' -> 0 ->> 'reason' from t where k = 'r_locked'), 'chapter_locked', 'a step out of turn is refused');
select ok(not pg_temp.done(1, 3), 'and stays closed');

select is((select v -> 'results' -> 0 ->> 'outcome' from t where k = 'r_first'), 'accepted', 'a clean offline solve is accepted');
select is((select v -> 'results' -> 1 ->> 'outcome' from t where k = 'r_first'), 'duplicate', 'the same id twice in one call: once');
select is((select v -> 'results' ->> 0 from t where k = 'r_again')::jsonb ->> 'outcome', 'duplicate', 'sent again: duplicate');
select is(
  (select count(*)::int from public.puzzle_attempts where user_id = '19191919-1919-4019-8019-191919191919' and client_attempt_id = '19190000-0000-4000-8000-000000000001'),
  1, 'one attempt for the id'
);
select ok(pg_temp.done(1, 1), 'the tile opened');
select ok((pg_temp.attempt('19190000-0000-4000-8000-000000000001')).coins_earned > 0, 'coins, as online');
select is(
  (select sum(amount)::int from public.currency_ledger where attempt_id = (pg_temp.attempt('19190000-0000-4000-8000-000000000001')).id),
  (pg_temp.attempt('19190000-0000-4000-8000-000000000001')).coins_earned,
  'the ledger pays them once'
);
select is((pg_temp.attempt('19190000-0000-4000-8000-000000000001')).finished_at, now() + interval '1 second', 'the solve keeps its own time (day streak)');
select is(
  (pg_temp.attempt('19190000-0000-4000-8000-000000000001')).puzzle_id,
  (select puzzle_id from pg_temp.step(1, 1)),
  'with the reserved puzzle'
);
select is(
  (select count(*)::int from public.puzzle_attempts a
     where a.user_id = '19191919-1919-4019-8019-191919191919' and a.chapter_id = (select chapter_id from pg_temp.step(1, 1))),
  1, 'on the reserved attempt itself'
);
select is((select v -> 'results' -> 0 -> 'result' ->> 'chapter_completed' from t where k = 'r_first'), 'true', 'the result is the online save''s');
select ok((select v -> 'results' -> 0 -> 'result' ? 'day_streak' from t where k = 'r_first'), 'with the day streak');

-- Impossible speed: the tile opens, the rating moves, no coins.
insert into t values ('speed', jsonb_build_array(
  pg_temp.item(1, 2, '19190000-0000-4000-8000-000000000002', now() + interval '2 seconds',
    p_offsets => (select array(select g * 10 from generate_series(1, moves) g) from pg_temp.step(1, 2)),
    p_duration => (select moves * 10 + 650 from pg_temp.step(1, 2)))
));
set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('r_speed', public.sync_offline_attempts((select v from t where k = 'speed')));
reset role;

select is((select v -> 'results' -> 0 ->> 'issue' from t where k = 'r_speed'), 'speed', 'moves 10 ms apart: speed');
select ok(pg_temp.done(1, 2), 'the tile still opens');
select is((pg_temp.attempt('19190000-0000-4000-8000-000000000002')).coins_earned, 0, 'no coins');
select is(
  (select count(*)::int from public.currency_ledger where attempt_id = (pg_temp.attempt('19190000-0000-4000-8000-000000000002')).id),
  0, 'nothing in the ledger'
);
select isnt(
  (pg_temp.attempt('19190000-0000-4000-8000-000000000002')).rating_after,
  (pg_temp.attempt('19190000-0000-4000-8000-000000000002')).rating_before,
  'the rating still counts it'
);

-- The clock: ahead of the server, before the pack, before the last offline solve.
insert into t values
  ('ahead', jsonb_build_array(pg_temp.item(1, 3, '19190000-0000-4000-8000-000000000013', now() + interval '1 hour'))),
  ('before_pack', jsonb_build_array(pg_temp.item(1, 4, '19190000-0000-4000-8000-000000000004', now() - interval '1 hour'))),
  ('floor', jsonb_build_array(
    pg_temp.item(1, 5, '19190000-0000-4000-8000-000000000005', now() + interval '100 seconds'),
    pg_temp.item(1, 6, '19190000-0000-4000-8000-000000000006', now() - interval '30 seconds')
  ));
set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('r_ahead', public.sync_offline_attempts((select v from t where k = 'ahead')));
insert into t values ('r_before_pack', public.sync_offline_attempts((select v from t where k = 'before_pack')));
insert into t values ('r_floor', public.sync_offline_attempts((select v from t where k = 'floor')));
reset role;

select is((select v -> 'results' -> 0 ->> 'issue' from t where k = 'r_ahead'), 'clock', 'an hour ahead of the server: clock');
select is((pg_temp.attempt('19190000-0000-4000-8000-000000000013')).finished_at, now(), 'counted at the sync, not at the device''s time');
select ok(pg_temp.done(1, 3) and (pg_temp.attempt('19190000-0000-4000-8000-000000000013')).coins_earned = 0, 'tile open, no coins');
select is((select v -> 'results' -> 0 ->> 'issue' from t where k = 'r_before_pack'), 'clock', 'before the pack was downloaded: clock');
select is((select v -> 'results' -> 0 ->> 'issue' from t where k = 'r_floor'), null, 'within the tolerance (100 s ahead): fine');
select is((select v -> 'results' -> 1 ->> 'issue' from t where k = 'r_floor'), 'clock', 'before the last offline solve: clock');

-- The duration counts at most 10 minutes.
insert into t values ('long', jsonb_build_array(pg_temp.item(1, 7, '19190000-0000-4000-8000-000000000007', now() + interval '101 seconds', p_duration => 900000)));
set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('r_long', public.sync_offline_attempts((select v from t where k = 'long')));
reset role;

select is((select v -> 'results' -> 0 ->> 'issue' from t where k = 'r_long'), null, '15 minutes is not an issue');
select is((pg_temp.attempt('19190000-0000-4000-8000-000000000007')).duration_ms, 600000, 'it counts as 10 minutes');
select is((pg_temp.attempt('19190000-0000-4000-8000-000000000007')).client_duration_ms, 900000, 'the app''s figure is kept');

-- An abandon, then a solve of the same puzzle: the first try is rated and lost, the second opens the tile
-- and pays nothing (specs/035-title-bar).
insert into t values ('retry', jsonb_build_array(
  pg_temp.item(1, 8, '19190000-0000-4000-8000-000000000008', now() + interval '102 seconds',
    p_status => 'abandoned', p_duration => 6000, p_offsets => array[5000], p_correct => 0, p_wrong => 1),
  pg_temp.item(1, 8, '19190000-0000-4000-8000-000000000018', now() + interval '103 seconds')
));
set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('r_retry', public.sync_offline_attempts((select v from t where k = 'retry')));
reset role;

select is((pg_temp.attempt('19190000-0000-4000-8000-000000000008')).status, 'abandoned'::public.attempt_status, 'the abandon is saved');
select is((select v -> 'results' -> 1 -> 'result' ->> 'rated' from t where k = 'r_retry'), 'false', 'the second try is not rated');
select is((pg_temp.attempt('19190000-0000-4000-8000-000000000008')).brush_outcome, 'loss', 'giving up is a loss');
select ok(pg_temp.done(1, 8) and (pg_temp.attempt('19190000-0000-4000-8000-000000000018')).coins_earned = 0, 'the solve opens the tile, for no brushes');

-- Two devices, the same step: the first sync wins.
insert into t values
  ('device_a', jsonb_build_array(pg_temp.item(1, 9, '19190000-0000-4000-8000-0000000000a9', now() + interval '104 seconds'))),
  ('device_b', jsonb_build_array(pg_temp.item(1, 9, '19190000-0000-4000-8000-0000000000b9', now() + interval '105 seconds')));
set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('r_a', public.sync_offline_attempts((select v from t where k = 'device_a')));
insert into t values ('r_b', public.sync_offline_attempts((select v from t where k = 'device_b')));
reset role;

select is((select v -> 'results' -> 0 ->> 'outcome' from t where k = 'r_a'), 'accepted', 'device A first: accepted');
select is((select v -> 'results' -> 0 ->> 'reason' from t where k = 'r_b'), 'played_elsewhere', 'device B: played elsewhere');
select is(pg_temp.attempt('19190000-0000-4000-8000-0000000000b9'), null, 'nothing written for B');
select is((select v -> 'results' -> 0 -> 'result' ->> 'section_completed' from t where k = 'r_a'), 'true', 'the painting is complete');

-- Refused: a puzzle no pack gave, counters that do not fit the puzzle (nothing written).
insert into t values ('bad', jsonb_build_array(
  pg_temp.item(2, 1, '19190000-0000-4000-8000-000000000021', now() + interval '106 seconds',
    p_puzzle => (select id from public.puzzles where id <> (select puzzle_id from pg_temp.step(2, 1)) order by id limit 1)),
  pg_temp.item(2, 1, '19190000-0000-4000-8000-000000000022', now() + interval '106 seconds',
    p_correct => (select moves - 1 from pg_temp.step(2, 1)),
    p_offsets => (select array(select 3000 + g * 1000 from generate_series(1, moves - 1) g) from pg_temp.step(2, 1)),
    p_duration => (select 3000 + (moves - 1) * 1000 + 650 from pg_temp.step(2, 1)))
));
set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('r_bad', public.sync_offline_attempts((select v from t where k = 'bad')));
reset role;

select is((select v -> 'results' -> 0 ->> 'reason' from t where k = 'r_bad'), 'not_in_pack', 'another puzzle: not in the pack');
select is((select v -> 'results' -> 1 ->> 'reason' from t where k = 'r_bad'), 'invalid', 'a solve short of moves: invalid');
select ok(not pg_temp.done(2, 1), 'the step stays open');
select is(
  (select count(*)::int from public.puzzle_attempts a
     where a.user_id = '19191919-1919-4019-8019-191919191919' and a.chapter_id = (select chapter_id from pg_temp.step(2, 1)) and a.status = 'started'),
  1, 'its reservation is untouched'
);

-- At most as many solves per call as the last pack had steps.
update public.offline_packs set step_count = 1 where user_id = '19191919-1919-4019-8019-191919191919';
insert into t values ('limit', jsonb_build_array(
  pg_temp.item(2, 1, '19190000-0000-4000-8000-000000000031', now() + interval '107 seconds'),
  pg_temp.item(2, 2, '19190000-0000-4000-8000-000000000032', now() + interval '108 seconds')
));
set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('r_limit', public.sync_offline_attempts((select v from t where k = 'limit')));
reset role;

select is((select v -> 'results' -> 0 ->> 'outcome' from t where k = 'r_limit'), 'accepted', 'the first solve fits');
select is((select v -> 'results' -> 1 ->> 'reason' from t where k = 'r_limit'), 'sync_limit', 'the next waits for another call');
select ok(not pg_temp.done(2, 2), 'and is not written');

set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
insert into t values ('r_limit_next', public.sync_offline_attempts((select v from t where k = 'limit')));
reset role;
select is((select v -> 'results' -> 1 ->> 'outcome' from t where k = 'r_limit_next'), 'accepted', 'the next call takes it');

-- Errors and grants.
set local role authenticated;
set local request.jwt.claims = '{"sub": "19191919-1919-4019-8019-191919191919", "role": "authenticated"}';
select throws_ok($$ select public.sync_offline_attempts('{}'::jsonb) $$, '22023', 'invalid_arguments', 'not an array');
reset role;
set local role anon;
select throws_ok($$ select public.get_offline_pack() $$, '42501', null, 'anon cannot get a pack');
select throws_ok($$ select public.sync_offline_attempts('[]'::jsonb) $$, '42501', null, 'anon cannot sync');
reset role;
set local role authenticated;
select throws_ok($$ select * from public.app_config $$, '42501', null, 'the app cannot read app_config');
select throws_ok($$ select * from public.offline_packs $$, '42501', null, 'the app cannot read packs');
reset role;

select * from finish();
rollback;
