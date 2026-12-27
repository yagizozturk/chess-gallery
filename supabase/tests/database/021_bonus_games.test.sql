-- Bonus games (specs/034-bonus-games).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role) values
  ('21212121-2121-4021-8021-212121212121', 'bonus@test.local', 'authenticated', 'authenticated'),
  ('21212121-2121-4021-8021-212121212122', 'other@test.local', 'authenticated', 'authenticated');

create function pg_temp.first_chapter(p_order int) returns uuid language sql as $$
  select c.id from public.chapters c join public.sections s on s.id = c.section_id
  where s.order_index = 1 and c.order_index = p_order
$$;
create function pg_temp.solve(p_chapter uuid) returns jsonb language plpgsql as $$
declare
  v record;
  n int;
begin
  select * into v from public.start_puzzle_attempt(p_chapter);
  n := (array_length(regexp_split_to_array(v.moves, ' '), 1) + 1) / 2;
  return public.save_puzzle_attempt(v.attempt_id, 'completed', 0, n, 0, 0, n);
end;
$$;
create function pg_temp.as_player(p_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

-- Content of our own: the map's bonuses give way (all rolled back at the end).
delete from public.bonus_placements;
update public.bonus_games set is_active = false;

insert into public.move_sequences (id, start_fen, setup_move, moves) values
  ('21000000-0000-4000-8000-000000000001', '6k1/p4ppp/8/8/8/8/8/3RR1K1 b - - 0 1', 'a7a6', 'e1e8');
insert into public.bonus_games (id, type, source_key, move_sequence_id, start_fen, answer_squares, time_limit_seconds, title_en, title_tr, description_en, description_tr) values
  ('21000000-0000-4000-8000-000000000011', 'check_bombs', 'test:bombs', null, '6k1/p4ppp/8/8/8/8/8/3RR1K1 w - - 0 1', '{d8,e8}', 45, 'Bombs', 'Bombalar', 'd', 'd'),
  ('21000000-0000-4000-8000-000000000012', 'find_blunder', 'test:blunder', '21000000-0000-4000-8000-000000000001', '6k1/5ppp/p7/8/8/8/8/3RR1K1 w - - 0 1', '{a6}', null, 'Blunder', 'Hata', 'd', 'd'),
  ('21000000-0000-4000-8000-000000000013', 'finish_like_master', 'test:finish', '21000000-0000-4000-8000-000000000001', '6k1/p4ppp/8/8/8/8/8/3RR1K1 b - - 0 1', '{}', null, 'Finish', 'Bitir', 'd', 'd');
insert into public.bonus_placements (id, section_id, after_step, kind, game_id)
select v.id::uuid, s.id, v.step, v.kind::public.bonus_placement_kind, v.game::uuid
from public.sections s, (values
  ('21000000-0000-4000-8000-0000000000a1', 1, 'chest', '21000000-0000-4000-8000-000000000011'),
  ('21000000-0000-4000-8000-0000000000a2', 2, 'chest', '21000000-0000-4000-8000-000000000012'),
  ('21000000-0000-4000-8000-0000000000a3', 3, 'wheel', null),
  ('21000000-0000-4000-8000-0000000000a4', 4, 'wheel', null),
  ('21000000-0000-4000-8000-0000000000a5', 5, 'wheel', null),
  ('21000000-0000-4000-8000-0000000000a6', 6, 'chest', '21000000-0000-4000-8000-000000000013'),
  ('21000000-0000-4000-8000-0000000000a7', 8, 'chest', '21000000-0000-4000-8000-000000000011')
) as v (id, step, kind, game)
where s.order_index = 1;

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

-- Access: nothing but the RPCs.
select ok(
  (select bool_and(c.relrowsecurity) from pg_class c where c.oid in (
    'public.bonus_games'::regclass, 'public.bonus_placements'::regclass, 'public.player_bonus_spins'::regclass,
    'public.bonus_attempts'::regclass, 'public.player_bonus_rewards'::regclass, 'public.player_boosts'::regclass)),
  'RLS is on for every bonus table'
);

set local role authenticated;
select pg_temp.as_player('21212121-2121-4021-8021-212121212121');
select public.complete_onboarding('medium');

select throws_ok('select answer_squares from public.bonus_games', '42501', null, 'a player cannot read the games');
select throws_ok('select * from public.bonus_placements', '42501', null, 'nor the placements');
select throws_ok('select * from public.bonus_attempts', '42501', null, 'nor the attempts');
select throws_ok('select * from public.player_boosts', '42501', null, 'nor the boosts');
select throws_ok($$insert into public.player_bonus_rewards (user_id, placement_id, game_type, coins) values ('21212121-2121-4021-8021-212121212121', '21000000-0000-4000-8000-0000000000a1', 'check_bombs', 999)$$, '42501', null, 'nor write a reward');

-- Locked until its step is solved.
select throws_ok($$select public.get_bonus('21000000-0000-4000-8000-0000000000a1')$$, '55000', 'bonus_locked', 'a bonus is locked before its step');
select throws_ok($$select public.start_bonus_game('21000000-0000-4000-8000-0000000000a1')$$, '55000', 'bonus_locked', 'and cannot be started');
select throws_ok($$select public.spin_bonus_wheel('21000000-0000-4000-8000-0000000000a3')$$, '55000', 'bonus_locked', 'nor spun');

do $$ begin for i in 1..6 loop perform pg_temp.solve(pg_temp.first_chapter(i)); end loop; end $$;

insert into t values ('journey', public.get_journey('en'));
select is(
  (select jsonb_agg(b -> 'status') from t, jsonb_array_elements(v -> 'sections' -> 0 -> 'bonuses') b where k = 'journey'),
  '["open","open","open","open","open","open","locked"]'::jsonb, 'the map: open after their steps, the last one locked'
);
select ok((select v::text !~ 'answer|find_blunder|check_bombs' from t where k = 'journey'), 'the map tells no game and no answer');
select is((select v -> 'boost' from t where k = 'journey'), 'null'::jsonb, 'no x2 yet');

reset role;
-- What must not change from here on.
create temp table before as
  select (select to_jsonb(r) from public.player_ratings r where r.user_id = '21212121-2121-4021-8021-212121212121') as rating,
    (select to_jsonb(s) from public.player_streaks s where s.user_id = '21212121-2121-4021-8021-212121212121') as streak,
    (select count(*) from public.player_progress p where p.user_id = '21212121-2121-4021-8021-212121212121') as progress,
    (select count(*) from public.puzzle_attempts a where a.user_id = '21212121-2121-4021-8021-212121212121') as attempts;
create function pg_temp.coins(p_reason text) returns int language sql security definer as $$
  select coalesce(sum(amount), 0)::int from public.currency_ledger
  where user_id = '21212121-2121-4021-8021-212121212121' and reason::text = p_reason
$$;
set local role authenticated;

-- ---- check_bombs --------------------------------------------------------------------------------
insert into t values ('bombs_info', public.get_bonus('21000000-0000-4000-8000-0000000000a1', 'tr'));
select is((select v -> 'game' ->> 'title' from t where k = 'bombs_info'), 'Bombalar', 'the title in the player''s language');
select ok((select v::text !~ '"d8"|start_fen|answer' from t where k = 'bombs_info'), 'the info has no position and no answer');
select is((select (v -> 'reward' ->> 'coins')::int from t where k = 'bombs_info'), 25, 'a chest is worth 25');

insert into t values ('bombs_1', public.start_bonus_game('21000000-0000-4000-8000-0000000000a1'));
select ok((select v::text !~ 'answer|"d8"|"e8"' from t where k = 'bombs_1'), 'start sends no answer squares');
select is((select (v ->> 'time_limit_seconds')::int from t where k = 'bombs_1'), 45, 'start sends the time limit');

insert into t select 'bombs_miss', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{d8}') from t where k = 'bombs_1';
select is((select v ->> 'status' from t where k = 'bombs_miss'), 'lost', 'a missed square loses');
select ok((select v::text !~ '"e8"' from t where k = 'bombs_miss'), 'a loss does not give the missed square away');

insert into t values ('bombs_2', public.start_bonus_game('21000000-0000-4000-8000-0000000000a1'));
insert into t select 'bombs_wrong', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{a1,b1,d8,c1,e8}') from t where k = 'bombs_2';
select is((select v ->> 'status' from t where k = 'bombs_wrong'), 'lost', 'three wrong squares lose, whatever else is right');

insert into t values ('bombs_3', public.start_bonus_game('21000000-0000-4000-8000-0000000000a1'));
reset role;
update public.bonus_attempts set started_at = now() - interval '51 seconds' where id = (select (v ->> 'attempt_id')::uuid from t where k = 'bombs_3');
set local role authenticated;
insert into t select 'bombs_late', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{d8,e8}') from t where k = 'bombs_3';
select is((select v ->> 'status' from t where k = 'bombs_late'), 'lost', 'too late loses');
select is(pg_temp.coins('bonus'), 0, 'nothing paid so far');

insert into t values ('bombs_4', public.start_bonus_game('21000000-0000-4000-8000-0000000000a1'));
insert into t select 'bombs_won', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{d8,a1,b1,d8,e8}') from t where k = 'bombs_4';
select is((select v ->> 'status' from t where k = 'bombs_won'), 'won', 'every square with two mistakes wins');
select is((select (v -> 'reward' ->> 'coins')::int from t where k = 'bombs_won'), 25, 'the first win pays 25');
select is((select v -> 'reward' -> 'achievements' from t where k = 'bombs_won'), '["bonus_check_bombs_1"]'::jsonb, 'and gives the first-win badge');
select is(pg_temp.coins('bonus'), 25, 'the ledger has it');

insert into t select 'bombs_twice', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{d8,e8}') from t where k = 'bombs_4';
select is((select v from t where k = 'bombs_twice'), (select v from t where k = 'bombs_won'), 'the same answer sent twice gets the same result');
select is(pg_temp.coins('bonus'), 25, 'and pays once');

insert into t values ('bombs_5', public.start_bonus_game('21000000-0000-4000-8000-0000000000a1'));
insert into t select 'bombs_again', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{d8,e8}') from t where k = 'bombs_5';
select is((select v ->> 'status' from t where k = 'bombs_again'), 'won', 'it can be won again');
select is((select v -> 'reward' from t where k = 'bombs_again'), 'null'::jsonb, 'without a reward');
select is(pg_temp.coins('bonus'), 25, 'still paid once');

-- ---- find_blunder -------------------------------------------------------------------------------
insert into t values ('blunder_1', public.start_bonus_game('21000000-0000-4000-8000-0000000000a2'));
select ok((select v::text !~ 'answer|e1e8|a7a6|"a6"' from t where k = 'blunder_1'), 'start gives neither the blunder nor the line');
select is((select v -> 'puzzle' from t where k = 'blunder_1'), 'null'::jsonb, 'and no puzzle');
insert into t select 'blunder_w1', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{g8}') from t where k = 'blunder_1';
select is((select v ->> 'status' from t where k = 'blunder_w1'), 'started', 'one wrong guess: one left');
select is((select v -> 'solution' from t where k = 'blunder_w1'), 'null'::jsonb, 'no solution yet');
insert into t select 'blunder_same', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{g8}') from t where k = 'blunder_1';
select is((select v ->> 'status' from t where k = 'blunder_same'), 'started', 'the same guess sent again costs nothing');
insert into t select 'blunder_w2', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{f7}') from t where k = 'blunder_1';
select is((select v ->> 'status' from t where k = 'blunder_w2'), 'lost', 'two wrong guesses lose');
select is((select v -> 'solution' from t where k = 'blunder_w2'), '{"square": "a6", "moves": "e1e8"}'::jsonb, 'then the blunder and its punishment');
insert into t values ('blunder_2', public.start_bonus_game('21000000-0000-4000-8000-0000000000a2'));
insert into t select 'blunder_won', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{a6}') from t where k = 'blunder_2';
select is((select v ->> 'status' from t where k = 'blunder_won'), 'won', 'the loser may try again and win');

-- ---- Another player's try -----------------------------------------------------------------------
select pg_temp.as_player('21212121-2121-4021-8021-212121212122');
select throws_ok(
  format('select public.submit_bonus_answer(%L, ''{a6}'')', (select v ->> 'attempt_id' from t where k = 'blunder_2')),
  'P0002', 'attempt_not_found', 'another player''s try is not found'
);
select pg_temp.as_player('21212121-2121-4021-8021-212121212121');

-- ---- The wheel ----------------------------------------------------------------------------------
select throws_ok($$select public.start_bonus_game('21000000-0000-4000-8000-0000000000a3')$$, '55000', 'bonus_not_spun', 'a wheel is spun before it is played');
select throws_ok($$select public.spin_bonus_wheel('21000000-0000-4000-8000-0000000000a1')$$, '55000', 'bonus_not_a_wheel', 'a chest is not spun');
select is(public.get_bonus('21000000-0000-4000-8000-0000000000a3') -> 'game', 'null'::jsonb, 'no game before the spin');

reset role;
update public.app_config set value = '0' where key in ('bonus_wheel_weight_find_blunder', 'bonus_wheel_weight_finish_like_master');
set local role authenticated;
insert into t values ('spin_1', public.spin_bonus_wheel('21000000-0000-4000-8000-0000000000a3'));
select is((select v -> 'game' ->> 'type' from t where k = 'spin_1'), 'check_bombs', 'a weight of 0 is never drawn');
select ok((select v::text !~ 'start_fen|answer|"d8"' from t where k = 'spin_1'), 'the spin sends no position');

reset role;
update public.app_config set value = '0' where key = 'bonus_wheel_weight_check_bombs';
update public.app_config set value = '1' where key = 'bonus_wheel_weight_finish_like_master';
set local role authenticated;
select is(public.spin_bonus_wheel('21000000-0000-4000-8000-0000000000a3') -> 'game' ->> 'type', 'check_bombs', 'a second spin gives the first game');
select is(public.get_bonus('21000000-0000-4000-8000-0000000000a3') -> 'game' ->> 'type', 'check_bombs', 'and so does opening it again');

insert into t values ('wheel_1', public.start_bonus_game('21000000-0000-4000-8000-0000000000a3'));
insert into t select 'wheel_won', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{d8,e8}') from t where k = 'wheel_1';
select is((select (v -> 'reward' ->> 'coins')::int from t where k = 'wheel_won'), 15, 'a wheel is worth 15');
select is((select (v -> 'reward' ->> 'boost_minutes')::int from t where k = 'wheel_won'), 15, 'and 15 minutes of x2');
select is(pg_temp.coins('bonus'), 65, '25 + 25 + 15: the bonus itself is not doubled');
select is(
  (select (public.get_journey('en') -> 'boost' ->> 'ends_at')::timestamptz), now() + interval '15 minutes', 'the map has the x2''s end'
);

-- A puzzle game's counters.
select is(public.spin_bonus_wheel('21000000-0000-4000-8000-0000000000a4') -> 'game' ->> 'type', 'finish_like_master', 'the second wheel');
insert into t values ('wheel_2', public.start_bonus_game('21000000-0000-4000-8000-0000000000a4'));
select is((select v -> 'puzzle' ->> 'moves' from t where k = 'wheel_2'), 'e1e8', 'a puzzle game comes with its line');
select throws_ok(
  format('select public.submit_bonus_answer(%L, null, 0, 0, 0)', (select v ->> 'attempt_id' from t where k = 'wheel_2')),
  '22023', 'invalid_attempt_counters', 'unsolved, it is not a win'
);
insert into t select 'wheel_2_won', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, null, 1, 2, 1) from t where k = 'wheel_2';
select is((select v ->> 'status' from t where k = 'wheel_2_won'), 'won', 'solved, with mistakes and a hint too');
select is((select (v -> 'reward' ->> 'coins')::int from t where k = 'wheel_2_won'), 12, 'its hint takes 3 off the 15');
select is(
  (select (public.get_journey('en') -> 'boost' ->> 'ends_at')::timestamptz), now() + interval '30 minutes', 'a second x2 adds its time'
);

select isnt(public.spin_bonus_wheel('21000000-0000-4000-8000-0000000000a5') -> 'game', 'null'::jsonb, 'the third wheel');
insert into t values ('wheel_3', public.start_bonus_game('21000000-0000-4000-8000-0000000000a5'));
insert into t select 'wheel_3_won', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, null, 1, 0, 0) from t where k = 'wheel_3';
select is(
  (select (public.get_journey('en') -> 'boost' ->> 'ends_at')::timestamptz), now() + interval '30 minutes', 'at most 30 minutes are stored up'
);
select is((select (public.get_journey('en') -> 'boost' ->> 'multiplier')::int), 2, 'and it stays x2');

-- ---- Rating, streak and progress did not move ---------------------------------------------------
reset role;
select is((select to_jsonb(r) from public.player_ratings r where r.user_id = '21212121-2121-4021-8021-212121212121'), (select rating from before), 'the rating did not change');
select is((select to_jsonb(s) from public.player_streaks s where s.user_id = '21212121-2121-4021-8021-212121212121'), (select streak from before), 'nor the clean streak');
select is((select count(*) from public.player_progress p where p.user_id = '21212121-2121-4021-8021-212121212121'), (select progress from before), 'nor the map');
select is((select count(*) from public.puzzle_attempts a where a.user_id = '21212121-2121-4021-8021-212121212121'), (select attempts from before), 'nor the puzzle attempts');

-- ---- The x2 on a puzzle -------------------------------------------------------------------------
-- The last ledger row of a reason says what a save paid.
create function pg_temp.last_coins(p_reason text) returns int language sql security definer as $$
  select amount from public.currency_ledger
  where user_id = '21212121-2121-4021-8021-212121212121' and reason::text = p_reason order by id desc limit 1
$$;
set local role authenticated;
insert into t values ('doubled', pg_temp.solve(pg_temp.first_chapter(7)));
select is((select (v -> 'coins' ->> 'multiplier')::int from t where k = 'doubled'), 2, 'a solve during the x2 says so');
select is(
  (select (v -> 'coins' ->> 'puzzle')::int from t where k = 'doubled'),
  (select 2 * (v -> 'coins' -> 'breakdown' ->> 'coins')::int from t where k = 'doubled'), 'its puzzle coins are doubled'
);
select is(pg_temp.last_coins('puzzle'), (select (v -> 'coins' ->> 'puzzle')::int from t where k = 'doubled'), 'in the ledger too');

-- An offline solve is not.
insert into t values ('pack', public.get_offline_pack());
insert into t select 'synced', public.sync_offline_attempts(jsonb_build_array(jsonb_build_object(
  'client_attempt_id', gen_random_uuid(), 'pack_id', v ->> 'pack_id',
  'chapter_id', s ->> 'chapter_id', 'puzzle_id', s -> 'puzzle' ->> 'puzzle_id',
  'status', 'completed', 'duration_ms', 60000, 'finished_at', now(),
  'move_offsets_ms', (select jsonb_agg(i * 1000 + 55000 - n * 1000) from generate_series(1, n) i),
  'correct_move_count', n, 'wrong_move_count', 0, 'hint_count', 0, 'max_correct_streak', n
)))
from t, lateral (select v -> 'steps' -> 0 as s) a,
  lateral (select (array_length(regexp_split_to_array(s -> 'puzzle' ->> 'moves', ' '), 1) + 1) / 2 as n) b
where k = 'pack';
select is((select v -> 'results' -> 0 ->> 'outcome' from t where k = 'synced'), 'accepted', 'an offline solve is accepted');
select is((select v -> 'results' -> 0 -> 'result' -> 'coins' ->> 'multiplier' from t where k = 'synced'), '1', 'and not doubled');
select is(
  (select v -> 'results' -> 0 -> 'result' -> 'coins' ->> 'puzzle' from t where k = 'synced'),
  (select v -> 'results' -> 0 -> 'result' -> 'coins' -> 'breakdown' ->> 'coins' from t where k = 'synced'), 'its coins are the plain ones'
);

-- Over, it is over.
reset role;
update public.player_boosts set ends_at = now() - interval '1 second' where user_id = '21212121-2121-4021-8021-212121212121';
set local role authenticated;
insert into t values ('plain', pg_temp.solve(pg_temp.first_chapter(9)));
select is((select (v -> 'coins' ->> 'multiplier')::int from t where k = 'plain'), 1, 'after its end nothing is doubled');
select is((select (v -> 'coins' ->> 'final_bonus')::int from t where k = 'plain'), 50, 'the final bonus is as before');
select is(public.get_journey('en') -> 'boost', 'null'::jsonb, 'and the map shows no x2');

-- ---- The 10th win -------------------------------------------------------------------------------
reset role;
insert into public.bonus_placements (section_id, after_step, kind, game_id)
select s.id, n, 'chest', '21000000-0000-4000-8000-000000000011' from public.sections s, generate_series(1, 7) n where s.order_index = 2;
insert into public.player_bonus_rewards (user_id, placement_id, game_type, coins)
select '21212121-2121-4021-8021-212121212121', b.id, 'check_bombs', 0
from public.bonus_placements b join public.sections s on s.id = b.section_id where s.order_index = 2;
select is(
  (select count(*)::int from public.player_bonus_rewards where user_id = '21212121-2121-4021-8021-212121212121' and game_type = 'check_bombs'),
  9, 'nine check_bombs won'
);
set local role authenticated;
insert into t values ('tenth', public.start_bonus_game('21000000-0000-4000-8000-0000000000a7'));
insert into t select 'tenth_won', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, '{e8,d8}') from t where k = 'tenth';
select is((select v -> 'reward' -> 'achievements' from t where k = 'tenth_won'), '["bonus_check_bombs_10"]'::jsonb, 'the 10th win gives its badge');

-- ---- Hints of a puzzle game (another player, the chests of steps 1 and 2) ------------------------
reset role;
insert into public.bonus_games (id, type, source_key, move_sequence_id, start_fen, title_en, title_tr, description_en, description_tr, white_player, black_player, year) values
  ('21000000-0000-4000-8000-000000000014', 'famous_game', 'test:famous', '21000000-0000-4000-8000-000000000001', '6k1/p4ppp/8/8/8/8/8/3RR1K1 b - - 0 1', 'Famous', 'Ünlü', 'd', 'd', 'White', 'Black', 1900);
update public.bonus_placements set game_id = '21000000-0000-4000-8000-000000000014'
where id in ('21000000-0000-4000-8000-0000000000a1', '21000000-0000-4000-8000-0000000000a2');
set local role authenticated;
select pg_temp.as_player('21212121-2121-4021-8021-212121212122');
select public.complete_onboarding('medium');
do $$ begin for i in 1..2 loop perform pg_temp.solve(pg_temp.first_chapter(i)); end loop; end $$;
select is(
  public.get_bonus('21000000-0000-4000-8000-0000000000a1') -> 'reward', '{"coins": 25, "boost_minutes": 0, "multiplier": 2, "hint_cost": 3, "min_coins": 5}'::jsonb,
  'the player is told what a hint costs'
);
insert into t values ('famous_1', public.start_bonus_game('21000000-0000-4000-8000-0000000000a1'));
select throws_ok(
  format('select public.submit_bonus_answer(%L, null, 1, 0, 3)', (select v ->> 'attempt_id' from t where k = 'famous_1')),
  '22023', 'invalid_attempt_counters', 'two hints a move at the most'
);
insert into t select 'famous_1_won', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, null, 1, 0, 2) from t where k = 'famous_1';
select is((select (v -> 'reward' ->> 'coins')::int from t where k = 'famous_1_won'), 19, 'each hint takes 3 off');

reset role;
update public.app_config set value = '22' where key = 'bonus_min_coins';
set local role authenticated;
insert into t values ('famous_2', public.start_bonus_game('21000000-0000-4000-8000-0000000000a2'));
insert into t select 'famous_2_won', public.submit_bonus_answer((v ->> 'attempt_id')::uuid, null, 1, 0, 2) from t where k = 'famous_2';
select is((select (v -> 'reward' ->> 'coins')::int from t where k = 'famous_2_won'), 22, 'but never below the floor');

reset role;
select * from finish();
rollback;
