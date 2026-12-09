-- Guess the Painting. Run with: npx supabase test db   (needs the seed)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Tile paths carry the slicing version; pin it so the expected paths do not depend on how often the images were sliced.
update public.sections set tile_version = 7 where id = '00000000-0000-4000-8000-000000000101';

-- =============================================================================
-- Matching (private functions, as postgres)
-- =============================================================================
select is(private.normalize_answer('  İnci Küpeli Kız! '), 'inci kupeli kiz', 'normalize: Turkish letters, case, punctuation');
select is(private.normalize_answer('The Starry Night'), 'starry night', 'normalize: leading article');
select is(private.normalize_answer('La Jeune Fille à la perle'), 'jeune fille a la perle', 'normalize: accents, only the leading article');
select is(private.normalize_answer('Ragazza con l''orecchino di perla'), 'ragazza con lorecchino di perla', 'normalize: apostrophe dropped');

select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'Girl with a Pearl Earring'), 'exact answer');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'girl with the pearl earring'), 'article variant');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'Girl with a Perl Earing'), 'typos tolerated');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'inci kupeli kiz'), 'Turkish without Turkish letters');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'Meisje met de parel'), 'original Dutch title');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'Vermeer - Girl with a pearl earring'), 'title with the artist''s name');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000002', 'Yıldızlı gecee'), 'one extra letter');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'Vermeer'), 'artist surname is not the painting');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'Johannes Vermeer'), 'artist full name is not the painting');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000002', 'Vincent van Gogh'), 'artist name with particle is not the painting');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'pearl earring'), 'part of the title is not enough');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'The Starry Night'), 'another painting''s name');

-- Looser matching (revision)
select is(private.normalize_answer('Vermeer''in İnci Küpeli Kızı', 'tr'), 'vermeer inc kupel kiz', 'normalize tr: Turkish endings dropped');
select is(private.normalize_answer('Vermeer''in İnci Küpeli Kızı'), 'vermeerin inci kupeli kizi', 'normalize (base): no endings dropped');
select is(private.normalize_answer('Vermeer''in İnci Küpeli Kızı', 'en'), 'vermeerin inci kupeli kizi', 'normalize en: no endings dropped');
select is(private.normalize_answer('Ragazza con l''orecchino di perla', 'it'), 'ragazza con lorecchino di perla', 'normalize it: words kept as typed');
select is(private.normalize_answer('Kızı', 'tr-TR'), 'kiz', 'normalize: tr region tag counts as Turkish');
select is(private.normalize_answer('Yıldızlı Gecesi', 'tr'), 'yildizl gece', 'normalize tr: -si dropped');
select is(private.normalize_answer('Rembrandt''ın', 'tr'), 'rembrandt', 'normalize tr: -ın dropped');
select is(private.normalize_answer('di in su', 'tr'), 'di in su', 'normalize tr: short words keep their letters');
select ok(private.text_similar('starry nite', 'starry night', 'en'), 'sounds alike: applied for en');
select ok(not private.text_similar('starry nite', 'starry night', 'tr'), 'sounds alike: not applied for tr');
select ok(not private.text_similar('starry nite', 'starry night', 'nl'), 'sounds alike: not applied for nl');
select ok(private.text_similar('starry nite', 'starry night', 'en-GB'), 'sounds alike: en region tag counts as English');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'Vermeer''in İnci Küpeli Kızı'), 'Turkish possessive with the artist''s name');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'İnci Küpeli Kızı'), 'Turkish possessive');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000002', 'Starry Nite'), 'spelled by ear');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000002', 'Vincent van Gogh''un Yıldızlı Gecesi'), 'artist + Turkish title with endings');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'I think it is Girl with a Pearl Earring by Vermeer'), 'answer inside a longer guess');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000002', 'Starry Nigth'), 'swapped letters');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'pearl earring'), 'still: part of the title is not enough');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'Vermeer''in'), 'still: artist alone, with a Turkish ending');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000002', 'Van Gogh'), 'still: artist alone');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000002', 'Starry'), 'still: one word of the title');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000002', 'Girl with a Pearl Earring'), 'still: another painting''s name');
-- Locale-aware matching
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'Meisjesi meti de pareli'), 'nl answer: Turkish endings not dropped');
select ok(not private.guess_matches_painting('00000000-0000-4000-8000-000000000002', 'Yildizzli Gegi'), 'tr answer: no sounds-alike rule');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000002', 'Yıldızlı Gecesi'), 'tr answer: Turkish ending dropped');
select ok(private.guess_matches_painting('00000000-0000-4000-8000-000000000001', 'Gurl with a Pearl Earing'), 'en answer: typos and sounds-alike');

-- =============================================================================
-- Setup
-- =============================================================================
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('33333333-3333-4333-8333-333333333333', 'carol@test.local', '{"display_name": "Carol"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-8444-444444444444', 'dan@test.local', '{"display_name": "Dan"}', 'authenticated', 'authenticated');

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

insert into t
select 'ch' || s.order_index || '_' || c.order_index, to_jsonb(c.id)
from public.chapters c join public.sections s on s.id = c.section_id
where s.order_index in (1, 2);

-- Starts and cleanly solves a chapter as the current user.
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

-- =============================================================================
-- Carol
-- =============================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub": "33333333-3333-4333-8333-333333333333", "role": "authenticated"}';

select public.complete_onboarding('medium');

-- The answer stays on the server
select throws_ok($$ select title from public.paintings $$, '42501', null, 'client cannot read painting titles');
select throws_ok($$ select answer from public.painting_answers $$, '42501', null, 'client cannot read the answers');
select is((select count(*)::int from public.paintings where width > 0), 2, 'client can read the image size');
select throws_ok($$ select storage_path from public.paintings $$, '42501', null, 'client cannot read the image path');

-- Section state before any tile
insert into t select 'st0', public.get_section_state('00000000-0000-4000-8000-000000000101');
select is((select (v ->> 'unlocked')::boolean from t where k = 'st0'), true, 'first section is unlocked');
select is((select (v ->> 'tiles_open')::int from t where k = 'st0'), 0, 'no tiles open yet');
select is((select (v ->> 'can_guess')::boolean from t where k = 'st0'), false, 'no guess before the first tile');
select is((select (v ->> 'guesses_left')::int from t where k = 'st0'), 1, 'one guess to start with');
select is((select v -> 'painting' ? 'title' from t where k = 'st0'), false, 'title hidden before reveal');
select throws_ok($$ select public.guess_painting('00000000-0000-4000-8000-000000000101', 'Girl with a Pearl Earring') $$,
  '55000', 'no_tiles_open', 'guessing needs an open tile');

-- Random tile order, fixed per player
select is((select array_agg(x order by x) from unnest((select tile_order from public.player_section_state where section_id = '00000000-0000-4000-8000-000000000101')) x),
          (select array_agg(i order by i) from generate_series(0, 8) i), 'tile order is a permutation of the 9 tiles');
insert into t select 'order1', to_jsonb(tile_order) from public.player_section_state where section_id = '00000000-0000-4000-8000-000000000101';
select public.get_section_state('00000000-0000-4000-8000-000000000101');
select * from public.next_puzzle_for_chapter(pg_temp.ch('ch1_1'));
select is((select to_jsonb(tile_order) from public.player_section_state where section_id = '00000000-0000-4000-8000-000000000101'),
          (select v from t where k = 'order1'), 'tile order does not change on later calls');

-- Locked next section
insert into t select 'st2a', public.get_section_state('00000000-0000-4000-8000-000000000102');
select is((select (v ->> 'unlocked')::boolean from t where k = 'st2a'), false, 'second section is locked');
select is((select count(*)::int from public.player_section_state where section_id = '00000000-0000-4000-8000-000000000102'), 0, 'no tile order for a locked section');
select throws_ok($$ select public.guess_painting('00000000-0000-4000-8000-000000000102', 'Starry Night') $$, '55000', 'section_locked', 'cannot guess a locked section');

-- The assigned puzzle cannot be swapped
insert into t select 'a1', to_jsonb(x) from public.start_puzzle_attempt(pg_temp.ch('ch1_1')) x;
select is((select puzzle_id::text || attempt_id::text from public.next_puzzle_for_chapter(pg_temp.ch('ch1_1'))),
          (select (v ->> 'puzzle_id') || (v ->> 'attempt_id') from t where k = 'a1'), 'next_puzzle_for_chapter returns the started puzzle');
select is((select puzzle_id::text || attempt_id::text from public.start_puzzle_attempt(pg_temp.ch('ch1_1'))),
          (select (v ->> 'puzzle_id') || (v ->> 'attempt_id') from t where k = 'a1'), 'start_puzzle_attempt again returns the same puzzle');
select is((select count(*)::int from public.puzzle_attempts where chapter_id = pg_temp.ch('ch1_1') and status = 'started'), 1, 'one open assignment');

-- First tile
insert into t select 'r1', pg_temp.solve(pg_temp.ch('ch1_1'));
select is((select (v ->> 'revealed_tile_index')::int from t where k = 'r1'),
          (select tile_order[1] from public.player_section_state where section_id = '00000000-0000-4000-8000-000000000101'), 'chapter 1 opens the first tile of the player''s order');
select is((select (v ->> 'guess_unlocked')::boolean from t where k = 'r1'), true, 'first tile: the guess becomes usable');
insert into t select 'st1', public.get_section_state('00000000-0000-4000-8000-000000000101');
select is((select v -> 'open_tiles' from t where k = 'st1'),
          (select jsonb_build_array(tile_order[1]) from public.player_section_state where section_id = '00000000-0000-4000-8000-000000000101'), 'open tiles follow the tile order');
select is((select (v ->> 'can_guess')::boolean from t where k = 'st1'), true, 'can guess after the first tile');
select is((select jsonb_path_query_array(v, '$.tiles[*].tile_index') from t where k = 'st1'), (select v -> 'open_tiles' from t where k = 'st1'), 'one tile image per open tile');
select is((select v -> 'painting' ? 'full_image_url' from t where k = 'st1'), false, 'no full image before reveal');
reset role;
select is(private.section_image_paths('33333333-3333-4333-8333-333333333333', '00000000-0000-4000-8000-000000000101'),
  jsonb_build_object('tiles', jsonb_build_array(jsonb_build_object(
    'tile_index', (select tile_order[1] from public.player_section_state where user_id = '33333333-3333-4333-8333-333333333333' and section_id = '00000000-0000-4000-8000-000000000101'),
    'path', '00000000-0000-4000-8000-000000000101/v7/' || (select tile_order[1] from public.player_section_state where user_id = '33333333-3333-4333-8333-333333333333' and section_id = '00000000-0000-4000-8000-000000000101') || '.webp')),
    'full', null),
  'only the open tile may be signed, not the full image');
set local role authenticated;

-- The artist's name is a wrong guess and uses up the guess
insert into t select 'g1', public.guess_painting('00000000-0000-4000-8000-000000000101', 'Johannes Vermeer');
select is((select (v ->> 'is_correct')::boolean from t where k = 'g1'), false, 'artist name rejected');
select is((select (v ->> 'guesses_left')::int from t where k = 'g1'), 0, 'wrong guess uses the guess');
select is((select (v ->> 'tiles_until_next_guess')::int from t where k = 'g1'), 3, 'next guess after 3 more tiles');
select is((select v -> 'painting' from t where k = 'g1'), 'null'::jsonb, 'wrong guess reveals nothing');
select throws_ok($$ select public.guess_painting('00000000-0000-4000-8000-000000000101', 'Girl with a Pearl Earring') $$,
  '55000', 'no_guesses_left', 'no guess until the cooldown passes');
select is((select count(*)::int from public.guess_attempts), 1, 'wrong guess recorded');

-- Three more tiles bring the guess back
insert into t select 'r2', pg_temp.solve(pg_temp.ch('ch1_2'));
insert into t select 'r3', pg_temp.solve(pg_temp.ch('ch1_3'));
select is((select (public.get_section_state('00000000-0000-4000-8000-000000000101') ->> 'tiles_until_next_guess')::int), 1, 'one tile to go');
insert into t select 'r4', pg_temp.solve(pg_temp.ch('ch1_4'));
select is((select (v ->> 'guess_unlocked')::boolean from t where k = 'r2'), false, 'tile 2: no guess yet');
select is((select (v ->> 'guess_unlocked')::boolean from t where k = 'r3'), false, 'tile 3: no guess yet');
select is((select (v ->> 'guess_unlocked')::boolean from t where k = 'r4'), true, 'tile 4: guess unlocked');
insert into t select 'st4', public.get_section_state('00000000-0000-4000-8000-000000000101');
select is((select (v ->> 'guesses_left')::int from t where k = 'st4'), 1, 'guess is back');
select is((select (v ->> 'can_guess')::boolean from t where k = 'st4'), true, 'can guess again');

-- Correct guess, with typos, 5 of 9 tiles closed
insert into t select 'g2', public.guess_painting('00000000-0000-4000-8000-000000000101', 'girl with a perl earing');
select is((select (v ->> 'is_correct')::boolean from t where k = 'g2'), true, 'typo guess is correct');
select is((select (v ->> 'guess_bonus')::int from t where k = 'g2'), 25, 'bonus 5 coins × 5 closed tiles');
select is((select (v ->> 'coins')::int from t where k = 'g2'), 50, 'plus 25 for painting_guessed');
select is((select sum(amount)::int from public.currency_ledger where reason = 'achievement'), 25, 'achievement coins in the ledger');
select is((select v -> 'achievements' from t where k = 'g2'), '["painting_guessed"]'::jsonb, 'painting_guessed, no sharp_eye at 56% closed');
select is((select v -> 'painting' ->> 'title' from t where k = 'g2'), 'Girl with a Pearl Earring', 'title revealed');
select is((select v ->> 'next_chapter_id' from t where k = 'g2'), (select v #>> '{}' from t where k = 'ch1_5'), 'next chapter: the guessed section is still playable');
select is((select amount from public.currency_ledger where reason = 'guess_bonus'), 25, 'guess bonus in the ledger');
select is((select array_agg(a.slug::text) from public.player_achievements pa join public.achievements a on a.id = pa.achievement_id), array['painting_guessed'], 'achievement stored');
select throws_ok($$ select public.guess_painting('00000000-0000-4000-8000-000000000101', 'Girl with a Pearl Earring') $$,
  '55000', 'already_guessed', 'one correct guess per section');

insert into t select 'st5', public.get_section_state('00000000-0000-4000-8000-000000000101');
select is((select (v ->> 'revealed')::boolean from t where k = 'st5'), true, 'section revealed');
select is((select jsonb_array_length(v -> 'open_tiles') from t where k = 'st5'), 4, 'open_tiles lists the earned tiles; the full image covers the rest');
select is((select (v ->> 'tiles_open')::int from t where k = 'st5'), 4, 'only four tiles were earned');
select is((select (v ->> 'can_guess')::boolean from t where k = 'st5'), false, 'no more guessing');
select is((select v -> 'painting' ? 'full_image_url' from t where k = 'st5'), true, 'full image offered once guessed');
reset role;
select is(private.section_image_paths('33333333-3333-4333-8333-333333333333', '00000000-0000-4000-8000-000000000101') ->> 'full',
  '00000000-0000-4000-8000-000000000101/v7/full.webp', 'full image may be signed once guessed');
select is(jsonb_array_length(private.section_image_paths('33333333-3333-4333-8333-333333333333', '00000000-0000-4000-8000-000000000101') -> 'tiles'), 4,
  'tile images: only the four earned tiles');
set local role authenticated;

-- The next section unlocks
select is((select (public.get_section_state('00000000-0000-4000-8000-000000000102') ->> 'unlocked')::boolean), true, 'second section unlocked by the guess');
select is((select count(*)::int from public.start_puzzle_attempt(pg_temp.ch('ch2_1'))), 1, 'second section''s first chapter can be started');

-- Solving goes on in the guessed section, without the final bonus
do $$
begin
  for i in 5 .. 9 loop
    insert into t values ('r' || i, pg_temp.solve(pg_temp.ch('ch1_' || i)));
  end loop;
end;
$$;
select ok((select (v -> 'coins' ->> 'puzzle')::int > 0 from t where k = 'r5'), 'puzzle coins still earned after the guess');
select is((select (v ->> 'rated')::boolean from t where k = 'r5'), true, 'rating still updated after the guess');
select is((select v ->> 'next_chapter_id' from t where k = 'r5'), (select v #>> '{}' from t where k = 'ch1_6'), 'next chapter stays in the section');
select is((select (v ->> 'section_completed')::boolean from t where k = 'r9'), true, 'all tiles earned');
select is((select (v -> 'coins' ->> 'final_bonus')::int from t where k = 'r9'), 0, 'no final bonus in a guessed section');
select is((select count(*)::int from public.currency_ledger where reason = 'final_bonus'), 0, 'no final bonus row');
select is((select v ->> 'next_chapter_id' from t where k = 'r9'), (select v #>> '{}' from t where k = 'ch2_1'), 'then on to the next section');

-- =============================================================================
-- Dan: sharp eye
-- =============================================================================
set local request.jwt.claims = '{"sub": "44444444-4444-4444-8444-444444444444", "role": "authenticated"}';
select public.complete_onboarding('easy');

select is((select count(*)::int from public.player_section_state), 0, 'Dan does not see Carol''s state');
select is((select count(*)::int from public.guess_attempts), 0, 'Dan does not see Carol''s guesses');

insert into t select 'd1', pg_temp.solve(pg_temp.ch('ch1_1'));
select is((select (v ->> 'guess_unlocked')::boolean from t where k = 'd1'), true, 'Dan''s first tile unlocks his guess');
select is((select array_agg(x order by x) from unnest((select tile_order from public.player_section_state where section_id = '00000000-0000-4000-8000-000000000101')) x),
          (select array_agg(i order by i) from generate_series(0, 8) i), 'Dan has his own tile order');
insert into t select 'dg', public.guess_painting('00000000-0000-4000-8000-000000000101', 'İnci Küpeli Kız');
select is((select (v ->> 'is_correct')::boolean from t where k = 'dg'), true, 'Turkish title is correct');
select is((select (v ->> 'guess_bonus')::int from t where k = 'dg'), 40, 'bonus 5 × 8 closed tiles');
select is((select (v ->> 'coins')::int from t where k = 'dg'), 115, 'plus 25 + 50 for the two achievements');
select is((select v -> 'achievements' from t where k = 'dg'), '["painting_guessed", "sharp_eye"]'::jsonb, 'sharp_eye with 89% closed');
select is((select v ->> 'next_chapter_id' from t where k = 'dg'), (select v #>> '{}' from t where k = 'ch1_2'), 'first playable chapter is still in the guessed section');

reset role;
select * from finish();
rollback;
