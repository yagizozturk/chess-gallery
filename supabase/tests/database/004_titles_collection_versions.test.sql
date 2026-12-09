-- Display titles, full collection, versioned tile paths. Run with: npx supabase test db   (needs the seed)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Tile URLs are signed only for files that exist, so the checks use the version the seed images were sliced to.
create function pg_temp.v() returns text language sql as $$
  select '/v' || tile_version || '/' from public.sections where id = '00000000-0000-4000-8000-000000000101'
$$;

insert into auth.users (id, email, aud, role) values
  ('66666666-6666-4666-8666-666666666666', 'faye@test.local', 'authenticated', 'authenticated'),
  ('77777777-7777-4777-8777-777777777777', 'gus@test.local', 'authenticated', 'authenticated');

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
create function pg_temp.sec(p_key text, p_n int) returns jsonb language sql as $$
  select s from t, jsonb_array_elements(t.v -> 'sections') s where t.k = p_key and (s ->> 'order_index')::int = p_n
$$;
create function pg_temp.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_id, 'role', 'authenticated')::text, true);
end;
$$;

-- =============================================================================
-- 1. Display titles
-- =============================================================================
select is(private.painting_display('00000000-0000-4000-8000-000000000001', 'tr') ->> 'title', 'İnci Küpeli Kız', 'tr title');
select is(private.painting_display('00000000-0000-4000-8000-000000000001', 'tr-TR') ->> 'title', 'İnci Küpeli Kız', 'tr-TR falls back to tr');
select is(private.painting_display('00000000-0000-4000-8000-000000000001', 'de') ->> 'title', 'Girl with a Pearl Earring', 'missing language falls back to en');
select is(private.painting_display('00000000-0000-4000-8000-000000000001', null) ->> 'title', 'Girl with a Pearl Earring', 'no locale: en');
select is(private.painting_display('00000000-0000-4000-8000-000000000002', 'tr') ->> 'artist', 'Vincent van Gogh', 'artist_display');

insert into public.paintings (id, title, artist, license, storage_path, width, height)
values ('00000000-0000-4000-8000-0000000000ff', 'Untitled', 'Anonymous', 'Public domain', 'test/untitled.webp', 10, 10);
select is(private.painting_display('00000000-0000-4000-8000-0000000000ff', 'tr') ->> 'title', 'Untitled', 'no display titles: paintings.title');

select throws_ok($$ insert into public.painting_titles values ('00000000-0000-4000-8000-000000000001', 'TR', 'x', 'y') $$,
  '23514', null, 'locale must be a lower-case language code');

set local role authenticated;
select pg_temp.as_user('66666666-6666-4666-8666-666666666666');
select throws_ok($$ select * from public.painting_titles $$, '42501', null, 'client cannot read painting_titles');
select public.complete_onboarding('easy');

-- Nothing revealed yet: no title in any language
insert into t select 'j0', public.get_journey('tr');
select is(pg_temp.sec('j0', 1) -> 'painting' ? 'title', false, 'unrevealed: no title (tr)');
select ok((select v::text not like '%Küpeli%' and v::text not like '%Yıldızlı%' from t where k = 'j0'), 'unrevealed: no Turkish title anywhere');

-- Wrong guess: no painting either
select pg_temp.solve(pg_temp.ch('ch1_1'));
insert into t select 'g0', public.guess_painting('00000000-0000-4000-8000-000000000101', 'Mona Lisa', 'tr');
select is((select v -> 'painting' from t where k = 'g0'), 'null'::jsonb, 'wrong guess: no painting');

-- Versioned paths
select ok((select bool_and(x ->> 'url' like '%/tiles/00000000-0000-4000-8000-000000000101' || pg_temp.v() || '%')
           from t, jsonb_array_elements(pg_temp.sec('j0', 1) -> 'tiles') x where t.k = 'j0') is not false, 'journey tile URLs use the version');
select ok(public.get_section_state('00000000-0000-4000-8000-000000000101') -> 'tiles' -> 0 ->> 'url' like
  '%/tiles/00000000-0000-4000-8000-000000000101' || pg_temp.v() || (select tile_order[1] from public.player_section_state
    where user_id = '66666666-6666-4666-8666-666666666666' and section_id = '00000000-0000-4000-8000-000000000101') || '.webp?token=%',
  'tile URL: {section}/v{tile_version}/{tile}.webp');

-- Correct guess after the cooldown: localized painting
select pg_temp.solve(pg_temp.ch('ch1_2'));
select pg_temp.solve(pg_temp.ch('ch1_3'));
select pg_temp.solve(pg_temp.ch('ch1_4'));
insert into t select 'g1', public.guess_painting('00000000-0000-4000-8000-000000000101', 'Girl with a Pearl Earring', 'tr');
select is((select (v ->> 'is_correct')::boolean from t where k = 'g1'), true, 'correct guess');
select is((select v -> 'painting' ->> 'title' from t where k = 'g1'), 'İnci Küpeli Kız', 'guess result: title in the guesser''s language');
select is((select v -> 'painting' ->> 'artist' from t where k = 'g1'), 'Johannes Vermeer', 'guess result: artist');

select is(public.get_section_state('00000000-0000-4000-8000-000000000101', 'tr') -> 'painting' ->> 'title', 'İnci Küpeli Kız', 'section state: tr title');
select is(public.get_section_state('00000000-0000-4000-8000-000000000101', 'en') -> 'painting' ->> 'title', 'Girl with a Pearl Earring', 'section state: en title');
select is(public.get_section_state('00000000-0000-4000-8000-000000000101') -> 'painting' ->> 'title', 'Girl with a Pearl Earring', 'section state: default en');
select is(public.get_section_state('00000000-0000-4000-8000-000000000101', 'fr') -> 'painting' ->> 'title', 'Girl with a Pearl Earring', 'section state: fr falls back to en');
select ok(public.get_section_state('00000000-0000-4000-8000-000000000101', 'tr') -> 'painting' ->> 'full_image_url' like '%' || pg_temp.v() || 'full.webp?token=%', 'full image path uses the version');

insert into t select 'j1', public.get_journey('tr');
select is(pg_temp.sec('j1', 1) -> 'painting' ->> 'title', 'İnci Küpeli Kız', 'journey: tr title');
select is(pg_temp.sec('j1', 2) -> 'painting' ? 'title', false, 'journey: locked section still has no title');
select ok((select v::text not like '%Yıldızlı%' and v::text not like '%Starry%' from t where k = 'j1'), 'journey: locked title appears in no language');
insert into t select 'j2', public.get_journey();
select is(pg_temp.sec('j2', 1) -> 'painting' ->> 'title', 'Girl with a Pearl Earring', 'journey: no locale = en');

-- =============================================================================
-- 2. Full collection
-- =============================================================================
select is((pg_temp.solve(pg_temp.ch('ch1_5')) -> 'achievements'), '[]'::jsonb, 'no achievement before the last tile');
select pg_temp.solve(pg_temp.ch('ch1_6'));
select pg_temp.solve(pg_temp.ch('ch1_7'));
select pg_temp.solve(pg_temp.ch('ch1_8'));
insert into t select 'last', pg_temp.solve(pg_temp.ch('ch1_9'));
select is((select (v ->> 'section_completed')::boolean from t where k = 'last'), true, 'last tile completes the section');
select is((select v -> 'achievements' from t where k = 'last'), '["full_collection"]'::jsonb, 'full_collection granted');
-- Since 20261209180100 the coins are paid per section (reason full_collection), not by the achievement.
select is((select (v -> 'coins' ->> 'full_collection')::int from t where k = 'last'), 30, 'full collection pays 30 coins');
select is((select (v -> 'coins' ->> 'achievements')::int from t where k = 'last'), 0, 'the achievement itself pays nothing');
select is((select (v -> 'coins' ->> 'total')::int from t where k = 'last'),
          (select (v -> 'coins' ->> 'puzzle')::int + (v -> 'coins' ->> 'final_bonus')::int + 30 from t where k = 'last'),
          'coins.total includes the full collection');
reset role;
select is((select coins_earned from public.puzzle_attempts where id = (select (v ->> 'attempt_id')::uuid from t where k = 'last')),
          (select (v -> 'coins' ->> 'total')::int from t where k = 'last'), 'attempt coins_earned includes the full collection');
select is((select amount from public.currency_ledger
           where reason = 'full_collection' and section_id = '00000000-0000-4000-8000-000000000101'
             and attempt_id = (select (v ->> 'attempt_id')::uuid from t where k = 'last')),
          30, 'ledger: full_collection row with the section');
select is((select count(*)::int from public.currency_ledger
           where reason = 'achievement' and attempt_id = (select (v ->> 'attempt_id')::uuid from t where k = 'last')),
          0, 'ledger: no achievement row');
select throws_ok($$ insert into public.currency_ledger (user_id, amount, reason, section_id)
  values ('66666666-6666-4666-8666-666666666666', 30, 'full_collection', '00000000-0000-4000-8000-000000000101') $$,
  '23505', null, 'full collection is paid once per section');
select is((select count(*)::int from public.player_achievements pa join public.achievements a on a.id = pa.achievement_id
           where pa.user_id = '66666666-6666-4666-8666-666666666666' and a.slug = 'full_collection'), 1, 'achievement recorded');

-- A second full section does not grant it again
set local role authenticated;
select pg_temp.as_user('66666666-6666-4666-8666-666666666666');
select pg_temp.solve(c.id)
from public.chapters c
where c.section_id = '00000000-0000-4000-8000-000000000102' and c.order_index < 16
order by c.order_index;
insert into t select 'last2', pg_temp.solve(pg_temp.ch('ch2_16'));
select is((select (v ->> 'section_completed')::boolean from t where k = 'last2'), true, 'second section completed');
select is((select v -> 'achievements' from t where k = 'last2'), '[]'::jsonb, 'full_collection achievement only once');
select is((select (v -> 'coins' ->> 'achievements')::int from t where k = 'last2'), 0, 'no achievement coins the second time');
select is((select (v -> 'coins' ->> 'full_collection')::int from t where k = 'last2'), 30, 'every full section pays the full collection');
select is((select (v -> 'coins' ->> 'total')::int from t where k = 'last2'),
          (select (v -> 'coins' ->> 'puzzle')::int + (v -> 'coins' ->> 'final_bonus')::int + 30 from t where k = 'last2'),
          'second section: total includes the full collection');

-- A failed attempt: empty achievements, coins unchanged
select pg_temp.as_user('77777777-7777-4777-8777-777777777777');
select public.complete_onboarding('easy');
insert into t select 'fail', public.save_puzzle_attempt(
  (select attempt_id from public.start_puzzle_attempt(pg_temp.ch('ch1_1'))), 'failed', 0, 0, 1, 0, 0);
select is((select v -> 'achievements' from t where k = 'fail'), '[]'::jsonb, 'failed attempt: no achievements');
select is((select (v -> 'coins' ->> 'total')::int from t where k = 'fail'), 0, 'failed attempt: no coins');
select is((select (v -> 'coins' ->> 'full_collection')::int from t where k = 'fail'), 0, 'failed attempt: no full collection coins');

-- =============================================================================
-- Access
-- =============================================================================
select throws_ok($$ select private.save_puzzle_attempt_impl(gen_random_uuid(), 'failed', 0, 0, 0, 0, 0) $$, '42501', null,
  'clients cannot call the private implementations');
reset role;

set local role anon;
select throws_ok($$ select public.get_journey('tr') $$, '42501', null, 'anon cannot call get_journey(locale)');
select throws_ok($$ select public.get_section_state('00000000-0000-4000-8000-000000000101', 'tr') $$, '42501', null, 'anon cannot call get_section_state(locale)');
select throws_ok($$ select public.guess_painting('00000000-0000-4000-8000-000000000101', 'x', 'tr') $$, '42501', null, 'anon cannot call guess_painting(locale)');
reset role;

select * from finish();
rollback;
