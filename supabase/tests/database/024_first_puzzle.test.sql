-- The first puzzle (specs/037-first-open): until a player has solved one, the step they are on gets a puzzle
-- by the rule of their start level (app_config.first_puzzle_rules), from the popup and Start as from the
-- offline pack; nothing suitable: the usual pick.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create temp table levels (level public.start_level primary key, n integer, mate boolean, moves integer, low integer, high integer);
insert into levels values
  ('beginner', 1, true, 1, 600, 700),
  ('easy', 2, true, 1, 800, 1050),
  ('medium', 3, true, 1, 1000, 1300),
  ('hard', 4, false, 2, 1500, 1650),
  ('expert', 5, false, 2, 1800, 1950);

-- Two players per level: 24240000-…-01x opens the step, …-02x downloads the pack first.
create function pg_temp.player(p_group integer, p_n integer)
returns uuid
language sql
as $$ select format('24240000-0000-4024-8024-0000000000%s%s', p_group, p_n)::uuid; $$;

insert into auth.users (id, email, aud, role)
select pg_temp.player(g, n), format('first-%s-%s@test.local', g, n), 'authenticated', 'authenticated'
from generate_series(1, 2) g, generate_series(1, 9) n;

create function pg_temp.act_as(p_user uuid)
returns void
language sql
as $$ select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true); $$;

create function pg_temp.first_step()
returns uuid
language sql
as $$
  select c.id from public.chapters c join public.sections s on s.id = c.section_id
  where s.order_index = 1 and c.order_index = 1;
$$;

-- The puzzle a player's step waits with, and what the rule looks at.
create function pg_temp.open_puzzle(p_user uuid, p_chapter uuid)
returns table (id uuid, rating integer, popularity integer, moves integer, mate boolean)
language sql
as $$
  select p.id, p.rating::integer, p.popularity::integer, private.player_move_count(ms.moves),
    exists (select 1 from public.puzzle_themes pt join public.themes t on t.id = pt.theme_id where pt.puzzle_id = p.id and t.slug = 'checkmate')
  from public.puzzle_attempts a
  join public.puzzles p on p.id = a.puzzle_id
  join public.move_sequences ms on ms.id = p.move_sequence_id
  where a.user_id = p_user and a.chapter_id = p_chapter and a.status = 'started';
$$;

-- -----------------------------------------------------------------------------
-- Every level's rule
-- -----------------------------------------------------------------------------
do $$
declare
  l record;
begin
  for l in select * from levels loop
    perform pg_temp.act_as(pg_temp.player(1, l.n));
    perform public.complete_onboarding(l.level);
    perform public.start_puzzle_attempt(pg_temp.first_step());

    perform pg_temp.act_as(pg_temp.player(2, l.n));
    perform public.complete_onboarding(l.level);
    perform public.get_offline_pack();
  end loop;
end;
$$;

select ok(z.rating between l.low and l.high, format('%s: rated %s, between %s and %s', l.level, z.rating, l.low, l.high))
from levels l, pg_temp.open_puzzle(pg_temp.player(1, l.n), pg_temp.first_step()) z order by l.n;
select is(z.moves, l.moves, format('%s: %s move(s) for the player', l.level, l.moves))
from levels l, pg_temp.open_puzzle(pg_temp.player(1, l.n), pg_temp.first_step()) z order by l.n;
select ok(z.mate, format('%s: checkmate', l.level))
from levels l, pg_temp.open_puzzle(pg_temp.player(1, l.n), pg_temp.first_step()) z where l.mate order by l.n;

select ok(
  z.rating between l.low and l.high and z.moves = l.moves and (z.mate or not l.mate),
  format('%s: the offline pack''s first step follows the rule too', l.level)
)
from levels l, pg_temp.open_puzzle(pg_temp.player(2, l.n), pg_temp.first_step()) z order by l.n;

select is(
  (select count(*)::int from levels l, pg_temp.open_puzzle(pg_temp.player(1, l.n), pg_temp.first_step())) +
  (select count(*)::int from levels l, pg_temp.open_puzzle(pg_temp.player(2, l.n), pg_temp.first_step())),
  10, 'ten players, ten first puzzles'
);

-- The rest of the pack is picked by rating as before: aimed at 700 to 950 for a beginner, ±150.
select ok(
  (select bool_and(p.rating >= 800 - 100 - 150) from public.puzzle_attempts a join public.puzzles p on p.id = a.puzzle_id
    where a.user_id = pg_temp.player(2, 5)),
  'an expert''s pack holds no beginner puzzles'
);
select ok(
  (select count(*) from public.offline_pack_items i
     join public.offline_packs k on k.id = i.pack_id
     join public.puzzles p on p.id = i.puzzle_id
     join public.move_sequences ms on ms.id = p.move_sequence_id
    where k.user_id = pg_temp.player(2, 1) and i.step_index > 0
      and not (p.rating between 600 and 700 and private.player_move_count(ms.moves) = 1)) > 0,
  'only the first step of the pack follows the rule'
);

-- The step popup and Start give the puzzle the pack reserved.
create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;
select pg_temp.act_as(pg_temp.player(2, 1));
insert into t select 'preview', to_jsonb(x) from public.get_chapter_preview(pg_temp.first_step()) x;
insert into t select 'start', to_jsonb(x) from public.start_puzzle_attempt(pg_temp.first_step()) x;
select is(
  (select (v ->> 'puzzle_id')::uuid from t where k = 'start'),
  (select id from pg_temp.open_puzzle(pg_temp.player(2, 1), pg_temp.first_step())),
  'the pack''s first puzzle is the one that opens'
);

-- -----------------------------------------------------------------------------
-- Well liked ones first
-- -----------------------------------------------------------------------------
update public.app_config set value = jsonb_set(value, '{popular_pool}', '1') where key = 'first_puzzle_rules';
select pg_temp.act_as(pg_temp.player(1, 6));
select public.complete_onboarding('easy');
select public.start_puzzle_attempt(pg_temp.first_step());
select is(
  (select popularity from pg_temp.open_puzzle(pg_temp.player(1, 6), pg_temp.first_step())),
  (select max(p.popularity)::int from public.puzzles p join public.move_sequences ms on ms.id = p.move_sequence_id
    where p.is_active and p.rating between 800 and 1050 and private.player_move_count(ms.moves) = 1
      and exists (select 1 from public.puzzle_themes pt join public.themes th on th.id = pt.theme_id where pt.puzzle_id = p.id and th.slug = 'checkmate')),
  'a pool of one: the most popular that fits'
);
update public.app_config set value = jsonb_set(value, '{popular_pool}', '50') where key = 'first_puzzle_rules';

-- -----------------------------------------------------------------------------
-- Given up: another one by the same rule. Solved: the usual pick.
-- -----------------------------------------------------------------------------
insert into t select 'given up', to_jsonb(z) from pg_temp.open_puzzle(pg_temp.player(1, 1), pg_temp.first_step()) z;
select pg_temp.act_as(pg_temp.player(1, 1));
select public.save_puzzle_attempt(
  (select a.id from public.puzzle_attempts a where a.user_id = pg_temp.player(1, 1) and a.status = 'started'),
  'abandoned', 1000, 0, 0, 0, 0
);
select public.start_puzzle_attempt(pg_temp.first_step());
insert into t select 'next', to_jsonb(z) from pg_temp.open_puzzle(pg_temp.player(1, 1), pg_temp.first_step()) z;
select isnt((select v ->> 'id' from t where k = 'next'), (select v ->> 'id' from t where k = 'given up'), 'given up: a puzzle not seen before');
select ok(
  (select (v ->> 'rating')::int between 600 and 700 and (v ->> 'moves')::int = 1 and (v ->> 'mate')::boolean from t where k = 'next'),
  'given up: still a first puzzle'
);

select public.save_puzzle_attempt(
  (select a.id from public.puzzle_attempts a where a.user_id = pg_temp.player(1, 1) and a.status = 'started'),
  'completed', 3000, 1, 0, 0, 1
);
select is(private.pick_first_puzzle(pg_temp.player(1, 1)), null, 'solved one: the rule is over');
select lives_ok(
  $$ select public.start_puzzle_attempt((select c.id from public.chapters c join public.sections s on s.id = c.section_id where s.order_index = 1 and c.order_index = 2)) $$,
  'the second step opens'
);

-- -----------------------------------------------------------------------------
-- Nothing suitable: the usual pick, online and in the pack
-- -----------------------------------------------------------------------------
update public.app_config set value = jsonb_set(value, '{levels,medium,min}', '5000') || jsonb_build_object('popular_pool', 50)
where key = 'first_puzzle_rules';
update public.app_config set value = jsonb_set(value, '{levels,medium,max}', '5001') where key = 'first_puzzle_rules';
select pg_temp.act_as(pg_temp.player(1, 7));
select public.complete_onboarding('medium');
select is(private.pick_first_puzzle(pg_temp.player(1, 7)), null, 'no puzzle fits');
select lives_ok($$ select public.start_puzzle_attempt(pg_temp.first_step()) $$, 'no puzzle fits: the step opens');
select ok(
  (select abs(rating - 1400) <= 150 from pg_temp.open_puzzle(pg_temp.player(1, 7), pg_temp.first_step())),
  'no puzzle fits: picked by the player''s rating'
);
select pg_temp.act_as(pg_temp.player(2, 7));
select public.complete_onboarding('medium');
select ok(jsonb_array_length(public.get_offline_pack() -> 'steps') >= 20, 'no puzzle fits: the pack is whole');

-- The rules gone: as before this feature.
delete from public.app_config where key = 'first_puzzle_rules';
select pg_temp.act_as(pg_temp.player(1, 8));
select public.complete_onboarding('hard');
select lives_ok($$ select public.start_puzzle_attempt(pg_temp.first_step()) $$, 'no rules: the step opens');
select ok(
  (select abs(rating - 1700) <= 150 from pg_temp.open_puzzle(pg_temp.player(1, 8), pg_temp.first_step())),
  'no rules: picked by the player''s rating'
);

-- -----------------------------------------------------------------------------
-- Out of the client's reach
-- -----------------------------------------------------------------------------
select ok(
  not has_function_privilege('authenticated', 'private.pick_first_puzzle(uuid)', 'execute')
  and not has_function_privilege('anon', 'private.pick_first_puzzle(uuid)', 'execute'),
  'no client calls the pick'
);

select * from finish();
rollback;
