begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('66666666-6666-4666-8666-666666666666', 'finn@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

insert into t
select 'ch' || s.order_index || '_' || c.order_index, to_jsonb(c.id)
from public.chapters c join public.sections s on s.id = c.section_id
where s.order_index in (1, 2);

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
create function pg_temp.ch(p_key text) returns uuid language sql as $$ select (v #>> '{}')::uuid from t where k = p_key $$;
-- Section n of get_journey() now.
create function pg_temp.sec(p_n int) returns jsonb language sql as $$
  select s from jsonb_array_elements(public.get_journey() -> 'sections') s where (s ->> 'order_index')::int = p_n
$$;
create function pg_temp.done(p_section jsonb) returns int language sql as $$
  select count(*)::int from jsonb_array_elements(p_section -> 'chapters') c where (c ->> 'completed')::boolean
$$;
-- The fields both RPCs report, from get_journey (true) or get_section_state (false).
create function pg_temp.shared(p_n int, p_journey boolean) returns jsonb language sql as $$
  select jsonb_build_object(
    'chapters', x -> 'chapters', 'next_chapter_id', x -> 'next_chapter_id', 'can_guess', x -> 'can_guess',
    'guesses_left', x -> 'guesses_left', 'tiles_until_next_guess', x -> 'tiles_until_next_guess',
    'tiles_open', x -> 'tiles_open', 'revealed', x -> 'revealed')
  from (select case when p_journey then pg_temp.sec(p_n)
    else public.get_section_state(('00000000-0000-4000-8000-00000000010' || p_n)::uuid) end) y (x)
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "66666666-6666-4666-8666-666666666666", "role": "authenticated"}';
select public.complete_onboarding('easy');

-- Fresh player
insert into t select 'a1', pg_temp.sec(1);
insert into t select 'a2', pg_temp.sec(2);
select is((select jsonb_array_length(v -> 'chapters') from t where k = 'a1'), 9, '3x3 section lists 9 steps');
select is((select v -> 'chapters' -> 0 ->> 'chapter_id' from t where k = 'a1'), pg_temp.ch('ch1_1')::text, 'steps come in order');
select is((select v -> 'chapters' -> 8 ->> 'is_final' from t where k = 'a1'), 'true', 'the last step is the final');
select is((select jsonb_agg(c -> 'type' order by (c ->> 'order_index')::int) from t, jsonb_array_elements(v -> 'chapters') c where k = 'a1'),
          (select jsonb_agg(to_jsonb(c.type) order by c.order_index) from public.chapters c
           where c.section_id = '00000000-0000-4000-8000-000000000101'), 'every step has its type');
select is((select v ->> 'next_chapter_id' from t where k = 'a1'), pg_temp.ch('ch1_1')::text, 'the first step is next');
select is((select v ->> 'can_guess' from t where k = 'a1'), 'false', 'no guess before the first tile');
select is((select (v ->> 'guesses_left')::int from t where k = 'a1'), 1, 'the starting guess is there');
select is(pg_temp.shared(1, true), pg_temp.shared(1, false), 'fresh section: same as get_section_state');

-- Locked section: its steps, and nothing else
select is((select v ->> 'status' from t where k = 'a2'), 'locked', 'second section is locked');
select is((select jsonb_array_length(v -> 'chapters') from t where k = 'a2'), 16, 'a locked section still lists its steps');
select is((select count(*)::int from t, jsonb_array_elements(v -> 'chapters') c where k = 'a2' and c ->> 'type' is not null), 16,
          'a locked section shows the types of its steps');
select is((select pg_temp.done(v) from t where k = 'a2'), 0, 'a locked section has no completed step');
select is((select v -> 'next_chapter_id' from t where k = 'a2'), 'null'::jsonb, 'a locked section has no playable step');
select is((select v ->> 'can_guess' from t where k = 'a2'), 'false', 'a locked section cannot be guessed');
select is((select v -> 'painting' ? 'title' from t where k = 'a2'), false, 'a locked section has no title');

-- First tile: the guess opens
select pg_temp.solve(pg_temp.ch('ch1_1'));
insert into t select 'b1', pg_temp.sec(1);
select is((select pg_temp.done(v) from t where k = 'b1'), 1, 'one step completed');
select is((select v ->> 'next_chapter_id' from t where k = 'b1'), pg_temp.ch('ch1_2')::text, 'the second step is next');
select is((select v ->> 'can_guess' from t where k = 'b1'), 'true', 'a tile is open: the player can guess');
select is((select (v ->> 'tiles_until_next_guess')::int from t where k = 'b1'), 0, 'no wait for the guess');
select is(pg_temp.shared(1, true), pg_temp.shared(1, false), 'one tile open: same as get_section_state');

-- Wrong guess: the wait counts down with the tiles
select public.guess_painting('00000000-0000-4000-8000-000000000101', 'The Night Watch');
insert into t select 'c1', pg_temp.sec(1);
select is((select v ->> 'can_guess' from t where k = 'c1'), 'false', 'no guess left after a wrong one');
select is((select (v ->> 'guesses_left')::int from t where k = 'c1'), 0, 'guesses_left is 0');
select cmp_ok((select (v ->> 'tiles_until_next_guess')::int from t where k = 'c1'), '>', 0, 'the next guess is some tiles away');
select is(pg_temp.shared(1, true), pg_temp.shared(1, false), 'after a wrong guess: same as get_section_state');
select pg_temp.solve(pg_temp.ch('ch1_2'));
select is((pg_temp.sec(1) ->> 'tiles_until_next_guess')::int,
          (select (v ->> 'tiles_until_next_guess')::int - 1 from t where k = 'c1'), 'one more tile: one less to wait');
select pg_temp.solve(pg_temp.ch('ch1_3'));
select pg_temp.solve(pg_temp.ch('ch1_4'));
select is(pg_temp.shared(1, true), pg_temp.shared(1, false), 'after the wait: same as get_section_state');

-- Correct guess: section 2 opens while section 1 can still be played
select public.guess_painting('00000000-0000-4000-8000-000000000101', 'Girl with a Pearl Earring');
insert into t select 'd1', pg_temp.sec(1);
select is((select v ->> 'status' from t where k = 'd1'), 'completed', 'guessed: the section is completed');
select is((select v ->> 'next_chapter_id' from t where k = 'd1'), pg_temp.ch('ch1_5')::text, 'guessed: its next step is still playable');
select is((select v ->> 'can_guess' from t where k = 'd1'), 'false', 'guessed: nothing left to guess');
select is((select v -> 'tiles_until_next_guess' from t where k = 'd1'), 'null'::jsonb, 'guessed: no wait either');
select is(pg_temp.shared(1, true), pg_temp.shared(1, false), 'guessed: same as get_section_state');
select is(pg_temp.sec(2) ->> 'next_chapter_id', pg_temp.ch('ch2_1')::text, 'the next section opens at its first step');

-- Every tile open
select pg_temp.solve(pg_temp.ch('ch1_' || n)) from generate_series(5, 9) n;
insert into t select 'e1', pg_temp.sec(1);
select is((select pg_temp.done(v) from t where k = 'e1'), 9, 'every step completed');
select is((select v -> 'next_chapter_id' from t where k = 'e1'), 'null'::jsonb, 'no step left');
select is(pg_temp.shared(1, true), pg_temp.shared(1, false), 'full section: same as get_section_state');

-- The painting's name still follows the language
select is(
  (select s -> 'painting' ->> 'title' from jsonb_array_elements(public.get_journey('tr') -> 'sections') s where (s ->> 'order_index')::int = 1),
  'İnci Küpeli Kız', 'revealed title in Turkish');

reset role;
select ok(not has_function_privilege('authenticated', 'private.section_map_progress(uuid, uuid, boolean)', 'execute'),
          'the helper is not callable by players');

select * from finish();
rollback;
