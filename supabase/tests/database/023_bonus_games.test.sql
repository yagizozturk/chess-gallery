-- Bonus games (specs/036-bonus-games): the wheels, their four games, the reward and the x2.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
select ('23230000-0000-4000-8000-00000000000' || n)::uuid, 'bonus' || n || '@test.local', 'authenticated', 'authenticated' from generate_series(1, 5) n;

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

create function pg_temp.as_user(p_n int) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', '23230000-0000-4000-8000-00000000000' || p_n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.uid() returns uuid language sql as $$ select (current_setting('request.jwt.claims')::jsonb ->> 'sub')::uuid $$;
create function pg_temp.chapter(p_section int, p_order int) returns uuid language sql as $$
  select c.id from public.chapters c join public.sections s on s.id = c.section_id
  where s.order_index = p_section and c.order_index = p_order;
$$;
create function pg_temp.total() returns int language sql security definer as $$
  select coalesce(sum(amount), 0)::int from public.currency_ledger where user_id = pg_temp.uid();
$$;
create function pg_temp.bonus_coins() returns int language sql security definer as $$
  select coalesce(sum(amount), 0)::int from public.currency_ledger where user_id = pg_temp.uid() and reason = 'bonus';
$$;
-- Minutes of x2 left.
create function pg_temp.boost_left() returns int language sql security definer as $$
  select coalesce((select round(extract(epoch from ends_at - now()) / 60)::int from public.player_boosts where user_id = pg_temp.uid()), 0);
$$;
-- Solves a step as the app does (p_old: as version 1.0 does, without p_brush_rules).
create function pg_temp.solve(p_section int, p_order int, p_hints int default 0, p_old boolean default false) returns jsonb language plpgsql as $$
declare
  v record;
  n int;
begin
  select * into v from public.start_puzzle_attempt(pg_temp.chapter(p_section, p_order));
  n := (array_length(regexp_split_to_array(v.moves, ' '), 1) + 1) / 2;
  if p_old then
    return public.save_puzzle_attempt(p_attempt_id => v.attempt_id, p_status => 'completed', p_client_duration_ms => 0, p_correct_move_count => n,
      p_wrong_move_count => 0, p_hint_count => p_hints, p_max_correct_streak => n);
  end if;
  return public.save_puzzle_attempt(p_attempt_id => v.attempt_id, p_status => 'completed', p_client_duration_ms => 0, p_correct_move_count => n,
    p_wrong_move_count => 0, p_hint_count => p_hints, p_max_correct_streak => n, p_brush_rules => true);
end;
$$;
create function pg_temp.keep(p_key text, p_value jsonb) returns void language sql as $$
  insert into t values (p_key, p_value) on conflict (k) do update set v = excluded.v;
$$;
create function pg_temp.val(p_key text, variadic p_path text[]) returns text language sql as $$ select v #>> p_path from t where k = p_key $$;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select (v ->> 'attempt_id')::uuid from t where k = p_key $$;
create function pg_temp.wheel(p_n int) returns uuid language sql as $$ select ('23000000-0000-4000-8000-0000000000a' || p_n)::uuid $$;
-- Puts a game under a wheel, as if the spin had drawn it.
create function pg_temp.deal(p_wheel int, p_game text) returns void language sql security definer as $$
  insert into public.player_wheels (user_id, wheel_id, game_id)
  select pg_temp.uid(), pg_temp.wheel(p_wheel), g.id from public.bonus_games g where g.source_key = p_game;
$$;
create function pg_temp.dealt(p_wheel int) returns text language sql security definer as $$
  select g.source_key from public.player_wheels pw join public.bonus_games g on g.id = pw.game_id
  where pw.user_id = pg_temp.uid() and pw.wheel_id = pg_temp.wheel(p_wheel);
$$;
create function pg_temp.set_rating(p_rating int) returns void language sql security definer as $$
  update public.player_ratings set rating = p_rating where user_id = pg_temp.uid();
$$;
create function pg_temp.late(p_attempt uuid, p_seconds int) returns void language sql security definer as $$
  update public.bonus_attempts set started_at = now() - make_interval(secs => p_seconds) where id = p_attempt;
$$;

-- Content of our own (rolled back at the end). The game of the test: 1. e4 e5 2. Nf3 Nc6 3. Bb5, the player from 2. Nf3.
delete from public.bonus_wheels;
update public.bonus_games set is_active = false;
insert into public.bonus_games (type, source_key, start_fen, answer_squares, moves, first_ply, details) values
  ('check_bombs', 't:b1', '6k1/p4ppp/8/8/8/8/8/3RR1K1 w - - 0 1', '{d8,e8}', '{}', null, '{}'),
  ('check_bombs', 't:b2', '6k1/p4ppp/8/8/8/8/8/3RR1K1 w - - 0 1', '{d8,e8}', '{}', null, '{}'),
  ('check_bombs', 't:b3', '6k1/p4ppp/8/8/8/8/8/3RR1K1 w - - 0 1', '{d8,e8}', '{}', null, '{}'),
  ('find_blunder', 't:f1', '6k1/5ppp/p7/8/8/8/8/3RR1K1 w - - 0 1', '{a6}', '{e1e8}', null, '{}'),
  ('find_blunder', 't:f2', '6k1/5ppp/p7/8/8/8/8/3RR1K1 w - - 0 1', '{a6}', '{e1e8}', null, '{}'),
  ('famous_game', 't:g1', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', '{}', '{e2e4,e7e5,g1f3,b8c6,f1b5}', 2,
    '{"title":"Title","description":"About it.","white":"White Player","black":"Black Player","white_short":"White","black_short":"Black","year":null,"event":null}'),
  ('opening', 't:o1', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', '{}', '{e2e4,e7e5,g1f3,b8c6,f1c4}', 0,
    '{"name":"Test Opening","comments":["a","b","c","d","e"]}');
-- As if 3. Ba6 mated as well as 3. Bb5.
update public.bonus_games set other_mates = '{f1a6}' where source_key = 't:g1';
insert into public.bonus_wheels (id, section_id, after_step)
select pg_temp.wheel(n), s.id, n from public.sections s, generate_series(1, 8) n where s.order_index = 1;

-- -----------------------------------------------------------------------------
-- 1. Access
-- -----------------------------------------------------------------------------
select ok((select bool_and(c.relrowsecurity) from pg_class c where c.oid in (
  'public.bonus_games'::regclass, 'public.bonus_wheels'::regclass, 'public.player_wheels'::regclass,
  'public.bonus_attempts'::regclass, 'public.player_boosts'::regclass)), 'RLS is on for every bonus table');

set local role authenticated;
select pg_temp.as_user(1);
select public.complete_onboarding('medium');
select throws_ok('select answer_squares, moves from public.bonus_games', '42501', null, 'a player cannot read the answers');
select throws_ok('select * from public.bonus_wheels', '42501', null, 'nor the wheels');
select throws_ok('select * from public.player_wheels', '42501', null, 'nor what the wheels drew');
select throws_ok('select * from public.bonus_attempts', '42501', null, 'nor the attempts');
select throws_ok($$insert into public.player_boosts values (pg_temp.uid(), 10, now() + interval '1 year')$$, '42501', null, 'nor give themselves an x2');

-- -----------------------------------------------------------------------------
-- 2. The wheel: locked, open, spun once
-- -----------------------------------------------------------------------------
select throws_ok($$select public.get_bonus(pg_temp.wheel(1))$$, '55000', 'wheel_locked', 'locked before its step');
select throws_ok($$select public.spin_bonus_wheel(pg_temp.wheel(1))$$, '55000', 'wheel_locked', 'and cannot be spun');
select throws_ok($$select public.start_bonus_game(pg_temp.wheel(1))$$, '55000', 'wheel_locked', 'nor played');
select throws_ok($$select public.get_bonus(gen_random_uuid())$$, 'P0002', 'wheel_not_found', 'an unknown wheel');

do $$ begin perform pg_temp.solve(1, 1); perform pg_temp.solve(1, 2); end $$;
select pg_temp.keep('journey', public.get_journey('en'));
select is(
  (select jsonb_agg(w -> 'status') from t, jsonb_array_elements(v -> 'sections' -> 0 -> 'wheels') w where k = 'journey'),
  '["open","open","locked","locked","locked","locked","locked","locked"]'::jsonb, 'the map: a wheel opens with its step');
select is((select v -> 'boost' from t where k = 'journey'), 'null'::jsonb, 'no x2 yet');
select ok((select v::text !~ 't:|check_bombs|find_blunder' from t where k = 'journey'), 'the map tells no game');

select is(public.get_bonus(pg_temp.wheel(1)) -> 'game', 'null'::jsonb, 'no game before the spin');
select throws_ok($$select public.start_bonus_game(pg_temp.wheel(1))$$, '55000', 'wheel_not_spun', 'a wheel is spun before it is played');
select pg_temp.keep('spin', public.spin_bonus_wheel(pg_temp.wheel(1)));
select ok(pg_temp.val('spin', 'game', 'type') is not null, 'the spin draws a game');
select is((select count(distinct public.spin_bonus_wheel(pg_temp.wheel(1)) #>> '{game,type}')::int from generate_series(1, 20)), 1, 'spun again: the same game');
select is(public.get_bonus(pg_temp.wheel(1)) #>> '{game,type}', pg_temp.val('spin', 'game', 'type'), 'and the same when they come back');
select ok(not (select v ? 'start_fen' or v::text ~ 'answer|"comments"|"moves"' from t where k = 'spin'), 'the info gives no position and no answer');

-- -----------------------------------------------------------------------------
-- 3. The draw
-- -----------------------------------------------------------------------------
reset role;
create function pg_temp.drawn_type() returns text language sql as $$
  select g.type::text from private.draw_bonus_game('23230000-0000-4000-8000-000000000002') d (id) join public.bonus_games g on g.id = d.id;
$$;
insert into public.profiles (id) values ('23230000-0000-4000-8000-000000000002') on conflict do nothing;
select results_eq($$select distinct pg_temp.drawn_type() from generate_series(1, 300) order by 1$$,
  array['check_bombs', 'famous_game', 'find_blunder', 'opening'], 'every type comes out');
update public.app_config set value = jsonb_set(value, '{weights}', '{"check_bombs":0,"find_blunder":1,"famous_game":0,"opening":0}') where key = 'bonus_rules';
select results_eq($$select distinct pg_temp.drawn_type() from generate_series(1, 50)$$, array['find_blunder'], 'a type of weight 0 never does');
update public.app_config set value = jsonb_set(value, '{weights}', '{"check_bombs":1,"find_blunder":1,"famous_game":1,"opening":1}') where key = 'bonus_rules';
update public.bonus_games set is_active = false where source_key = 't:o1';
select ok(not exists (select 1 from generate_series(1, 100) where pg_temp.drawn_type() = 'opening'), 'nor a type without an active game');
update public.bonus_games set is_active = true where source_key = 't:o1';

-- Player 2 has won the only famous game and the only opening, and met one position.
insert into public.player_wheels (user_id, wheel_id, game_id, won_at)
select '23230000-0000-4000-8000-000000000002', pg_temp.wheel(n), g.id, now()
from (values (1, 't:g1'), (2, 't:o1')) v (n, k) join public.bonus_games g on g.source_key = v.k;
insert into public.bonus_attempts (user_id, wheel_id, game_id, status, started_at, finished_at)
select '23230000-0000-4000-8000-000000000002', pg_temp.wheel(n), g.id, s::public.bonus_attempt_status, now() - interval '1 day', now()
from (values (1, 't:g1', 'won'), (2, 't:o1', 'won'), (3, 't:b1', 'lost')) v (n, k, s) join public.bonus_games g on g.source_key = v.k;
select results_eq($$select distinct pg_temp.drawn_type() from generate_series(1, 200) order by 1$$, array['check_bombs', 'find_blunder'],
  'a type won to the last game waits while others have one left');
select ok(not exists (
  select 1 from generate_series(1, 200), lateral private.draw_bonus_game('23230000-0000-4000-8000-000000000002') d (id)
  join public.bonus_games g on g.id = d.id where g.source_key = 't:b1'), 'a game never met comes before one met');
-- Everything won: the wheel still has something.
insert into public.bonus_attempts (user_id, wheel_id, game_id, status, finished_at)
select '23230000-0000-4000-8000-000000000002', pg_temp.wheel(4), g.id, 'won', now() from public.bonus_games g where g.is_active;
select ok(pg_temp.drawn_type() is not null, 'all won: a game comes all the same');

-- -----------------------------------------------------------------------------
-- 4. Check bombs, the first win's reward
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user(3);
select public.complete_onboarding('medium');
do $$ begin for i in 1..8 loop perform pg_temp.solve(1, i); end loop; end $$;

-- What a bonus must not touch.
reset role;
select pg_temp.set_rating(1400);
create temp table before as select
  (select to_jsonb(r) from public.player_ratings r where r.user_id = pg_temp.uid()) as rating,
  (select to_jsonb(s) from public.player_streaks s where s.user_id = pg_temp.uid()) as streak,
  (select count(*) from public.player_progress p where p.user_id = pg_temp.uid()) as progress,
  (select count(*) from public.puzzle_attempts a where a.user_id = pg_temp.uid()) as attempts,
  pg_temp.total() as total;
grant select on before to authenticated;
set local role authenticated;

select pg_temp.deal(1, 't:b1');
select is(public.get_bonus(pg_temp.wheel(1)) -> 'reward',
  '{"coins": 15, "perfect_coins": null, "boost_minutes": 15, "multiplier": 2}'::jsonb, 'a first win is worth 15 and 15 minutes');
select pg_temp.keep('b', public.start_bonus_game(pg_temp.wheel(1)));
select ok((select not v ? 'answer_squares' and v::text !~ '"d8"' from t where k = 'b'), 'the start gives no answer');
select is(pg_temp.val('b', 'max_wrong'), '3', 'three wrong squares');
select is(pg_temp.val('b', 'time_limit_seconds'), '12', '1400: 12 seconds');
select set_eq($$
  select r, (select public.start_bonus_game(pg_temp.wheel(1)) ->> 'time_limit_seconds' from pg_temp.set_rating(r))
  from unnest(array[600, 999, 1000, 1399, 1400, 1799, 1800, 2500]) r$$,
  $$values (600, '20'), (999, '20'), (1000, '15'), (1399, '15'), (1400, '12'), (1799, '12'), (1800, '10'), (2500, '10')$$,
  'the clock goes by the player''s rating');
select is(public.start_bonus_game(pg_temp.wheel(1)) ->> 'attempt_id', pg_temp.val('b', 'attempt_id'), 'left and come back: the same attempt');
select pg_temp.set_rating(1400);
select public.start_bonus_game(pg_temp.wheel(1));

select throws_ok($$select public.submit_check_bombs(pg_temp.id('b'), '{z9}')$$, '22023', 'invalid_arguments', 'not a square');
select throws_ok($$select public.submit_blunder_guess(pg_temp.id('b'), 'a1')$$, 'P0002', 'attempt_not_found', 'another game''s answer');
select pg_temp.as_user(1);
select throws_ok($$select public.submit_check_bombs(pg_temp.id('b'), '{d8,e8}')$$, 'P0002', 'attempt_not_found', 'another player''s attempt');
select pg_temp.as_user(3);

select is(public.submit_check_bombs(pg_temp.id('b'), '{d8}') ->> 'status', 'lost', 'a missing square loses');
select is(pg_temp.total(), (select total from before), 'and takes nothing');
select isnt(pg_temp.dealt(1), 't:b1', 'a loss brings another position');
select is(public.submit_check_bombs(pg_temp.id('b'), '{d8,e8}') ->> 'status', 'lost', 'a lost attempt stays lost');
select pg_temp.keep('dealt', to_jsonb(pg_temp.dealt(1)));

select pg_temp.keep('b', public.start_bonus_game(pg_temp.wheel(1)));
select is(public.submit_check_bombs(pg_temp.id('b'), '{a1,d8,b1,c1,e8}') ->> 'status', 'lost', 'three wrong squares lose');
select ok(pg_temp.dealt(1) not in ('t:b1', (select v #>> '{}' from t where k = 'dealt')), 'the third position, never met');

select pg_temp.keep('b', public.start_bonus_game(pg_temp.wheel(1)));
select pg_temp.late(pg_temp.id('b'), 18);
select is(public.submit_check_bombs(pg_temp.id('b'), '{d8,e8}') ->> 'status', 'lost', 'later than the clock and its 5 seconds loses');
reset role;
update public.bonus_attempts set started_at = started_at - interval '1 hour' where game_id = (select id from public.bonus_games where source_key = 't:b2');
set local role authenticated;
select pg_temp.keep('b', public.start_bonus_game(pg_temp.wheel(1)));
select pg_temp.late(pg_temp.id('b'), 16);
select pg_temp.keep('won', public.submit_check_bombs(pg_temp.id('b'), '{d8,a1,d8,b1,a1,e8}'));
select is(pg_temp.val('won', 'status'), 'won', 'every square, two wrong, within the slack: won');
select is((select v -> 'reward' from t where k = 'won'), '{"coins": 15, "boost_minutes": 15, "multiplier": 2}'::jsonb, 'the first win pays');
select is(pg_temp.bonus_coins(), 15, '15 brushes in the ledger');
select is(pg_temp.boost_left(), 15, '15 minutes of x2');
select is(public.submit_check_bombs(pg_temp.id('b'), '{d8,e8}'), (select v from t where k = 'won'), 'sent twice: the same answer');
select is(pg_temp.bonus_coins(), 15, 'and paid once');

select pg_temp.keep('info', public.get_bonus(pg_temp.wheel(1)));
select is(pg_temp.val('info', 'won'), 'true', 'the wheel is won');
select is((select v -> 'reward' from t where k = 'info'), '{"coins": 0, "perfect_coins": null, "boost_minutes": 0, "multiplier": 2}'::jsonb, 'nothing more to win');
select pg_temp.keep('b', public.start_bonus_game(pg_temp.wheel(1)));
select pg_temp.keep('again', public.submit_check_bombs(pg_temp.id('b'), '{d8,e8}'));
select is((select v from t where k = 'again'), '{"status": "won", "reward": null}'::jsonb, 'it can be played again, for nothing');
select is(pg_temp.bonus_coins(), 15, 'still 15');
select is(pg_temp.boost_left(), 15, 'and 15 minutes');

-- With one position only, a loss keeps it.
select pg_temp.deal(6, 't:b1');
reset role;
update public.bonus_games set is_active = false where source_key in ('t:b2', 't:b3');
set local role authenticated;
select pg_temp.keep('b', public.start_bonus_game(pg_temp.wheel(6)));
select public.submit_check_bombs(pg_temp.id('b'), '{a1,b1,c1}');
select is(pg_temp.dealt(6), 't:b1', 'no other position: the same one');

-- -----------------------------------------------------------------------------
-- 5. Find the blunder
-- -----------------------------------------------------------------------------
select pg_temp.deal(2, 't:f1');
select pg_temp.keep('f', public.start_bonus_game(pg_temp.wheel(2)));
select ok((select v::text !~ '"a6"|e1e8|answer' from t where k = 'f'), 'the start gives neither the piece nor the line');
select is(pg_temp.val('f', 'guesses'), '2', 'two guesses');
select is(public.submit_blunder_guess(pg_temp.id('f'), 'g8'),
  '{"status": "started", "reward": null, "wrong_squares": ["g8"], "solution": null}'::jsonb, 'one wrong guess: one left, no solution');
select is(public.submit_blunder_guess(pg_temp.id('f'), 'g8') ->> 'status', 'started', 'the same square twice counts once');
select is(public.start_bonus_game(pg_temp.wheel(2)) -> 'wrong_squares', '["g8"]'::jsonb, 'left and come back: the guess is remembered');
select is(pg_temp.dealt(2), 't:f1', 'and the position is the same');
select is(public.submit_blunder_guess(pg_temp.id('f'), 'f7'),
  '{"status": "lost", "reward": null, "wrong_squares": ["g8", "f7"], "solution": {"square": "a6", "moves": ["e1e8"]}}'::jsonb, 'two wrong guesses lose and show the answer');
select is(pg_temp.dealt(2), 't:f2', 'then another position');
select pg_temp.keep('f', public.start_bonus_game(pg_temp.wheel(2)));
select is(pg_temp.val('f', 'wrong_squares'), '[]', 'with both guesses');
select pg_temp.keep('fw', public.submit_blunder_guess(pg_temp.id('f'), 'a6'));
select is(pg_temp.val('fw', 'status'), 'won', 'found');
select is(pg_temp.val('fw', 'reward', 'coins'), '15', 'another wheel pays its own 15');
select is(pg_temp.boost_left(), 30, 'and adds its 15 minutes');

-- -----------------------------------------------------------------------------
-- 6. The famous game: the server judges every move, hints cost
-- -----------------------------------------------------------------------------
select pg_temp.deal(3, 't:g1');
select pg_temp.keep('g', public.start_bonus_game(pg_temp.wheel(3)));
select is((select v -> 'moves' from t where k = 'g'), '["e2e4", "e7e5"]'::jsonb, 'only the moves before the question');
select is(pg_temp.val('g', 'moves_to_find'), '2', 'two to find');
select is(pg_temp.val('g', 'coins'), '15', 'worth 15');
select ok((select v::text !~ 'g1f3|f1b5' from t where k = 'g'), 'and nothing of the rest');

select is(public.submit_famous_move(pg_temp.id('g'), 2, 'f1c4'),
  '{"right": false, "reply": null, "status": "started", "reward": null}'::jsonb, 'a wrong move says only that');
select is(public.take_famous_hint(pg_temp.id('g'), 1), '{"hint": {"level": 1, "from": "g1", "to": null}, "coins": 12}'::jsonb, 'the first hint: the piece, 3 brushes');
select is(public.take_famous_hint(pg_temp.id('g'), 1) ->> 'coins', '12', 'asked again, it costs nothing');
select is(public.start_bonus_game(pg_temp.wheel(3)) -> 'hint', '{"level": 1, "from": "g1", "to": null}'::jsonb, 'left and come back: the hint is there');
select is(public.start_bonus_game(pg_temp.wheel(3)) ->> 'coins', '12', 'and so is its price');
select is(public.get_bonus(pg_temp.wheel(3)) #>> '{reward,coins}', '12', 'on the first card too');
select is(public.take_famous_hint(pg_temp.id('g'), 2), '{"hint": {"level": 2, "from": "g1", "to": "f3"}, "coins": 9}'::jsonb, 'the second: the square');
select throws_ok($$select public.take_famous_hint(pg_temp.id('g'), 3)$$, '22023', 'invalid_arguments', 'no third');
select throws_ok($$select public.submit_famous_move(pg_temp.id('g'), 4, 'f1b5')$$, '22023', 'invalid_ply', 'no move further on');
select is(public.submit_famous_move(pg_temp.id('g'), 2, 'g1f3'),
  '{"right": true, "reply": "b8c6", "status": "started", "reward": null}'::jsonb, 'the right move brings the reply');
select is(public.submit_famous_move(pg_temp.id('g'), 2, 'g1f3') ->> 'reply', 'b8c6', 'sent twice: the same answer');
select is(public.start_bonus_game(pg_temp.wheel(3)) -> 'moves', '["e2e4", "e7e5", "g1f3", "b8c6"]'::jsonb, 'left and come back: the move found is there');
select is(public.start_bonus_game(pg_temp.wheel(3)) -> 'hint', 'null'::jsonb, 'the next move has no hint yet');
select public.take_famous_hint(pg_temp.id('g'), 2);
select is(public.start_bonus_game(pg_temp.wheel(3)) ->> 'coins', '5', 'never under 5');
select pg_temp.keep('gw', public.submit_famous_move(pg_temp.id('g'), 4, 'f1b5'));
select is((select v from t where k = 'gw'), '{"right": true, "reply": null, "status": "won", "reward": {"coins": 5, "boost_minutes": 15, "multiplier": 2}}'::jsonb, 'won, less the hints');
select is(public.submit_famous_move(pg_temp.id('g'), 4, 'f1b5'), (select v from t where k = 'gw'), 'sent twice: the same answer');
select is(pg_temp.bonus_coins(), 35, 'paid once');
select is(pg_temp.boost_left(), 30, 'the x2 stops at 30 minutes');
select pg_temp.keep('g', public.start_bonus_game(pg_temp.wheel(3)));
select is((select v -> 'coins' from t where k = 'g'), 'null'::jsonb, 'again: no prize');
select is(public.submit_famous_move(pg_temp.id('g'), 2, 'f1a6') ->> 'right', 'false', 'the other mate counts only as the last move');
select public.submit_famous_move(pg_temp.id('g'), 2, 'g1f3');
select is(public.submit_famous_move(pg_temp.id('g'), 4, 'f1a6') ->> 'right', 'true', 'there it is right too');
select is(public.submit_famous_move(pg_temp.id('g'), 4, 'f1b5') -> 'reward', 'null'::jsonb, 'a clean replay does not make up for the hints');

-- -----------------------------------------------------------------------------
-- 7. The opening: the test's score
-- -----------------------------------------------------------------------------
reset role;
select is(private.opening_accuracy('{a,b,c,d,e,f}', '{a,b,c,d,e,f}', '{}'), 100::numeric, 'all at the first try: 100');
select is(round(private.opening_accuracy('{a,b,c,d,e,f}', '{x,y,z,a,b,c,d,e,f}', '{}'), 2), 91.67, 'a move missed three times is half a point');
select is(round(private.opening_accuracy('{a,b,c,d,e,f}', '{a,b,c,d,x,e,f}', '{5}'), 2), 91.67, 'missed and hinted: still half');
select is(private.opening_accuracy('{a,b,c,d,e,f}', '{a,b,c,d,e,f}', '{1,2,3}'), 75::numeric, 'three hints: 75');
select is(private.opening_accuracy('{a,b,c}', '{a,b}', '{}'), null, 'not finished');
select is(private.opening_accuracy('{a,b}', '{a,b,c}', '{}'), null, 'too many');
set local role authenticated;

select pg_temp.deal(4, 't:o1');
select is(public.get_bonus(pg_temp.wheel(4)) -> 'reward', '{"coins": 15, "perfect_coins": 25, "boost_minutes": 15, "multiplier": 2}'::jsonb, 'an opening is worth 15, or 25');
select is(public.get_bonus(pg_temp.wheel(4)) -> 'game', '{"type": "opening", "details": {"name": "Test Opening"}}'::jsonb, 'its name');
select pg_temp.keep('o', public.start_bonus_game(pg_temp.wheel(4)));
select is((select jsonb_array_length(v -> 'comments') from t where k = 'o'), 5, 'the lesson has its moves and comments');
select is((select v -> 'pass_percent' from t where k = 'o'), '80'::jsonb, 'and the test says what it takes');
select throws_ok($$select public.submit_opening_test(pg_temp.id('o'), '{e2e4,g1f3}')$$, '22023', 'invalid_moves', 'an unfinished test is not judged');
select pg_temp.keep('total', to_jsonb(pg_temp.total()));
select is(public.submit_opening_test(pg_temp.id('o'), '{d2d4,e2e4,g1f3,f1c4}', '{2}'), '{"status": "lost", "reward": null, "accuracy": 66}'::jsonb, 'two halves of three: 66, not passed');
select is(pg_temp.total(), (select (v #>> '{}')::int from t where k = 'total'), 'nothing is taken');
select is(pg_temp.dealt(4), 't:o1', 'the same opening again');
select pg_temp.keep('o', public.start_bonus_game(pg_temp.wheel(4)));
select is(public.submit_opening_test(pg_temp.id('o'), '{d2d4,e2e4,g1f3,f1c4}') ->> 'status', 'won', '83: passed');
select is(pg_temp.bonus_coins(), 50, '15 brushes');
select is(public.get_bonus(pg_temp.wheel(4)) -> 'reward', '{"coins": 0, "perfect_coins": 10, "boost_minutes": 0, "multiplier": 2}'::jsonb, 'a perfect test is still worth 10');
reset role;
update public.player_boosts set ends_at = now() + interval '5 minutes' where user_id = pg_temp.uid();
set local role authenticated;
select pg_temp.keep('o', public.start_bonus_game(pg_temp.wheel(4)));
select is(public.submit_opening_test(pg_temp.id('o'), '{e2e4,g1f3,f1c4}') -> 'reward', '{"coins": 10, "boost_minutes": 0, "multiplier": 2}'::jsonb, 'perfect later: the other 10');
select is(pg_temp.boost_left(), 5, 'and no second x2');
select pg_temp.keep('o', public.start_bonus_game(pg_temp.wheel(4)));
select is(public.submit_opening_test(pg_temp.id('o'), '{e2e4,g1f3,f1c4}'), '{"status": "won", "reward": null, "accuracy": 100}'::jsonb, 'then nothing more');
select is(pg_temp.bonus_coins(), 60, '25 in all for the opening');

reset role;
select is((select to_jsonb(r) from public.player_ratings r where r.user_id = pg_temp.uid()), (select rating from before), 'the rating is untouched');
select is((select to_jsonb(s) from public.player_streaks s where s.user_id = pg_temp.uid()), (select streak from before), 'the streak too');
select is((select count(*) from public.player_progress p where p.user_id = pg_temp.uid()), (select progress from before), 'no step was solved');
select is((select count(*) from public.puzzle_attempts a where a.user_id = pg_temp.uid()), (select attempts from before), 'no puzzle was played');
select is(pg_temp.total(), (select total + 60 from before), 'the brush total grew by the bonuses alone');

-- -----------------------------------------------------------------------------
-- 8. The x2 on a solve
-- -----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user(4);
select public.complete_onboarding('medium');
select pg_temp.keep('s1', pg_temp.solve(1, 1));
select is(pg_temp.val('s1', 'coins', 'multiplier'), '1', 'no x2: as it is');
select is(pg_temp.val('s1', 'coins', 'puzzle'), pg_temp.val('s1', 'coins', 'breakdown', 'coins'), 'the coins of the breakdown');
reset role;
insert into public.player_boosts values (pg_temp.uid(), 2, now() + interval '5 minutes');
set local role authenticated;
select pg_temp.keep('s2', pg_temp.solve(1, 2));
select is(pg_temp.val('s2', 'coins', 'multiplier'), '2', 'with the x2');
select is(pg_temp.val('s2', 'coins', 'puzzle')::int, 2 * pg_temp.val('s2', 'coins', 'breakdown', 'coins')::int, 'the puzzle''s coins are doubled');
select is(pg_temp.val('s2', 'balance', 'after')::int - pg_temp.val('s2', 'balance', 'before')::int, pg_temp.val('s2', 'coins', 'total')::int, 'the balance has them');
select pg_temp.keep('s3', pg_temp.solve(1, 3, 1));
select is(pg_temp.val('s3', 'coins', 'puzzle')::int, 2 * pg_temp.val('s3', 'coins', 'breakdown', 'coins')::int, 'after the hint''s cut');
select is(pg_temp.val('s3', 'coins', 'breakdown', 'hints')::numeric, 0.5, 'which is still half');
select is((select (public.get_journey('en') #>> '{boost,multiplier}')::int), 2, 'the map has the x2');
-- A loss is not doubled.
select pg_temp.keep('start4', (select to_jsonb(s) from public.start_puzzle_attempt(pg_temp.chapter(1, 4)) s));
select pg_temp.keep('s4', public.save_puzzle_attempt(p_attempt_id => pg_temp.id('start4'), p_status => 'abandoned', p_client_duration_ms => 0,
  p_correct_move_count => 0, p_wrong_move_count => 0, p_hint_count => 0, p_max_correct_streak => 0, p_brush_rules => true));
select ok(pg_temp.val('s4', 'coins', 'lost')::int <= pg_temp.val('start4', 'brush_loss')::int, 'a loss stays the loss the app warned of');
-- Version 1.0 has no wheel: its solve earns as it always did, by its own formula.
select pg_temp.solve(1, 4);
select pg_temp.keep('s5', pg_temp.solve(1, 5, 0, true));
select is(pg_temp.val('s5', 'coins', 'puzzle'), pg_temp.val('s5', 'coins', 'breakdown', 'coins'), 'version 1.0''s solve is not doubled');
select ok(pg_temp.val('s5', 'coins', 'puzzle')::int > 0, 'and earns');
-- The final step's bonus is not doubled.
do $$ begin for i in 6..8 loop perform pg_temp.solve(1, i); end loop; end $$;
select pg_temp.keep('s9', pg_temp.solve(1, 9));
select is(pg_temp.val('s9', 'coins', 'multiplier'), '2', 'the last step has the x2');
reset role;
select is(pg_temp.val('s9', 'coins', 'final_bonus')::int, (select final_bonus from public.sections where order_index = 1), 'but the painting''s bonus is as it was');
-- Over: no x2.
update public.player_boosts set ends_at = now() - interval '1 second' where user_id = pg_temp.uid();
set local role authenticated;
select is(pg_temp.solve(2, 1) #>> '{coins,multiplier}', '1', 'an x2 that ran out does nothing');
select is(public.get_journey('en') -> 'boost', 'null'::jsonb, 'and is off the map');

-- An offline solve is not doubled, though the x2 runs when it is synced.
reset role;
update public.player_boosts set ends_at = now() + interval '20 minutes' where user_id = pg_temp.uid();
set local role authenticated;
select pg_temp.keep('pack', public.get_offline_pack());
select pg_temp.keep('item', (select s from t, jsonb_array_elements(v -> 'steps') s where k = 'pack' limit 1));
reset role;
create function pg_temp.offsets(n int) returns jsonb language sql as $$ select jsonb_agg(i * 3000) from generate_series(1, n) i $$;
update public.offline_packs set created_at = now() - interval '1 hour' where user_id = pg_temp.uid();
set local role authenticated;
select pg_temp.keep('synced', (
  with step as (
    select v ->> 'chapter_id' as chapter_id, v -> 'puzzle' ->> 'puzzle_id' as puzzle_id,
           (array_length(regexp_split_to_array(v -> 'puzzle' ->> 'moves', ' '), 1) + 1) / 2 as n
    from t where k = 'item')
  select public.sync_offline_attempts(jsonb_build_array(jsonb_build_object(
    'client_attempt_id', gen_random_uuid(), 'pack_id', (select v ->> 'pack_id' from t where k = 'pack'),
    'chapter_id', chapter_id, 'puzzle_id', puzzle_id, 'status', 'completed', 'duration_ms', n * 3000 + 500, 'finished_at', now(),
    'correct_move_count', n, 'wrong_move_count', 0, 'hint_count', 0, 'max_correct_streak', n, 'move_offsets_ms', pg_temp.offsets(n), 'brush_rules', true)))
  from step));
select is(pg_temp.val('synced', 'results', '0', 'outcome'), 'accepted', 'an offline solve comes in');
select is(pg_temp.val('synced', 'results', '0', 'result', 'coins', 'multiplier'), '1', 'without the x2');
select ok(pg_temp.val('synced', 'results', '0', 'result', 'coins', 'puzzle')::int > 0, 'but with its coins');

-- -----------------------------------------------------------------------------
-- 9. A guessed painting opens its section's wheels; the leaderboard counts the bonus
-- -----------------------------------------------------------------------------
select pg_temp.as_user(5);
select public.complete_onboarding('easy');
do $$ begin perform pg_temp.solve(1, 1); end $$;
reset role;
update public.player_section_state set guessed_correctly = true, guessed_at = now() where user_id = pg_temp.uid();
set local role authenticated;
select is(
  (select jsonb_agg(distinct w -> 'status') from jsonb_array_elements(public.get_journey('en') -> 'sections' -> 0 -> 'wheels') w),
  '["open"]'::jsonb, 'guessed: every wheel of the section opens');
select ok(public.spin_bonus_wheel(pg_temp.wheel(8)) -> 'game' <> 'null'::jsonb, 'the last one can be spun');

select * from finish();
rollback;
