begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('55555555-5555-4555-8555-555555555555', 'erin@test.local', 'authenticated', 'authenticated');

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
-- Section n of a get_journey result.
create function pg_temp.sec(p_key text, p_n int) returns jsonb language sql as $$
  select s from t, jsonb_array_elements(t.v -> 'sections') s where t.k = p_key and (s ->> 'order_index')::int = p_n
$$;

-- Anonymous callers
set local role anon;
select throws_ok($$ select public.get_journey() $$, '42501', null, 'anon cannot call get_journey');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "55555555-5555-4555-8555-555555555555", "role": "authenticated"}';
select public.complete_onboarding('easy');

-- Fresh player
insert into t select 'j0', public.get_journey();
select is((select jsonb_array_length(v -> 'sections') from t where k = 'j0'), 2, 'every active section is listed');
select is(pg_temp.sec('j0', 1) ->> 'status', 'active', 'first section is active');
select is(pg_temp.sec('j0', 2) ->> 'status', 'locked', 'second section is locked');
select is((select v ->> 'focus_section_id' from t where k = 'j0'), '00000000-0000-4000-8000-000000000101', 'map opens on the first section');
select is((pg_temp.sec('j0', 1) ->> 'tiles_open')::int, 0, 'no tiles open yet');
select is(jsonb_array_length(pg_temp.sec('j0', 1) -> 'tiles'), 0, 'no tile URLs yet');
select ok((select v ? 'urls_expire_at' from t where k = 'j0'), 'URL expiry is given');

-- Two tiles in section 1
select pg_temp.solve(pg_temp.ch('ch1_1'));
select pg_temp.solve(pg_temp.ch('ch1_2'));
insert into t select 'j1', public.get_journey();
select is((pg_temp.sec('j1', 1) ->> 'tiles_open')::int, 2, 'progress: 2 tiles');
select is(jsonb_array_length(pg_temp.sec('j1', 1) -> 'tiles'), 2, 'two tile entries');
select is(
  (select array_agg((x ->> 'tile_index')::int order by (x ->> 'tile_index')::int) from jsonb_array_elements(pg_temp.sec('j1', 1) -> 'tiles') x),
  (select array_agg(i order by i) from unnest((select tile_order[1:2] from public.player_section_state where section_id = '00000000-0000-4000-8000-000000000101')) i),
  'the tiles are the ones the player opened');
select ok((select bool_and(x ->> 'url' like '%/object/sign/tiles/00000000-0000-4000-8000-000000000101/%token=%')
           from jsonb_array_elements(pg_temp.sec('j1', 1) -> 'tiles') x), 'tile URLs are signed');
select is(pg_temp.sec('j1', 1) -> 'painting' ? 'title', false, 'unrevealed painting: no title');
select is(pg_temp.sec('j1', 1) -> 'painting' ? 'full_image_url', false, 'unrevealed painting: no full image');

-- The locked section gives nothing away
select is(pg_temp.sec('j1', 2) ->> 'status', 'locked', 'second section still locked');
select is(jsonb_array_length(pg_temp.sec('j1', 2) -> 'tiles'), 0, 'locked section: no tiles');
select is(pg_temp.sec('j1', 2) -> 'painting' ? 'title', false, 'locked section: no title');
select is(pg_temp.sec('j1', 2) -> 'painting' ? 'artist', false, 'locked section: no artist');
select is(pg_temp.sec('j1', 2) -> 'painting' ? 'full_image_url', false, 'locked section: no full image');
select ok((select v::text not like '%00000000-0000-4000-8000-000000000102/%' from t where k = 'j1'), 'locked section: no image path anywhere');
select ok((select v::text not like '%Starry%' from t where k = 'j1'), 'locked section: its title appears nowhere');

-- Section map steps
insert into t select 's1', public.get_section_state('00000000-0000-4000-8000-000000000101');
select is((select jsonb_array_length(v -> 'chapters') from t where k = 's1'), 9, 'section state lists its 9 chapters');
select is((select count(*)::int from t, jsonb_array_elements(t.v -> 'chapters') c where t.k = 's1' and (c ->> 'completed')::boolean), 2, 'two chapters completed');
select is((select c ->> 'chapter_id' from t, jsonb_array_elements(t.v -> 'chapters') c where t.k = 's1' and (c ->> 'is_final')::boolean),
          pg_temp.ch('ch1_9')::text, 'the last chapter is the final');

-- A correct guess finishes section 1 and unlocks section 2
select public.guess_painting('00000000-0000-4000-8000-000000000101', 'Girl with a Pearl Earring');
insert into t select 'j2', public.get_journey();
select is(pg_temp.sec('j2', 1) ->> 'status', 'completed', 'guessed section counts as completed');
select is(pg_temp.sec('j2', 1) -> 'painting' ->> 'title', 'Girl with a Pearl Earring', 'revealed: title');
select is(pg_temp.sec('j2', 1) -> 'painting' ->> 'artist', 'Johannes Vermeer', 'revealed: artist');
select ok(pg_temp.sec('j2', 1) -> 'painting' ->> 'full_image_url' like '%/full.webp?token=%', 'revealed: signed full image');
select is(pg_temp.sec('j2', 2) ->> 'status', 'active', 'second section unlocked');
select is((select v ->> 'focus_section_id' from t where k = 'j2'), '00000000-0000-4000-8000-000000000102', 'map now opens on the second section');
select is(pg_temp.sec('j2', 2) -> 'painting' ? 'title', false, 'second section title still hidden');

reset role;
select * from finish();
rollback;
